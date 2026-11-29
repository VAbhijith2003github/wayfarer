# Desktop repository structure

The repository separates editable source from generated runtime files. Moving
these files does not migrate, read or rewrite an installed user's workspace.

| Directory | Responsibility |
| --- | --- |
| `src/desktop/` | Electron startup and preload; `cloud/`, `storage/`, and `power/` services |
| `src/domain/` | Shared state transitions, recurrence, reminders and sync records |
| `src/renderer/` | HTML entry pages and app orchestration |
| `src/renderer/react/features/` | Modular JSX task views, planner, journal, reports, habits and clock |
| `src/renderer/react/` | One React root, shared workspace store, reusable controls and sync hooks |
| `src/renderer/react/runtime/` | Scoped feature controllers, commands and subscription cleanup |
| `src/renderer/styles/` | Existing themes and component styling |
| `src/assets/` | Icons, images, licensed fonts and recordings |
| `src/config/` | Public Firebase app configuration and Firestore client rules |
| `src/renderer/cloud/` | Browser Firebase client, Auth/cache setup and SDK batching |
| `tests/` | Domain, storage, cloud, UI and runtime asset checks |
| `scripts/` | Cross-platform build and test commands |
| `dist/` | Ignored build output; the package entry point is `dist/main.js` |

## Build and run

Use Node 24.12 or newer and run `npm ci`, then `npm start` with a separate
`--user-data-dir` when testing. `npm start` runs the build automatically.

The build bundles Electron startup and preload, bundles React into
`dist/renderer/generated/`, and copies renderer modules, domain scripts and assets
into matching runtime folders. Firebase and React are bundled browser build
dependencies; the desktop main process no longer imports a Node Firebase SDK.
The test runtime is Electron 45.5.0. It clears only the repository's generated `dist/`
directory. Source and personal profiles are never build-cleanup targets.

`npm test` builds first and runs every `tests/*.test.js` file. The UI tests open
the built pages with mocked desktop services. The build test checks runtime
scripts, styles, fonts, audio and icon paths.

## Compatibility

The save format and active domain behavior are retained. Older-save reward rules
live in `src/domain/rewards.js`; retired AI, reward screens and localhost sign-in
modules were removed. The installed
application and the separate `outputs/Wayfarer` development runtime are not
overwritten by this repository reorganization.

See [React architecture](REACT_ARCHITECTURE.md) for the component and state boundaries.
