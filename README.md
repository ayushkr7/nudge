# Nudge

Notes that keep coming back during your working hours and ask one question: are you on track, or have you drifted? Everything stays on the phone.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/notes.png" width="240" alt="Your notes and the next reminder"><br>Your notes and the next reminder</td>
    <td align="center"><img src="docs/screenshots/edit-note.png" width="240" alt="Choosing when a note comes back"><br>Choosing when a note comes back</td>
    <td align="center"><img src="docs/screenshots/reminder.png" width="240" alt="The question a reminder asks"><br>The question a reminder asks</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/way-back.png" width="240" alt="Way back, after you drift"><br>Way back, after you drift</td>
    <td align="center"><img src="docs/screenshots/pattern.png" width="240" alt="When you drift most"><br>When you drift most</td>
    <td align="center"><img src="docs/screenshots/notes-dark.png" width="240" alt="Dark mode"><br>Dark mode</td>
  </tr>
</table>

Taken from the web version at phone size, with sample notes.

## Run it

```bash
npm install
npm start        # then scan the QR code with Expo Go on an Android phone
npm test         # scheduler, drift pattern, storage and notification handling
npm run typecheck
```

Expo Go is good for looking around. Use the installed app below to judge whether reminders arrive, because Expo Go has its own permissions and background behaviour.

## Install it on an Android phone

This builds an APK on Expo's servers and needs a free Expo account. The source code is uploaded to Expo for the build.

```bash
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
```

Open the link it prints on the phone and install the APK.

## Phone test

In Settings, allow notifications and exact timing, and check battery saving. Then create a 10-minute note and try each of these:

- [ ] The test reminder arrives with the phone locked.
- [ ] A reminder arrives after the app is swiped away from recent apps.
- [ ] **On track** saves an answer without opening the app, with the app open, in the background and swiped away. Check it under Pattern.
- [ ] **Drifted** opens Way back in the same three cases, and later answers still save.
- [ ] **I'm on it** leads to one check 10 minutes later.
- [ ] Reminders still arrive after restarting the phone without opening the app.
- [ ] Reminders arrive in aeroplane mode.
- [ ] Reminders arrive the next morning without opening the app.
- [ ] Hush is silent, and reminders resume without opening the app.
- [ ] A backup can be exported and imported.

## How it fits together

| Path | What it does |
|---|---|
| `src/lib/schedule.ts` | Turns notes into a list of reminders. No phone code, so it is easy to test. |
| `src/lib/notifications.ts` | Makes the phone's schedule match that list, and handles taps. |
| `src/lib/store.ts` | Reads and writes the saved data. |
| `src/lib/actions.ts` | Everything the screens can change. |
| `src/lib/pattern.ts` | Finds the hours when drifting is most common. |
| `src/app/` | The screens. |
