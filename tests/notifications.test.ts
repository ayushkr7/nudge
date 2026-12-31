import assert from 'node:assert/strict';
import { before, beforeEach, describe, it, mock } from 'node:test';
import { emptyData, defaultNote, type AppData } from '../src/lib/types';

// A simulated phone: storage, plus the notifications it currently holds.
const disk = new Map<string, string>();
const scheduled = new Map<string, any>();
const dismissed: string[] = [];
let calls = 0;
let exact = false;
let task: (body: any) => Promise<void> = async () => {};
const pause = () => new Promise((r) => setImmediate(r));

mock.module('react-native', { namedExports: { Platform: { OS: 'android' }, AppState: { addEventListener: () => ({ remove() {} }) } } });
mock.module('expo-task-manager', { namedExports: { defineTask: (_: string, fn: typeof task) => { task = fn; } } });
mock.module('@react-native-async-storage/async-storage', {
  defaultExport: {
    getItem: async (k: string) => { await pause(); return disk.get(k) ?? null; },
    setItem: async (k: string, v: string) => { await pause(); disk.set(k, v); },
    removeItem: async (k: string) => { disk.delete(k); },
  },
});
mock.module('expo-notifications', {
  namedExports: {
    AndroidImportance: { HIGH: 4 }, SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
    registerTaskAsync: async () => null, setNotificationHandler() {}, setNotificationChannelAsync: async () => null, setNotificationCategoryAsync: async () => null,
    getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }), getExactAlarmPermissionsAsync: async () => ({ granted: exact }),
    getAllScheduledNotificationsAsync: async () => [...scheduled.values()].map((n) => ({ identifier: n.identifier })),
    scheduleNotificationAsync: async (n: any) => { calls++; await pause(); scheduled.set(n.identifier, n); return n.identifier; },
    cancelScheduledNotificationAsync: async (id: string) => { calls++; scheduled.delete(id); },
    dismissNotificationAsync: async (id: string) => { dismissed.push(id); },
  },
});

let n: typeof import('../src/lib/notifications');
let actions: typeof import('../src/lib/actions');
let useStore: typeof import('../src/lib/store').useStore;
before(async () => {
  n = await import('../src/lib/notifications');
  actions = await import('../src/lib/actions');
  ({ useStore } = await import('../src/lib/store'));
});

const stored = () => JSON.parse(disk.get('nudge:data')!) as AppData;
const input = (over = {}) => ({ ...defaultNote(), text: 'Main', days: [0, 1, 2, 3, 4, 5, 6], startTime: '00:00', endTime: '00:00', ...over });
const tap = (action: string, notification: any) => ({ actionIdentifier: action, notification: { request: { identifier: notification.identifier, content: notification.content } } });
const list = () => [...scheduled.values()].sort((a, b) => a.trigger.date - b.trigger.date);

beforeEach(async () => {
  await n.syncReminders();
  disk.clear(); scheduled.clear(); dismissed.length = 0; exact = false;
  await n.refresh();
  calls = 0;
});

