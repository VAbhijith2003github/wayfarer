# React renderer

The desktop renderer now renders JSX components directly. It does not generate
HTML strings, parse screen markup, or create a new React root for each region.
Each desktop window owns one root. The existing styles, CSS classes, domain
rules, Electron IPC and version-1 progress/backup format remain in use.

## Where changes belong

| Location | Responsibility |
| --- | --- |
| `src/renderer/react/renderer.jsx` | Root composition, React action boundary and region updates |
| `src/renderer/react/state/` | Workspace store, provider and `useWorkspace` subscription |
| `src/renderer/react/features/` | Named JSX components with named props, grouped by feature |
| `src/renderer/react/components/` | Reusable date/select fields and primary workspace regions |
| `src/renderer/react/runtime/controllers/` | Feature commands, selection state, desktop subscriptions and scoped DOM interactions |
| `src/renderer/react/runtime/commands/` | Task editing, notifications and focus/window operations |
| `src/renderer/react/useCloudSync.jsx` | Firebase subscription state and offline upload coordination |
| `src/domain/` | Task rules, recurrence, reports, clock calculations and save-compatible data transformations |
| `src/desktop/storage/store.js` | Existing disk persistence and backup implementation |

## State and rendering

`createWorkspace` composes one workspace instance. Its store owns the current
domain object and route. Commands update that object through the existing domain
rules and publish snapshot handles at save boundaries. Components subscribe with
`useSyncExternalStore`; there are no classic-script state globals. Transient form
drafts use uncontrolled React fields and FormData, so an unrelated cloud update
does not reset an in-progress edit. Opening another dialog or replacing a
workspace deliberately resets its form identity.

Primary page content, navigation labels, rank and dialogs render in the main
React tree. Nested virtual chart/history windows and the native date popover use
portals from that same root. No screen HTML parser is shipped. The only raw HTML
boundary is the journal's allowlisted rich-text content, sanitized by
`cleanJournalHtml`; task names, descriptions and other user text are React text.

Feature controllers are instantiated with explicit workspace dependencies.
Business decisions remain outside presentational components. Existing native
dragging, journal selection/caret handling, chart measurement, audio and Electron
operations remain scoped controller effects; they are not replaced with render
side effects. Feature action delegation uses the React workspace boundary.
Native change and fullscreen events retain scoped listeners where React's event
semantics differ. Workspace lifetime management releases subscriptions, root
listeners, timers, audio and observers.

## Compatibility and validation

- No save version change, new persistence keys, personal-data migration or
  installed-app update is part of this renderer change.
- Pure report/date/clock calculations are shared domain modules, rather than
  copies embedded in renderer scripts.
- Integration tests cover routing, task creation/details/editing, focused drafts,
  journal edits, repeat alarms, date selection, populated charts/habits/history,
  offline handoff, subscription recovery and disposal.
- Native Electron screenshot checks use generated test data and independent
  profiles. They do not open personal or existing cloud test saves.

For a new feature, add a component in its feature directory and put its commands
in the matching controller. Keep persistence in the existing save service. Do
not reintroduce HTML templates, a second render root, or document-wide feature
action handlers.
