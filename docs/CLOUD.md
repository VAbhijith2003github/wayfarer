# Cloud sync and hosted sign-in

[Back to the desktop overview](../README.md)

## Client SDK architecture

The installed app exposes Cloud Account settings, with sync disabled until the
user signs in and confirms the first upload to the displayed account. The
configured personal and college accounts have separate UID-scoped workspaces.
Cloud-test profiles remain restricted to the college preview UID and use their
own local save, credential storage and `wayfarer-test` protocol. Normal installed
sign-in uses the `wayfarer` protocol. Signing in alone does not upload records.

```text
React/local workspace edit
  -> local Progress save + dirty-record comparison
  -> Firebase client SDK batch
  -> persistent IndexedDB cache / SDK write queue
  -> Firestore
  -> onSnapshot on other devices
  -> React state + local Progress mirror
```

Firebase Auth owns session restoration and token renewal. Firestore owns offline
cache access, pending network writes, replay/reconnection and snapshot updates.
There is no custom desktop Firestore REST client, workspace receipt collection,
token-refresh loop, timestamp reconnect cursor, or old cloud-task import transport.
The schema still uses one JSON payload per logical task, project, journal entry,
habit, commitment day, session, area or planner block. XP travels with its source.
Local file change tracking remains necessary to integrate existing saves, detect
deletions and defer changes to active focus tasks; it is not replaced with a new
save format or a cloud-only database. Startup reconciles dirty file records with
SDK-cached operation IDs before enabling the live query, so an interrupted local
handoff does not normally re-submit an already cached operation. Progress files
and IndexedDB are separate stores, not one atomic transaction; interruption during
the handoff and cache eviction remain explicit production-readiness test cases.

Workspace edits use server timestamps. Remote updates flow through one bounded
collection listener and one timer listener; timer snapshots are reused without
an extra document request for each event. A normal changed workspace record now
uses one document write instead of a record-plus-receipt pair. Firebase's normal
document last-write-wins policy applies. Shared timers additionally require SDK
transactions and replay markers to avoid double intervals, stale commands and
sleep-time corrections overwriting a newer explicit action. Starting shared focus
first waits for SDK confirmation of queued task writes; timer snapshots that arrive
before their tasks are retried from cache when the workspace snapshot is applied.

## Local storage and account scope

- Existing local saves: `<test profile>/Progress/progress.json`, with existing backup behavior.
- Firestore cache and pending writes: Chromium IndexedDB in the same isolated test profile.
- SDK Auth persistence: `<test profile>/firebase-wayfarer-11-2026.bin`, encrypted by Electron safeStorage.
- Existing `cloud-session.bin` files are left intact; the SDK preview requires a fresh sign-in.
- Credentials are project-scoped and the configured UID must match before sync starts.
- No Analytics SDK or Admin/server credential is bundled into the desktop app.

The main process handles protected storage, traffic allowance metadata and the
system-browser PKCE handoff. The renderer uses the browser SDK because persistent
Firestore caching is not available in the Node client environment. The shared-tab
cache manager avoids an exclusive stale-lease fallback during rapid app restarts.
The SDK persistence initializer is intentionally used because its promise rejects
if durable storage cannot initialize. The newer cache factory can silently fall
back to memory; acknowledging that as durable would risk losing an offline upload.
This initializer is deprecated but supported by the pinned SDK; any SDK upgrade
must retain an explicit durability check and pass the native restart test.

## Verification

The new native check uses real Chromium, the bundled Firebase SDK and Windows
protected storage. It signs into the configured test account, performs read-only
cloud queries, disables Firestore networking, queues one synthetic project locally,
closes the process, then starts a second process with networking still disabled.
The second process must restore both the account and the pending cached record.
Its temporary profile is removed without uploading that synthetic project.

Run `npm run test:offline` with `WAYFARER_TEST_EMAIL` and `WAYFARER_TEST_PASSWORD`
set in the environment. Neither value is committed, passed as a command-line
argument or printed. This optional live check is not part of credential-free CI.

On 29 November 2026, the native restart check passed on Electron 45.5.0. A separate
live two-process check also verified that the SDK automatically delivered the
queued write after reconnecting and a second already-running client received it
without refreshing. That check tombstoned its own synthetic project afterward;
it did not access or change the installed app's personal save. The [30 November validation report](CLOUD_VALIDATION_2026-11-30.md) records live
concurrent-edit, offline-conflict, deletion and shared-timer checks. Expiry and
sleep corrections remain covered by SDK transaction doubles and the domain suite;
no personal focus session was controlled in testing.

The regular suite covers the React bridge, default-value protection on a new
device, offline staging, cached reads, account restriction, rejected writes,
listener cleanup, quotas, timer conflicts, storage/backup compatibility and active
UI routes. Tests of removed REST/localhost/retired AI implementations were replaced
or removed with those implementations, rather than retained as unused code.

## Limits and hosted authentication

The conservative preview guard remains: 5,000 estimated reads and 2,000 attempted
writes per device/project/Pacific day, shared across profiles, plus a burst limit.
Queries are limited to 1,001 results and pause instead of applying a workspace
larger than 1,000 records. This preview ceiling needs a larger-data strategy before
public release. SDK-internal reconnects and queued-write delivery are not an exact
billing meter; guards cannot guarantee a shared Firebase project will never
exhaust its quota. Persisted cache improves reuse but does not make reads free.

Google sign-in still opens `https://wayfarer-website.vercel.app` in the system
browser. The backend verifies its one-time PKCE handoff and supplies a custom token;
the desktop client SDK signs in with that token. There is no localhost fallback.
The live hosted handoff was verified with the college preview account on
30 November 2026. The backend returned a custom token for that same account.

Public multi-user access, end-to-end encryption and account deletion are separate
product work. Published rules allow only the two configured accounts, each
restricted to its own UID path. Production UI hides sample-task controls, retains
the Wayfarer title and asks for account confirmation before its first sync. The earlier
[quota incident audit](CLOUD_SAFETY_AUDIT_2026-11-29.md) is historical; its REST,
cursor and legacy-import implementation details are superseded by this document.

References: [Firebase offline persistence](https://firebase.google.com/docs/firestore/manage-data/enable-offline),
[Auth dependencies](https://firebase.google.com/docs/auth/web/custom-dependencies),
[Firestore billing](https://firebase.google.com/docs/firestore/pricing).
