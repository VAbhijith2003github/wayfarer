const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');
const output = path.resolve(root, 'dist');
// Only generated output is cleared. Profiles and saves live outside this tree.
if (output !== path.join(root, 'dist') || !output.startsWith(root + path.sep)) throw Error('Unexpected build directory.');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
for (const directory of ['domain', 'assets']) fs.cpSync(path.join(root, 'src', directory), path.join(output, directory), { recursive: true });
fs.cpSync(path.join(root, 'src/renderer'), path.join(output, 'renderer'), {
  recursive: true,
  filter: source => {
    // fs.cp uses extended-length paths on Windows; normalize both operands.
    const relative = path.relative(path.toNamespacedPath(path.join(root, 'src/renderer')), path.toNamespacedPath(source));
    return !['react', 'cloud'].some(directory => relative === directory || relative.startsWith(directory + path.sep));
  }
});

const common = { absWorkingDir: root, bundle: true, legalComments: 'eof' };
buildSync({ ...common, entryPoints: ['src/desktop/main.js'], outfile: 'dist/main.js',
  platform: 'node', format: 'cjs', target: 'node24', packages: 'external' });
buildSync({ ...common, entryPoints: ['src/desktop/preload.js'], outfile: 'dist/preload.js',
  platform: 'node', format: 'cjs', target: 'node24', external: ['electron'] });
buildSync({ ...common, entryPoints: {
  cloud: 'src/renderer/cloud/entry.js',
  'react-ui': 'src/renderer/react/renderer.jsx',
  timer: 'src/renderer/react/TimerPopup.jsx',
  'alarm-popup': 'src/renderer/react/AlarmPopup.jsx'
}, outdir: 'dist/renderer/generated', platform: 'browser', format: 'iife', target: 'chrome144', minify: true,
define: { 'process.env.NODE_ENV': '"production"' } });
console.log('Built desktop app in dist/.');
