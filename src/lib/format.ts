import type { Note } from './types';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Monday first */
export const WEEK = [1, 2, 3, 4, 5, 6, 0];
export const dayName = (d: number) => DAY[d];
export const dayLong = (d: number) => DAY_LONG[d];

export const clock = (at: number): string => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const longDate = (at: number): string => {
  const d = new Date(at);
  return `${DAY_LONG[d.getDay()]}, ${d.getDate()} ${MONTH[d.getMonth()]}`;
};
export const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** "14:15" today, "Fri 09:00" this week, "2 July" later */
export const when = (at: number, now: number): string => {
  if (sameDay(at, now)) return clock(at);
  const d = new Date(at);
  return at - now < 6 * 86_400_000 ? `${DAY[d.getDay()]} ${clock(at)}` : `${d.getDate()} ${MONTH[d.getMonth()]}`;
};

export const interval = (minutes: number): string => {
  if (minutes < 120) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} hours` : `${h} h ${m} min`;
};

export const days = (list: number[]): string => {
  const set = WEEK.filter((d) => list.includes(d));
  const key = set.join('');
  if (set.length === 7) return 'daily';
  if (key === '60') return 'weekends';
  // Three or more days in a row read better as a range.
  const first = WEEK.indexOf(set[0]);
  const inARow = set.length > 2 && set.every((d, i) => WEEK[first + i] === d);
  return inARow ? `${DAY[set[0]]}–${DAY[set[set.length - 1]]}` : set.map((d) => DAY[d]).join(', ');
};

const short = (time: string) => time.replace(/^0/, '').replace(':00', '');
export const hours = (n: Pick<Note, 'startTime' | 'endTime'>) =>
  n.startTime === n.endTime ? 'all day' : `${short(n.startTime)}–${short(n.endTime)}`;
const listed = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
export const ordinal = (n: number): string => {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${suffix}`;
};

export const rhythm = (n: Pick<Note, 'repeat' | 'intervalMinutes' | 'days' | 'startTime' | 'endTime' | 'times' | 'monthDay'>): string => {
  if (n.repeat === 'interval') return `Every ${interval(n.intervalMinutes)}, ${days(n.days)}, ${hours(n)}`;
  const at = listed([...new Set(n.times)].sort());
  if (n.repeat === 'daily') return `Daily at ${at}`;
  if (n.repeat === 'monthly') return `Monthly on the ${ordinal(n.monthDay)} at ${at}`;
  return n.days.length === 1 ? `Every ${DAY_LONG[n.days[0]]} at ${at}` : `Weekly, ${days(n.days)} at ${at}`;
};

export const timeUntil = (at: number, now: number): string => {
  const minutes = Math.max(1, Math.ceil((at - now) / 60_000));
  if (minutes < 60) return `in ${minutes} min`;
  if (!sameDay(at, now)) return `on ${DAY_LONG[new Date(at).getDay()]}`;
  const m = minutes % 60;
  return `in ${Math.floor(minutes / 60)} h${m ? ` ${m} min` : ''}`;
};
