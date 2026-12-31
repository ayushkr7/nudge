import type { FollowUp, Note } from './types';

const MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;
/** Far enough ahead to always hold the next monthly reminder */
export const HORIZON_DAYS = 62;
export const FOLLOW_UP_MINUTES = 10;
export const MAX_FOLLOW_UPS = 2;
export const REFILL_TEXT = 'Open Nudge to keep your reminders coming.';

export type ReminderKind = 'reminder' | 'follow_up';

export interface Reminder {
  id: string;
  noteId: string;
  kind: ReminderKind;
  text: string;
  body?: string;
  at: number;
  sound: boolean;
  /** 0 for a normal reminder, 1 or 2 for a follow-up */
  round: number;
}

/** How far "Vary the timing" may move a reminder, as a share of the interval */
const VARIATION = 0.15;
export const variationMinutes = (interval: number): number => Math.round(interval * VARIATION);

export const toMinutes = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** Length of the active window. Equal start and end means all day. */
export const windowMinutes = (note: Pick<Note, 'startTime' | 'endTime'>): number => {
  const length = toMinutes(note.endTime) - toMinutes(note.startTime);
  return length > 0 ? length : length + DAY_MINUTES;
};

/** Offsets in minutes from the window's start. A long interval still gives one reminder a day. */
export const slotOffsets = (note: Pick<Note, 'startTime' | 'endTime' | 'intervalMinutes'>): number[] => {
  const length = windowMinutes(note);
  const count = Math.floor(length / note.intervalMinutes);
  return count === 0 ? [0] : Array.from({ length: count }, (_, i) => (i + 1) * note.intervalMinutes);
};

/** Stable number from 0 up to 1, so rebuilding the schedule never moves a reminder. */
const stableRandom = (key: string): number => {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
};

/** Counts active days since a fixed Sunday, so wordings rotate without a repeat across days off. */
const activeDayNumber = (date: Date, days: number[]): number => {
  const dayIndex = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000) + 4;
  const sorted = [...days].sort((a, b) => a - b);
  return Math.floor(dayIndex / 7) * sorted.length + sorted.indexOf(date.getDay());
};

const atMinute = (day: Date, minutes: number): number =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes).getTime();

interface Draft extends Reminder {
  windowEnd: number;
  /** A time the user chose exactly, which is never moved */
  pinned: boolean;
}

const dayOffset = (day: Date, offset: number): Date =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate() + offset);

const windowOf = (note: Pick<Note, 'startTime' | 'endTime'>, day: Date): [number, number] => {
  const start = toMinutes(note.startTime);
  return [atMinute(day, start), atMinute(day, start + windowMinutes(note))];
};

/** The day whose window holds the chosen first reminder, or else its calendar day. */
const firstDayOf = (note: Note, firstAt: number): Date => {
  const day = dayOffset(new Date(firstAt), 0);
  const before = dayOffset(day, -1);
  const holds = (d: Date) => {
    const [start, end] = windowOf(note, d);
    return note.days.includes(d.getDay()) && firstAt >= start && firstAt <= end;
  };
  return !holds(day) && holds(before) ? before : day;
};

