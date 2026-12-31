import { View } from 'react-native';
import { clock, sameDay } from '../lib/format';
import { dayRange, type Reminder } from '../lib/schedule';
import { useColors } from '../lib/theme';
import type { Answer, AnswerKind, Note } from '../lib/types';
import { Txt } from './ui';

export function AnswerMark({ kind, size = 14 }: { kind: AnswerKind; size?: number }) {
  const c = useColors();
  return (
    <View
      accessible accessibilityLabel={kind === 'drifted' ? 'Drifted' : 'On track'}
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: c.ink, backgroundColor: kind === 'drifted' ? c.bg : c.ink }}
    />
  );
}

interface Props { notes: Note[]; answers: Answer[]; upcoming: Reminder[]; now: number }

/** Today as a line: answers so far, now, and what is still to come. */
export function DayLine({ notes, answers, upcoming, now }: Props) {
  const c = useColors();
  const today = new Date(now);
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const minute = (at: number) => { const d = new Date(at); return d.getHours() * 60 + d.getMinutes(); };
  const ranges = notes.flatMap((n) => { const range = n.active && dayRange(n, today); return range ? [range] : []; });
  const mine = answers.filter((a) => sameDay(Date.parse(a.answeredAt), now));
  const next = upcoming.filter((r) => sameDay(r.at, now));
  if (ranges.length === 0 && mine.length === 0 && next.length === 0) return null;

  const points = [minute(now), ...mine.map((a) => minute(Date.parse(a.answeredAt))), ...next.map((r) => minute(r.at))];
  const start = Math.min(...points, ...ranges.map((r) => r[0]));
  const end = Math.max(start + 60, ...points, ...ranges.map((r) => r[1]));
  const x = (m: number) => `${(((m - start) / (end - start)) * 100).toFixed(2)}%` as const;
  const nowShare = (minute(now) - start) / (end - start);
  const label = (m: number) => (m === 1440 ? '24:00' : clock(new Date(midnight).setHours(0, m)));
  const count = (kind: AnswerKind) => mine.filter((a) => a.kind === kind).length;

  return (
    <View style={{ gap: 4 }}>
      <View style={{ height: 38, justifyContent: 'center' }} accessible accessibilityLabel={`Today: ${count('on_track')} on track, ${count('drifted')} drifted, ${next.length} reminders to come`}>
        <View style={{ height: 2, backgroundColor: c.line }} />
        <View style={{ position: 'absolute', left: 0, height: 2, width: x(minute(now)), backgroundColor: c.edge }} />
        {next.map((r) => (
          <View key={r.id} style={{ position: 'absolute', left: x(minute(r.at)), marginLeft: -2.5, width: 5, height: 5, borderRadius: 3, backgroundColor: c.edge }} />
        ))}
        {mine.map((a) => (
          <View key={a.id} style={{ position: 'absolute', left: x(minute(Date.parse(a.answeredAt))), marginLeft: -7 }}><AnswerMark kind={a.kind} /></View>
        ))}
        <View style={{ position: 'absolute', left: x(minute(now)), marginLeft: -1, width: 2, height: 34, borderRadius: 1, backgroundColor: c.ink }} />
      </View>
      <View style={{ height: 20 }}>
        {nowShare > 0.27 && <Txt size={13} tone="mid" style={{ position: 'absolute', left: 0 }}>{label(start)}</Txt>}
        {nowShare < 0.73 && <Txt size={13} tone="mid" style={{ position: 'absolute', right: 0 }}>{label(end)}</Txt>}
        <Txt size={13} weight={600} numberOfLines={1} style={[{ position: 'absolute', width: 90 }, nowShare < 0.13 ? { left: 0 } : nowShare > 0.87 ? { right: 0, textAlign: 'right' } : { left: x(minute(now)), marginLeft: -45, textAlign: 'center' }]}>
          Now {clock(now)}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4, paddingTop: 4 }}>
        {(['on_track', 'drifted'] as const).map((kind) => (
          <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <AnswerMark kind={kind} size={12} />
            <Txt size={14} tone="mid">{count(kind)} {kind === 'drifted' ? 'drifted' : 'on track'}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}
