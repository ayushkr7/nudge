# PRD: Nudge

Working title. The repository stays `project-hail-mary`.

| | |
|---|---|
| Platforms | Android first; iOS possible later |
| Stack | React Native, Expo, TypeScript |
| Data | On the phone only: no backend, account or network use |
| Audience | One person, the author |
| Status | Version 1 built; waiting for the phone test |

## 1. The idea

You write a short note to yourself and choose how often it comes back. While you are in your working hours, it keeps returning and asks one question: **are you on track, or have you drifted?**

If you have drifted, the app shows the small first step you wrote earlier, when you were thinking clearly. You do that step and you are back.

### Problem

Procrastination here is rarely about not knowing what to do. It is about not noticing that an hour has gone. A to-do list doesn't help, because you have to remember to open it. A reminder that arrives on its own interrupts the drift.

Plain repeating reminders have a weakness: after a few days you swipe them away without reading. Most features below exist to prevent that.

### Example

> **Note:** Is this what you meant to be doing?
> **Way back:** Open the editor and read the last function you wrote.
> **Rhythm:** Every 45 minutes, Monday to Friday, 09:00 to 18:00

At 14:15 the phone buzzes with the note. You are watching videos, so you tap **Drifted**. The app shows only "Open the editor and read the last function you wrote." Ten minutes later it checks once more.

### Principles

1. **Interrupt, then get out of the way.** Answering takes one tap. The app must not become another place to waste time.
2. **No guilt.** Drifting is information. There are no streaks, scores, red badges or scolding.
3. **Honest about delivery.** If the phone may block or delay reminders, the app says so.
4. **Private.** Nothing leaves the phone.

## 2. Scope

### In version 1

| Feature | Why it helps |
|---|---|
| Notes that repeat | The core of the app |
| On track / Drifted answer | Makes you notice what you are doing, instead of dismissing the reminder |
| Way back | Removes the "where do I start?" moment |
| Follow-up after drifting | Catches a second drift soon after the first |
| Rotating wording and varied timing | Keeps reminders from becoming background noise |
| Hush | Silences everything during a meeting or a break, then resumes by itself |
| Drift pattern | Shows the hours when you usually lose focus |

### Not included

- To-do lists, checkboxes, due dates or projects
- Pomodoro, focus timers or time tracking
- Goals, streaks, scores or points
- App or website blocking
- Accounts, sync, sharing or AI
- Home screen widgets, which may be considered later

**Test for any new idea:** does it help you notice drifting or get back faster? If not, leave it out.

## 3. Features

### 3.1 Notes that repeat

| Field | Rules | Default |
|---|---|---|
| Note | Required, up to 120 characters | None |
| Way back | Optional, up to 120 characters | None |
| Other wordings | Optional, up to 4 | None |
| Comes back | Through the day, daily, weekly or monthly | Through the day |
| Interval | Through the day: 10 minutes to 24 hours | 45 minutes |
| First reminder | Through the day: any time in the next 24 hours | The next usual time |
| Days | Through the day and weekly: at least one | Monday to Friday; today for weekly |
| Times | Daily, weekly and monthly: 1 to 12 | 09:00 |
| Day of the month | Monthly: 1 to 31; shorter months use their last day | 1 |
| Active hours | Through the day: start and end; may cross midnight | 09:00 to 18:00 |
| Vary the timing | On or off | Off, so the interval is exact |
| Sound | Sound, or silent | Sound |

- Interval presets are 15, 30, 45, 60, 90, 120, 180 and 240 minutes, plus a custom value.
- A chosen first reminder comes at exactly that time, even outside active hours. Later reminders that day count on from it; other days follow the usual hours.
- Set times and a chosen first reminder are never moved. If another note is within 3 minutes, the other note moves.
- The first reminder comes one interval after the start time. For 09:00 to 18:00 every 45 minutes, that is 09:45, then 10:30, and so on, with none after 18:00.
- If the interval is longer than the active hours, one reminder comes at the start time.
- If the start and end times are equal, the note is active all day.
- Hours that cross midnight belong to the day they start on.
- Notes can be edited, turned on or off, and deleted. Deletion offers Undo.
- The form previews the next three reminder times.
- Creating a note needs only the text. Every other field has a usable default.

