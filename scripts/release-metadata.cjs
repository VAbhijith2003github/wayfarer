'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
function prepareRelease(root) {
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('A stable x.y.z release version is required.');
  const filename = `Wayfarer-Setup-${version}-x64.exe`;
  const directory = path.join(root, 'release');
  const packagedIcon = path.join(directory, 'win-unpacked', 'resources', 'wayfarer-diamond-tick.ico');
  const sourceIcon = path.join(root, 'src', 'assets', 'icons', 'wayfarer-diamond-tick.ico');
  if (!fs.existsSync(packagedIcon) || createHash('sha256').update(fs.readFileSync(packagedIcon)).digest('hex') !==
      createHash('sha256').update(fs.readFileSync(sourceIcon)).digest('hex')) {
    throw Error('The packaged installer is missing its taskbar icon.');
  }
  const installer = path.join(directory, filename);
  const bytes = fs.readFileSync(installer);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const sha512 = createHash('sha512').update(bytes).digest('base64');
  const latest = fs.readFileSync(path.join(directory, 'latest.yml'), 'utf8');
  if (!latest.split(/\r?\n/).includes(`version: ${version}`) || !latest.includes(`path: ${filename}`) || !latest.includes(`sha512: ${sha512}`)) {
    throw Error('Updater metadata does not match the release installer.');
  }
  let signed = false;
  if (process.platform === 'win32') {
    const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "Import-Module (Join-Path $PSHOME 'Modules/Microsoft.PowerShell.Security/Microsoft.PowerShell.Security.psd1') -ErrorAction Stop; [Console]::Write([string](Get-AuthenticodeSignature -LiteralPath $env:WAYFARER_RELEASE_INSTALLER).Status)"],
    { encoding: 'utf8', windowsHide: true, env: { ...process.env, WAYFARER_RELEASE_INSTALLER: installer } });
    const status = result.stdout?.trim();
    if (result.status !== 0 || !['Valid', 'NotSigned'].includes(status)) throw Error('Installer signature could not be validated: ' + (status || result.error?.message || result.stderr));
    signed = status === 'Valid';
  }
  const metadata = {
    version, channel: 'Local-only',
    url: `https://github.com/VAbhijith2003github/wayfarer/releases/download/v${version}/${filename}`,
    note: 'Works offline with local saves. Cloud sync is unavailable in this release.' +
      (signed ? '' : ' Unsigned beta installer: Windows may show an unknown-publisher warning.'),
    filename, sha256, size: bytes.length
  };
  const names = [filename, filename + '.blockmap', 'latest.yml'];
  const sums = names.map(name => `${createHash('sha256').update(fs.readFileSync(path.join(directory, name))).digest('hex')}  ${name}`);
  fs.writeFileSync(path.join(directory, 'release.json'), JSON.stringify(metadata, null, 2) + '\n');
  fs.writeFileSync(path.join(directory, 'SHA256SUMS.txt'), sums.join('\n') + '\n');
  return metadata;
}
if (require.main === module) console.log('Prepared release metadata for ' + prepareRelease(path.resolve(__dirname, '..')).filename);
module.exports = { prepareRelease };
