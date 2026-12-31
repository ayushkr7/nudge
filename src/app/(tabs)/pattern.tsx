import { router } from 'expo-router';
import { SlidersHorizontal, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { AnswerMark } from '../../components/DayLine';
import { Button, Group, Heading, IconButton, Screen, Txt } from '../../components/ui';
import { removeAnswer } from '../../lib/actions';
import { clock, dayLong, dayName, days, interval, longDate, sameDay, WEEK } from '../../lib/format';
import { analyse, ANSWERS_NEEDED, suggestNote, type Pattern as PatternData, type Peak } from '../../lib/pattern';
import { attempt } from '../../lib/report';
import { useStore } from '../../lib/store';
import { useColors } from '../../lib/theme';
import type { Answer } from '../../lib/types';
import { useNow } from '../../lib/useNow';

const hour = (h: number) => `${String(h % 24).padStart(2, '0')}:00`;
const PAGE = 20;

export default function Pattern() {
  const { notes, answers } = useStore((s) => s.data);
  const now = useNow();
  const [shown, setShown] = useState(PAGE);
  const pattern = useMemo(() => analyse(answers, now), [answers, now]);
  const { total, peak } = pattern;
  const suggestion = peak && suggestNote(peak, notes, answers);
  const enough = total >= ANSWERS_NEEDED;

  return (
    <Screen insideTabs>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -12 }}>
        <Txt weight={500} tone="mid">Last 28 days</Txt>
        <IconButton icon={SlidersHorizontal} label="Settings" onPress={() => router.push('/settings')} />
      </View>

      {enough ? (
        <>
          <View style={{ gap: 8 }}>
            <Txt size={34} weight={600} accessibilityRole="header">
              {peak ? `You drift most from ${hour(peak.startHour)} to ${hour(peak.endHour)}.` : 'No hours stand out yet.'}
            </Txt>
            <Txt tone="mid">
              {peak ? `${peak.drifted} of ${peak.total} answers in those hours were Drifted.` : `Based on ${total} answers.`}
            </Txt>
          </View>
          <Grid pattern={pattern} peak={peak} />
          {suggestion && (
            <Group>
              <View style={{ padding: 18, gap: 14 }}>
                <View style={{ gap: 4 }}>
                  <Txt size={17} weight={600}>Remind me more often at these hours</Txt>
                  <Txt size={15} tone="mid">Adds a note every {interval(suggestion.intervalMinutes)}, {suggestion.startTime} to {suggestion.endTime}, {days(suggestion.days)}.</Txt>
                </View>
                <Button label="Review the new note" onPress={() => router.push({ pathname: '/note', params: { suggestion: JSON.stringify(suggestion) } })} />
              </View>
            </Group>
          )}
        </>
      ) : (
        <Progress total={total} />
      )}

      {answers.length > 0 && <Answers answers={answers} now={now} shown={shown} onMore={() => setShown(shown + PAGE)} />}
    </Screen>
  );
}

function Progress({ total }: { total: number }) {
  const c = useColors();
  const missing = ANSWERS_NEEDED - total;
  return (
    <View style={{ flexGrow: 1, justifyContent: 'center', gap: 18, paddingVertical: 24 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Txt size={72} weight={500}>{total}</Txt>
        <Txt size={26} tone="mid">of {ANSWERS_NEEDED} answers</Txt>
      </View>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: c.soft }}>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: c.ink, width: `${(total / ANSWERS_NEEDED) * 100}%` }} />
      </View>
      <Txt size={28} weight={600} accessibilityRole="header">Your pattern needs {missing} more {missing === 1 ? 'answer' : 'answers'}</Txt>
      <Txt tone="mid">Tap On track or Drifted when a reminder arrives. After {ANSWERS_NEEDED} answers, this page shows the hours when you tend to lose focus.</Txt>
    </View>
  );
}