### 3.2 Answering a reminder

Each notification shows the note and two actions.

- **On track:** records the answer. It should not open the app.
- **Drifted:** records the answer and opens the Way back screen.
- **Tapping the notification itself:** opens a screen with the same two choices.
- **Ignoring it:** has no consequence. It is never counted as drifting.

### 3.3 Way back

- One full screen with the Way back text, large, and a single **I'm on it** button. No menu, statistics or other notes.
- If the note has no Way back text, the screen asks "What is the smallest next step?" and offers to save the answer to the note.
- **I'm on it** schedules one follow-up 10 minutes later: "Still on it?" Drifting again schedules one more. After two follow-ups the normal rhythm resumes.
- Follow-ups do not fire outside active hours or during Hush.

### 3.4 Staying noticeable

- With several wordings, reminders rotate through them and do not repeat one twice in a row.
- With varied timing on, each reminder moves by up to 15% of the interval in either direction. It always stays inside active hours and at least 5 minutes from that note's neighbouring reminders.
- If two notes fall within 3 minutes of each other, the later one moves to 5 minutes after the first. If that falls outside its hours, it is dropped.

### 3.5 Hush

- One tap on Home: 30 minutes, 1 hour, 2 hours, or until tomorrow at 06:00.
- Home shows when reminders resume, with a **Resume now** button.
- Reminders resume without the app being opened.

### 3.6 Drift pattern

- A weekday-by-hour grid for the last 28 days, shaded by the share of answers that were Drifted.
- One plain sentence, such as "You drift most between 14:00 and 16:00."
- The sentence appears only after 20 answers in total, with at least 5 in the hours it names. Before that, the screen says how many more answers are needed.
- A list of recent answers below the grid, showing the time, the note and the answer. Each one can be deleted.
- One suggestion where it applies: "Remind me more often at these hours." Accepting it creates a copy of the most answered note, limited to those hours with half the interval (minimum 10 minutes). It opens for review before saving.

## 4. Screens

| Screen | Contents |
|---|---|
| **Home** | Next reminder time, Hush, list of notes with on/off switches, add button, delivery warning if needed |
| **Note editor** | Fields from 3.1; note text first, the rest below with defaults |
| **Answer** | The note, On track, Drifted |
| **Way back** | The first step and one button |
| **Pattern** | Drift grid, one sentence, one suggestion, recent answers |
| **Settings** | Theme, test reminder, delivery check, export, import, delete all data |

Home and Pattern are the only tabs. Settings opens from Home. On first launch, the app opens the note editor with a suggested note, and asks for notification permission after that note is saved.

### Look

- Light theme: off-white background `#F6F6F4`, slightly darker cards `#ECECE8`, charcoal text and buttons `#3A3A37`. No pure white.
- Dark theme: charcoal background `#262624`, lighter cards `#31312F`, soft white text `#E3E3DE`. No near-black.
- A System option follows the phone.
- No accent colour. Large type, plenty of space, restrained motion.
- Text contrast of at least 4.5:1, touch targets of at least 44 points, and support for larger system text.

## 5. Reliable reminders

This is the hardest part of the app and the main risk. If reminders stop, the app is useless.

### Platform limits

| Limit | What the app does |
|---|---|
| iOS keeps only the 64 soonest pending notifications per app | Plans a rolling batch across all notes, using at most 60 |
| Android 12+ needs a special permission for exact times, and Android 14+ denies it by default on new installs | Works with approximate times; offers the permission in the delivery check |
| Some Android phones stop background apps to save battery | The delivery check explains how to exempt the app |
| Expo documents that Android can handle an action tap while the app is closed, but not that iOS can | Tested first, see section 8 |
| Background code may not run on time | Never relied on to deliver a reminder |

### Scheduling

1. Generate upcoming reminders for all active notes, then apply varied timing, spacing and Hush.
2. Schedule the soonest as individual dated notifications: up to 60 on iOS and 200 on Android, and no more than 62 days ahead, so the next monthly reminder is always included.
3. Rebuild the batch when the app opens, a note changes, Hush changes, the time zone changes, or an answer is handled.
4. Replace the old batch when rebuilding, so duplicates cannot occur. Keep pending follow-ups.
5. Add to the final reminder: "Open Nudge to keep your reminders coming."

