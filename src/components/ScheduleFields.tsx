import { ChevronDown, Clock, Plus, X } from 'lucide-react-native';
import { useRef } from 'react';
import { View } from 'react-native';
import { clock, dayLong, dayName, interval, ordinal, sameDay, WEEK, when } from '../lib/format';
import { pickTime } from '../lib/pickTime';
import { nextTime, toMinutes, variationMinutes } from '../lib/schedule';
import { useColors } from '../lib/theme';
import { MAX_TIMES, type NoteInput, type Repeat } from '../lib/types';
import { Button, Chip, Group, IconButton, Input, Labelled, Row, Toggle, Txt } from './ui';

export const PRESETS = [15, 30, 45, 60, 90, 120, 180, 240];
const REPEATS: { value: Repeat; label: string }[] = [
  { value: 'interval', label: 'Through the day' }, { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' },
];

interface Props {
  note: NoteInput;
  set: (patch: Partial<NoteInput>) => void;
  /** Text in the custom interval field, or undefined when a preset is chosen */
  custom: string | undefined;
  setCustom: (value: string | undefined) => void;
  monthDay: string;
  setMonthDay: (value: string) => void;
  minutes: number;
  intervalOk: boolean;
}

export function ScheduleFields(p: Props) {
  const { note, set } = p;
  // Weekly and "through the day" want different days, so each keeps its own.
  const days = useRef<Partial<Record<Repeat, number[]>>>({});
  const choose = (repeat: Repeat) => {
    if (repeat === note.repeat) return;
    days.current[note.repeat] = note.days;
    const usual = repeat === 'weekly' ? [new Date().getDay()] : [1, 2, 3, 4, 5];
    set({ repeat, days: days.current[repeat] ?? usual });
  };
  return (
    <>
      <Labelled label="Comes back">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {REPEATS.map((r) => (
            <View key={r.value} style={{ flexBasis: '45%', flexGrow: 1 }}>
              <Chip label={r.label} selected={note.repeat === r.value} onPress={() => choose(r.value)} />
            </View>
          ))}
        </View>
      </Labelled>
      {note.repeat === 'interval' && <IntervalFields {...p} />}
      {note.repeat === 'weekly' && <Days value={note.days} onChange={(d) => set({ days: d })} />}
      {note.repeat === 'monthly' && (
        <Labelled label="Day of the month">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Input keyboardType="number-pad" maxLength={2} value={p.monthDay} onChangeText={(v) => p.setMonthDay(v.replace(/\D/g, ''))} accessibilityLabel="Day of the month" style={{ width: 80 }} />
            <Txt size={14} tone="mid" style={{ flex: 1 }}>
              {Number(p.monthDay) > 28 && Number(p.monthDay) <= 31 ? `Months without a ${ordinal(Number(p.monthDay))} use their last day.` : ''}
            </Txt>
          </View>
        </Labelled>
      )}
      {note.repeat !== 'interval' && <Times value={note.times} onChange={(times) => set({ times })} />}
    </>
  );
}

function IntervalFields({ note, set, custom, setCustom, minutes, intervalOk }: Props) {
  const overnight = toMinutes(note.endTime) < toMinutes(note.startTime);
  return (
    <>
      <Labelled label="Every">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PRESETS.map((m) => (
            <Chip key={m} label={interval(m)} selected={custom === undefined && note.intervalMinutes === m} onPress={() => { setCustom(undefined); set({ intervalMinutes: m }); }} />
          ))}
          <Chip label="Custom" selected={custom !== undefined} onPress={() => setCustom(custom ?? String(note.intervalMinutes))} />
        </View>
        {custom !== undefined && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Input keyboardType="number-pad" maxLength={4} value={custom} onChangeText={(v) => setCustom(v.replace(/\D/g, ''))} accessibilityLabel="Minutes between reminders" style={{ width: 96 }} />
            <Txt tone="mid">minutes</Txt>
          </View>
        )}
      </Labelled>
      <Days value={note.days} onChange={(d) => set({ days: d })} />
      <Group>
        <Row title="From" onPress={() => pickTime(note.startTime, (startTime) => set({ startTime }))} right={<TimeValue value={note.startTime} />} />
        <Row title="Until" detail={overnight ? 'The next day' : note.endTime === note.startTime ? 'All day' : undefined} onPress={() => pickTime(note.endTime, (endTime) => set({ endTime }))} right={<TimeValue value={note.endTime} />} />
        <Row
          title="Vary the timing"
          detail={!intervalOk ? undefined : note.varyTiming ? `Up to ${variationMinutes(minutes)} min early or late` : `Off: exactly every ${interval(minutes)}`}
          right={<Toggle label="Vary the timing" value={note.varyTiming} onChange={(varyTiming) => set({ varyTiming })} />}
        />
      </Group>
    </>
  );
}

