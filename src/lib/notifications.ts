import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';
import { planReminders, type Reminder, type ReminderKind } from './schedule';
import { load, update } from './store';
import type { AnswerKind, AppData } from './types';

const TASK = 'nudge-answer';
const CATEGORY = 'nudge';
const SOUND_CHANNEL = 'reminders';
const SILENT_CHANNEL = 'reminders_silent';
const supported = Platform.OS !== 'web';
/** Android allows 500 alarms per app and iOS keeps 64 notifications. */
export const MAX_SCHEDULED = Platform.OS === 'ios' ? 60 : 200;

export interface ReminderData {
  reminderId: string;
  noteId: string;
  kind: ReminderKind | 'test';
  text: string;
  round: number;
}

interface Delivery {
  allowed: boolean;
  canAsk: boolean;
  exact: boolean;
  /** Set once the phone has been asked */
  known: boolean;
  error?: string;
}
export const useDelivery = create<Delivery>(() => ({ allowed: false, canAsk: true, exact: true, known: false }));

const readData = (n: Notifications.Notification): ReminderData | undefined => {
  const d = n.request.content.data as Partial<ReminderData> | null;
  return d && typeof d.reminderId === 'string' && typeof d.kind === 'string' ? (d as ReminderData) : undefined;
};

/** Saves an answer once, however many times the phone reports the tap. */
export const recordAnswer = async (r: ReminderData, kind: AnswerKind): Promise<void> => {
  if (r.kind !== 'reminder' && r.kind !== 'follow_up') return;
  const now = new Date();
  const source = r.kind;
  await update((data) =>
    data.answers.some((a) => a.id === r.reminderId)
      ? data
      : {
          ...data,
          answers: [...data.answers, {
            id: r.reminderId, noteId: r.noteId, text: r.text, kind, source,
            answeredAt: now.toISOString(), localDay: now.getDay(), localHour: now.getHours(),
          }],
        },
  );
};

/** Handles the part of a tap that needs no screen. Returns the reminder that was tapped. */
export const handleResponse = async (response: Notifications.NotificationResponse): Promise<ReminderData | undefined> => {
  const reminder = readData(response.notification);
  if (!reminder) return undefined;
  const action = response.actionIdentifier;
  if (action === 'on_track' || action === 'drifted') await recordAnswer(reminder, action);
  // Android leaves the notification in place after a button is tapped.
  await Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(() => undefined);
  await syncReminders();
  return reminder;
};

if (supported) {
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(TASK, async ({ data, error }) => {
    if (error || !data || !('actionIdentifier' in data)) return;
    await handleResponse(data);
  });
  Notifications.registerTaskAsync(TASK).catch((e) => console.warn('Background answers are unavailable', e));
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
}

export const setUpNotifications = async (): Promise<void> => {
  if (!supported) return;
  await Notifications.setNotificationChannelAsync(SOUND_CHANNEL, {
    name: 'Reminders', importance: Notifications.AndroidImportance.HIGH, sound: 'default', vibrationPattern: [0, 250, 150, 250],
  });
  await Notifications.setNotificationChannelAsync(SILENT_CHANNEL, {
    name: 'Silent reminders', importance: Notifications.AndroidImportance.HIGH, sound: null, enableVibrate: false,
  });
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: 'on_track', buttonTitle: 'On track', options: { opensAppToForeground: false } },
    { identifier: 'drifted', buttonTitle: 'Drifted', options: { opensAppToForeground: true } },
  ]);
};

export const checkDelivery = async (): Promise<void> => {
  if (!supported) {
    useDelivery.setState({ allowed: true, known: true });
    return;
  }
  const permission = await Notifications.getPermissionsAsync();
  const exact = Platform.OS !== 'android' || (await Notifications.getExactAlarmPermissionsAsync()).granted;
  useDelivery.setState({ allowed: permission.granted, canAsk: permission.canAskAgain, exact, known: true });
};

export const askPermission = async (): Promise<void> => {
  if (!supported) return;
  await Notifications.requestPermissionsAsync();
  await checkDelivery();
  await syncReminders();
};

/** Opens the phone's own screen. The result is read when the app is next in front. */
export const askExactTiming = async (): Promise<void> => {
  if (Platform.OS === 'android') await Notifications.requestExactAlarmPermissionsAsync();
};

export const planFor = (data: AppData, now: number): Reminder[] =>
  planReminders(data.notes, {
    now,
    max: MAX_SCHEDULED,
    hushUntil: data.settings.hushUntil ? Date.parse(data.settings.hushUntil) : undefined,
    followUps: data.followUps,
  });

const textKey = (s: string): string => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

/** Changes whenever anything about the notification changes, so equal keys can be left alone. */
const scheduleKey = (r: Reminder, exact: boolean): string =>
  ['n', r.at, r.id, textKey(`${r.text}|${r.body ?? ''}|${r.kind}`), r.sound ? 's' : 'q', exact ? 'x' : 'a'].join('|');

const schedule = (key: string, r: Reminder): Promise<string> =>
  Notifications.scheduleNotificationAsync({
    identifier: key,
    content: {
      title: r.text,
      body: r.body,
      sound: r.sound ? 'default' : false,
      categoryIdentifier: CATEGORY,
      data: { reminderId: r.id, noteId: r.noteId, kind: r.kind, text: r.text, round: r.round } satisfies ReminderData,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: r.at,
      channelId: r.sound ? SOUND_CHANNEL : SILENT_CHANNEL,
    },
  });

const syncOnce = async (): Promise<void> => {
  const data = await load();
  if (!supported) return;
  const now = Date.now();
  const { exact } = useDelivery.getState();
  const wanted = new Map(planFor(data, now).map((r) => [scheduleKey(r, exact), r]));
  const existing = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  const existingSet = new Set(existing);
  // Cancel first, so the phone's limit is never passed.
  for (const key of existing) {
    if (key.startsWith('n|') && !wanted.has(key)) await Notifications.cancelScheduledNotificationAsync(key);
  }
  for (const [key, r] of wanted) if (!existingSet.has(key)) await schedule(key, r);
};

let running: Promise<void> | undefined;
let again = false;

/** Makes the phone's schedule match the notes. Calls made while it runs lead to one more pass. */
export const syncReminders = (): Promise<void> => {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
      useDelivery.setState({ error: undefined });
    } catch (e) {
      console.warn('Could not schedule reminders', e);
      useDelivery.setState({ error: 'Reminders could not be scheduled. Reopen Nudge to try again.' });
    } finally {
      running = undefined;
    }
  })();
  return running;
};

export const sendTest = async (): Promise<void> => {
  if (!supported) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'This is a test reminder', body: 'If you can see this, reminders are getting through.', sound: 'default',
      categoryIdentifier: CATEGORY,
      data: { reminderId: 'test', noteId: '', kind: 'test', text: 'This is a test reminder', round: 0 } satisfies ReminderData,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 10, channelId: SOUND_CHANNEL },
  });
};

/** Runs when the app opens and each time it returns to the front. */
export const refresh = async (): Promise<void> => {
  await checkDelivery();
  await syncReminders();
};

export const onReturnToFront = (run: () => void): (() => void) => {
  const sub = AppState.addEventListener('change', (state) => state === 'active' && run());
  return () => sub.remove();
};
