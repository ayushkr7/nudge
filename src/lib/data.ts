import {
  defaultNote, MAX_INTERVAL, MAX_OTHER_WORDINGS, MAX_TIMES, MIN_INTERVAL, TEXT_LIMIT,
  type Answer, type AppData, type FollowUp, type Note, type Settings,
} from './types';

export const ANSWER_DAYS = 180;
/** Android storage cannot read a single value over about 2 MB. */
const MAX_ANSWERS = 4000;

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= TEXT_LIMIT;
const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

const isNote = (v: unknown): v is Note =>
  isObject(v) && isId(v.id) && isText(v.text) && (v.wayBack === undefined || isText(v.wayBack)) &&
  Array.isArray(v.otherWordings) && v.otherWordings.length <= MAX_OTHER_WORDINGS && v.otherWordings.every(isText) &&
  (v.repeat === 'interval' || v.repeat === 'daily' || v.repeat === 'weekly' || v.repeat === 'monthly') &&
  Array.isArray(v.times) && v.times.length > 0 && v.times.length <= MAX_TIMES && v.times.every(isTime) &&
  isInt(v.monthDay, 1, 31) && (v.firstAt === undefined || isDate(v.firstAt)) &&
  isInt(v.intervalMinutes, MIN_INTERVAL, MAX_INTERVAL) &&
  Array.isArray(v.days) && v.days.length > 0 && new Set(v.days).size === v.days.length && v.days.every((d) => isInt(d, 0, 6)) &&
  isTime(v.startTime) && isTime(v.endTime) &&
  typeof v.varyTiming === 'boolean' && typeof v.sound === 'boolean' && typeof v.active === 'boolean' &&
  isDate(v.createdAt) && isDate(v.updatedAt);

const isAnswer = (v: unknown): v is Answer =>
  isObject(v) && isId(v.id) && isId(v.noteId) && typeof v.text === 'string' &&
  (v.kind === 'on_track' || v.kind === 'drifted') && (v.source === 'reminder' || v.source === 'follow_up') &&
  isDate(v.answeredAt) && isInt(v.localDay, 0, 6) && isInt(v.localHour, 0, 23);

const isFollowUp = (v: unknown): v is FollowUp =>
  isObject(v) && isId(v.id) && isId(v.noteId) && typeof v.at === 'number' && isInt(v.round, 1, 2);

const isSettings = (v: unknown): v is Settings =>
  isObject(v) && (v.theme === 'light' || v.theme === 'dark' || v.theme === 'system') &&
  (v.hushUntil === undefined || isDate(v.hushUntil));

const uniqueIds = (items: { id: string }[]) => new Set(items.map((i) => i.id)).size === items.length;

/** Notes saved before daily, weekly and monthly existed have none of these fields. */
const upgradeNote = (v: unknown): unknown => {
  if (!isObject(v) || v.repeat !== undefined) return v;
  const { repeat, times, monthDay } = defaultNote();
  return { ...v, repeat, times, monthDay };
};

/** Reads stored data or a backup. Throws if any part is not valid. */
export const parseData = (json: string): AppData => {
  const raw: unknown = JSON.parse(json);
  const v = isObject(raw) && Array.isArray(raw.notes) ? { ...raw, notes: raw.notes.map(upgradeNote) } as Raw : raw;
  if (
    !isObject(v) || v.version !== 1 ||
    !Array.isArray(v.notes) || !v.notes.every(isNote) || !uniqueIds(v.notes) ||
    !Array.isArray(v.answers) || !v.answers.every(isAnswer) || !uniqueIds(v.answers) ||
    !Array.isArray(v.followUps) || !v.followUps.every(isFollowUp) ||
    !isSettings(v.settings)
  ) {
    throw new Error('This is not a valid Nudge backup.');
  }
  return { version: 1, notes: v.notes, answers: v.answers, followUps: v.followUps, settings: v.settings };
};

/** Drops old answers, finished follow-ups and a Hush that is over. */
export const tidy = (data: AppData, now: number): AppData => ({
  ...data,
  answers: data.answers
    .filter((a) => Date.parse(a.answeredAt) >= now - ANSWER_DAYS * 86_400_000)
    .slice(-MAX_ANSWERS),
  followUps: data.followUps.filter((f) => f.at > now),
  settings:
    data.settings.hushUntil && Date.parse(data.settings.hushUntil) <= now
      ? { ...data.settings, hushUntil: undefined }
      : data.settings,
});
