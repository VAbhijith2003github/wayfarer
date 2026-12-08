# Wayfarer desktop releases

This branch contains the Windows desktop app source and the build setup for the public, local-only edition. The installer is distributed through GitHub Releases, not committed to this branch. Personal workspaces and backups are never included.

## Build on Windows

Use Node.js 24 or newer:

```powershell
npm ci
npm test
npm run dist:win
```

The installer is written to `release/Wayfarer-Setup-<version>-x64.exe`. The build verifies that the packaged app excludes cloud sign-in and sync. See [docs/RELEASING.md](docs/RELEASING.md) for the release steps.

Installed copies keep their local data when the app is updated or uninstalled. Make a backup before upgrading. This edition checks published GitHub Releases for updates and downloads them in the background; a downloaded update installs when the user chooses Quit Wayfarer. The first installation still requires the installer from GitHub Releases.
