const { devDependencies } = require('./package.json');

module.exports = {
  appId: 'Wayfarer.Personal',
  productName: 'Wayfarer',
  electronVersion: devDependencies.electron,
  directories: { app: 'release-local', output: 'release' },
  files: ['**/*'],
  asar: true,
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