const intervalDrafts = (note: Note, day: Date): Draft[] => {
  const usual = slotOffsets(note);
  const [windowStart, windowEnd] = windowOf(note, day);
  const isActiveDay = note.days.includes(day.getDay());
  const firstAt = note.firstAt ? Date.parse(note.firstAt) : undefined;
  let bases = isActiveDay ? usual.map((offset) => atMinute(day, toMinutes(note.startTime) + offset)) : [];

  if (firstAt !== undefined) {
    if (day.getTime() === firstDayOf(note, firstAt).getTime()) {
      bases = [firstAt];
      const step = note.intervalMinutes * MINUTE;
      if (isActiveDay) {
        for (let at = firstAt + step; at <= windowEnd; at += step) if (at >= windowStart) bases.push(at);
      }
    } else {
      bases = bases.filter((at) => at > firstAt);
    }
  }

  const wordings = [note.text, ...note.otherWordings];
  // Counted back from the day's end, so a day with fewer reminders still rotates into the next one.
  const next = (activeDayNumber(day, note.days) + 1) * usual.length;
  return bases.map((base, i) => {
    const pinned = base === firstAt;
    const spread = note.varyTiming && !pinned ? note.intervalMinutes * VARIATION * MINUTE : 0;
    const shift = (stableRandom(`${note.id}:${base}`) * 2 - 1) * spread;
    const moved = Math.round((base + shift) / MINUTE) * MINUTE;
    return {
      id: `${note.id}:${base}`,
      noteId: note.id,
      kind: 'reminder',
      text: wordingAt(wordings, next - bases.length + i),
      at: pinned ? base : Math.min(windowEnd, Math.max(windowStart, moved)),
      sound: note.sound,
      round: 0,
      windowEnd,
      pinned,
    };
  });
};

const wordingAt = (wordings: string[], n: number): string =>
  wordings[((n % wordings.length) + wordings.length) % wordings.length];

const daysInMonth = (day: Date): number => new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** Counts the days a set-time note has come on, or undefined when it does not come that day. */
const setDayNumber = (note: Note, day: Date): number | undefined => {
  if (note.repeat === 'monthly') {
    const date = Math.min(note.monthDay, daysInMonth(day));
    return day.getDate() === date ? day.getFullYear() * 12 + day.getMonth() : undefined;
  }
  const days = note.repeat === 'daily' ? EVERY_DAY : note.days;
  return days.includes(day.getDay()) ? activeDayNumber(day, days) : undefined;
};

const setTimeDrafts = (note: Note, day: Date): Draft[] => {
  const dayNumber = setDayNumber(note, day);
  if (dayNumber === undefined) return [];
  const times = [...new Set(note.times)].sort();
  const wordings = [note.text, ...note.otherWordings];
  return times.map((time, i) => {
    const at = atMinute(day, toMinutes(time));
    return {
      id: `${note.id}:${at}`, noteId: note.id, kind: 'reminder', text: wordingAt(wordings, dayNumber * times.length + i),
      at, sound: note.sound, round: 0, windowEnd: at, pinned: true,
    };
  });
};

const draftsForDay = (note: Note, day: Date): Draft[] =>
  note.repeat === 'interval' ? intervalDrafts(note, day) : setTimeDrafts(note, day);

/** The part of a day a note covers, in minutes from midnight. */
export const dayRange = (note: Note, day: Date): [number, number] | undefined => {
  if (note.repeat === 'interval') {
    if (!note.days.includes(day.getDay())) return undefined;
    const start = toMinutes(note.startTime);
    return [start, Math.min(DAY_MINUTES, start + windowMinutes(note))];
  }
  if (setDayNumber(note, day) === undefined) return undefined;
  const minutes = note.times.map(toMinutes);
  return [Math.min(...minutes), Math.max(...minutes)];
};

/** Keeps reminders apart: 3 minutes between notes, 5 within one note. Chosen times stay put. */
const spaceOut = (drafts: Draft[]): Draft[] => {
  const byTime = (a: Draft, b: Draft) => a.at - b.at || Number(b.pinned) - Number(a.pinned) || (a.id < b.id ? -1 : 1);
  const queue = [...drafts].sort(byTime);
  const lastOfNote = new Map<string, number>();
  const result: Draft[] = [];
  while (queue.length > 0) {
    const next = queue.shift()!;
    if (!next.pinned) {
      const previous = result[result.length - 1];
      const sameNote = lastOfNote.get(next.noteId);
      const pinnedSoon = queue.slice(0, 20).find((d) => d.pinned && d.at - next.at < 3 * MINUTE);
      let earliest = next.at;
      if (previous && next.at - previous.at < 3 * MINUTE) earliest = previous.at + 5 * MINUTE;
      if (sameNote !== undefined && next.at - sameNote < 5 * MINUTE) earliest = Math.max(earliest, sameNote + 5 * MINUTE);
      if (pinnedSoon) earliest = Math.max(earliest, pinnedSoon.at + 5 * MINUTE);
      if (earliest > next.at) {
        if (earliest > next.windowEnd) continue;
        const moved = { ...next, at: earliest };
        const index = queue.findIndex((d) => byTime(moved, d) < 0);
        queue.splice(index === -1 ? queue.length : index, 0, moved);
        continue;
      }
    }
    result.push(next);
    lastOfNote.set(next.noteId, next.at);
  }
  return result;
};

