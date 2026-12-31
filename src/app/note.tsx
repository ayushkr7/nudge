import { router, useLocalSearchParams } from 'expo-router';
import { Plus, Trash2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, View } from 'react-native';
import { FirstReminder, PRESETS, ScheduleFields, ScheduleSummary } from '../components/ScheduleFields';
import { Button, Group, IconButton, Input, Labelled, Row, Screen, Toggle, TopBar, Txt } from '../components/ui';
import { deleteNote, saveNote } from '../lib/actions';
import { interval, rhythm, when } from '../lib/format';
import { askPermission, planFor, useDelivery } from '../lib/notifications';
import { attempt } from '../lib/report';
import { planReminders } from '../lib/schedule';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';
import { defaultNote, MAX_INTERVAL, MAX_OTHER_WORDINGS, MIN_INTERVAL, TEXT_LIMIT, type Note, type NoteInput } from '../lib/types';
import { useNow } from '../lib/useNow';

const DRAFT = 'draft';

const startingValues = (existing: Note | undefined, suggestion: string | undefined, first: boolean): NoteInput => {
  if (existing) {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = existing;
    return input;
  }
  if (suggestion) return JSON.parse(suggestion) as NoteInput;
  return { ...defaultNote(), text: first ? 'Is this what you meant to be doing?' : '' };
};

