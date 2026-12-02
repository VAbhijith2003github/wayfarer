# Wayfarer Mobile Preview

Android-first React Native / Expo SDK 58 app using the desktop version-1 workspace and cloud record formats. Porcelain Blue and Montserrat are the defaults.

## Try with Expo Go

```sh
npm ci
npx expo start --go --lan --port 8083
```

Use SDK 58 compatible Expo Go on Android. Connect phone and PC to the same Wi-Fi and scan the terminal QR code. The browser preview checks layouts; it cannot verify Android notifications, permissions or background behavior.

Cloud is opt-in. Sign in with the college test account and enable sync in Account. Other UIDs, including the personal account, are rejected. Do not import personal saves. Google sign-in uses the existing hosted PKCE relay in a development build. Expo Go cannot register its custom return link. Email/password and password reset work with the college user's existing UID when that provider is linked.

## Implemented preview

| Area | Mobile implementation |
| --- | --- |
| Overview | Daily plan, completion, focus totals, XP, dated focus goals and break entry |
| Tasks | Search, projects, list, horizontal Kanban, details, status, editing, soft deletion and recurrence |
| Planner | Day agenda, week/month navigation, schedules, independent blocks, unscheduling and focus history |
| Focus | Focus/breaks, pause/resume, four fullscreen styles, custom background, ambient sound and shared timer controls |
| Journal | Rich editable blocks, ordering, checklists, templates, snapshots and search |
| Habits | Daily checks, month heatmap/table, weekdays, month copy and XP |
| Reports | Global date/project filters, paged daily chart, task/project history, commitments, habits and goals |
| Clock | Clock, stopwatch/laps, countdown, repeating alarms, sound and snooze |
| Notifications | Task-time/daily reminders, paged history, read state and Android alarm actions |
| Settings | Ten themes, nine fonts, 12/24-hour format, bells, durations, backup import/export and recovery-copy export |
| Account | Persistent sign-in, opt-in offline sync, durable outbox and usage safeguards |

These are implemented preview features, not proof of native acceptance. See [MOBILE-PARITY.md](MOBILE-PARITY.md) for gaps.

## Saves and sync

Workspace data is app-private AsyncStorage. Atomic chunk generations preserve the previous committed save if a write is interrupted. JSON exports retain the desktop version-1 format. A recovery copy is kept before importing a backup and can be exported in Settings. Android credentials use SecureStore.

One bounded foreground Firestore workspace listener replaces polling. Local changes update React state and storage first, then enter a persistent outbox. Writes debounce for 750 ms in batches of 20. Server acknowledgements remove only the matching operation; newer edits remain queued. Different records merge independently, with last-write-wins for concurrent edits to one record. Shared timers use transactions and idempotent operation markers; focus intervals deduplicate by shared session/segment. Local timers start offline.

Safeguards: 1,000 workspace records and estimated 3,000 reads / 1,500 writes per Pacific day per installation. Initial queries reserve their maximum and refund unused allowance. These are client safeguards, not Firebase billing caps across devices. Never include admin credentials in the client.

## Verify and build

```sh
npm test
npm run check
npm run bundle:android
npx expo export --platform web --output-dir dist/web
```

Android export checks Metro/Hermes compilation. It does not produce an APK or verify native behavior. For a test APK after Expo login/project linking:

```sh
npx eas-cli@latest build --platform android --profile preview
```

## Structure

`src/screens`: screens; `src/components`: shared mobile UI; `src/cloud`: account/sync/timers; `src/native`: notifications/audio/backups; `useWorkspace.js` and `storageProtocol.js`: state and saves; `workspace.js` and `features.js`: actions; `domain`: desktop pure rules aligned with commit eb463fe.

The installed desktop app and personal saves are independent of this preview. The desktop source lives in the repository root.

Desktop UI alignment (1 December): eight original sidebar sections, desktop palette tokens and icons, focus timer in Overview, task views under Tasks, Journal calendar first, and Cloud Account in Settings. Phone layouts now use five bottom destinations: Overview, Tasks, Journal, Habits and More. More holds Reports, Clock, Notifications and Settings; wide windows retain the sidebar. Task actions use a bottom sheet with the existing buttons and icons. Overview shows compact metrics and a short daily plan; habits open on Today with month history still available. Settings keeps its sticky Save action. The existing palettes, typography, save format and sync behavior are retained.

Journal entry update (2 December): the calendar stays unchanged. Opening an entry uses a compact date/save header, one continuous writing area (14 px body, 16 px headings, 24 px title) and one external formatting toolbar. Snapshot expansion is local UI state. Block actions, templates and search remain under Entry tools. Task Details uses a status selector, aligned persistent Edit/Focus actions, and a Task options sheet for secondary actions. The redundant habit month-history footer is removed; Today/Month remains at the top. `npm test` includes isolated journal, legacy-entry, save-failure, native formatting bridge and Task Details checks.

Phone polish: opening an entry hides the app tabs and redundant chrome. Reading shows a word count; formatting appears for the selected editor. Back leaves editing before returning to the calendar. Entry tools use a short menu with separate add, template, block and search pages. Task Details uses a compact header, readable notes, native status selection and aligned bottom actions. Unchanged focus/blur events do not rewrite journal records.


Latest preview changes (3 December): journal edits remain in a local recovery draft until Save journal commits and queues sync. Snapshots respect finished historical commitments. Focus sound opens in its own sheet, with direct full-screen access. Focus pledges include Every day, Weekdays and Custom focus days, with a fulfilled progress ring. Custom schedules apply from their effective date and preserve earlier targets.

Validation: 49 automated mobile checks passed. Browser checks covered 320 px and 360 px phone layouts, draft recovery, explicit saving, sound/volume, full-screen access, custom-day validation, task calendar/timeline, habit views, and all 30 report dates. Physical Android and live cloud delivery still require acceptance checks.
