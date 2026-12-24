# Wayfarer 2.1.9 distribution checklist

Status: candidate for an **unsigned, local-only Windows x64 beta**. Do not describe this as a signed public release or as clean-machine certified.

## Fixed during this audit

- Updated vulnerable dependency branches: production `semver`, build-tool `minimatch` and `tar`, and the lockfile's WebSocket dependency. Both full and production npm audits are clean. Security overrides also travel into the packaged app's install manifest.
- Added dependency-audit gates to desktop test/release CI.
- Updated the Electron runtime from 45.5.0 to the current 45.x patch release, 45.8.2.
- Standardized the desktop metadata channel as `Local-only`, matching the website's release validator.
- Verify updater version, installer name and SHA512 before generating release metadata. SHA256SUMS now covers the installer, blockmap and updater manifest.
- Validate the actual Authenticode status. An unsigned candidate is disclosed as a beta; invalid signatures fail metadata generation. CI supports optional Windows signing secrets.
- Supply Windows with a physical icon outside `app.asar`, for taskbar, tray and shortcut use. The builder embeds the approved transparent diamond-and-tick in the executable and installer.
- Deny secondary windows access to workspace loading and save-folder opening.
- Scan the release tree recursively for private saves, backup directories, environment files and credential/key files. Verify the local-only release has no cloud bundle or configuration.
- Include updated installer/recovery instructions, audio attribution and readable font/software license notices.
- Publish only the current version's installer/blockmap in CI, preserving already published versions. Version 2.1.8 is already public; this candidate is 2.1.9.

## Verification

| Check | Result / boundary |
| --- | --- |
| Desktop automated tests | 188 passed, 0 failed; 2 optional cloud-preview checks skipped for this local-only release. |
| Website automated tests | 26 passed, 0 failed. |
| Full dependency audit | 0 reported vulnerabilities. |
| Packaged production dependency audit | 0 reported vulnerabilities. |
| Release build | Windows NSIS installer, blockmap, updater manifest and release metadata generated successfully. |
| Package privacy and local-only checks | Passed. This is a filesystem/build-content check, not a claim of a full independent security audit. |
| Installer payload | Extracted the actual NSIS payload. Every payload file matches the corresponding packaged output by SHA256. |
| Native icons | Executable and installer icon resources contain the approved transparent tick logo; an external shell-readable ICO is included. |
| Packaged workspace | Actual payload executable opens every workspace route, loads local images, and exposes no renderer `require` or cloud host API. |
| Data persistence | Synthetic task/journal preserved; focus starts, pauses and survives quit/reopen. Backup snapshot, preview and restore work; restored timers stay stopped. No personal save used. |
| Offline rendering | No HTTP(S) requests observed from the smoke-tested local-only renderer. |
| Updater download | Real updater logic against a loopback feed rejects a 503 and corrupt bytes, then downloads and verifies the same candidate successfully. It never executes the installer. |
| Update quit protection | Automated desktop-shell test verifies installation waits for approved quit. |
| Website publication guard | Unpublished 2.1.9 download is rejected; current website metadata is preserved. |
| Fresh hosted Windows installation | Passed on Windows Server 2022 (build 20348) and Windows Server 2025 (build 26100) GitHub-hosted VMs. The previous published installer creates its executable and Start menu shortcut. |
| Real updater-driven upgrade | The installed 2.1.8 app downloads the candidate from a loopback feed, verifies its checksum, keeps the old executable until approved quit, quits, and launches the real NSIS upgrade. Both VMs installed 2.1.9 successfully. |
| Data across actual install/uninstall | Synthetic task, journal, theme and recovery copies survived the upgrade. Uninstall removed the app and shortcut while retaining the saved workspace on both VMs. |
| Public GitHub provider | The real updater resolves published 2.1.8; its public installer URL returns HTTP 200 with the expected size. Candidate 2.1.9 is still unpublished. |
| Signing availability | No local certificate or CI signing credential was available; both hosted builds report `NotSigned`. |

Hosted validation: https://github.com/VAbhijith2003github/wayfarer/actions/runs/51515981283

Both installer jobs passed for application/test commit `dc6ab3a0215e061ce75e623764ea0423e25fcb7b`. The Windows 2022 CI-validated candidate's installer SHA256 is `e50897027aed017126d8eb753c75bb9498980f05edb3e1069a6b09c5eba8a6ab`; keep its matching blockmap, `latest.yml`, `release.json` and checksum file together. This candidate is available in the run's `distribution-validation-windows-2022` artifact. The earlier locally built installer has a different hash and is a separate build.

Run `npm test`, `npm audit --audit-level=moderate`, `npm run dist:win`, `node scripts/smoke-packaged.cjs <payload-executable>`, and `node scripts/check-updater-download.cjs` to reproduce these checks. Raw local evidence is recorded under `.validation/` and the audit chat's workspace `tmp/` directory. Packaged UI smoke tests use reduced-motion mode because unattended Windows compositor animations may not advance.

## Remaining release gates

- [ ] Provision a trusted Windows code-signing certificate for a signed release. No local signing certificate was available in this audit. Do not substitute a self-signed certificate for publisher trust. An explicitly disclosed unsigned beta is a separate distribution choice.
- [x] Perform actual installation, updater-driven NSIS upgrade and uninstall on fresh hosted Windows VMs, with synthetic data and an exported pre-upgrade backup.
- [x] Verify saved data after the actual 2.1.8-to-2.1.9 upgrade and after uninstall.
- [x] Verify the public GitHub update provider and availability of its currently published installer.
- [ ] Run consumer Windows 10/11 acceptance checks without developer tools, including taskbar/tray appearance, notifications, physical sleep/wake and standard-user permissions. The automated VMs are Windows Server developer images; they do not establish these consumer-device results.
- [ ] After publishing the reviewed candidate, repeat the two-version check through the public GitHub feed. The complete installation path passed against a loopback candidate feed; public delivery of 2.1.9 cannot be checked before it is published.
- [ ] Publish only after review. Tag the tested `desktop-releases` commit as `v2.1.9`; do not alter published 2.1.8 assets.
- [ ] Once the installer is public, run the website's `npm run release:set -- <desktop release/release.json>`, test and deploy the website. Do not bypass the public-download availability guard.
- [ ] Collect a short beta test from another machine before broad distribution.

The audit does not purchase/configure signing credentials, publish a release, deploy the website, or claim independent verification of third-party asset provenance. The packaged attribution follows the existing bundled credits and font licenses. Physical sleep/wake, consumer desktop appearance and SmartScreen prompts remain unverified.