export interface PlanOptions {
  now: number;
  /** Most notifications the phone may hold at once */
  max: number;
  hushUntil?: number;
  followUps?: FollowUp[];
}

/** Everything that should be scheduled on the phone right now, soonest first. */
export const planReminders = (notes: Note[], options: PlanOptions): Reminder[] => {
  const { now, max, hushUntil = 0, followUps = [] } = options;
  const active = notes.filter((n) => n.active);
  const today = new Date(now);
  const drafts: Draft[] = [];
  // Start a day early: windows can cross midnight, and spacing must not change as time passes.
  const from = Math.max(now, hushUntil);
  let ahead = 0;
  for (let d = -1; d < HORIZON_DAYS; d++) {
    const day = dayOffset(today, d);
    // One extra day after the limit, because a window can run past midnight.
    const enough = ahead > max * 1.5;
    for (const note of active) {
      const made = draftsForDay(note, day);
      drafts.push(...made);
      ahead += made.filter((r) => r.at > from).length;
    }
    if (enough) break;
  }

  const checks: Reminder[] = followUps.flatMap((f) => {
    const note = active.find((n) => n.id === f.noteId);
    if (!note || !isInsideWindow(note, f.at)) return [];
    return [{
      id: f.id, noteId: f.noteId, kind: 'follow_up' as const, text: 'Still on it?', body: note.wayBack,
      at: f.at, sound: note.sound, round: f.round,
    }];
  });

  const planned = [
    ...spaceOut(drafts)
      .filter((d) => !checks.some((c) => Math.abs(c.at - d.at) < 5 * MINUTE))
      .map(({ windowEnd: _, pinned: _pinned, ...reminder }) => reminder),
    ...checks,
  ]
    .filter((r) => r.at > now && r.at >= hushUntil)
    .sort((a, b) => a.at - b.at)
    .slice(0, max);

  // The schedule always runs out eventually, so its last reminder also asks for a refill.
  if (planned.length > 1) planned[planned.length - 1] = { ...planned[planned.length - 1], body: REFILL_TEXT };
  return planned;
};

/** Whether a follow-up may come at this moment. Only notes with active hours have limits. */
export const isInsideWindow = (note: Note, at: number): boolean => {
  if (note.repeat !== 'interval') return true;
  const sinceFirst = note.firstAt ? at - Date.parse(note.firstAt) : -1;
  if (sinceFirst >= 0 && sinceFirst <= 30 * MINUTE) return true;
  return [0, -1].some((d) => {
    const day = dayOffset(new Date(at), d);
    const [start, end] = windowOf(note, day);
    return note.days.includes(day.getDay()) && at >= start && at <= end;
  });
};

/** The next moment this time of day comes round. */
export const nextTime = (time: string, now: number): number => {
  const today = atMinute(new Date(now), toMinutes(time));
  return today > now ? today : atMinute(dayOffset(new Date(now), 1), toMinutes(time));
};

/** The follow-up after "I'm on it", or undefined when none should come. */
export const nextFollowUp = (note: Note, round: number, now: number): FollowUp | undefined => {
  const at = now + FOLLOW_UP_MINUTES * MINUTE;
  if (round >= MAX_FOLLOW_UPS || !note.active || !isInsideWindow(note, at)) return undefined;
  return { id: `follow:${note.id}:${at}`, noteId: note.id, at, round: round + 1 };
};

/** 06:00 the next day */
export const tomorrowMorning = (now: number): number => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 6).getTime();
};
