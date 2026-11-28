# React interface and state-driven sync

The test build renders the workspace with React 19. The existing layout, CSS,
window controls, element IDs, domain rules and local save format are preserved.

## Interface

- `src/renderer/react/WorkspaceShell.jsx` contains the desktop shell in JSX.
- `TimerPopup.jsx` and `AlarmPopup.jsx` render the floating countdown and alarm
  controls as React components, with local state and subscription cleanup.
- `src/renderer/react/renderer.jsx` owns React render roots and component state for pages,
  dialogs, virtualized history, calendar cells and contextual menus.
- Existing view formatters are retained through an HTML-to-React adapter. These
  produce React elements, without `dangerouslySetInnerHTML`. They have not all
  been rewritten as individual JSX components. Existing event handlers and domain
  functions remain in their current modules to preserve behavior during migration.
- The journal still uses its selection-aware rich text editor and HTML sanitizer.
  Imperative countdown drawing and chart measurements also remain local.

Build the locally bundled renderer with `npm run build`; `npm start` and `npm test`
build it automatically. Use Node 24.12 or newer for the current Firebase SDK.

## Sync

`useCloudSync` uses `useState`, `useEffect` and `useRef` to manage local changes,
incoming records, connection state, account scope and consumed remote updates.

1. Local changes save through the existing store and notify the React controller.
2. A short debounce uploads only queued operations, with their existing replay
   protection. There is no 30-second workspace-download interval.
3. `cloud-realtime.js` attaches one user-scoped Firestore collection listener and
   one shared-timer listener in Electron's main process. Only changed records are
   sent to the renderer. Tokens never enter the renderer.
4. Shared timer changes trigger a read for its compare-and-swap version. A single
   local deadline handles expiry. There is no 3-second timer-read interval.
5. Local edits and completed uploads cannot be reverted by an old cached remote
   snapshot. Active focus tasks defer remote application until their interval ends.
6. Sign-out and workspace replacement close listeners. Firebase handles transient
   stream reconnection; terminal errors stop and require reconnecting or **Sync now**.
   Quota exhaustion does not create a rapid automatic retry loop.

Initial subscription, reconnection and changed records still incur Firestore
reads. The client renews authentication near token expiry and reconnects its
token-scoped listeners. That can incur a fresh initial snapshot, but it does not
download an unchanged workspace every 30 seconds. Legacy task import is a one-time
read when enabling an older profile.

No Firestore schema migration, personal save rewrite, expanded access rules or
Admin credentials are required. The installed application is not updated by this
source change.
