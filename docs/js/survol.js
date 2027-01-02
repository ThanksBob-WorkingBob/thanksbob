// Ce qu'une ligne du menu ne montre plus (demande du propriétaire : une ligne, un titre) se lit ici, à côté d'elle, quand la souris s'y pose ou quand le clavier l'atteint : où elle travaille, sur quelle branche, avec quelle IA, et où elle en est.
/** `dit(id)` : le contenu, ou '' s'il n'y a rien à dire de plus. */
export function survol(dit, { attente = 450 } = {}) {
  let z = null, la = null, t = 0;
  const cacher = () => { clearTimeout(t); la?.removeAttribute('aria-describedby'); la = null; if (z) z.hidden = true; };
  const montrer = () => {
    const b = la, h = b?.isConnected && !document.querySelector('dialog[open]') && dit(+b.dataset.a.slice(5)); if (!h) return cacher();
    if (!z) { z = document.createElement('div'); z.id = 'filc'; z.setAttribute('role', 'tooltip'); }
    if (!z.isConnected) document.body.append(z);
    z.innerHTML = h; z.hidden = false; b.setAttribute('aria-describedby', 'filc');
    const r = b.getBoundingClientRect(); z.style.left = Math.min(r.right + 10, innerWidth - z.offsetWidth - 8) + 'px'; z.style.top = Math.max(8, Math.min(r.top, innerHeight - z.offsetHeight - 8)) + 'px';
  };
  const viser = (b, d) => { if (b === la) return; cacher(); la = b; if (b) t = setTimeout(montrer, d); };
  const ligne = e => e.target.closest?.('nav.side .thr>[data-a^="open:"]') || null;
  document.addEventListener('mouseover', e => { if (!la?.matches(':focus-visible') || ligne(e)) viser(ligne(e), attente); });
  document.addEventListener('focusin', e => { const b = ligne(e); viser(b?.matches(':focus-visible') ? b : null, attente); });
  for (const n of ['mousedown', 'dragstart', 'wheel', 'blur']) addEventListener(n, cacher, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Enter') cacher(); }, true);
  // La liste se repeint pendant que l'IA travaille : la même ligne, repeinte, garde sa carte ; partie, la carte s'en va avec elle.
  new MutationObserver(() => { if (!la || la.isConnected) return; const n = document.querySelector(`nav.side .thr>[data-a="${la.dataset.a}"]`); if (!n) return cacher(); la = n; if (z && !z.hidden) montrer(); }).observe(document.querySelector('#app'), { childList: true, subtree: true });
}
