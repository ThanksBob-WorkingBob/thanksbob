// Bouton « Copier » : caché quand le navigateur ne sait pas copier.
const b = document.getElementById('copier');
if (navigator.clipboard) {
  b.hidden = false;
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(document.getElementById('cmd').textContent); b.textContent = 'Copié'; }
    catch { b.textContent = 'Copie impossible'; }
    setTimeout(() => { b.textContent = 'Copier'; }, 2000);
  });
}

// Bouton « Installer » : Chrome et Edge préviennent quand l'installation est possible. Ailleurs, le lien et les consignes restent.
const inst = document.getElementById('installer'), ouvrir = document.getElementById('ouvrir');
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
