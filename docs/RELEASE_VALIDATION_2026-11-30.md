# Pre-installation validation — 30 November 2026

The full build and **136 automated tests passed**, with zero failures or skips.
Five additional compatibility checks passed against the actual installed app's
save implementation. No installed application files or personal saves were changed.

## Results and evidence boundaries

| Remaining area | Result | What was actually exercised |
| --- | --- | --- |
| Ten themes | Automated pass | Every picker choice persists; primary, secondary and action text palette pairs meet 4.5:1 contrast. This is not a pixel/layout audit. |
| Nine fonts | Automated pass | Every selection applies and remains selected after a settings rerender. Native font rendering and wrapping remain unchecked. |
| Four full-screen modes | Automated pass after fix | Open and close from Overview before a timer exists, readable digits and close-button focus. Fullscreen APIs are simulated in this check. |
| Keyboard handlers | Automated pass | Escape closes the date picker and restores focus; report arrows/Home select a single day. Physical Tab order and native modal focus trapping remain unchecked. |
| Window/tray controls | Automated pass | Actual main-process handlers minimize, toggle maximize, hide on close without quitting, and reopen the requested screen. Electron windows/tray are test doubles. |
| Minimized alarm stop paths | Automated pass | Popup, tray and toast action all signal the correct alarm token and dismiss the popup; unknown senders are rejected. Real Windows popup/banner delivery remains unchecked. |
| Pop-out lifecycle | Automated pass | Focus completion keeps a break offer, tray Start Break dispatches it, dismissal/reopening works, and shutdown cleans up. |
| Upgrade/save compatibility | Pass against installed code | Synthetic installed-version save loads in the new store, initializes without record loss, saves/exports, and remains readable by the old store. |
| Backup rollback | Pass against installed code | Restore the dated pre-upgrade backup with the old store; the original records return and the edited state remains in a before-restore recovery point. |
| Actual installer replacement | Not tested | No packaged release was installed or substituted into Program Files. |
| Minimum/large window layouts and live Windows interaction | Pending | The secondary desktop client fails with “failed to write kernel assets / path not found.” Direct desktop inventory recovered, but attaching to the test window reports it is minimized; a manual restore is pending. |

## Bugs found and fixed

1. Opening full screen without an active timer referenced `remaining` outside its
   scope. The handler now calculates the value before drawing. The regression
   failed before the fix and passed for Plain, Custom Background, Analog Dial and
   Flip Clock afterward.
2. Today's habit date used the panel color as its foreground. This produced
   2.04:1 contrast in Slate & Ember and 2.97:1 in Editor Dark. Using the palette's
   action foreground fixes both; the selected-date check passes across all ten
   themes without changing their palettes.

## Reproducing local save compatibility

Run from the repository, using the installed **application code** directory, never
the personal Progress directory:

```powershell
node scripts/check-installed-save-compat.cjs `
  "$env:LOCALAPPDATA\Programs\Wayfarer\resources\app" `
  "D:\codex\2026-11-06\i-wa\work\release-validation"
```

The script creates a new randomly named synthetic directory, dated backup and
JSON result. It does not open the installed user profile. Its fixture includes
open/completed/deleted tasks, descriptions, projects, historical intervals,
recurrence, commitments, journals, habit checkmarks, XP, planner blocks, alarms,
stopwatch state, notification history and preferences. Both stores retain the
existing version-1 format. This validates local data round-tripping, not a physical
installer or compatibility of an active shared timer with the old application.
Downgrading should restore the pre-upgrade backup rather than carry an active
shared cloud timer into the older app.

## Still required before installation approval

- Live layouts at the supported 780×620 minimum and a large/maximized window,
  including scrolling and long titles across task views, journal and settings.
- Physical keyboard Tab/Shift+Tab navigation and native dialog focus behavior.
- Real tray reopen/close behavior, a minimized ringing alarm and live Windows
  notification sender/action delivery.
- Staged release installation and rollback without touching the working profile.

These remaining checks are not marked as passed by unit tests. Personal cloud
access and personal-account migration were not enabled or tested.
