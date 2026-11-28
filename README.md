# Wayfarer desktop

Windows Electron workspace for tasks, projects, daily planning, journals, habits, focus timers, and progress history.

This repository contains application source, not personal workspace data or a packaged installer. The companion marketing/authentication website lives in [wayfarer-website](https://github.com/VAbhijith2003github/wayfarer-website).

## Development

Use Node 22+ and install dependencies with `npm install`. Run `npm test` for the regression suite. `npm start` launches Electron; use a separate test profile while developing:

```sh
npm start -- --user-data-dir="C:/path/to/a/disposable-wayfarer-profile" --wayfarer-cloud-test --wayfarer-cloud-device=A
```

Never point a test build at a personal profile. The default installed profile is under `%APPDATA%/Wayfarer`; it is not included here.

## Cloud preview

Cloud account UI is gated behind the explicit cloud-test switch and a custom profile. The current Firebase account restriction and security rules remain preview-only. Sync includes tasks, projects, recurring tasks, journals, habits, commitments, completion, XP and focus history. Running focus/break sessions use one versioned shared timer; sleep pauses are durable and exclude sleep time from history.

Sign-in sessions are encrypted using Electron `safeStorage`. Passwords, refresh tokens, user profiles, backups and service-account keys must never be committed.

## Hosted sign-in

The repository adds a public-site authentication adapter with PKCE, state verification, timeouts, and cancellation. After deploying the companion site's backend, add `hostedAuthUrl` (an HTTPS origin) to `firebase-config.json` in the test build. Without that property, the existing local browser sign-in is retained.

Hosted test mode registers **wayfarer-test://** with its test profile arguments. It does not take over an installed app's **wayfarer://** protocol. The backend returns a one-time code, exchanged with the secret verifier for a Firebase custom token tied to the existing UID. Normal Firebase ID/refresh session handling then applies.

The custom browser handoff and Firebase profile lookup are tested with controlled responses. End-to-end Google authentication and the registered packaged-app return require a deployed backend and a live check. Public multi-user access, end-to-end encryption, and account deletion are not completed by this change.

The Firebase browser API key/configuration is public application configuration. Access must be enforced by Firebase rules and backend identity checks. Never include an Admin SDK service-account key in the desktop app.

## Source and release scope

This import preserves the existing application, including inactive legacy modules needed by compatibility tests. No installed application or personal save was changed when preparing the repository. No general open-source license is granted by this private repository; bundled fonts and other third-party assets retain their respective licenses.

## Existing user guide

WAYFARER 2.0 — PERSONAL PRODUCTIVITY

Extract the entire ZIP, then open Wayfarer.exe. Keep the files together.

Overview: today's focus time, completed tasks, habits, and planned work.
Tasks: Kanban, Calendar, List, and Timeline; drag to organize, schedule,
add descriptions, set focus targets, and create recurring tasks.
Journal: daily pages with a calendar and rich blocks.
Habits: monthly grids and daily check-ins.
Reports: focus history by date range, task, and project.
Settings: focus preferences, ten themes, automatic backups and restore.
All seven focus sound choices are available without purchases.

This edition removes AI chat, camp decorations, the rewards shop, coins,
and role-play. XP rewards, missed-day penalties, and tiers remain active.

TIERS
Novice: 0 XP | Amateur: 100 XP | Intermediate: 300 XP
Advanced: 600 XP | Expert: 1,000 XP | Master: 1,800 XP
Grandmaster: 3,000 XP

TASK AND HABIT RULES
Task completion +20 XP; finish below the focus target with time logged +5.
Complete every daily commitment on time +10 XP; miss a commitment -10 XP.
Habit completion +5 XP; miss an eligible habit day -5 XP at midnight.
Reopening or deleting a completed task reverses its completion award.
Correcting a habit updates its original XP entry.
Penalties can lower your tier. XP is never below zero.

YOUR DATA
Existing tasks, journals, habits, projects, focus sessions, and preferences
carry forward. The save location stays the same:
%APPDATA%\Wayfarer\Progress\progress.json
Updates do not erase your work. Backups are kept in the Progress folder.
Old game-related fields are retained only as inactive historical data for
lossless backup compatibility. No new coins or shop purchases are generated.
Use Settings > Clear all data only when you deliberately want a fresh start.

Extract updates to a new folder and open the new Wayfarer.exe.
Close the previous version first. Keep the extracted application files out
of the Progress folder. Your save and backups are shared between versions;
prefer the current version after migrating.
