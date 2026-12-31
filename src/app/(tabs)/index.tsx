import { router } from 'expo-router';
import { Moon, Plus, SlidersHorizontal, TriangleAlert } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { DayLine } from '../../components/DayLine';
import { HushSheet } from '../../components/HushSheet';
import { Button, Group, Heading, IconButton, Screen, Toggle, Txt } from '../../components/ui';
import { hush, setActive, undoDelete } from '../../lib/actions';
import { longDate, rhythm, timeUntil, when } from '../../lib/format';
import { askPermission, planFor, useDelivery } from '../../lib/notifications';
import { attempt } from '../../lib/report';
import { useStore } from '../../lib/store';
import { useColors } from '../../lib/theme';
import type { Note } from '../../lib/types';
import { useNow } from '../../lib/useNow';

let offeredFirstNote = false;

export default function Home() {
  const data = useStore((s) => s.data);
  const damaged = useStore((s) => s.damaged);
  const deleted = useStore((s) => s.deleted);
  const delivery = useDelivery();
  const now = useNow();
  const [sheet, setSheet] = useState(false);
  const plan = useMemo(() => planFor(data, now), [data, now]);

  const isNew = data.notes.length === 0 && data.answers.length === 0 && !damaged;
  useEffect(() => {
    if (!isNew || offeredFirstNote) return;
    offeredFirstNote = true;
    router.push({ pathname: '/note', params: { first: '1' } });
  }, [isNew]);

  const hushUntil = data.settings.hushUntil ? Date.parse(data.settings.hushUntil) : 0;
  const hushed = hushUntil > now;
  const next = plan[0];
  const last = plan[plan.length - 1];
  const blocked = delivery.known && !delivery.allowed;

  return (
    <Screen
      insideTabs
      footer={
        <>
          {hushed
            ? <Button style={styles.fill} kind="secondary" label="Resume now" onPress={() => attempt(() => hush())} />
            : <Button style={styles.fill} kind="secondary" icon={Moon} label="Hush" onPress={() => setSheet(true)} />}
          <Button style={styles.fill} icon={Plus} label="New note" onPress={() => router.push('/note')} />
        </>
      }
    >
      <View style={styles.top}>
        <Txt weight={500} tone="mid">{longDate(now)}</Txt>
        <IconButton icon={SlidersHorizontal} label="Settings" onPress={() => router.push('/settings')} />
      </View>

      {damaged && (
        <Notice title="Your saved data was damaged" text="It has been set aside, not deleted. You can import a backup in Settings." action="Open Settings" onPress={() => router.push('/settings')} />
      )}
      {delivery.error && <Notice title="Reminders are not set" text={delivery.error} />}

      {blocked && data.notes.length > 0 ? (
        <Notice
          title="Reminders are blocked" text="Notifications are turned off for Nudge, so nothing will arrive until you allow them."
          action={delivery.canAsk ? 'Allow notifications' : 'Open phone settings'}
          onPress={() => attempt(() => (delivery.canAsk ? askPermission() : Linking.openSettings()))}
        />
      ) : hushed ? (
        <Headline label="Hushed until" time={when(hushUntil, now)} text="Reminders start again by themselves." />
      ) : next ? (
        <Headline label={`Next reminder ${timeUntil(next.at, now)}`} time={when(next.at, now)} text={next.text} />
      ) : (
        <Headline label="No reminders" time="Quiet" text={data.notes.length ? 'Turn a note on to start again.' : 'Write a note to start.'} />
      )}

      {!blocked && <DayLine notes={data.notes} answers={data.answers} upcoming={plan} now={now} />}

      {data.notes.length > 0 && (
        <View style={{ gap: 12 }}>
          <Heading>Notes</Heading>
          <Group>{data.notes.map((n) => <NoteRow key={n.id} note={n} />)}</Group>
          {last && !blocked && <Txt size={14} tone="mid">Reminders are set until {when(last.at, now)}.</Txt>}
        </View>
      )}

      {deleted && (
        <Group>
          <View style={styles.undo}>
            <Txt weight={500} style={styles.fill}>Note deleted</Txt>
            <Button kind="plain" label="Undo" onPress={() => attempt(undoDelete)} />
          </View>
        </Group>
      )}
      <HushSheet visible={sheet} now={now} onClose={() => setSheet(false)} />
    </Screen>
  );
}

function Headline({ label, time, text }: { label: string; time: string; text: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt tone="mid">{label}</Txt>
      <Txt size={time.length > 5 ? 52 : 76} weight={500} numberOfLines={1} adjustsFontSizeToFit style={styles.time}>{time}</Txt>
      <Txt size={18} weight={500}>{text}</Txt>
    </View>
  );
}

function Notice({ title, text, action, onPress }: { title: string; text: string; action?: string; onPress?: () => void }) {
  const c = useColors();
  return (
    <View style={[styles.notice, { borderColor: c.ink }]}>
      <TriangleAlert size={26} color={c.ink} strokeWidth={1.8} />
      <Txt size={27} weight={600} accessibilityRole="header">{title}</Txt>
      <Txt tone="mid">{text}</Txt>
      {action && onPress && <Button label={action} onPress={onPress} />}
    </View>
  );
}

function NoteRow({ note }: { note: Note }) {
  return (
    <View style={styles.note}>
      <Pressable accessibilityRole="button" accessibilityHint="Edits this note" style={styles.fill} onPress={() => router.push({ pathname: '/note', params: { id: note.id } })}>
        <Txt weight={500} tone={note.active ? 'ink' : 'mid'}>{note.text}</Txt>
        <Txt size={14} tone="mid" style={{ paddingTop: 3 }}>{rhythm(note)}</Txt>
      </Pressable>
      <Toggle label={note.text} value={note.active} onChange={(v) => attempt(() => setActive(note.id, v))} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -12 },
  time: { letterSpacing: -3, fontVariant: ['tabular-nums'] },
  note: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  notice: { borderWidth: 2, borderRadius: 20, padding: 20, gap: 12 },
  undo: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16 },
});
