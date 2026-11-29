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

`useCloudSync` keeps incoming records and connection status in React state. The
browser client in `src/renderer/cloud/client.js` uses Firebase Auth and Firestore
with persistent IndexedDB caching and the shared-tab cache manager. It owns one
workspace query and one shared-timer listener. Firebase renews authentication and
reconnects existing listeners; there is no polling or token-expiry reattachment.

Local edits are compared with the local file's last-submitted record baseline.
An SDK batch stages only changed records. The file's dirty entries are cleared
after the SDK cache confirms them; Firebase then owns durable delivery. The UI
shows saved/pending/offline/up-to-date separately. Rejected writes report their
records back to the file adapter for retry. Local Progress files and backups are
retained; they are not a second HTTP transport.

Auth tokens are now necessarily in the browser SDK's memory. A small persistence
adapter keeps their on-disk representation encrypted through Electron safeStorage,
rather than writing the Auth session to browser localStorage or IndexedDB. The
renderer remains sandboxed, with Node disabled, a restrictive CSP, navigation
blocked, and main-frame-only credential IPC. Server/Admin credentials never enter
the app. The system-browser Google handoff keeps its secret verifier in main.

Shared timer actions use an SDK transaction, an explicit version and a replay
marker. The transaction also writes any resulting focus-history record. This is
app-specific coordination: normal offline writes do not make a shared timer safe
to start or control without connectivity. Sleep commands retain their original
suspension time in the local save and retry after waking.

New devices do not publish untouched default areas, blank days or blank journal
entries over existing cloud records. Active-focus protection, tombstones, local
quota safeguards and the preview query ceiling remain. See [CLOUD.md](CLOUD.md)
for limits, native verification and test-account setup.
