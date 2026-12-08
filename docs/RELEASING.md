# Windows local-only releases

The public Windows edition has no cloud sync or sign-in. Its app files come only from `release-local/`; profiles and saves are never included. The installer preserves the existing Wayfarer data directory and does not delete it on uninstall.

## Build and check

Use Windows and Node 24 or newer:

    npm ci
    npm test
    npm run dist:win

Output: `release/Wayfarer-Setup-<version>-x64.exe`, its `.blockmap`, `release/latest.yml`, `release/SHA256SUMS.txt`, and `release/release.json`. Keep the installer, blockmap, and `latest.yml` from the same build together. The installer is unsigned unless code-signing credentials are configured. Test it in Windows Sandbox or a separate Windows account before publishing. Existing workspace backups remain advisable before upgrades.

## Publish a version

1. Update the version using `npm version patch --no-git-tag-version` (or `minor` / `major`), then commit the intended desktop changes and lockfile. Do not include unrelated mobile changes.
2. Push a matching `vX.Y.Z` tag from `desktop-releases`. The Windows release workflow tests, packages and creates a **draft** GitHub release with the installer, blockmap, and update manifest. Manual workflow runs produce downloadable build artifacts without creating a release.
3. Smoke-test that exact installer, publish the draft, and verify the installer and `latest.yml` download without signing in. Draft releases are invisible to the updater. Keep published versions immutable; ship fixes under a new version.
4. In the website repository run `npm run release:set -- ../wayfarer/release/release.json`. This checks that the public installer exists before updating `public/release.json`. Run `npm test`, then deploy the website. Its Windows button downloads that exact version.

Older versions remain in GitHub Releases. New website visitors receive the version selected in `public/release.json`. Packaged local-only desktop builds check GitHub Releases at startup and every six hours, then download a newer stable version in the background. The tray says when an update is ready. It installs only when the user quits Wayfarer after any unsaved-change prompt; merely closing to the tray does not install it. A Windows shutdown does not start installation.

The first installed build without this updater cannot update itself. Distribute a new installer containing the updater once; later versions can update through GitHub Releases. The release repository must stay public for downloads without user credentials. Code-signing the Windows installer is recommended before public distribution.
