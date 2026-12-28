// Le téléchargement qui correspond à cet ordinateur passe en premier, en plein.
const nav = navigator.userAgent, os = /Android|iPhone|iPad/.test(nav) ? '' : /Windows/.test(nav) ? 'win' : /Mac/.test(nav) ? 'mac' : /Linux/.test(nav) ? 'linux' : '';
const li = os && document.querySelector(`[data-os=${os}]`);
if (li) { li.parentNode.prepend(li); li.firstElementChild.className = 'btn'; }

// Menus : ils se referment quand on choisit une page, qu'on touche à côté ou avec Échap.
const menus = [...document.querySelectorAll('.menu')];
document.addEventListener('click', e => {
  const l = e.target.closest('.langues a'); if (l) try { localStorage.setItem('thanksbob-langue', l.lang); } catch {} // l'application s'ouvrira dans cette langue
  for (const m of menus) if (m.open && (e.target.closest('.menu a') || !m.contains(e.target))) m.open = false;
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') for (const m of menus) if (m.open) { m.open = false; m.firstElementChild.focus(); } });
