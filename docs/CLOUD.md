# Cloud sync and hosted sign-in

[Back to the desktop overview](../README.md)

## Cloud preview

Cloud account UI is gated behind the explicit cloud-test switch and a custom profile. The current Firebase account restriction and security rules remain preview-only. Sync includes tasks, projects, recurring tasks, journals, habits, commitments, completion, XP and focus history. Running focus/break sessions use one versioned shared timer; sleep pauses are durable and exclude sleep time from history.

Sign-in sessions are encrypted using Electron `safeStorage`. Passwords, refresh tokens, user profiles, backups and service-account keys must never be committed.

## Hosted sign-in

After editing source configuration, run `npm run build` (or `npm start`, which builds automatically).

Google sign-in uses the public website with PKCE, state verification, timeouts, and cancellation. The test build sets `hostedAuthUrl` to `https://wayfarer-website.vercel.app`. The adapter also defaults to this origin if the setting is absent. There is no automatic localhost fallback: if the public backend is unavailable, sign-in reports the failure instead of starting a different flow.

The desktop opens the public page immediately with its public PKCE challenge, state and return scheme. The browser prepares the server request and shows connection failures with a retry action. It receives no secret verifier; the desktop verifies the returned state and the server verifies the challenge during code exchange.

Hosted test mode registers **wayfarer-test://** with its test profile arguments. It does not take over an installed app's **wayfarer://** protocol. The backend returns a one-time code, exchanged with the secret verifier for a Firebase custom token tied to the existing UID. Normal Firebase ID/refresh session handling then applies.

The custom browser handoff and Firebase profile lookup are tested with controlled responses. End-to-end Google authentication and the registered packaged-app return require a deployed backend and a live check. Public multi-user access, end-to-end encryption, and account deletion are not completed by this change.

The Firebase browser API key/configuration is public application configuration. Access must be enforced by Firebase rules and backend identity checks. Never include an Admin SDK service-account key in the desktop app.

## Traffic safeguards and new project

See [the cloud safety audit](CLOUD_SAFETY_AUDIT_2026-11-29.md) for the traffic limits, verification results, new-project setup, and remaining limitations. These are preview safeguards, not a guarantee of unlimited free cloud usage.
