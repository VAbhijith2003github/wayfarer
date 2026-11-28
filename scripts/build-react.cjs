const { buildSync } = require('esbuild');
buildSync({ entryPoints: { 'react-ui': 'src/react/renderer.jsx', timer: 'src/react/TimerPopup.jsx', 'alarm-popup': 'src/react/AlarmPopup.jsx' }, outdir: '.', bundle: true,
  platform: 'browser', format: 'iife', target: 'chrome144', minify: true,
  define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'eof' });
