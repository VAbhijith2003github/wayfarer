<p align="center"><img src="docs/images/banner.svg" alt="Wayfarer â€” your day, brought together. An illustrated focus timer and daily plan." width="100%"></p>

<h1 align="center">Wayfarer Â· Desktop</h1>
<p align="center">A personal workspace for Windows and an Android mobile preview, for plans, focused work, and the little things that add up.</p>

<p align="center">
  <a href="https://github.com/VAbhijith2003github/wayfarer/actions/workflows/test.yml"><img src="https://github.com/VAbhijith2003github/wayfarer/actions/workflows/test.yml/badge.svg" alt="Desktop test status"></a>
  &nbsp; <kbd>Windows</kbd> &nbsp; <kbd>Electron</kbd> &nbsp; <kbd>Node 24.12+</kbd> &nbsp; <kbd>Local-first</kbd>
</p>

<p align="center">
  <a href="#your-workspace">Explore</a> Â·
  <a href="#start-here">Run locally</a> Â·
  <a href="#cloud-with-clear-boundaries">Cloud preview</a> Â·
  <a href="docs/CLOUD.md">Sign-in guide</a> Â·
  <a href="https://github.com/VAbhijith2003github/wayfarer-website">Website repository</a>
</p>

---

## Your workspace

**Plan your day. Give one thing your attention. Come back to what matters.**

| Space | What you can do |
| :--- | :--- |
| **Todayâ€™s overview** | See your plan, focus time, habits, and completed tasks together. |
| **Tasks & projects** | Organize work in Kanban, calendar, list, or timeline; add recurring tasks and scheduled time blocks. |
| **Focus** | Start focus and breaks, choose ambient sounds, use full screen, or keep a small pop-out timer nearby. |
| **Journal** | Write daily pages with rich blocks and return through the calendar. |
| **Habits & progress** | Check in on habits, earn XP, and review focus and completion history. |
| **Make it yours** | Choose themes and fonts, set reminders, and manage local backups. |

```mermaid
flowchart LR
    A[Plan your day] --> B[Make room to focus]
    B --> C[Reflect and check in]
    C --> D[See your progress]
```

*The banner is an illustration, not a screenshot of personal data.*

## Where things stand

| Area | Status |
| :--- | :--- |
| Local desktop workspace | Available in the current app |
| Cloud data sync | Private preview Â· configured test account only |
| Shared focus & break timers | Available when cloud sync is enabled |
| Pause on sleep | Implemented Â· stays paused after wake until you resume |
| Public-site desktop sign-in | Adapter implemented Â· deployment and live handoff check still required |
| Public multi-user cloud access | Not open yet |
| End-to-end encryption & account deletion | Not implemented yet |
| Public installer | Not published by this repository |

> [!NOTE]
> This is the **application source repository**. It does not include an installer, personal workspace files, or a public cloud service ready for general sign-up.

## Start here

### 1. Get the source

Youâ€™ll need **Windows, Git, Node.js 24.12+**, and access to this private repository.

```powershell
git clone https://github.com/VAbhijith2003github/wayfarer.git
cd wayfarer
npm install
```

### 2. Open a separate development workspace

Keep development separate from your installed appâ€™s data:

```powershell
$testProfile = Join-Path $env:LOCALAPPDATA 'WayfarerDev\Device-A'
npm start -- --user-data-dir="$testProfile" --wayfarer-cloud-test --wayfarer-cloud-device=A
```

This opens **test device A** with the cloud-preview controls. Signing in still requires the configured preview account.

<details>
<summary><strong>Try a second test device</strong></summary>

Open another terminal in the same checkout:

```powershell
$testProfile = Join-Path $env:LOCALAPPDATA 'WayfarerDev\Device-B'
npm start -- --user-data-dir="$testProfile" --wayfarer-cloud-test --wayfarer-cloud-device=B
```

Sign in to the same permitted account on both devices. Start focus on one and check the countdown, pause, resume, and end controls on the other. These are two local instances; separate physical computers need their own live check.

</details>

### 3. Run the checks

```powershell
npm test
```

