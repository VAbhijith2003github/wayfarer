# Cloud traffic audit — 29 November 2026

## Cause and scope

Two older test instances continued running the previous polling code after the source was updated. Full workspace reads every 30 seconds and timer reads every 3 seconds could consume roughly 19,000 reads per hour across the two instances with their then-current records. Those test processes were stopped. The installed application and its personal save were not changed.

The replacement Firebase project is `wayfarer-11-2026`; preview access is restricted to `87xIyB3vhoSuZQ8dr6RzsCSJ8rP2`. Old-project sessions are rejected. Use a separate new test profile rather than importing or enabling sync for a personal workspace.

## Changes

| Path | Protection |
| --- | --- |
| Idle workspace and shared timer | React state and one listener pair; no database polling intervals. Local countdown/tray rendering intervals do not read Firestore. |
| Token renewal | Server-timestamp query boundary within the current renderer lifetime; inclusive boundary preserves equal-timestamp updates. A fresh renderer starts a full bounded bootstrap. |
| Workspace queries | Limit 1,001 documents; more than 1,000 pauses sync instead of applying an incomplete result. Rules enforce the query limit. Writes require server `modifiedAt`; deletions use tombstones. |
| All profiles on this computer | Shared allowance per Firebase project: 5,000 estimated reads and 2,000 attempted document writes per Pacific day; 60 requests per minute. |
| Storage of allowance | `%APPDATA%\WayfarerCloudSafety\<project hash>.json`; no task content or credentials. Locked/corrupt metadata fails closed. Separate from Progress and backups. |
| Quota errors | A Firestore 429 persists a pause until the next Pacific day. Retry clicks, network changes, and restarting the test app cannot clear it. |
| REST pages | Reserve 100 reads before requesting a page; paginated legacy imports cannot run beyond the allowance. |
| Uploads | Atomic create-only operation marker; normal uploads need no marker read. A replay reads and verifies its marker, preserving later remote edits. Failed/lost-response writes remain conservatively charged to the allowance. |
| Manual sync | A healthy live connection is kept rather than recreated by each Sync click. |
| Account scope | Both remembered credentials and renderer sync are checked against their configured project/account. No automatic personal-data migration. |
| Website and optional Functions | Same canonical validation/storage service; malformed operations fail before Firestore. Cheap burst gate, shared daily admitted-operation cap, explicit REST storage calls with no quota retry loop and a shared nine-second storage deadline. |

## Verification

- Desktop regression suite: 127 tests passed. Website suite: 26 tests passed.
- Added coverage for allowance sharing/restarts, Pacific rollover and DST, burst control, corrupt/locked metadata, 100 repeated quota retries, project-scoped credentials, and idempotent uploads.
- A simulated 100-record workspace across 24 listener attachments/renewals used 147 accounted listener reads; it did not download all 100 records on every renewal. This excludes separate REST timer reads, rule evaluation costs, and backend activity; it is not a billing measurement.
- Oversized snapshots stop both listeners and apply no partial result. Query removals cannot create false deletions. Renewal failures reach the current account without an automatic retry loop.
- Live read-only check in the new project: the real Firebase SDK delivered both an empty workspace snapshot and the shared-timer snapshot; expected test UID authenticated (200); own missing user document was accessible (404); bounded empty workspace query succeeded (200); another user's path was denied (403). No workspace records were written by this check.
- Hosted Google handoff still needs the new project's server credential deployed to Vercel and an end-to-end check. Automated tests do not prove live delivery.

## Limits and remaining setup

These controls reduce and bound this version's normal application traffic; they cannot guarantee that a shared Firebase quota will never be exhausted. Other computers, older builds, console activity, rule evaluation reads, abusive traffic, and SDK-internal reconnects may consume reads outside the local estimate. A live callback can only stop future reads after its already-delivered snapshot has been billed. Keep the project on Spark and monitor usage; public release requires hosting-level abuse protection and a broader capacity plan.

The 1,000-record live-query ceiling is deliberately conservative for the preview. Larger workspaces need a paginated/bootstrap and change-feed design before lifting it. The cursor is not persisted across application restarts: that avoids advancing past changes that have not been durably applied locally.

The website's 1,000 admitted auth-operation allowance is shared through Firestore (approximately 333 complete three-step logins). Rejected requests can still read its counter, so this is not a distributed denial-of-service protection or a global billable-read cap. Auth request and rate-counter documents have expiry fields; Spark does not automatically remove them without supported TTL/billing setup or an administrative cleanup policy. Expiry is enforced by the handoff logic regardless.

Firebase billing reference: [Firestore pricing](https://firebase.google.com/docs/firestore/pricing), [quotas](https://firebase.google.com/docs/firestore/quotas).
