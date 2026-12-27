// Menu des sections, sur téléphone.
document.documentElement.classList.add('js');
const menu = document.getElementById('menu'), haut = menu?.parentNode;
if (menu) {
  menu.hidden = false;
  const ouvrirMenu = oui => { haut.classList.toggle('ouvert', oui); menu.setAttribute('aria-expanded', oui); };
  menu.addEventListener('click', () => ouvrirMenu(!haut.classList.contains('ouvert')));
  haut.querySelector('nav').addEventListener('click', e => { if (e.target.closest('a')) ouvrirMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && haut.classList.contains('ouvert')) { ouvrirMenu(false); menu.focus(); } });
}

// Bouton « Copier » : caché quand le navigateur ne sait pas copier.
const b = document.getElementById('copier');
if (b && navigator.clipboard) {
  b.hidden = false;
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(document.getElementById('cmd').textContent); b.textContent = 'Copié'; }
    catch { b.textContent = 'Copie impossible'; }
    setTimeout(() => { b.textContent = 'Copier'; }, 2000);
  });
}

// Bouton « Installer » : Chrome et Edge préviennent quand l'installation est possible. Ailleurs, le lien et les consignes restent.
const inst = document.getElementById('installer'), ouvrir = document.getElementById('ouvrir');
if (inst) {
const montrer = oui => { inst.hidden = !oui; ouvrir.hidden = oui; };
let invite = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; montrer(true); });
inst.addEventListener('click', async () => {
  if (!invite) return;
  const i = invite;
  invite = null; // une invitation ne sert qu'une fois
  i.prompt();
  await i.userChoice;
  montrer(false);
});
addEventListener('appinstalled', () => { ouvrir.textContent = 'Ouvrir Thanks Bob'; montrer(false); });
}
