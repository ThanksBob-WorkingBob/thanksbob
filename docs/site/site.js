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

// Le téléchargement qui correspond à cet ordinateur passe en premier, en plein.
const nav = navigator.userAgent, os = /Android|iPhone|iPad/.test(nav) ? '' : /Windows/.test(nav) ? 'win' : /Mac/.test(nav) ? 'mac' : /Linux/.test(nav) ? 'linux' : '';
const li = os && document.querySelector(`[data-os=${os}]`);
if (li) { li.parentNode.prepend(li); li.firstElementChild.className = 'btn sombre'; }