One note every 45 minutes from 09:00 to 18:00 gives 12 reminders a day, so 60 slots cover about 5 active days without opening the app. More notes or shorter intervals shorten this. The editor warns when the total covers less than 2 days, and Home shows "Reminders set until Friday, 18:00."

### Delivery check

Settings shows whether notifications are allowed, whether exact timing is allowed (Android), and the date reminders are set until. It includes a button that sends a test reminder in 10 seconds. If notifications are blocked, Home shows a warning with a link to system settings.

## 6. Data

```typescript
interface Note {
  id: string;
  text: string;
  wayBack?: string;
  otherWordings: string[];
  repeat: "interval" | "daily" | "weekly" | "monthly";
  intervalMinutes: number;
  firstAt?: string;        // chosen first reminder, ISO 8601
  days: number[];          // 0 = Sunday
  times: string[];         // ["09:00"], for daily, weekly and monthly
  monthDay: number;        // 1 to 31
  startTime: string;       // "09:00", local time
  endTime: string;         // earlier than startTime = crosses midnight
  varyTiming: boolean;
  sound: boolean;
  active: boolean;
  createdAt: string;       // ISO 8601
  updatedAt: string;
}

interface Answer {
  id: string;              // from the reminder, so a repeat tap is not counted twice
  noteId: string;
  text: string;            // the wording shown, so history survives edits
  kind: "on_track" | "drifted";
  source: "reminder" | "follow_up";
  answeredAt: string;      // ISO 8601
  localDay: number;        // weekday when answered
  localHour: number;       // hour when answered
}

interface Settings {
  theme: "light" | "dark" | "system";
  hushUntil?: string;
}
```

- Stored in AsyncStorage with a schema version. Unreadable data is set aside, not overwritten, and the app offers to import a backup.
- Answers older than 180 days are removed, and at most 4,000 are kept.
- Deleting a note keeps its answers, because they still describe when you drift.
- Export creates a JSON file. Import validates the file and asks before replacing anything.

## 7. Technical approach

| Need | Choice |
|---|---|
| Navigation | Expo Router |
| State | Zustand, saved to AsyncStorage |
| Reminders | expo-notifications |
| Styling | React Native StyleSheet with theme tokens |
| Icons | Lucide |

The drift grid is made of plain views, so no chart library is needed. The scheduler is a pure function: notes, settings, the current time and a random seed go in, and a list of reminders comes out. That makes it testable without a phone.

## 8. Build plan

1. **Prove delivery on a real phone.** Moved to the end: the finished app is used for this test, following the checklist in README.md. Check action buttons with the app open, in the background and closed; delivery overnight; and the rolling batch. This runs on Android. If iOS is added later, repeat it there: if **On track** cannot be recorded in the background, that button opens the app briefly instead.
2. **Design.** Screens in light and dark, approved before the interface is built.
3. **Core.** Scheduler with tests, note editor, Home, storage. The app is usable from this point.
4. **Return loop.** Answer, Way back, follow-ups, Hush.
5. **Pattern and polish.** Drift grid, delivery check, export and import, empty and error states.

## 9. Done when

- [ ] A new note can be saved in under 20 seconds using defaults.
- [ ] Reminders arrive with the app closed and the phone offline, including after a restart.
- [ ] No reminder fires outside active hours, on an unselected day or during Hush.
- [ ] Editing, turning off or deleting a note leaves no old reminders behind.
- [ ] Every rebuild stays within the platform limit and creates no duplicates.
- [ ] Active hours stay correct after a time zone or daylight saving change, once the app has been opened.
- [ ] Drifted leads to the Way back screen in one tap.
- [ ] The Pattern screen makes no claim without enough answers.
- [ ] Notes, answers and settings survive a restart, and an export can be imported.
- [ ] Scheduler tests cover midnight crossing, daylight saving, spacing, Hush and the 60-reminder cap.

### Is it working?

After two weeks of use, ask:

1. Are you still answering reminders, or swiping them away?
2. After tapping Drifted, do you usually get back to work?
3. Do you still want it on?

If the first answer is "swiping," change the wording and timing features before adding anything new.

## 10. Open questions

- Is "Nudge" the right name?