function Days({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <Labelled label="On">
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {WEEK.map((d) => {
          const on = value.includes(d);
          return <Chip key={d} grow label={dayName(d)[0]} accessibilityLabel={dayLong(d)} selected={on} onPress={() => onChange(on ? value.filter((x) => x !== d) : [...value, d])} />;
        })}
      </View>
    </Labelled>
  );
}

function Times({ value, onChange }: { value: string[]; onChange: (times: string[]) => void }) {
  const c = useColors();
  const save = (times: string[]) => onChange([...new Set(times)].sort());
  return (
    <Labelled label={value.length > 1 ? 'At these times' : 'At'}>
      <Group>
        {value.map((time) => (
          <View key={time} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Row title={time} onPress={() => pickTime(time, (t) => save(value.map((x) => (x === time ? t : x))))} right={<Clock size={18} color={c.mid} strokeWidth={1.8} />} />
            </View>
            {value.length > 1 && <IconButton icon={X} label={`Remove ${time}`} onPress={() => onChange(value.filter((x) => x !== time))} />}
          </View>
        ))}
      </Group>
      {value.length < MAX_TIMES && <Button kind="secondary" icon={Plus} label="Add a time" onPress={() => pickTime('12:00', (t) => save([...value, t]))} />}
    </Labelled>
  );
}

interface FirstProps {
  note: NoteInput;
  set: (patch: Partial<NoteInput>) => void;
  /** When the next reminder would come */
  next: number | undefined;
  now: number;
  isNew: boolean;
}

/** The first reminder after saving. Tapping it chooses another time. */
export function FirstReminder({ note, set, next, now, isNew }: FirstProps) {
  const chosen = note.firstAt && Date.parse(note.firstAt) > now ? Date.parse(note.firstAt) : undefined;
  const shown = chosen ?? next;
  const choose = () => pickTime(clock(shown ?? now), (t) => set({ firstAt: new Date(nextTime(t, Date.now())).toISOString() }));
  return (
    <Group>
      <Row
        title={isNew ? 'First reminder' : 'Next reminder'}
        detail={chosen ? `${sameDay(chosen, now) ? 'Today' : 'Tomorrow'}, then every ${interval(note.intervalMinutes)}` : 'Tap to choose another time'}
        onPress={choose}
        right={<TimeValue value={shown ? when(shown, now) : 'Choose'} />}
      />
      {chosen && <Button kind="plain" label="Use the usual time" onPress={() => set({ firstAt: undefined })} />}
    </Group>
  );
}

function TimeValue({ value }: { value: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Txt size={17} weight={500}>{value}</Txt>
      <Clock size={18} color={c.mid} strokeWidth={1.8} />
    </View>
  );
}

export function ScheduleSummary({ title, detail, onPress }: { title: string; detail: string; onPress: () => void }) {
  const c = useColors();
  return <Group><Row title={title} detail={detail} onPress={onPress} right={<ChevronDown size={20} color={c.mid} />} /></Group>;
}
