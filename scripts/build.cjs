const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');
const packaged = process.argv.includes('--package');
const legacyLocal = process.argv.includes('--local-only');
const cloudPreview = process.argv.includes('--cloud-preview');
if (cloudPreview && (legacyLocal || packaged)) throw Error('Cloud preview cannot be packaged as a release.');
const localOnly = !cloudPreview;
const outputName = packaged ? 'release-app' : legacyLocal ? 'release-local' : 'dist';
const output = path.resolve(root, outputName);
// Only generated output is cleared. Profiles and saves live outside this tree.
if (output !== path.join(root, outputName) || !output.startsWith(root + path.sep)) throw Error('Unexpected build directory.');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
for (const name of ['USER_GUIDE.txt', 'THIRD_PARTY_NOTICES.txt']) fs.copyFileSync(path.join(root, 'docs', name), path.join(output, name));
for (const directory of ['domain', 'assets']) fs.cpSync(path.join(root, 'src', directory), path.join(output, directory), { recursive: true });
fs.cpSync(path.join(root, 'src/renderer'), path.join(output, 'renderer'), {
  recursive: true,
  filter: source => {
    // fs.cp uses extended-length paths on Windows; normalize both operands.
    const relative = path.relative(path.toNamespacedPath(path.join(root, 'src/renderer')), path.toNamespacedPath(source));
    return !['react', 'cloud'].some(directory => relative === directory || relative.startsWith(directory + path.sep));
  }
});

const common = { absWorkingDir: root, bundle: true, legalComments: 'eof', minifySyntax: localOnly, define: { __WAYFARER_LOCAL_ONLY__: String(localOnly) } };
buildSync({ ...common, entryPoints: ['src/desktop/main.js'], outfile: `${outputName}/main.js`,
  platform: 'node', format: 'cjs', target: 'node24', packages: 'external' });
buildSync({ ...common, entryPoints: ['src/desktop/preload.js'], outfile: `${outputName}/preload.js`,
  platform: 'node', format: 'cjs', target: 'node24', external: ['electron'] });
buildSync({ ...common, entryPoints: {
  ...(!localOnly ? { cloud: 'src/renderer/cloud/entry.js' } : {}),
  'react-ui': 'src/renderer/react/renderer.jsx',
  timer: 'src/renderer/react/TimerPopup.jsx',
  'alarm-popup': 'src/renderer/react/AlarmPopup.jsx'
}, outdir: `${outputName}/renderer/generated`, platform: 'browser', format: 'iife', target: 'chrome144', minify: true,
define: { ...common.define, 'process.env.NODE_ENV': '"production"' } });
if (localOnly || packaged) {
  const html = path.join(output, 'renderer/index.html');
  if (localOnly) fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace('<script defer src="generated/cloud.js"></script>', '').replace("https://*.googleapis.com", ''));
  const { version, description, author, dependencies, overrides } = require('../package.json');
  fs.writeFileSync(path.join(output, 'package.json'), JSON.stringify({ name: 'wayfarer', productName: 'Wayfarer', version, description, author, main: 'main.js', dependencies, overrides }, null, 2));
  fs.copyFileSync(path.join(root, 'package-lock.json'), path.join(output, 'package-lock.json'));
}
console.log(`Built desktop app in ${outputName}/ (${cloudPreview ? 'private cloud preview' : 'local only'}).`);