export default function NoteEditor() {
  const { id, first, suggestion } = useLocalSearchParams<{ id?: string; first?: string; suggestion?: string }>();
  const c = useColors();
  const now = useNow();
  const data = useStore((s) => s.data);
  const existing = data.notes.find((n) => n.id === id);
  const [initial] = useState(() => startingValues(existing, suggestion, first === '1'));
  const [note, setNote] = useState(initial);
  const [open, setOpen] = useState(first !== '1');
  const [custom, setCustom] = useState(PRESETS.includes(initial.intervalMinutes) ? undefined : String(initial.intervalMinutes));
  const [monthDay, setMonthDay] = useState(String(initial.monthDay));
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<NoteInput>) => setNote((n) => ({ ...n, ...patch }));
  const minutes = custom === undefined ? note.intervalMinutes : Number(custom);
  const intervalOk = Number.isInteger(minutes) && minutes >= MIN_INTERVAL && minutes <= MAX_INTERVAL;
  const dayOk = Number(monthDay) >= 1 && Number(monthDay) <= 31;
  const problem = !note.text.trim() ? 'Write a note to save it.'
    : note.repeat === 'interval' && !intervalOk ? `Choose between ${MIN_INTERVAL} minutes and 24 hours (${MAX_INTERVAL} minutes).`
    : (note.repeat === 'interval' || note.repeat === 'weekly') && note.days.length === 0 ? 'Choose at least one day.'
    : note.repeat === 'monthly' && !dayOk ? 'Choose a day from 1 to 31.' : undefined;

  const cleaned = useMemo((): NoteInput => ({
    ...note,
    text: note.text.trim(),
    wayBack: note.wayBack?.trim() || undefined,
    otherWordings: note.otherWordings.map((w) => w.trim()).filter(Boolean),
    // A field that is hidden may hold something unusable, so it falls back to the last good value.
    intervalMinutes: intervalOk ? minutes : note.intervalMinutes,
    monthDay: dayOk ? Number(monthDay) : note.monthDay,
    days: note.days.length > 0 ? note.days : [1, 2, 3, 4, 5],
    firstAt: note.repeat === 'interval' ? note.firstAt : undefined,
  }), [note, minutes, intervalOk, monthDay, dayOk]);

  const preview = useMemo(() => {
    if (problem) return undefined;
    const stamp = new Date(now).toISOString();
    const draft: Note = { ...cleaned, active: true, id: existing?.id ?? DRAFT, createdAt: stamp, updatedAt: stamp };
    const everything = planFor({ ...data, notes: [...data.notes.filter((n) => n.id !== draft.id), draft] }, now);
    return {
      next: planReminders([draft], { now, max: 4 }).slice(0, 3),
      short: everything.length > 1 && everything[everything.length - 1].at - now < 2 * 86_400_000,
    };
  }, [problem, cleaned, data, now, existing?.id]);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const askToClose = () => {
    const unchanged = JSON.stringify(note) === JSON.stringify(initial) && (custom === undefined || custom === String(initial.intervalMinutes)) && monthDay === String(initial.monthDay);
    if (unchanged) return close();
    Alert.alert('Leave without saving?', 'Your changes will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: close },
    ]);
  };
  const save = () => {
    setSaving(true);
    attempt(async () => {
      try {
        await saveNote(existing || suggestion ? cleaned : { ...cleaned, active: true }, existing?.id);
        const { allowed, canAsk } = useDelivery.getState();
        if (!allowed && canAsk) await askPermission();
        close();
      } finally {
        setSaving(false);
      }
    });
  };
  const firstReminder = note.repeat === 'interval' && !problem && (
    <FirstReminder note={cleaned} set={set} next={preview?.next[0]?.at} now={now} isNew={!existing} />
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior="padding">
      <Screen
        gap={24}
        header={<TopBar title={existing ? 'Edit note' : 'New note'} icon={X} label="Close" onPress={askToClose} />}
        footer={<Button style={{ flex: 1 }} label={existing ? 'Save' : 'Start reminding me'} disabled={!!problem || saving} onPress={save} />}
      >
        <Labelled label="What should keep coming back?">
          <Input
            size={22} multiline maxLength={TEXT_LIMIT} value={note.text} onChangeText={(text) => set({ text })} accessibilityLabel="Note"
            placeholder="Is this what you meant to be doing?" autoFocus={!existing && !suggestion && first !== '1'} style={{ minHeight: 104, lineHeight: 30 }}
          />
        </Labelled>
        <Labelled label="Way back: your first small step when you drift">
          <Input
            multiline maxLength={TEXT_LIMIT} value={note.wayBack ?? ''} onChangeText={(wayBack) => set({ wayBack })} accessibilityLabel="Way back"
            placeholder="Open the editor and read the last function you wrote." style={{ minHeight: 76 }}
          />
        </Labelled>

        {!open ? (
          <>
            <ScheduleSummary title={`Every ${interval(minutes)}`} detail={rhythm(cleaned).split(', ').slice(1).join(', ')} onPress={() => setOpen(true)} />
            {firstReminder}
          </>
        ) : (
          <>
            <ScheduleFields note={note} set={set} custom={custom} setCustom={setCustom} monthDay={monthDay} setMonthDay={setMonthDay} minutes={minutes} intervalOk={intervalOk} />
            {firstReminder}
            <Labelled label="Say it in different ways (optional)">
              <Txt size={14} tone="mid">Reminders take turns showing these and your note, so you don’t stop noticing the same words.</Txt>
              {note.otherWordings.map((w, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Input style={{ flex: 1 }} maxLength={TEXT_LIMIT} value={w} accessibilityLabel={`Other wording ${i + 1}`} placeholder="Say it another way" onChangeText={(t) => set({ otherWordings: note.otherWordings.map((x, j) => (j === i ? t : x)) })} />
                  <IconButton icon={X} label="Remove this wording" onPress={() => set({ otherWordings: note.otherWordings.filter((_, j) => j !== i) })} />
                </View>
              ))}
              {note.otherWordings.length < MAX_OTHER_WORDINGS && (
                <Button kind="secondary" icon={Plus} label="Add a wording" onPress={() => set({ otherWordings: [...note.otherWordings, ''] })} />
              )}
            </Labelled>
            <Group>
              <Row title="Sound" right={<Toggle label="Sound" value={note.sound} onChange={(sound) => set({ sound })} />} />
            </Group>
          </>
        )}

        {problem ? (
          <Txt weight={500} accessibilityLiveRegion="polite">{problem}</Txt>
        ) : preview && (
          <Labelled label={preview.next.length > 1 ? `Next ${preview.next.length} reminders` : 'Next reminder'}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 4 }}>
              {preview.next.map((r) => <Txt key={r.id} size={20} weight={500}>{when(r.at, now)}</Txt>)}
            </View>
            {preview.short && <Txt size={14}>With this many reminders, the phone can hold less than 2 days at a time. Open Nudge daily to keep them coming.</Txt>}
          </Labelled>
        )}
        {existing && <Button kind="plain" icon={Trash2} label="Delete note" onPress={() => attempt(async () => { await deleteNote(existing); close(); })} />}
      </Screen>
    </KeyboardAvoidingView>
  );
}
