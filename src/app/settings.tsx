import * as IntentLauncher from 'expo-intent-launcher';
import { router } from 'expo-router';
import { Bell, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Linking, Platform, View } from 'react-native';
import { Button, Chip, Group, Heading, Row, Screen, TopBar, Txt } from '../components/ui';
import { eraseAll, replaceAll, setTheme } from '../lib/actions';
import { exportBackup, pickBackup } from '../lib/backup';
import { when } from '../lib/format';
import { askExactTiming, askPermission, planFor, sendTest, useDelivery } from '../lib/notifications';
import { attempt } from '../lib/report';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';
import type { ThemeChoice } from '../lib/types';
import { useNow } from '../lib/useNow';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' },
];
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function Settings() {
  const c = useColors();
  const now = useNow();
  const data = useStore((s) => s.data);
  const { allowed, canAsk, exact } = useDelivery();
  const [testSent, setTestSent] = useState(false);
  const last = useMemo(() => planFor(data, now).at(-1), [data, now]);
  const more = <ChevronRight size={18} color={c.mid} />;

  const test = () => attempt(async () => {
    await sendTest();
    setTestSent(true);
    setTimeout(() => setTestSent(false), 10_000);
  });
  const battery = () => Alert.alert(
    'Battery saving',
    'Some phones stop apps in the background. In the next list, find Nudge (you may need to choose “All apps”) and set it to “Not optimised” or “Unrestricted”.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open list', onPress: () => attempt(() => IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) },
    ],
  );
  const restore = () => attempt(async () => {
    const backup = await pickBackup();
    if (!backup) return;
    Alert.alert(
      'Replace everything on this phone?',
      `The backup has ${count(backup.notes.length, 'note')} and ${count(backup.answers.length, 'answer')}. It replaces your ${count(data.notes.length, 'note')} and ${count(data.answers.length, 'answer')}.`,
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Replace', style: 'destructive', onPress: () => attempt(() => replaceAll(backup)) }],
    );
  });
  const erase = () => Alert.alert(
    'Delete all data?',
    `This deletes ${count(data.notes.length, 'note')} and ${count(data.answers.length, 'answer')} from this phone. It cannot be undone.`,
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete everything', style: 'destructive', onPress: () => attempt(eraseAll) }],
  );

  return (
    <Screen header={<TopBar title="Settings" icon={ChevronLeft} label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      <View style={{ gap: 12 }}>
        <Heading>Appearance</Heading>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {THEMES.map((t) => <Chip key={t.value} grow label={t.label} selected={data.settings.theme === t.value} onPress={() => attempt(() => setTheme(t.value))} />)}
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Heading>Are reminders getting through?</Heading>
        <Group>
          <Row
            title="Notifications" detail={allowed ? undefined : 'Nothing can arrive until you allow them'}
            onPress={allowed ? undefined : () => attempt(() => (canAsk ? askPermission() : Linking.openSettings()))}
            right={<><Txt size={15} tone="mid">{allowed ? 'Allowed' : 'Allow'}</Txt>{!allowed && more}</>}
          />
          {Platform.OS !== 'ios' && (
            <Row
              title="Exact timing" detail={exact ? undefined : 'Off, so reminders may be a little late'}
              onPress={exact ? undefined : () => attempt(askExactTiming)}
              right={<><Txt size={15} tone="mid">{exact ? 'Allowed' : 'Allow'}</Txt>{!exact && more}</>}
            />
          )}
          {Platform.OS !== 'ios' && <Row title="Battery saving" detail="Some phones stop reminders to save power" onPress={battery} right={<><Txt size={15} tone="mid">Check</Txt>{more}</>} />}
          <Row title="Reminders set until" right={<Txt size={15} tone="mid">{allowed && last ? when(last.at, now) : 'None set'}</Txt>} />
        </Group>
        <Button kind="secondary" icon={Bell} disabled={!allowed || testSent} label={testSent ? 'Sent. Lock your phone and wait' : 'Send a test in 10 seconds'} onPress={test} />
      </View>

      <View style={{ gap: 12 }}>
        <Heading>Your data</Heading>
        <Group>
          <Row title="Export a backup" onPress={() => attempt(exportBackup)} right={more} />
          <Row title="Import a backup" onPress={restore} right={more} />
          <Row title="Delete all data" onPress={erase} right={<Trash2 size={18} color={c.ink} strokeWidth={1.8} />} />
        </Group>
        <Txt size={14} tone="mid">Notes and answers stay on this phone. Answers are removed after 180 days.</Txt>
      </View>
    </Screen>
  );
}