describe('the phone schedule', () => {
  it('holds 200 reminders with both buttons, and a refill message last', async () => {
    await actions.saveNote(input());
    await n.syncReminders();
    assert.equal(scheduled.size, 200);
    const all = list();
    assert.equal(all[0].content.categoryIdentifier, 'nudge');
    assert.equal(all[0].trigger.channelId, 'reminders');
    assert.equal(all.at(-1).content.body, 'Open Nudge to keep your reminders coming.');
  });

  it('does nothing when nothing has changed', async () => {
    await actions.saveNote(input());
    await n.syncReminders();
    calls = 0;
    await n.refresh();
    assert.ok(calls <= 2, `made ${calls} calls`);
  });

  it('leaves nothing behind after an edit, turning off or deleting', async () => {
    await actions.saveNote(input());
    await n.syncReminders();
    const note = stored().notes[0];
    await actions.saveNote(input({ text: 'Changed', sound: false }), note.id);
    await n.syncReminders();
    assert.ok(list().slice(0, -1).every((x) => x.content.title === 'Changed' && x.trigger.channelId === 'reminders_silent'));
    await actions.setActive(note.id, false);
    await n.syncReminders();
    assert.equal(scheduled.size, 0);
    await actions.setActive(note.id, true);
    await n.syncReminders();
    await actions.deleteNote(stored().notes[0]);
    await n.syncReminders();
    assert.equal(scheduled.size, 0);
    await actions.undoDelete();
    await n.syncReminders();
    assert.equal(scheduled.size, 200);
  });

  it('ends in the right state when changes arrive during scheduling', async () => {
    await actions.saveNote(input());
    const id = stored().notes[0].id;
    await Promise.all([1, 2, 3, 4].map((i) => actions.saveNote(input({ text: `Edit ${i}` }), id)));
    await n.syncReminders();
    await n.syncReminders();
    assert.deepEqual([...new Set(list().slice(0, -1).map((x) => x.content.title))], ['Edit 4']);
    assert.equal(scheduled.size, 200);
  });

  it('keeps Hush silent and leaves a pending test alone', async () => {
    await actions.saveNote(input());
    scheduled.set('some-test', { identifier: 'some-test', content: {}, trigger: { date: 0 } });
    const until = Date.now() + 2 * 3600_000;
    await actions.hush(until);
    await n.syncReminders();
    assert.ok(scheduled.delete('some-test'));
    assert.ok(list().every((x) => x.trigger.date >= until));
  });

  it('reschedules everything when exact timing is allowed', async () => {
    await actions.saveNote(input());
    await n.syncReminders();
    const before = [...scheduled.keys()];
    exact = true;
    await n.refresh();
    assert.equal(scheduled.size, 200);
    assert.ok(before.every((id) => !scheduled.has(id)));
  });
});

describe('answers', () => {
  it('records On track in the background, clears the notification, and counts it once', async () => {
    await actions.saveNote(input());
    await n.syncReminders();
    const response = tap('on_track', list()[0]);
    await task({ data: response, error: null });
    await Promise.all([task({ data: response, error: null }), n.handleResponse(response as any)]);
    assert.equal(stored().answers.length, 1);
    assert.deepEqual([stored().answers[0].kind, stored().answers[0].source], ['on_track', 'reminder']);
    assert.ok(dismissed.includes(response.notification.request.identifier));
  });

  it('records nothing for a plain tap or a push message', async () => {
    await actions.saveNote(input());
    await n.syncReminders();
    await n.handleResponse(tap('expo.modules.notifications.actions.DEFAULT', list()[0]) as any);
    await task({ data: { notification: null, data: {} }, error: null });
    assert.equal(stored().answers.length, 0);
  });

  it('sees an answer written by a separate background start', async () => {
    await actions.saveNote(input());
    const other = stored();
    other.answers.push({ id: 'x', noteId: 'n', text: 'Main', kind: 'drifted', source: 'reminder', answeredAt: new Date().toISOString(), localDay: 1, localHour: 1 });
    disk.set('nudge:data', JSON.stringify(other));
    await actions.setTheme('dark');
    assert.equal(stored().answers.length, 1);
  });

  it('schedules one follow-up, with the way back in it', async () => {
    await actions.saveNote(input({ wayBack: 'Open the editor' }));
    const id = stored().notes[0].id;
    await actions.startFollowUp(id, 0);
    const next = await actions.startFollowUp(id, 1);
    await n.syncReminders();
    const checks = list().filter((x) => x.content.data.kind === 'follow_up');
    assert.equal(checks.length, 1);
    assert.equal(checks[0].content.body, 'Open the editor');
    assert.equal(checks[0].trigger.date, next!.at);
    assert.equal(await actions.startFollowUp(id, 2), undefined);
  });
});

describe('damaged storage', () => {
  it('is set aside, not overwritten', async () => {
    disk.set('nudge:data', '{"version":1,"notes":"oops"}');
    await n.refresh();
    assert.equal(useStore.getState().damaged, true);
    await actions.saveNote(input());
    const copy = [...disk].find(([k]) => k.startsWith('nudge:damaged:'));
    assert.equal(copy?.[1], '{"version":1,"notes":"oops"}');
    assert.equal(stored().notes.length, 1);
    assert.deepEqual(stored().settings, emptyData().settings);
  });
});
