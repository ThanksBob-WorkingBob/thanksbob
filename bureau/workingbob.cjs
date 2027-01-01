// Fabrique « Working Bob », la deuxième application de ce dossier : npm run paquet:working
// Même code que Thanks Bob (package.json), autre nom, autre icône, installée à côté. principal.js reconnaît son nom et l'ouvre sur le code.
const { build } = require('./package.json');
// Son propre numéro (docs/js/config.js). Il ne peut que monter : une application installée refuse une version plus basse.
const version = /VERSION_WB = '([\d.]+)'/.exec(require('node:fs').readFileSync(require('node:path').join(__dirname, '../docs/js/config.js'), 'utf8'))[1] + (/^\d+$/.test(process.env.AVANCE || '') ? '-avance.' + process.env.AVANCE : '');   // avant-première : version.js
const icone = '../docs/img/working-bob-512.png', nom = 'WorkingBob-${os}.${ext}';
module.exports = {
  ...build,
  appId: 'app.thanksbob.workingbob', productName: 'Working Bob',   // ce nom ne prend pas « Beta » : il dit où sont les réglages et les discussions, et ce que la mise à jour remplace
  extraMetadata: { version, name: 'working-bob', productName: 'Working Bob', description: 'L’IA qui code avec vous', desktopName: 'working-bob.desktop' },
  win: { ...build.win, icon: icone, artifactName: nom.replace('${os}', 'Windows') },
  linux: { ...build.linux, icon: icone, artifactName: nom.replace('${os}', 'Linux'), category: 'Development', desktop: { entry: { Name: 'Working Bob (Beta)' } } },
  nsis: { ...build.nsis, shortcutName: 'Working Bob (Beta)', uninstallDisplayName: 'Working Bob (Beta) ${version}' },
  // Ses mises à jour ont leur propre fiche (workingbob.yml), à côté de celle de Thanks Bob (latest.yml).
  publish: { provider: 'generic', url: 'https://github.com/ThanksBob-WorkingBob/workingbob-appPC/releases/latest/download/', channel: 'workingbob' },
};
