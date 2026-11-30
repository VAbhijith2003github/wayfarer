# College-account cloud validation â€” 30 November 2026

## Scope

The live checks used only the college preview account. Two independent Electron
processes used separate temporary profiles, separate SDK caches and Windows
protected credentials on one Windows PC. This is not a two-physical-device test.
The installed app and personal Progress save were not changed. Personal cloud
access remains outside the preview; the personal account is reserved for real use.
Generic account-isolation unit tests use fake UIDs, not real personal credentials.

## Results

| Check | Result |
| --- | --- |
| Entire build and automated suite | 115 passed, zero failed |
| Protected sign-in survives process restart | Passed |
| Live update to another process without refresh | Passed |
| Parallel edits to different records | Both survived |
| Concurrent edits to the same record | Both converged on the server winner |
| Offline edit survives full process restart | Passed; record absent from server until reconnect |
| Durable queued write reconnects automatically | Passed |
| Offline conflicting edits | Last server commit won and both clients converged |
| Task deletion, reconnect and restart | Passed; task remained hidden in the projected task model |
| Shared focus start | Appeared in the second process |
| Concurrent pause and command replay | One winner, one conflict, replay created no extra interval |
| Resume on A, end on B | Propagated; exactly two unique focus intervals |
| Owner access | Anonymous and unrelated-UID paths rejected |
| Hosted authorization | College UID preserved through begin, complete and exchange |

## Fixes made

- Capture the signed-in UID for each SDK operation and reject an operation if
  authentication changes mid-flight. Snapshot events carry their owner UID.
  A local workspace bound to another UID cannot upload into the new account.
- Wait asynchronously for brief contention on the shared local allowance file.
  Previously, two profiles checking the file simultaneously could cause a false
  sync pause. Real quota errors and corrupt files still fail closed; a stuck lock
  gets a bounded retry and leaves work saved locally. Limits were not raised.
- Wait for the floating-timer subscription in its UI test rather than assuming
  the effect runs within 25 milliseconds.

## Test conditions and limits

The live suite used unique synthetic records in the college workspace. Cleanup
replaced only its own fixture records with deletion tombstones and removed its
own temporary credential/cache profiles. It restored the synthetic timer only
when the saved timer still matched that run. Existing unrelated records were not
edited, and no personal workspace was uploaded or queried by this suite.

The first conflict attempt used Chromium network emulation alone. An existing
connection could still deliver a queued write, invalidating its assumed arrival
order. The passing conflict check explicitly disabled Firestore networking while
staging edits, then re-enabled each client in order. This change was to the test
harness, not a production workaround.

Remaining physical-device checks include two PCs with different clocks, real
network loss, sleep/restart interaction and a future Android client. The 1,000
record preview ceiling, conservative estimated traffic guard and pending public
account lifecycle remain production limits. These checks do not make a guarantee
that Firebase billing quotas can never be exhausted.
