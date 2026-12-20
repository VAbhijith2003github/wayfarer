# Wayfarer desktop releases

The isolated test app and the installed app use the same desktop source. Test new changes with a separate `--user-data-dir` profile before merging a release into `main`. The default test build and production installer are local-only. The installer contains an updater but no cloud UI, Firebase configuration, or workspace save. Existing local saves keep their format. Cloud data and encrypted credentials are left untouched on existing devices, but this build does not connect to them. A private cloud preview can still be built explicitly with `npm run build:cloud-preview` for later development.

## Build and check

On Windows with Node 24 or newer:

    npm ci
    npm test
    npm run dist:win

The release folder contains `Wayfarer-Setup-<version>-x64.exe`, its `.blockmap`, `latest.yml`, `SHA256SUMS.txt`, and `release.json`. `release-app/` is generated from the same local-only build as the test app. It does not include personal data. The installer is unsigned unless code-signing credentials are configured.

## Promote a tested build

1. Test the desktop changes in an isolated profile, then merge the reviewed desktop beta commit into `main`.
2. Bump the version and commit the matching lockfile. Keep a backup of the existing personal save before installing on a machine already in use.
3. Push a matching `vX.Y.Z` tag from `main`. CI tests and builds a **draft** release. Review and smoke-test the exact installer before publishing the draft.
4. Publish the draft with its installer, `.blockmap`, and `latest.yml`. The installed updater checks for a higher published version on startup and every six hours. It downloads in the background and installs after an approved **Quit Wayfarer**; closing to the tray does not install it. The first updater-capable version must be installed manually.
5. Update the website's `public/release.json` using its `npm run release:set` command, test, and deploy so new users download the same version.

The installed app and the public download must use this one release artifact. Keep published versions immutable and ship corrections under a new version number.