The suite covers planning, recurrence, history, backups, cloud conflicts, shared timers, sleep recovery, and authentication handoffs. [View GitHub Actions results](https://github.com/VAbhijith2003github/wayfarer/actions/workflows/test.yml).

## Android mobile preview

The React Native / Expo app lives in [`mobile/`](mobile/README.md). It preserves the desktop sections and save format with layouts designed for phones. Use the synthetic demo or the configured test account; keep personal saves out of the preview.

```sh
cd mobile
npm ci
npm test
npx expo start --go --lan --port 8083
```

Scan the QR code with SDK 58 compatible Expo Go on Android. The browser preview is for interface checks; native notifications, background behavior and physical-device acceptance still need testing. [Mobile features and limitations](mobile/MOBILE-PARITY.md).

## Cloud, with clear boundaries

Cloud sync supports **tasks, projects, recurring schedules, journals, habits, commitments, completion, XP, and focus history**.

| Whenâ€¦ | Wayfarerâ€¦ |
| :--- | :--- |
| You edit while offline | Keeps changes locally and retries when connected. |
| Devices edit the same synced record | Resolves the conflict using the later server write. |
| Devices act on a shared timer at once | Checks its version so a stale action cannot replace a newer one. |
| An interval is received again | Uses its stable identity to avoid counting it twice. |
| Your computer sleeps | Saves a pause at sleep time; shared pauses reconcile after reconnecting. |

> [!IMPORTANT]
> Cloud records are **not end-to-end encrypted**. Client rules isolate permitted accounts, but Firebase project administrators can currently access stored records.

[Read the cloud and hosted sign-in guide](docs/CLOUD.md) for account restrictions, protected session storage, and public-site handoff setup.

## Your data stays separate

| Data | Location or handling |
| :--- | :--- |
| Installed app workspace | `%APPDATA%\Wayfarer\Progress\progress.json` |
| Development workspace | The separate profile supplied with `--user-data-dir` |
| Local backups | Managed from Data settings and the Progress folder |
| Cloud records | Firebase, when cloud sync is enabled |
| Remembered sign-in | Windows-protected storage through Electron `safeStorage` |

Never point a test build at your personal profile. Saves, backups, passwords, refresh tokens, and service-account keys do not belong in Git.

## Project structure

```text
wayfarer/
├── src/
│   ├── desktop/       Electron services, authentication and local storage
│   ├── domain/        Shared task, recurrence, sync and timer rules
│   ├── renderer/      Pages, features, styles and React components
│   ├── assets/        Icons, images, fonts and audio
│   └── config/        Public Firebase configuration and preview rules
├── mobile/            Android-first React Native / Expo preview
├── tests/             Automated domain, cloud, UI and build checks
├── scripts/           Build and test entry points
├── docs/              Guides and architecture notes
└── dist/              Generated application; ignored by Git
```

`npm run build` assembles a runnable app in `dist/`. `npm start` builds and opens it; `npm test` builds and tests that output. See [the structure guide](docs/STRUCTURE.md) for module boundaries.

## Find your way around the code

| Start with | For |
| :--- | :--- |
| [`main.js`](src/desktop/main.js) Â· [`preload.js`](src/desktop/preload.js) | Windows, tray, desktop integration, and the app bridge |
| [`renderer.jsx`](src/renderer/react/renderer.jsx) Â· [`game.js`](src/domain/game.js) | Interface, focus sessions, completion, and progress rules |
| [`Daily planner`](src/renderer/react/features/planner/PlannerDayView.jsx) Â· [`recurrence.js`](src/domain/recurrence.js) | Daily planning and recurring tasks |
| [`Journal`](src/renderer/react/features/journal/JournalWorkspace.jsx) Â· [`Habits`](src/renderer/react/features/habits/HabitsPage.jsx) | Journaling and habit tracking |
| [`workspace-sync.js`](src/domain/workspace-sync.js) Â· [`Firebase client`](src/renderer/cloud/client.js) | Synced records, accounts, and cloud requests |
| [`live-timer.js`](src/domain/live-timer.js) Â· [`power-pause.js`](src/desktop/power/power-pause.js) | Shared timers and durable sleep pauses |
| [`hosted-sign-in.js`](src/desktop/cloud/hosted-sign-in.js) | Public-site sign-in handoff |
| [`README.txt`](docs/USER_GUIDE.txt) | Existing user guide, XP rules, and update notes |

## One product, two repositories

| Repository | Purpose |
| :--- | :--- |
| **[wayfarer](https://github.com/VAbhijith2003github/wayfarer)** | Desktop and mobile workspaces, local data, timers, and sync clients |
| **[wayfarer-website](https://github.com/VAbhijith2003github/wayfarer-website)** | Product website, downloads, and hosted sign-in backend |

---

<p align="center"><strong>Less noise. A little more direction.</strong><br>Built by <a href="https://github.com/VAbhijith2003github">Abhijith</a>.</p>

Private-source by default. No general open-source license is granted; bundled fonts and third-party assets retain their respective licenses. Older-save validation remains in the domain layer. Retired AI/view modules and localhost sign-in are removed.

React components, shared state, controller boundaries and validation are described in [React architecture](docs/REACT_ARCHITECTURE.md).
