// Conditions d'utilisation et autorisations, écrites une seule fois : l'application les montre au premier démarrage (accords.js),
// l'installeur de Windows avant d'installer (conditions.txt). Après un changement de texte : node conditions.js
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

/** À augmenter quand le sens change : chacun relit et accepte de nouveau. */
export const EDITION = 2;
export const conditions = L => [
  [L`L’application`, L`Working Bob fait fonctionner des IA sur votre ordinateur. L’application est gratuite. Si vous branchez une IA avec votre propre compte, son fournisseur vous facture directement.`],
  [L`Les réponses des IA`, L`Une IA peut se tromper. Vérifiez avant de suivre un conseil de santé, d’argent ou de droit, et relisez le code avant de vous en servir.`],
  [L`Vos fichiers`, L`L’application lit les dossiers et les fichiers que vous ouvrez. Dans un dépôt, Bob modifie les fichiers et lance les commandes courantes sans demander. Il demande avant d’effacer en masse, de publier, d’installer depuis Internet ou d’agir hors du dépôt. Vous pouvez choisir qu’il demande à chaque fois, ou jamais. Gardez une sauvegarde de ce qui est important.`],
  [L`Vos données`, L`Vos discussions restent sur cet ordinateur. Elles en sortent seulement si vous utilisez une IA en ligne, la recherche sur Internet, une application reliée ou la synchronisation entre vos appareils.`],
  [L`Les téléchargements`, L`Une IA se télécharge seulement quand vous le demandez. Elle peut peser plusieurs gigaoctets. Chaque IA a sa propre licence, indiquée dans l’application.`],
  [L`Votre usage`, L`N’utilisez pas l’application pour nuire à quelqu’un ou pour faire ce que la loi interdit.`],
];
export const autorisations = L => [
  ['terminal', L`Le terminal et les commandes que je tape`, L`Ils agissent sur tout l’ordinateur. Bob ne peut pas écrire dans le terminal.`],
  ['micro', L`Le micro`, L`Pour dicter et parler à Bob.`],
  ['notifs', L`Les notifications`, L`Pour savoir quand Bob a fini.`],
];

/** Le texte de l'installeur : en français, puis en anglais. */
export function installeur() {
  const x = {}; runInNewContext(readFileSync(new URL('../docs/js/langues/en.js', import.meta.url), 'utf8'), x);
  const fr = t => t[0], en = t => x.DICO[t[0]] || t[0];
  const un = L => [L`Conditions d’utilisation`.toUpperCase(), '', ...conditions(L).flatMap(([t, d]) => [t, d, '']), L`Autorisations`.toUpperCase(), '', L`Au premier démarrage, vous choisissez ce que l’application peut utiliser :`, ...autorisations(L).map(a => '- ' + a[1])].join('\r\n');
  return '\ufeff' + un(fr) + '\r\n\r\n----------------------------------------\r\n\r\n' + un(en) + '\r\n';
}
if (process.argv[1]?.endsWith('conditions.js')) writeFileSync(new URL('conditions.txt', import.meta.url), installeur());
