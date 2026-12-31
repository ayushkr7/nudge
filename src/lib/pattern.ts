import { defaultNote, MIN_INTERVAL, type Answer, type Note, type NoteInput } from './types';

export const PATTERN_DAYS = 28;
export const ANSWERS_NEEDED = 20;
const PEAK_ANSWERS = 5;

export interface Cell {
  total: number;
  drifted: number;
}

export interface Peak extends Cell {
  startHour: number;
  endHour: number;
}

export interface Pattern {
  total: number;
  /** cells[day][hour], day 0 = Sunday */
  cells: Cell[][];
  peak?: Peak;
}

export const analyse = (answers: Answer[], now: number): Pattern => {
  const since = now - PATTERN_DAYS * 86_400_000;
  const recent = answers.filter((a) => Date.parse(a.answeredAt) >= since);
  const cells: Cell[][] = Array.from({ length: 7 }, () =>
    Array.from({ length: 24 }, () => ({ total: 0, drifted: 0 })),
  );
  for (const a of recent) {
    const cell = cells[a.localDay][a.localHour];
    cell.total++;
    if (a.kind === 'drifted') cell.drifted++;
  }
  return { total: recent.length, cells, peak: recent.length >= ANSWERS_NEEDED ? findPeak(cells) : undefined };
};

/** The two-hour stretch with the highest share of drifting, if it stands out from the rest. */
const findPeak = (cells: Cell[][]): Peak | undefined => {
  const hours = Array.from({ length: 24 }, (_, h) => ({
    total: cells.reduce((sum, day) => sum + day[h].total, 0),
    drifted: cells.reduce((sum, day) => sum + day[h].drifted, 0),
  }));
  const all = hours.reduce((s, h) => ({ total: s.total + h.total, drifted: s.drifted + h.drifted }));
  const share = (c: Cell) => (c.total === 0 ? 0 : c.drifted / c.total);
  let best: Peak | undefined;
  for (let h = 0; h < 23; h++) {
    // Both hours need answers, or the sentence would name an hour we know nothing about.
    if (hours[h].total === 0 || hours[h + 1].total === 0) continue;
    const pair = { total: hours[h].total + hours[h + 1].total, drifted: hours[h].drifted + hours[h + 1].drifted };
    if (pair.total < PEAK_ANSWERS || share(pair) <= share(all)) continue;
    if (!best || share(pair) > share(best) || (share(pair) === share(best) && pair.total > best.total)) {
      best = { ...pair, startHour: h, endHour: h + 2 };
    }
  }
  return best;
};

const clock = (hour: number) => `${String(hour % 24).padStart(2, '0')}:00`;

/** A closer-spaced copy of the most answered note, limited to the peak hours. */
export const suggestNote = (peak: Peak, notes: Note[], answers: Answer[]): NoteInput | undefined => {
  const startTime = clock(peak.startHour);
  const endTime = clock(peak.endHour);
  if (notes.some((n) => n.active && n.repeat === 'interval' && n.startTime === startTime && n.endTime === endTime)) return undefined;
  const count = (n: Note) => answers.filter((a) => a.noteId === n.id).length;
  const source = [...notes].sort((a, b) => count(b) - count(a))[0];
  if (!source) return undefined;
  const { id: _id, createdAt: _c, updatedAt: _u, firstAt: _f, ...rest } = source;
  const fromInterval = source.repeat === 'interval';
  return {
    ...rest,
    repeat: 'interval',
    days: fromInterval ? rest.days : defaultNote().days,
    startTime,
    endTime,
    active: true,
    intervalMinutes: Math.min(120, Math.max(MIN_INTERVAL, fromInterval ? Math.floor(source.intervalMinutes / 2) : 30)),
  };
};
