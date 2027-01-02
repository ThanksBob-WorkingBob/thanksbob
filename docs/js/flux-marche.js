// Un flux en marche : chaque agent travaille dans sa propre discussion, remet son résultat au suivant, et la personne valide là où elle l'a demandé.
// Un lancement est une discussion comme pour les autres agents (c.lan) ; `c.lan.fx` garde le schéma du départ et ce qui reste à faire, pour reprendre après une fermeture. Les calculs sont dans flux-regles.js.
import { L } from './langue.js';
import * as F from './flux-regles.js';
import * as M from './lancements.js';

const pause = (ms, s) => new Promise((ok, non) => { const t = setTimeout(ok, ms); s?.addEventListener('abort', () => { clearTimeout(t); non(s.reason); }, { once: true }); });

/** `h` : { carte(question, signal), confier(c, g, x, signal) : ouvre la discussion d'un élément et rend { t, e, stop }, noter(c), attend(id, texte), repondu(id), fini(c), nomApp(id) }. */
export function fluxEnMarche(o, E, h) {
  const arrete = (e = 'arret') => Object.assign(new Error(e), { fin: e });

  /** Fait un élément. Rend { t, choix, ok } ou lève une erreur dont le texte se montre à la personne. */
  async function faire(c, g, j, s) {
    const { t, d, st } = c.lan.fx, b = F.bloc(d, j.b), recu = j.r.map(r => r.t).filter(Boolean).join('\n\n');
    if (b.k === 'att') { const fin = st.dodo[b.id] ||= Date.now() + (b.mn || 60) * 6e4; c.lan.dodo = Math.min(c.lan.dodo || Infinity, fin); h.noter(c); while (Date.now() < fin) await pause(Math.min(60000, fin - Date.now()), s); delete st.dodo[b.id]; if (!Object.keys(st.dodo).length) delete c.lan.dodo; return { t: recu, ok: j.ok }; }
    if (b.k === 'acc') {
      // Ce que la personne lit est ce qui partira : le mail d'origine dit à qui, puis le texte préparé (flux-regles.js, `couvert`).
      const texte = [c.lan.fx.tete, recu].filter(Boolean).join('\n\n').slice(0, 60000), e = M.ouvre(c.lan, { k: 'accord', n: b.n }); h.attend(c.id, texte, e);
      const oui = await h.carte({ fil: c.id, message: L`« ${t.n} » : ${b.n}`, pourquoi: b.s || L`Relisez, puis acceptez. Si l’action suivante envoie autre chose, Bob vous redemande.`, detail: texte, oui: L`Accepter` }, s);
      s.throwIfAborted(); h.repondu(c.id, e); M.ferme(e, { r: oui ? L`Accepté` : L`Refusé` }); h.noter(c); if (oui) return { t: recu, ok: texte };
      const C = F.cas(d, st, b.id), i = C.findIndex(x => x.l.k === 'ret'); if (i < 0) throw arrete('refus'); return { t: L`La personne a refusé ce résultat.` + '\n\n' + recu, choix: [i] };
    }
    // Une action commencée avant une fermeture est peut-être déjà partie : elle ne repart qu'avec un oui.
    if (b.k === 'app') { const par = st.parti ||= {}; if (par[b.id]) { const oui = await h.carte({ fil: c.id, message: L`L’application s’est fermée pendant « ${b.n} ». L’action est peut-être déjà faite. La refaire ?`, detail: b.s, oui: L`Refaire` }, s); s.throwIfAborted(); if (!oui) { delete par[b.id]; return { t: recu }; } } par[b.id] = 1; h.noter(c); }
    const C = b.k === 'ag' ? F.cas(d, st, b.id) : [], m = F.demande(t, b, j) + (C.length ? F.question(C) : ''), e = M.ouvre(c.lan, { k: b.k === 'app' ? 'action' : 'agent', n: b.n }); h.noter(c);
    const x = { t: b.n, m, ...b.e ? { e: 1 } : {}, aps: b.k === 'app' ? [b.app] : b.aps || [], ...b.ia ? { mo: b.ia } : {}, don: c.lan.fx.don, ...j.ok ? { ok: j.ok } : {} };
    let r; try { r = await h.confier(c, g, x, s); } catch (y) { M.ferme(e, { r: y.message, rate: y.name !== 'AbortError', coupee: y.name === 'AbortError' }); h.noter(c); throw y; }
    if (st.parti) delete st.parti[b.id];
    let c2 = C.length ? F.lireChoix(r.t, C.length) : null;
    if (C.length && !c2 && !r.e && !r.stop) { const y = await h.confier(c, g, { ...x, m: `${m}\n\n[Working Bob: your answer below did not end with its NEXT line. Give the same answer again, with it.]\n${r.t}` }, s); if (!y.e && !y.stop) { r = y; c2 = F.lireChoix(y.t, C.length); } }
    const rate = r.e || r.stop || C.length && !c2; M.ferme(e, { r: c2?.t || r.t, rate: !!rate }); h.noter(c);
    if (r.stop) throw arrete('arret'); if (r.e) throw new Error(L`« ${b.n} » n’a pas pu finir.`); if (C.length && !c2) throw new Error(L`« ${b.n} » n’a pas dit quelle suite prendre.`);
    return { t: c2 ? c2.t : r.t, ...c2 ? { choix: c2.c } : {} };
  }

  /** Mène le lancement jusqu'au bout, ou le reprend là où il en était. */
  async function mener(c) {
    const l = c.lan, { t, d, st } = l.fx; let g = c.ms.at(-1); if (!g || g.me) c.ms.push(g = { t: '', m: 'Bob', i: o.nid(), nf: 1, ts: Date.now() });
    const s = new AbortController(), casse = new AbortController(), sig = AbortSignal.any([s.signal, casse.signal]), fin = E.occuper(c, null, s),   // un élément qui échoue arrête ceux qui travaillent à côté
      rendre = E.filles(c.id); l.e = 'cours'; h.noter(c); let etat = 'ok', mot = '';
    try {
      while (st.at.length) {
        if (st.pas >= F.MAX_PAS) { etat = 'rate'; mot = L`Ce flux a fait ${F.MAX_PAS} étapes sans finir : il s’est arrêté.`; break; }
        const tour = F.prets(d, st), lot = await Promise.allSettled(tour.map(async j => { const v = l.fx.vif ||= {}; v[j.b] = F.bloc(d, j.b).k === 'acc' ? 'attend' : 'cours'; try { return { j, r: await faire(c, g, j, sig) }; } catch (e) { casse.abort(); throw e; } finally { delete v[j.b]; } }));
        if (s.signal.aborted) throw s.signal.reason; const rate = lot.filter(x => x.status === 'rejected').sort((a, b) => (a.reason.name === 'AbortError') - (b.reason.name === 'AbortError'))[0]; if (rate) throw rate.reason;
        for (const { value: { j, r } } of lot) { const b = F.bloc(d, j.b), x = F.avancer(d, st, j.b, r.t, r); if (x === 'epuise') throw new Error(L`« ${b.n} » n’est pas satisfait après tous les retours permis.`); if (x === 'aucun') throw new Error(L`« ${b.n} » n’a trouvé aucune suite qui convienne.`); }
        h.noter(c);
      }
    } catch (e) {
      if (s.signal.aborted) { etat = l.tard ? 'tard' : 'stop'; mot = l.tard ? L`Votre accord n’est pas arrivé à temps : ce lancement s’est arrêté. Rien n’est parti.` : L`Lancement arrêté.`; }
      else if (e.fin) { etat = 'stop'; mot = e.fin === 'refus' ? L`Vous avez refusé : rien n’est parti.` : L`Lancement arrêté.`; } else { console.error(e); etat = 'rate'; mot = e.dit || e.message; }
    }
    delete l.tard; delete l.dodo; rendre?.(); fin(); delete g.nf; const sort = st.sorties.map(x => x.t).filter(Boolean).join('\n\n');
    g.t = etat === 'ok' ? sort || L`Le flux « ${t.n} » a fini.` : [sort, mot].filter(Boolean).join('\n\n'); if (etat === 'rate' || etat === 'tard') g.e = 1; if (etat === 'stop') g.stop = 1; c.ts = Date.now(); c.nv = 1; M.finir(l, etat, mot); h.noter(c); h.fini(c, etat, mot);
  }
  return { mener };
}
