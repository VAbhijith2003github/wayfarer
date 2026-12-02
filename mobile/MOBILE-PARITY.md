# Desktop to mobile parity and verification

Updated 1 December 2026. College test UID only. Personal saves and the installed desktop app are not test fixtures.

## Verified locally

- 31 automated checks: save compatibility, task/XP rules, recurring commitments, schedules, deletion/history, alarms, snapshots, shared intervals, offline outbox, account isolation, HTML sanitization, midnight history, goals, validation and interrupted/Unicode saves.
- Expo dependency compatibility passed; production audit reported zero vulnerabilities.
- Android Hermes and web bundles compile. Rebuild after later code changes.
- Phone-width browser checks: startup/navigation, schedule editor, journal rich editing/persistence, alarm repeat editor, theme save/contrast, reports and habit creation/month views. No console errors during that pass.

## Implemented, requiring device verification

- Android pickers, keyboard, safe areas, typography and touch targets.
- Notification permission/exact alarm access, selected sounds, stop/snooze, cold start, sleep and battery restrictions.
- Fullscreen modes, ambient playback and alarm dismissal.
- Google hosted sign-in/return link in a development build, unavailable in Expo Go.
- SecureStore persistence/renewal and native backup sharing/import/recovery export.
- Live college-account cross-device/offline/conflict/deletion/shared-timer testing with desktop. Pure protocol tests do not replace live acceptance.

## Outstanding platform work

- Planner now uses hourly day/week time grids and a touch schedule editor within Tasks. Visual drag/resize and drag-back still require mobile gesture work.
- Android alarm notifications have stop/snooze actions. Ongoing focus notification controls and an overlay/Picture-in-Picture equivalent still need development and device tests.
- Clock alarms, notification history, settings and daily focus goals remain device-local, matching desktop cloud scope. Workspace records and shared focus timers use the common cloud protocol.
- Continuous ringing while Android suspends/kills the app is not proven. Scheduled notification audio is not an indefinite alarm service.
- Manual backup exports and a pre-import recovery copy exist; the desktop rolling-backup manager is not yet ported.
- Journal core rich blocks/templates/snapshots/search exist. Desktop block shortcuts, inline color/link controls and block-delete undo are not all ported.
- No APK has been built or signed. Expo Go is for review, not production distribution.

Do not call the whole app feature-complete or production-ready until these gaps and native acceptance checks are finished.

UI alignment verified against the installed desktop screens: original eight sidebar sections and SVG icons; actual desktop palette tokens; timer, plan, XP, focus pledge, performance and projects in Overview; task view grouping; calendar-first Journal; monthly Habit tracker; Clock tab order/dial; upcoming reminders plus history; Cloud Account in Settings. Browser phone-width navigation and rendering checks passed. Native phone review remains required.


## Mobile UX repair pass — 1 December 2026

- Habit tracker now has distinct Heatmap and Table views. Table pins habit names while dates scroll; each habit uses one edit entry point. Month/day labels, future-day disabling and saved view selection remain intact.
- Task Calendar has month navigation, dated task counts and a selected-day task list; future recurring occurrences are included. Calendar and Timeline are separate views.
- Opening Task Details/Edit preserves the underlying task view, filters, date and scroll position. Creating a new task clears the old details route.
- Focus controls use two aligned rows. Clock tools use a horizontal native pager, with buttons retained for direct navigation and inactive panels hidden from accessibility.
- Reports restore task and habit follow-through, streaks and focus pledge summaries. Settled commitment results retain historical project outcomes; an open cutoff is excluded. Long history lists load in batches.
- Journal block move/remove controls are behind one Actions button per block. Journal Calendar shows the selected date and entry title above Open page.
- Narrow report/habit control rows reflow; calendar task text uses counts instead of tiny titles. Notifications respect the chosen time format and load 20 history entries per batch.
- Timeline waits for its layout before scrolling to the first entry; week navigation advances seven days. Minimum-height short blocks use separate visual lanes.
- Desktop Settings SVG used a CSS variable unsupported by native SVG; navigation now resolves it to the active theme color.

Verification: 26 automated checks pass and all 44 source modules parse. Phone-width browser checks covered habit toggling/table/editing, calendar dates and details return, report summaries, clock tab paging, journal actions, timeline initial scroll/week navigation, and notification pagination. No browser console errors were recorded. Android Hermes and web exports compile.

Still requires an Android phone: actual finger swiping and nested timeline scrolling, keyboard/open-picker behaviour, large text settings, notification delivery and background/alarm behaviour. These checks do not certify every UI/UX issue as fixed. Desktop files, personal account and installed saves were not changed.


## Navigation, sound and transition pass — 1 December 2026

