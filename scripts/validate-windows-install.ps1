$ErrorActionPreference = 'Stop'
# Never run installer or uninstaller tests in a user's ordinary Windows profile.
if ($env:GITHUB_ACTIONS -ne 'true' -or -not $env:RUNNER_TEMP) { throw 'This check requires a disposable GitHub-hosted Windows runner.' }
$installRoot = Join-Path $env:RUNNER_TEMP 'Wayfarer Installer Check'
$dataRoot = Join-Path $env:APPDATA 'Wayfarer'
$evidence = Join-Path $PSScriptRoot '../.validation/windows-install'
if ((Test-Path -LiteralPath $installRoot) -or (Test-Path -LiteralPath $dataRoot)) { throw 'The runner already contains Wayfarer data; refusing to overwrite it.' }
$existing = Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall' -ErrorAction SilentlyContinue | Get-ItemProperty | Where-Object DisplayName -eq 'Wayfarer'
if ($existing) { throw 'The runner already has an installed Wayfarer.' }
New-Item -ItemType Directory -Force -Path $evidence | Out-Null
$previous = Join-Path $env:RUNNER_TEMP 'Wayfarer-Setup-2.1.8-x64.exe'
Invoke-WebRequest 'https://github.com/VAbhijith2003github/wayfarer/releases/download/v2.1.8/Wayfarer-Setup-2.1.8-x64.exe' -OutFile $previous
if ((Get-FileHash -LiteralPath $previous -Algorithm SHA256).Hash.ToLowerInvariant() -ne 'd9234bfcd52eaae833af7c71ac9915cc5a7532d7351a7ca568e3d243ba7e4e2f') { throw 'Published 2.1.8 installer does not match its published checksum.' }
$installed = Start-Process -FilePath $previous -ArgumentList "/S /D=$installRoot" -PassThru -Wait -WindowStyle Hidden
if ($installed.ExitCode -ne 0) { throw "Previous installer failed: $($installed.ExitCode)" }
$executable = Join-Path $installRoot 'Wayfarer.exe'
if (-not (Get-Item -LiteralPath $executable).VersionInfo.ProductVersion.StartsWith('2.1.8')) { throw 'Previous version was not installed.' }
$startMenuLink = Join-Path ([Environment]::GetFolderPath('Programs')) 'Wayfarer.lnk'
if (-not (Test-Path -LiteralPath $startMenuLink)) { throw 'Installer did not create its Start menu shortcut.' }
$seed = @'
const fs=require('fs'),path=require('path');
const {initialState,enableProductivity,dateKey}=require('./src/domain/game');
const {createStore}=require('./src/desktop/storage/store');
const state=enableProductivity(initialState()),day=dateKey(Date.now());
state.settings.theme='midnight';state.settings.keepInTray=false;state.settings.startInTray=false;
state.quests.push({id:'installer-upgrade-task',title:'Keep this upgrade task',target:25,focus:0,completed:null,project:null,plannedDate:day});
state.days[day]={quests:['installer-upgrade-task'],due:Date.now()+86400000,settled:false};
state.journal[day]='Keep this upgrade journal';
const store=createStore(path.join(process.env.APPDATA,'Wayfarer','Progress'));
store.save(state);store.snapshot();store.exportFile(path.resolve('.validation/windows-install/before-upgrade.json'));
console.log('Seeded disposable workspace and exported its backup.');
'@
node -e $seed
if ($LASTEXITCODE -ne 0) { throw 'Could not seed disposable workspace.' }
node scripts/check-installed-update.cjs $executable
if ($LASTEXITCODE -ne 0) { throw 'Actual updater-driven installation failed.' }
$version = (Get-Content package.json | ConvertFrom-Json).version
for ($attempt=0; $attempt -lt 90; $attempt++) {
  try { if ((Get-Item -LiteralPath $executable).VersionInfo.ProductVersion.StartsWith($version)) { break } } catch {}
  Start-Sleep -Seconds 1
}
if (-not (Get-Item -LiteralPath $executable).VersionInfo.ProductVersion.StartsWith($version)) { throw 'Update did not install the candidate version.' }
if (-not (Test-Path (Join-Path $installRoot 'resources/wayfarer-diamond-tick.ico'))) { throw 'Physical Windows shell icon is missing after update.' }
$verify = @'
const assert=require('assert/strict'),path=require('path');
const {createStore}=require('./src/desktop/storage/store');
const store=createStore(path.join(process.env.APPDATA,'Wayfarer','Progress'));
const state=store.load().state;
assert.equal(state.quests.find(task=>task.id==='installer-upgrade-task').title,'Keep this upgrade task');
assert.ok(Object.values(state.journal).includes('Keep this upgrade journal'));
assert.equal(state.settings.theme,'midnight');
assert.ok(store.listSnapshots().length>0);
console.log('Synthetic task, journal, theme and recovery copies survived.');
'@
node -e $verify
if ($LASTEXITCODE -ne 0) { throw 'Upgrade changed the synthetic workspace.' }
node scripts/smoke-packaged.cjs $executable
if ($LASTEXITCODE -ne 0) { throw 'Installed candidate smoke checks failed.' }
$savePath = Join-Path $dataRoot 'Progress/progress.json'
$beforeUninstall = (Get-FileHash -LiteralPath $savePath).Hash
$uninstaller = Join-Path $installRoot 'Uninstall Wayfarer.exe'
$uninstalled = Start-Process -FilePath $uninstaller -ArgumentList "/S _?=$installRoot" -PassThru -Wait -WindowStyle Hidden
if ($uninstalled.ExitCode -ne 0) { throw "Uninstaller failed: $($uninstalled.ExitCode)" }
for ($attempt=0; $attempt -lt 30 -and (Test-Path -LiteralPath $executable); $attempt++) { Start-Sleep -Seconds 1 }
if (Test-Path -LiteralPath $executable) { throw 'Uninstaller left the application executable behind.' }
if (Test-Path -LiteralPath $startMenuLink) { throw 'Uninstaller left its Start menu shortcut behind.' }
if ((Get-FileHash -LiteralPath $savePath).Hash -ne $beforeUninstall) { throw 'Uninstall changed the saved workspace.' }
node -e $verify
if ($LASTEXITCODE -ne 0) { throw 'Uninstall did not retain readable data.' }
$metadata = Get-Content release/release.json | ConvertFrom-Json
$signature = Get-AuthenticodeSignature -LiteralPath (Join-Path 'release' $metadata.filename)
[pscustomobject]@{Runner=$env:RUNNER_OS;WindowsBuild=[Environment]::OSVersion.VersionString;Candidate=$version;Previous='2.1.8';FreshInstall=$true;UpdaterDrivenUpgrade=$true;DataPreserved=$true;InstalledAppSmoke=$true;UninstallRemovedApp=$true;UninstallPreservedData=$true;InstallerSignature=[string]$signature.Status} | ConvertTo-Json | Set-Content (Join-Path $evidence 'results.json')
Get-Content (Join-Path $evidence 'results.json')
