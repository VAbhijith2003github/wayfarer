# Microsoft Store package

`npm run dist:store` builds the local-only Windows app, checks that its external icon is present, and produces an unsigned MSIX in `release-store/`. Upload that MSIX to Partner Center for Store signing and distribution.

The manifest preserves the existing Wayfarer Flow package identity and the `Assets` folder contains its Store artwork. Increase both `package.json` and the manifest version before the next Store package. Do not install the unsigned MSIX over a personal Store installation for testing.

The Store build uses the manifest's taskbar identity. The separate installer keeps its own Windows app identity and GitHub updater.

The Windows app icon and Store artwork use the same opaque `#29394F` background in default, light, and dark variants. Run `powershell -NoProfile -File scripts/build-app-icons.ps1` after changing the icon artwork. The transparent SVG mark used within the app UI remains separate.
