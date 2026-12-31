process.env.TZ = 'America/New_York'; // has daylight saving: clocks change 8 March and 1 November 2026
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseData, tidy } from '../src/lib/data';
import { analyse, suggestNote } from '../src/lib/pattern';
import { isInsideWindow, nextFollowUp, nextTime, REFILL_TEXT, planReminders, slotOffsets, tomorrowMorning } from '../src/lib/schedule';
import { defaultNote, emptyData, type Answer, type Note } from '../src/lib/types';
import * as fmt from '../src/lib/format';

const MIN = 60_000;
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const note = (over: Partial<Note> = {}): Note => ({
  ...defaultNote(), id: 'a', text: 'Main', varyTiming: false,
  createdAt: '2026-06-01T00:00:00Z', updatedAt: '2026-06-01T00:00:00Z', ...over,
});
const plan = (notes: Note[], now: number, over = {}) => planReminders(notes, { now, max: 200, ...over });
const times = (list: { at: number }[]) => list.map((r) => fmt.clock(r.at));
const thursday = at(2026, 6, 18, 8);

describe('schedule', () => {
  it('runs in the time zone the tests expect', () => {
    assert.equal(new Date(at(2026, 6, 18)).getTimezoneOffset(), 240);
    assert.equal(new Date(at(2026, 12, 18)).getTimezoneOffset(), 300);
  });

  it('starts one interval in and stops at the end time', () => {
    const today = plan([note()], thursday).filter((r) => fmt.sameDay(r.at, thursday));
    assert.deepEqual(times(today), ['09:45', '10:30', '11:15', '12:00', '12:45', '13:30', '14:15', '15:00', '15:45', '16:30', '17:15', '18:00']);
  });

  it('keeps a new 15-minute note exactly 15 minutes apart', () => {
    const list = plan([{ ...note(), ...defaultNote(), text: 'Main', intervalMinutes: 15 }], thursday).filter((r) => fmt.sameDay(r.at, thursday));
    assert.equal(list.length, 36);
    for (let i = 1; i < list.length; i++) assert.equal(list[i].at - list[i - 1].at, 15 * MIN);
  });

  it('skips unselected days and inactive notes', () => {
    for (const r of plan([note()], thursday)) assert.ok([1, 2, 3, 4, 5].includes(new Date(r.at).getDay()));
    assert.deepEqual(plan([note({ active: false })], thursday), []);
  });

  it('gives one reminder a day when the interval is longer than the window', () => {
    assert.deepEqual(slotOffsets(note({ intervalMinutes: 1440 })), [0]);
    assert.equal(fmt.clock(plan([note({ intervalMinutes: 1440 })], thursday)[0].at), '09:00');
  });

  it('treats equal start and end as all day', () => {
    assert.equal(slotOffsets(note({ startTime: '08:00', endTime: '08:00', intervalMinutes: 60 })).length, 24);
  });

  it('assigns hours after midnight to the day the window began', () => {
    const late = note({ days: [5], startTime: '22:00', endTime: '02:00', intervalMinutes: 60 });
    assert.deepEqual(
      plan([late], at(2026, 6, 19, 12)).slice(0, 4).map((r) => fmt.when(r.at, at(2026, 6, 17))),
      ['Fri 23:00', 'Sat 00:00', 'Sat 01:00', 'Sat 02:00'],
    );
    // Opened at 00:30 on Saturday, the rest of Friday's window is still there.
    assert.deepEqual(times(plan([late], at(2026, 6, 20, 0, 30)).slice(0, 2)), ['01:00', '02:00']);
    assert.ok(isInsideWindow(late, at(2026, 6, 20, 1)));
    assert.ok(!isInsideWindow(late, at(2026, 6, 19, 1)));
  });

  it('keeps local hours through both daylight saving changes', () => {
    const daily = note({ days: [0, 1, 2, 3, 4, 5, 6] });
    for (const start of [at(2026, 3, 6), at(2026, 10, 30)]) {
      const list = plan([daily], start, { max: 5000 });
      for (const r of list) assert.ok(isInsideWindow(daily, r.at));
      const perDay = new Map<string, number>();
      for (const r of list) perDay.set(new Date(r.at).toDateString(), (perDay.get(new Date(r.at).toDateString()) ?? 0) + 1);
      assert.deepEqual([...new Set(perDay.values())], [12]);
    }
  });

  it('never doubles up in the hour that is skipped', () => {
    const night = note({ days: [0, 6], startTime: '00:00', endTime: '06:00', intervalMinutes: 15 });
    const list = plan([night], at(2026, 3, 7, 23));
    for (let i = 1; i < list.length; i++) assert.ok(list[i].at - list[i - 1].at >= 5 * MIN);
  });

  it('varies timing within 15%, inside hours, and never moves on rebuild', () => {
    const varied = note({ varyTiming: true });
    const plain = plan([note()], thursday).slice(0, -1);
    const list = plan([varied], thursday).slice(0, -1);
    assert.equal(list.length, plain.length);
    list.forEach((r, i) => {
      assert.ok(Math.abs(r.at - plain[i].at) <= 45 * 0.15 * MIN + MIN / 2);
      assert.ok(isInsideWindow(varied, r.at));
    });
    assert.ok(list.some((r, i) => r.at !== plain[i].at));
    const later = plan([varied], at(2026, 6, 18, 13)).slice(0, -1);
    const first = list.filter((r) => r.at > at(2026, 6, 18, 13));
    assert.deepEqual(later.map((r) => r.at).slice(0, first.length), first.map((r) => r.at));
  });

  it('keeps short intervals at least 5 minutes apart', () => {
    const list = plan([note({ varyTiming: true, intervalMinutes: 10 })], thursday);
    for (let i = 1; i < list.length; i++) assert.ok(list[i].at - list[i - 1].at >= 5 * MIN);
  });

  it('separates two notes that collide, and drops one with no room left', () => {
    const list = plan([note(), note({ id: 'b' })], thursday).filter((r) => fmt.sameDay(r.at, thursday));
    assert.deepEqual(times(list).slice(0, 4), ['09:45', '09:50', '10:30', '10:35']);
    assert.equal(times(list).at(-1), '18:00');
    assert.equal(list.length, 23);
  });

  it('rotates wordings without a repeat, across the weekend too', () => {
    for (const others of [['B'], ['B', 'C'], ['B', 'C', 'D', 'E']]) {
      const list = plan([note({ otherWordings: others })], thursday).slice(0, -1);
      for (let i = 1; i < list.length; i++) assert.notEqual(list[i].text, list[i - 1].text);
      assert.equal(new Set(list.map((r) => r.text)).size, others.length + 1);
    }
  });

  it('is silent during Hush and resumes after it', () => {
    const until = at(2026, 6, 18, 13);
    assert.equal(fmt.clock(plan([note()], thursday, { hushUntil: until })[0].at), '13:30');
    assert.equal(fmt.when(tomorrowMorning(thursday), thursday), 'Fri 06:00');
  });

  it('respects the phone limit and ends with a refill reminder', () => {
    for (const max of [60, 200]) {
      const list = plan([note({ intervalMinutes: 10 }), note({ id: 'b', intervalMinutes: 15 })], thursday, { max });
      assert.equal(list.length, max);
      assert.equal(list.at(-1)?.body, REFILL_TEXT);
      assert.equal(new Set(list.map((r) => r.id)).size, max);
    }
  });

  it('allows two follow-ups, inside hours only', () => {
    const n = note({ wayBack: 'Open the editor' });
    const now = at(2026, 6, 18, 14, 2);
    const first = nextFollowUp(n, 0, now)!;
    assert.equal(first.round, 1);
    assert.equal(nextFollowUp(n, 1, now)?.round, 2);
    assert.equal(nextFollowUp(n, 2, now), undefined);
    assert.equal(nextFollowUp(n, 0, at(2026, 6, 18, 17, 55)), undefined);
    const list = plan([n], now, { followUps: [first] });
    // 14:12 replaces the normal 14:15 reminder.
    assert.deepEqual(times(list).slice(0, 2), ['14:12', '15:00']);
    assert.equal(list[0].body, 'Open the editor');
    assert.deepEqual(plan([{ ...n, active: false }], now, { followUps: [first] }), []);
    assert.notEqual(plan([n], now, { followUps: [first], hushUntil: at(2026, 6, 18, 15) })[0].kind, 'follow_up');
  });
});

