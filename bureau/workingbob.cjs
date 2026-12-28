// Fabrique « Working Bob », la deuxième application de ce dossier : npm run paquet:working
// Même code que Thanks Bob (package.json), autre nom, autre icône, installée à côté. principal.js reconnaît son nom et l'ouvre sur le code.
const { build } = require('./package.json');
const icone = '../docs/img/working-bob-512.png', nom = 'WorkingBob-${os}.${ext}';
module.exports = {
  ...build,
  appId: 'app.thanksbob.workingbob', productName: 'Working Bob',
  extraMetadata: { name: 'working-bob', productName: 'Working Bob', description: 'L’IA qui code avec vous', desktopName: 'working-bob.desktop' },
  win: { ...build.win, icon: icone, artifactName: nom.replace('${os}', 'Windows') },
  linux: { ...build.linux, icon: icone, artifactName: nom.replace('${os}', 'Linux'), category: 'Development' },
  // Ses mises à jour ont leur propre fiche (workingbob.yml), à côté de celle de Thanks Bob (latest.yml).
  publish: { provider: 'generic', url: 'https://github.com/mcofirty/thanksbob/releases/latest/download/', channel: 'workingbob' },
};