- Focus volume now uses a 0–100% slider. Changes preview live; the saved preference updates when the slider is released, with unchanged saves skipped. The browser preview has a keyboard-accessible range control.
- Two persistent ambient players load the incoming sound before a 420ms crossfade. Rapid selections cancel stale transitions; Off/pause fades both players out. Loading failures show feedback in the sound panel.
- Sidebar slides from the left with an independently fading backdrop; closing waits for its animation. Task views match desktop's 24px directional slide/fade over 320ms. Reduced Motion skips these animations; native builds use the native animation driver.
- Android Back closes a modal/editor/local panel before navigating section history. Tasks remembers its view history, Journal returns to its calendar, and Clock returns to its clock panel. Normal Android exit is reached only at Overview after app navigation is exhausted.
- Upcoming reminders and history have independent 20-entry batches and Load More controls.

Verification: 29 automated checks pass, including loaded-track handoff, rapid selection cancellation, live volume/mute/disposal and Back priority/history. Expo dependencies are compatible. Android Hermes and web exports compile. Browser checks verified slider keyboard changes, reminder pagination (60 to 40 remaining), sidebar opening/closing and repeated task view changes without console warnings/errors.

Still needs physical Android verification: hardware/predictive Back, perceived animation smoothness and audible crossfades on Expo Go. Personal/installed desktop data remains untouched; no live cloud testing was performed for this UI pass.


## Touch task actions — 1 December 2026

Task rows in Overview, project lists, Kanban, List and Calendar hide their action buttons initially. Tap the task header to reveal Details, Focus and Mark done; tap again to collapse. A subtle down/up chevron indicates the interaction and accessibility exposes the expanded state. Only one row per list expands at once. Completed rows reveal Details only. Android Back collapses expanded actions before leaving the section.

Browser verification: no Details/Mark done buttons initially; tapping an unfinished task reveals all three, tapping a second task collapses the first, Details opens the correct task, tapping again collapses, and completed tasks expose no Mark done button. No console warnings/errors. Android and web exports compile. This is presentation state only; save format and personal desktop data are unchanged.


## Mobile button polish — 1 December 2026

Task actions reveal with a gentle 97% to 100% scale/fade over 180ms; Reduced Motion skips it. Details, Focus and Mark done now fill three equal columns, with Focus subtly highlighted and a full-width Details button for completed tasks. Shared buttons use minimum 44px height/width, 11px labels and more comfortable padding.

Verified in 320px and 360px browser layouts: all three task actions stay on one row at equal widths and 44px height, including narrow Kanban cards; focus controls remain two aligned rows. No browser warnings/errors. Android Hermes and web exports compile. Perceived animation smoothness still needs physical Android review.


## Archive, journal, habits, reports and Settings — 1 December 2026

### Archived tasks

Added Archive task inside Details for unfinished tasks, with the desktop active-focus guard. Archiving removes open commitments while retaining settled outcomes, notes, schedules and focus history. Archived Tasks now has its own searchable list with Details/Restore and no live Focus/Mark done actions. Archived reminders are paused. Browser demo check archived and restored a unique backlog task successfully; the fixture returned to its active state. Save round-trip/history tests pass.

### Journal appearance

The entry now uses the desktop document structure: Journal Notes cover, large borderless page title, date/word count, typographic headings, plain writing surface, quote/callout styling and inline checkboxes/bullets. Formatting appears for the active editor instead of every block. Block/template/search controls remain under Entry tools. Legacy plain entries convert only when edited. Browser checks covered edit/restore of a demo heading, contextual toolbar appearance/disappearance and inline completed checkbox rendering. Native WebView editing/keyboard still requires a physical phone check.

### Habit tracker

Heatmap is a compact all-habit monthly overview, with quick Today checkboxes and a full calendar opened by tapping a habit. Table uses a responsive 3–7 date window with previous/next controls instead of a wide horizontal spreadsheet. All month dates remain reachable. Browser verified day 31, disabled future checks, Today toggling and no page overflow at phone width.

### Reports

A 30-day selection now renders all 30 day bars in one horizontal chart; ranges up to 90 days remain continuous, with bounded 90-day pages for longer custom periods. The range and swipe instruction are explicit. Browser counted 30 bars spanning November 2 to December 1, including 80 minutes on the final day. Automated coverage checks last-day focus and bounded long ranges.

### Sticky Settings and view selector

Save settings sits outside the scroll view in a bottom bar with dirty/saving/saved/error feedback. Browser measured it at the viewport bottom and successfully saved/restored a demo duration while scrolled into the form. Task tabs now use the desktop's unified segmented selector, keeping the directional view animation.

31 automated checks pass; all 53 source modules parse; Android/iOS Hermes and web exports compile. Browser checks recorded no console errors/warnings. Personal accounts, installed desktop files and personal saves were not touched.