describe('chosen first reminder', () => {
  const first = (h: number, min: number, over: Partial<Note> = {}, d = 18) =>
    note({ intervalMinutes: 15, firstAt: new Date(at(2026, 6, d, h, min)).toISOString(), ...over });
  const now = at(2026, 6, 18, 14, 5);

  it('comes at that time, and the day counts on from it', () => {
    const list = plan([first(14, 22)], now);
    assert.deepEqual(times(list).slice(0, 3), ['14:22', '14:37', '14:52']);
    const today = list.filter((r) => fmt.sameDay(r.at, now));
    assert.equal(fmt.clock(today.at(-1)!.at), '17:52');
    // Other days follow the usual hours.
    assert.equal(fmt.when(list[today.length].at, now), 'Fri 09:15');
  });
  it('sends nothing before it, even days ahead', () => {
    assert.equal(fmt.when(plan([first(11, 0, {}, 22)], now)[0].at, now), 'Mon 11:00');
  });
  it('may fall outside the active hours or days', () => {
    assert.deepEqual(plan([first(20, 0)], now).slice(0, 2).map((r) => fmt.when(r.at, now)), ['20:00', 'Fri 09:15']);
    assert.deepEqual(plan([first(7, 5, {}, 19)], now).slice(0, 2).map((r) => fmt.when(r.at, now)), ['Fri 07:05', 'Fri 09:05']);
    assert.deepEqual(plan([first(12, 0, {}, 20)], now).slice(0, 2).map((r) => fmt.when(r.at, now)), ['Sat 12:00', 'Mon 09:15']);
  });
  it('works after midnight in a late window', () => {
    const late = first(0, 40, { days: [4], startTime: '22:00', endTime: '02:00', intervalMinutes: 60 }, 19);
    assert.deepEqual(plan([late], now).slice(0, 3).map((r) => fmt.when(r.at, now)), ['Fri 00:40', 'Fri 01:40', '25 June']);
  });
  it('keeps the rhythm once it has passed, is never varied, and still rotates wordings', () => {
    const n = first(14, 22, { varyTiming: true, otherWordings: ['B', 'C'] });
    assert.equal(fmt.clock(plan([n], now)[0].at), '14:22');
    assert.deepEqual(times(plan([first(14, 22)], at(2026, 6, 18, 15))).slice(0, 2), ['15:07', '15:22']);
    const list = plan([n], now);
    for (let i = 1; i < list.length; i++) assert.notEqual(list[i].text, list[i - 1].text);
  });
  it('picks today, or tomorrow when the time has gone', () => {
    assert.equal(fmt.when(nextTime('14:10', now), now), '14:10');
    assert.equal(fmt.when(nextTime('14:05', now), now), 'Fri 14:05');
  });
});

