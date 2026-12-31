/** interval = through the day; the others come at set times */
export type Repeat = 'interval' | 'daily' | 'weekly' | 'monthly';

export interface Note {
  id: string;
  text: string;
  wayBack?: string;
  otherWordings: string[];
  repeat: Repeat;
  /** Used by interval */
  intervalMinutes: number;
  /** A moment chosen for the first reminder. That day counts on from it. Used by interval. */
  firstAt?: string;
  /** 0 = Sunday. Used by interval and weekly. */
  days: number[];
  /** Used by daily, weekly and monthly */
  times: string[];
  /** 1 to 31; shorter months use their last day. Used by monthly. */
  monthDay: number;
  /** "09:00", local time */
  startTime: string;
  /** Earlier than startTime = crosses midnight. Equal = all day. */
  endTime: string;
  varyTiming: boolean;
  sound: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NoteInput = Omit<Note, 'id' | 'createdAt' | 'updatedAt'>;
export type AnswerKind = 'on_track' | 'drifted';
export type AnswerSource = 'reminder' | 'follow_up';

export interface Answer {
  /** The reminder's id, so a repeat tap is not counted twice. */
  id: string;
  noteId: string;
  /** The wording that was shown, kept so history survives edits and deletions. */
  text: string;
  kind: AnswerKind;
  source: AnswerSource;
  answeredAt: string;
  localDay: number;
  localHour: number;
}

export interface FollowUp {
  id: string;
  noteId: string;
  /** Epoch milliseconds */
  at: number;
  /** 1 or 2 */
  round: number;
}

export type ThemeChoice = 'light' | 'dark' | 'system';

export interface Settings {
  theme: ThemeChoice;
  hushUntil?: string;
}

export interface AppData {
  version: 1;
  notes: Note[];
  answers: Answer[];
  followUps: FollowUp[];
  settings: Settings;
}

export const TEXT_LIMIT = 120;
export const MAX_OTHER_WORDINGS = 4;
export const MAX_TIMES = 12;
export const MIN_INTERVAL = 10;
export const MAX_INTERVAL = 24 * 60;

export const emptyData = (): AppData => ({
  version: 1,
  notes: [],
  answers: [],
  followUps: [],
  settings: { theme: 'system' },
});

export const defaultNote = (): NoteInput => ({
  text: '',
  otherWordings: [],
  repeat: 'interval',
  intervalMinutes: 45,
  days: [1, 2, 3, 4, 5],
  times: ['09:00'],
  monthDay: 1,
  startTime: '09:00',
  endTime: '18:00',
  varyTiming: false,
  sound: true,
  active: true,
});
