# UI regression audit — 30 November 2026

## Scope

Source review covered React-owned DOM changes, nested portals, transitions,
retained native form fields, content-editable selection and listener cleanup.
Automated checks covered Overview, all task views (Kanban, List, Calendar and
Timeline/planner), Journal, Habits, Reports, Clock (clock/timer/stopwatch/alarms),
Notifications, Settings, dialogs, date pickers, the floating timer and alarm popup.

Every new regression test used a synthetic workspace with an in-memory save
adapter. No personal save or installed application was modified. The appearance,
cloud permissions, Firebase data and existing save format were not changed.

## Reproduced and fixed

| Issue | Reproduction / verification |
| --- | --- |
| Journal title showed the previous day's edited title | Edit today's title, open yesterday, then return; each day now shows its own title. |
| Habit month picker disagreed with the visible month | Manually choose December, use Next/Previous/This month; field and month now agree. |
| Journal autosave replaced the text node under the caret | Type with the caret in the middle; autosave now preserves the text node, offset and focus. |
| Journal block refresh appended duplicate editors | Apply a heading shortcut and repeatedly refresh; one editor remains per block. |
| Journal calendar previews duplicated during edits | Repeated title edits now leave one day number and one current preview. |
| Alarm toggle/delete left duplicate or obsolete cards | Toggle repeatedly, delete, then rerender; one card while saved and none after deletion. |
| Notification history disappeared after marking read | Mark all read, receive an alert, scroll and refresh; rows remain visible and current. |
| Reports history disappeared after a filter change | Change project filters without moving the scroll window; matching sessions remain visible. |
| Report chart accumulated event handlers | After four filter renders, a scroll caused five redraws before the fix; now one visible-slice redraw. |

The prior habit Heatmap/Table disappearing-content fix also remains covered.
Repeated task-view and clock-panel switching passed without additional fixes.
History keeps its 20-row rendering window; large chart ranges keep only a visible
slice and nearby days in the SVG. The date-field correction applies to the shared
component used by planner and report filters as well as habits.

## Implementation

React now retains sole ownership of journal blocks, calendar previews and alarm
cards. Their former nested portal updates could append a second tree inside the
first. Journal editable descendants remain browser-owned, and saved HTML is only
applied when it differs from their actual content. Date navigation synchronizes
native dirty fields with their new defaults. History caching checks both the
source and mounted rows rather than only an offset. Chart listeners are aborted
before remount and on workspace disposal.

## Validation and limits

The build and all 126 automated tests passed, including ten new interaction
regression checks. Each reproduced failure was observed before its fix. Existing
save compatibility, cloud behavior, timers, notifications and domain checks passed
in the same full run. Whitespace checks passed.

This was a source and automated interaction audit. It does not certify every
visual layout, monitor size or Windows notification/tray interaction. No live
cloud fixtures or personal-account tests were needed for these UI changes.
