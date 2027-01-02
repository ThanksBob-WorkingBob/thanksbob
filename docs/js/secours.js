// Dernier recours : l'application n'a pas pu s'ouvrir. Au lieu d'une page blanche, un écran simple dit quoi faire.
// Ce fichier ne dépend d'aucun autre : c'est justement quand les autres échouent qu'il sert. L'erreur reste dans la console.
(() => {
  const L = (t, ...v) => { const k = t.reduce((a, x, i) => a + '{' + (i - 1) + '}' + x); return String((globalThis.DICO || {})[k] ?? k).replace(/\{(\d)\}/g, (m, i) => v[i]); };
  const app = () => document.querySelector('#app');
  let montre = false;
  const bouton = (t, f, c = '') => { const b = document.createElement('button'); b.className = 'btn ' + c; b.textContent = t; b.addEventListener('click', f); return b; };
  const ecran = (titre, textes, boutons) => {
    const m = document.createElement('main'), h = document.createElement('h1'); m.className = 'secours'; m.setAttribute('role', 'alert'); m.style.cssText = 'max-width:30rem;margin:12vh auto 0;padding:1.5rem;display:block;text-align:center'; h.textContent = titre; m.append(h);
    for (const t of textes) { const p = document.createElement('p'); p.textContent = t; m.append(p); }
    m.append(...boutons); app().replaceChildren(m); h.tabIndex = -1; h.style.outline = 'none'; h.focus();
  };
  /** Ce qui est gardé sur l'appareil, tel quel : sans les clés ni les accès, qui ne vont dans aucune copie. */
  const copie = async () => {
    const o = { le: new Date().toISOString(), thanksbob1: null, base: {} };
    try { o.thanksbob1 = localStorage.getItem('thanksbob1'); } catch {}
    try {
      await new Promise((ok, non) => {
        const r = indexedDB.open('thanksbob'); r.onerror = () => non(r.error);
        r.onsuccess = () => {
          const d = r.result, noms = ['etat', 'chats'].filter(n => d.objectStoreNames.contains(n)); if (!noms.length) { d.close(); return ok(); }
          const t = d.transaction(noms); t.oncomplete = () => { d.close(); ok(); }; t.onerror = t.onabort = () => { d.close(); non(t.error); };
          for (const n of noms) { const s = t.objectStore(n), k = s.getAllKeys(), v = s.getAll(); v.onsuccess = () => { o.base[n] = k.result.map((c, i) => [c, v.result[i]]); }; }
        };
      });
    } catch (e) { console.error('secours', e); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' })); a.download = 'workingbob-donnees-' + o.le.slice(0, 10) + '.json'; a.click();
  };
  const effacer = async () => {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('thanksbob') && k !== 'thanksbob-langue') localStorage.removeItem(k); } catch {}
    try { await new Promise(ok => { const r = indexedDB.deleteDatabase('thanksbob'); r.onsuccess = r.onerror = r.onblocked = () => ok(); }); } catch {}
    location.reload();
  };
  const zero = () => ecran(L`Repartir de zéro ?`, [L`Les discussions, les souvenirs et les réglages gardés sur cet appareil seront effacés. Téléchargez d’abord une sauvegarde : elle peut servir à les retrouver.`], [bouton(L`Télécharger une sauvegarde`, copie), bouton(L`Tout effacer et repartir`, effacer, 'alt'), bouton(L`Annuler`, accueil, 'alt')]);
  const TITRE = () => L`L’application n’a pas pu s’ouvrir`;
  const accueil = () => ecran(TITRE(), [L`Quelque chose l’empêche de démarrer : les données gardées sur cet appareil sont peut-être abîmées. Rien n’a été effacé.`], [bouton(L`Réessayer`, () => location.reload()), bouton(L`Repartir de zéro`, zero, 'alt')]);
  // Une erreur avant le premier écran : rien n'est encore montré, donc l'application ne s'est pas ouverte.
  const voir = (e, charge) => {
    if (montre || !app() || app().querySelector('main')) return; montre = true;
    console.error('secours : l’application ne s’est pas ouverte', e?.error || e?.reason || e?.message || e);
    if (charge) ecran(TITRE(), [L`Un fichier de l’application n’a pas pu être chargé. Vérifiez votre connexion, puis réessayez.`], [bouton(L`Réessayer`, () => location.reload())]); else accueil();
  };
  // Un script de l'application qui ne se charge pas (pas d'Internet) n'est pas une donnée abîmée : on ne propose pas d'effacer.
  addEventListener('error', e => { if (e.target === window) voir(e); else if (e.target?.tagName === 'SCRIPT' && e.target.type === 'module') voir(e, true); }, true);
  addEventListener('unhandledrejection', e => voir(e));
})();
