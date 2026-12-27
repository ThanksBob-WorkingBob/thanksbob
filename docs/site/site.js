// Le téléchargement qui correspond à cet ordinateur passe en premier, en plein.
const nav = navigator.userAgent, os = /Android|iPhone|iPad/.test(nav) ? '' : /Windows/.test(nav) ? 'win' : /Mac/.test(nav) ? 'mac' : /Linux/.test(nav) ? 'linux' : '';
const li = os && document.querySelector(`[data-os=${os}]`);
if (li) { li.parentNode.prepend(li); li.firstElementChild.className = 'btn'; }

// Menu du téléphone : il se referme quand on choisit une page, qu'on touche à côté ou avec Échap.
const menu = document.querySelector('.menu');
document.addEventListener('click', e => { if (menu.open && (e.target.closest('.menu a') || !menu.contains(e.target))) menu.open = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.firstElementChild.focus(); } });
