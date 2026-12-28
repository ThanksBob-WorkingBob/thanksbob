// Deux temps : les conditions d'utilisation, puis les autorisations. Rien n'est envoyé avant la fin.
(async () => {
  const d = await accord.lire(); if (!d) return;
  document.documentElement.lang = d.langue;
  const f = document.querySelector('#f'), e = (n, t, ...l) => { const x = document.createElement(n); if (t) x.textContent = t.replace(/« /g, '«\u00a0').replace(/ (?=[»?!:;])/g, '\u00a0'); x.append(...l); return x; };
  const bascule = (id, on, titre, texte) => { const i = e('input'); i.type = 'checkbox'; i.id = id; i.checked = on; i.setAttribute('role', 'switch'); return e('label', '', e('span', '', e('b', titre), ...texte ? [e('small', texte)] : []), i); };
  function montrer(titre, corps, mot, suite, lu) {
    const pied = e('footer'), b = e('div'), non = e('button', d.mots.non), ok = e('button', mot), h = e('h1', titre); h.tabIndex = -1; b.className = 'b';
    if (lu) { const l = bascule('lu', false, d.mots.lu); l.className = 'lu'; pied.append(l); ok.disabled = true; l.addEventListener('change', () => { ok.disabled = !document.querySelector('#lu').checked; }); }
    ok.type = 'submit'; non.type = 'button'; non.addEventListener('click', () => accord.dire(null));
    b.append(non, ok); pied.append(b); f.replaceChildren(e('main', '', h, ...corps), pied); f.onsubmit = x => { x.preventDefault(); suite(); }; h.focus();
  }
  function autorisations() {
    const choix = e('div', '', ...d.autorisations.map(([k, t, x, on]) => bascule(k, on, t, x))); choix.className = 'choix';
    montrer(d.mots.autorisations, [e('p', d.mots.choix), choix], d.mots.fin, () => accord.dire(Object.fromEntries(d.autorisations.map(([k]) => [k, document.querySelector('#' + k).checked]))));
  }
  if (d.deja) return autorisations();
  const lire = e('div', '', ...d.conditions.flatMap(([t, x]) => [e('h3', t), e('p', x)])); lire.className = 'lire';
  montrer(d.mots.conditions, [lire], d.mots.ok, autorisations, true);
})();
