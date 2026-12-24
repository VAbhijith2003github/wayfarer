const { devDependencies } = require('./package.json');

module.exports = {
  appId: 'Wayfarer.Personal',
  productName: 'Wayfarer',
  electronVersion: devDependencies.electron,
  directories: { app: 'release-app', output: 'release' },
  files: ['**/*'],
  asar: true,
  extraFiles: ['docs/USER_GUIDE.txt', 'docs/THIRD_PARTY_NOTICES.txt'].map(from => ({ from, to: require('node:path').basename(from) })),
  extraResources: [
    { from: 'src/assets/icons/wayfarer-diamond-tick.ico', to: 'wayfarer-diamond-tick.ico' },
    { from: 'src/assets/fonts', to: 'Font Licenses', filter: ['*OFL*'] }
  ],
  npmRebuild: false,
  publish: [{ provider: 'github', owner: 'VAbhijith2003github', repo: 'wayfarer' }],
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'src/assets/icons/wayfarer-diamond-tick.ico',
    executableName: 'Wayfarer',
    artifactName: 'Wayfarer-Setup-${version}-${arch}.${ext}'
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowElevation: false,
    allowToChangeInstallationDirectory: true,
    deleteAppDataOnUninstall: false,
    runAfterFinish: false,
    createDesktopShortcut: true,
    shortcutName: 'Wayfarer'
  }
};
