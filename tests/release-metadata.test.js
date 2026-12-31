const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');

function fixture(t, signature = 'NotSigned') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wayfarer-release-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'release'));
  fs.mkdirSync(path.join(root, 'release', 'win-unpacked', 'resources'), { recursive: true });
  fs.mkdirSync(path.join(root, 'src', 'assets', 'icons'), { recursive: true });
  const icon = Buffer.from('synthetic icon bytes');
  fs.writeFileSync(path.join(root, 'src', 'assets', 'icons', 'wayfarer-diamond-tick.ico'), icon);
  fs.writeFileSync(path.join(root, 'release', 'win-unpacked', 'resources', 'wayfarer-diamond-tick.ico'), icon);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ version: '2.1.9' }));
  const filename = 'Wayfarer-Setup-2.1.9-x64.exe';
  const installer = Buffer.from('synthetic installer bytes');
  fs.writeFileSync(path.join(root, 'release', filename), installer);
  fs.writeFileSync(path.join(root, 'release', filename + '.blockmap'), 'synthetic blockmap');
  const latest = path.join(root, 'release/latest.yml');
  fs.writeFileSync(latest, `version: 2.1.9\npath: ${filename}\nsha512: ${createHash('sha512').update(installer).digest('base64')}\n`);
  const exported = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../scripts/release-metadata.cjs'), 'utf8'), {
    module: exported, process: { platform: 'win32', env: {} },
    require: name => name === 'node:child_process' ? { spawnSync: () => ({ status: 0, stdout: signature }) } : require(name),
  });
  return { root, latest, prepare: () => exported.exports.prepareRelease(root) };
}

test('release metadata matches the website contract and hashes all update assets', t => {
  const release = fixture(t), metadata = release.prepare();
  assert.equal(metadata.channel, 'Local-only');
  assert.match(metadata.note, /Unsigned beta/);
  assert.match(metadata.url, /\/v2\.1\.9\/Wayfarer-Setup-2\.1\.9-x64\.exe$/);
  const lines = fs.readFileSync(path.join(release.root, 'release/SHA256SUMS.txt'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 3);
  for (const line of lines) {
    const [expected, filename] = line.split('  ');
    assert.equal(createHash('sha256').update(fs.readFileSync(path.join(release.root, 'release', filename))).digest('hex'), expected);
  }
});

test('release metadata rejects a stale updater manifest or invalid signature', t => {
  const stale = fixture(t);
  fs.writeFileSync(stale.latest, 'version: 2.1.8\n');
  assert.throws(stale.prepare, /Updater metadata does not match/);
  assert.throws(fixture(t, 'HashMismatch').prepare, /signature could not be validated/);
  assert.doesNotMatch(fixture(t, 'Valid').prepare().note, /unsigned/i);
});

test('release metadata rejects a packaged app without the icon', t => {
  const release = fixture(t);
  fs.rmSync(path.join(release.root, 'release', 'win-unpacked', 'resources', 'wayfarer-diamond-tick.ico'));
  assert.throws(release.prepare, /missing its taskbar icon/);
});