describe('set times', () => {
  const now = at(2026, 6, 18, 14, 5);
  const show = (n: Note, count: number, from = now) => plan([n], from).slice(0, count).map((r) => `${new Date(r.at).getDate()}/${new Date(r.at).getMonth() + 1} ${fmt.clock(r.at)}`);

  it('comes daily at each time', () => {
    assert.deepEqual(show(note({ repeat: 'daily', times: ['21:00', '08:30'], days: [1] }), 4), ['18/6 21:00', '19/6 08:30', '19/6 21:00', '20/6 08:30']);
  });
  it('comes weekly on the chosen days', () => {
    assert.deepEqual(show(note({ repeat: 'weekly', days: [0, 3], times: ['19:00'] }), 3), ['21/6 19:00', '24/6 19:00', '28/6 19:00']);
  });
  it('comes monthly, using the last day of short months', () => {
    assert.deepEqual(show(note({ repeat: 'monthly', monthDay: 31, times: ['10:00'] }), 2), ['30/6 10:00', '31/7 10:00']);
    assert.deepEqual(show(note({ repeat: 'monthly', monthDay: 31, times: ['10:00'] }), 2, at(2027, 2, 1)), ['28/2 10:00', '31/3 10:00']);
    // Whatever the date, the next one is always already on the phone.
    for (let d = 0; d < 400; d++) assert.ok(plan([note({ repeat: 'monthly', monthDay: 1 })], at(2026, 1, 1 + d, 12)).length >= 1);
  });
  it('keeps the chosen time when another note is close', () => {
    const list = plan([note({ intervalMinutes: 15 }), note({ id: 'b', repeat: 'daily', times: ['14:16', '14:44'] })], now);
    assert.deepEqual(list.slice(0, 5).map((r) => `${r.noteId} ${fmt.clock(r.at)}`), ['b 14:16', 'a 14:21', 'a 14:30', 'b 14:44', 'a 14:49']);
  });
  it('keeps its own wording on the last one', () => {
    const list = plan([note({ repeat: 'weekly', days: [1] })], now);
    assert.ok(list.every((r) => r.text === 'Main'));
  });
  it('allows a follow-up at any hour, and keeps local time through clock changes', () => {
    const n = note({ repeat: 'daily', times: ['23:55'] });
    assert.ok(nextFollowUp(n, 0, at(2026, 6, 18, 23, 56)));
    assert.deepEqual([...new Set(times(plan([n], at(2026, 10, 25))))], ['23:55']);
  });
});