function Grid({ pattern, peak }: { pattern: PatternData; peak?: Peak }) {
  const c = useColors();
  const rows = WEEK.filter((d) => pattern.cells[d].some((cell) => cell.total > 0));
  const used = Array.from({ length: 24 }, (_, h) => h).filter((h) => rows.some((d) => pattern.cells[d][h].total > 0));
  const first = used[0];
  const columns = Array.from({ length: used[used.length - 1] - first + 1 }, (_, i) => first + i);
  const every = columns.length > 12 ? 3 : 1;
  const inPeak = (h: number) => !!peak && h >= peak.startHour && h < peak.endHour;
  const gap = columns.length > 12 ? 2 : 4;

  return (
    <View style={{ gap: 4 }}>
      {rows.map((d) => (
        <View key={d} style={{ flexDirection: 'row', alignItems: 'center', gap }}>
          <Txt size={13} tone="mid" maxFontSizeMultiplier={1.2} style={{ width: 34 }}>{dayName(d)}</Txt>
          {columns.map((h) => {
            const { total, drifted } = pattern.cells[d][h];
            const level = Math.min(4, Math.floor((drifted / total) * 5));
            return (
              <View
                key={h} accessible accessibilityLabel={`${dayLong(d)} ${hour(h)}: ${total ? `${drifted} of ${total} drifted` : 'no answers'}`}
                style={{ flex: 1, height: 38, borderRadius: 7, ...(total ? { backgroundColor: c.heat[level] } : { borderWidth: 1, borderColor: c.line }) }}
              />
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap }}>
        <View style={{ width: 34 }} />
        {columns.map((h, i) => (
          <View key={h} style={{ flex: 1, alignItems: 'center' }}>
            {i % every === 0 && <Txt size={13} maxFontSizeMultiplier={1.1} weight={inPeak(h) ? 600 : 400} tone={inPeak(h) ? 'ink' : 'mid'} numberOfLines={1} style={{ minWidth: 24, textAlign: 'center' }}>{h}</Txt>}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingTop: 8 }}>
        <Txt size={13} tone="mid">Rarely drifted</Txt>
        {c.heat.map((color) => <View key={color} style={{ width: 18, height: 14, borderRadius: 4, backgroundColor: color }} />)}
        <Txt size={13} tone="mid">Mostly drifted</Txt>
      </View>
    </View>
  );
}

function Answers({ answers, now, shown, onMore }: { answers: Answer[]; now: number; shown: number; onMore: () => void }) {
  const recent = [...answers].sort((a, b) => Date.parse(b.answeredAt) - Date.parse(a.answeredAt)).slice(0, shown);
  const groups: { at: number; items: Answer[] }[] = [];
  for (const a of recent) {
    const at = Date.parse(a.answeredAt);
    const group = groups[groups.length - 1];
    if (group && sameDay(group.at, at)) group.items.push(a);
    else groups.push({ at, items: [a] });
  }
  return (
    <View style={{ gap: 16 }}>
      <Heading>Your answers</Heading>
      {groups.map((g) => (
        <View key={g.at} style={{ gap: 8 }}>
          <Txt size={14} weight={500} tone="mid">{sameDay(g.at, now) ? 'Today' : longDate(g.at)}</Txt>
          <Group>
            {g.items.map((a) => (
              <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingLeft: 16, paddingRight: 4, paddingVertical: 6 }}>
                <AnswerMark kind={a.kind} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt size={15.5} weight={500}>{a.kind === 'drifted' ? 'Drifted' : 'On track'}</Txt>
                  <Txt size={14} tone="mid" numberOfLines={1}>{a.text}</Txt>
                </View>
                <Txt size={14.5} tone="mid">{clock(Date.parse(a.answeredAt))}</Txt>
                <IconButton icon={X} label="Delete this answer" onPress={() => attempt(() => removeAnswer(a.id))} />
              </View>
            ))}
          </Group>
        </View>
      ))}
      {answers.length > shown && <Button kind="plain" label="Show earlier answers" onPress={onMore} />}
    </View>
  );
}
