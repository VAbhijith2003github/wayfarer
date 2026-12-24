# Wayfarer desktop releases

`main` contains both mobile and desktop development. `desktop-beta` is the isolated desktop test branch. `desktop-releases` is the production desktop source and contains no mobile app. Promote reviewed desktop changes there before building a public release. The default test build and production installer are local-only. The installer contains an updater but no cloud UI, Firebase configuration, or workspace save. Existing local saves keep their format. Cloud data and encrypted credentials are left untouched on existing devices, but this build does not connect to them. A private cloud preview can still be built explicitly with `npm run build:cloud-preview` for later development.

## Build and check

On Windows with Node 24 or newer:

    npm ci
    npm test
    npm run dist:win
    node scripts/smoke-packaged.cjs
    node scripts/check-updater-download.cjs

The release folder contains `Wayfarer-Setup-<version>-x64.exe`, its `.blockmap`, `latest.yml`, `SHA256SUMS.txt`, and `release.json`. `release-app/` is generated from the same local-only build as the test app. It does not include personal data. The installer is unsigned unless code-signing credentials are configured.

The packaged smoke check uses an isolated synthetic profile and reduced-motion rendering. It checks all routes, timer persistence, backup/restore, and restart without opening personal saves. For final artifact validation, extract the installer's `app-64.7z` payload and pass its `Wayfarer.exe` path as the smoke check's first argument. This validates the payload; it does not replace installation/uninstallation on a clean Windows machine.

The updater check serves this candidate over loopback, rejects unavailable and corrupt downloads, then verifies a successful retry against the release checksum. It never executes the installer. A live published GitHub update and installation still need a two-version check on a disposable machine.

For hosted installer validation, push a reviewed candidate on a `distribution-check-*` branch. The validation-only workflow builds on fresh Windows 2022/2025 runners, installs published 2.1.8, seeds synthetic data, exercises the old app's real update/install-on-approved-quit path against a local candidate feed, runs the installed app smoke checks, and uninstalls while checking retained data. It never publishes a release. `validate-windows-install.ps1` and `check-installed-update.cjs` refuse to execute installers outside the disposable GitHub runner environment. Hosted Windows Server checks do not replace consumer Windows 10/11 notification, sleep/wake or visual acceptance checks.

Production and build dependencies must pass `npm audit --audit-level=moderate`. CI accepts optional `WINDOWS_CSC_LINK` and `WINDOWS_CSC_KEY_PASSWORD` signing secrets. The release metadata checks the actual installer signature and discloses an unsigned beta. Without a signing certificate, treat the output as an unsigned beta rather than a signed public release. Never replace an already published version's assets.

## Promote a tested build

1. Test desktop changes in an isolated profile, then promote the reviewed desktop files from `desktop-beta` to `desktop-releases`. Keep `mobile/` out of the release branch.
2. Bump the version and commit the matching lockfile. Keep a backup of the existing personal save before installing on a machine already in use.
3. Push a matching `vX.Y.Z` tag from `desktop-releases`. CI rejects tags outside that branch, tests, and builds a **draft** release. Review and smoke-test the exact installer before publishing the draft.
4. Publish the draft with its installer, `.blockmap`, and `latest.yml`. The installed updater checks for a higher published version on startup and every six hours. It downloads in the background and installs after an approved **Quit Wayfarer**; closing to the tray does not install it. The first updater-capable version must be installed manually.
5. Update the website's `public/release.json` using its `npm run release:set` command, test, and deploy so new users download the same version.

The installed app and the public download must use this one release artifact. Keep published versions immutable and ship corrections under a new version number.