const answers = (count: number, hour: number, kind: Answer['kind'], tag = ''): Answer[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${tag}${hour}-${kind}-${i}`, noteId: 'a', text: 'Main', kind, source: 'reminder',
    answeredAt: new Date(at(2026, 6, 17, hour)).toISOString(), localDay: 3, localHour: hour,
  }));

describe('pattern', () => {
  const now = at(2026, 6, 18, 18);
  it('makes no claim before 20 answers', () => {
    assert.equal(analyse(answers(19, 14, 'drifted'), now).peak, undefined);
  });
  it('names the hours that stand out, with their counts', () => {
    const list = [...answers(12, 10, 'on_track'), ...answers(2, 10, 'drifted'), ...answers(6, 14, 'drifted'), ...answers(2, 15, 'on_track'), ...answers(5, 15, 'drifted')];
    assert.deepEqual(analyse(list, now).peak, { startHour: 14, endHour: 16, total: 13, drifted: 11 });
  });
  it('makes no claim from few answers, or when no hour stands out', () => {
    assert.equal(analyse([...answers(25, 9, 'on_track'), ...answers(4, 20, 'drifted')], now).peak, undefined);
    assert.equal(analyse(answers(30, 9, 'on_track'), now).peak, undefined);
  });
  it('ignores answers older than 28 days', () => {
    assert.equal(analyse(answers(30, 9, 'drifted'), at(2026, 9, 1)).total, 0);
  });
  it('suggests half the interval, once', () => {
    const peak = { startHour: 14, endHour: 16, total: 9, drifted: 8 };
    const s = suggestNote(peak, [note()], [])!;
    assert.deepEqual([s.startTime, s.endTime, s.intervalMinutes], ['14:00', '16:00', 22]);
    assert.equal(suggestNote(peak, [note({ startTime: '14:00', endTime: '16:00' })], []), undefined);
    assert.equal(suggestNote(peak, [note({ intervalMinutes: 10 })], [])?.intervalMinutes, 10);
  });
});

describe('stored data', () => {
  const data = { ...emptyData(), notes: [note({ wayBack: 'Step' })], answers: answers(2, 9, 'drifted') };
  it('round-trips a backup', () => assert.deepEqual(parseData(JSON.stringify(data)), data));
  it('opens notes saved by the earlier version', () => {
    const { repeat: _r, times: _t, monthDay: _m, ...old } = note();
    const read = parseData(JSON.stringify({ ...data, notes: [old] }));
    assert.deepEqual(read.notes, [note()]);
    assert.equal(fmt.clock(plan(read.notes, thursday)[0].at), '09:45');
  });
  it('rejects damaged or hostile input', () => {
    for (const over of [{ repeat: 'yearly' }, { times: [] }, { times: ['9'] }, { monthDay: 32 }, { firstAt: 'x' }]) {
      assert.throws(() => parseData(JSON.stringify({ ...data, notes: [{ ...note(), ...over }] })));
    }
    const bad: unknown[] = [null, [], {}, { ...data, version: 2 }, { ...data, notes: [{ ...note(), days: [] }] },
      { ...data, notes: [{ ...note(), intervalMinutes: 0 }] }, { ...data, notes: [{ ...note(), startTime: '25:00' }] },
      { ...data, notes: [note(), note()] }, { ...data, answers: [{ ...data.answers[0], localHour: 24 }] }, { ...data, settings: { theme: 'pink' } }];
    for (const b of bad) assert.throws(() => parseData(JSON.stringify(b)));
    assert.throws(() => parseData('{'));
  });
  it('removes what has expired', () => {
    const now = at(2027, 6, 1);
    const t = tidy({ ...data, followUps: [{ id: 'f', noteId: 'a', at: now - 1, round: 1 }], settings: { theme: 'dark', hushUntil: new Date(now - 1).toISOString() } }, now);
    assert.equal(t.answers.length + t.followUps.length, 0);
    assert.equal(t.settings.hushUntil, undefined);
  });
});

describe('wording', () => {
  it('describes set times', () => {
    assert.equal(fmt.rhythm(note({ repeat: 'daily', times: ['21:00', '08:00', '13:00'] })), 'Daily at 08:00, 13:00 and 21:00');
    assert.equal(fmt.rhythm(note({ repeat: 'weekly', days: [1] })), 'Every Monday at 09:00');
    assert.equal(fmt.rhythm(note({ repeat: 'weekly', days: [1, 4] })), 'Weekly, Mon, Thu at 09:00');
    assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(fmt.ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '31st']);
  });
  it('names groups of days', () => {
    assert.deepEqual([[1, 2, 3, 4, 5, 6], [6, 0], [1, 3, 5], [0, 1, 2, 3, 4, 5, 6], [5, 6, 0], [2]].map(fmt.days), ['Mon–Sat', 'weekends', 'Mon, Wed, Fri', 'daily', 'Fri–Sun', 'Tue']);
  });
  it('describes a rhythm', () => {
    assert.equal(fmt.rhythm(note()), 'Every 45 min, Mon–Fri, 9–18');
    assert.equal(fmt.rhythm(note({ days: [0, 6], intervalMinutes: 150, startTime: '08:30', endTime: '08:30' })), 'Every 2 h 30 min, weekends, all day');
  });
});
