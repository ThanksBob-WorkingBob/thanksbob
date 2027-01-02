// Bob dans l'éditeur de code : la suite proposée pendant l'écriture (Tab), la modification sur place (Ctrl + I), les erreurs soulignées,
// et la nouvelle vérification après une correction. Le texte des demandes est dans propose.js.
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { differences } from './depot.js';
import { secret } from './dossier.js';
import { demandePlace, demandeSuite, codeDe, erreursDe, fenetre, lireSuite, refusDe } from './propose.js';

const c_ = encodeURIComponent;
/** `h` : { regl, proj() (le dossier ouvert), ed() (l'éditeur), lancer, peindre } */
export function aideEditeur(o, E, h) {
  const { btn, conv, dlg, toast } = o; let verif = null;
  /** L'IA de l'éditeur : celle des réglages, sinon celle des petits textes, sinon celle de la discussion. Jamais un abonnement : il répond trop lentement pour ça. Une modification demandée, elle, peut l'attendre. */
  const ia = (cle = 'tabia') => { const l = o.prets().filter(x => !x.cli); return l.find(x => x.id === h.regl()[cle]) || o.petiteIa(); };
  const occupee = x => !x.serveur && E.travail;   // une IA de l'appareil ne fait qu'une chose à la fois
  const etat = () => { const p = h.proj(), t = p?.etats.get(p.actif); return t && t.fige === undefined ? { p: p.actif, t } : null; };

  async function suite({ texte, pos, signal }) {
    const e = etat(), x = h.regl().tab && e && !secret(e.p) && ia(); if (!x || occupee(x) || texte.length > 400000) return [];
    const f = fenetre(texte, pos), faits = e.t.h0 === undefined ? '' : differences(e.t.h0, texte, 40).l.map(([k, t]) => k + t).join('\n').slice(0, 2000), [s, d] = demandeSuite(e.p, texte, pos, f, faits);
    return lireSuite(await o.courte(x, s, d, 1200, signal), texte, pos, f);
  }
  async function surplace({ consigne, texte, from, to, signal }) {
    const e = etat(); if (!e || secret(e.p)) throw Object.assign(new Error('secret'), { dit: L`Fichier secret : jamais montré à une IA` });
    const m = o.mod(), x = m && !m.cli ? m : ia() || m; if (!x) throw Object.assign(new Error('ia'), { dit: L`Reliez d’abord une IA avec une clé API, ou installez Bob.` });
    if (occupee(x)) throw Object.assign(new Error('occupe'), { dit: L`Attendez la fin de la réponse.` });
    const [s, d] = demandePlace(e.p, texte, from, to, consigne), rep = x.cli ? (await h.cli(x.cli, { gh: { local: h.proj().id } }, s + '\n\n' + d, { modele: x.mo, lecture: true, ecrire() {}, etape() {}, signal })).t : await o.courte(x, s, d, 12000, signal, 'medium'), non = refusDe(rep, e.p); if (non) throw Object.assign(new Error('refus'), { dit: L`L’IA a répondu : ${non}` });
    const r = codeDe(rep); if (r === null) throw Object.assign(new Error('vide'), { dit: L`L’IA n’a pas rendu de code. Réessayez.` });
    return r;
  }

  // ---------- Erreurs ----------
  const toutes = () => Object.entries(h.proj()?.fautes || {}).flatMap(([s, l]) => l.map(x => ({ ...x, s })));
  /** Une commande a fini : les erreurs qu'elle écrit sont soulignées dans les fichiers. Relancée sans erreur, les siennes disparaissent. */
  function lue(m) {
    const p = h.proj(); if (!p || m.id !== p.id) return; const l = erreursDe(m.t, p.l.map(f => f.p)); (p.fautes ||= {})[m.cmd] = l; if (!l.length) delete p.fautes[m.cmd];
    signaler(); h.peindre();
  }
  const signaler = () => { const p = h.proj(), ed = h.ed(); if (p?.actif && ed && etat()) ed.signaler(toutes().filter(x => x.p === p.actif)); };
  const dites = l => l.slice(0, 30).map(x => `${x.p}:${x.l}${x.c ? ':' + x.c : ''} ${x.t}`).join('\n');
  const demande = t => { if (E.busy) return toast(L`Attendez la fin de la réponse.`); o.direPost(t); };
  const corriger = ({ l, t }) => { const p = h.proj()?.actif; if (p) demande(L`Corrigez cette erreur dans ${p}, ligne ${l} :` + '\n\n' + t); };

  // ---------- Corriger, puis vérifier ----------
  /** Bob corrige une commande qui échoue. Une fois sa correction écrite, la même commande est relancée ; tant qu'elle échoue, il recommence, trois fois au plus. */
  function reparer(m) {
    const c = conv(); if (!c || E.busy) return; verif = { cmd: m.cmd, id: m.id, fil: c.id, n: 0 };
    o.direPost(L`Cette commande échoue. Trouvez la cause et corrigez-la.` + `\n\n${m.cmd}\n\n${m.t.trim().slice(-2500)}`);
  }
  async function verifier() {
    const v = verif; if (!v || h.proj()?.id !== v.id || conv()?.id !== v.fil || E.occupe(v.fil)) return void (verif = null);
    toast(L`Bob a corrigé. Je relance la commande pour vérifier…`);
    const m = await h.lancer(v.cmd); if (!m || verif !== v) return void (verif = null);
    if (m.fin === undefined) await Promise.race([new Promise(ok => { m.fini = ok; }), new Promise(ok => setTimeout(ok, 300000))]);
    if (verif !== v) return;
    if (!m.fin) { verif = null; return void (m.fin === 0 && toast(L`La commande passe maintenant.`, 'ok')); }
    if (++v.n >= 3 || conv()?.id !== v.fil || E.occupe(v.fil)) { verif = null; return toast(L`La commande échoue encore. Regardez avec Bob ce qui bloque.`, 'alerte'); }
    o.direPost(L`La commande échoue encore après votre correction. Cherchez une autre cause.` + `\n\n${v.cmd}\n\n${m.t.trim().slice(-2500)}`);
  }
  return {
    suite, surplace, corriger, lue, signaler, reparer, toutes, ia,
    rate: e => toast(e.dit || L`L’IA n’a pas pu répondre. Réessayez.`, 'alerte'),
    /** Une réponse vient de finir. Si elle attend un accord, la vérification attend aussi (`ecrit`). */
    apres(c, g, arret) { if (verif?.fil !== c.id) return; if (arret || g.e) return void (verif = null); if (!Object.keys(c.gh?.ch || {}).length) setTimeout(verifier, 400); },
    ecrit() { if (verif) setTimeout(verifier, 400); },
    /** Sous l'éditeur : le nombre d'erreurs et la touche Tab. */
    pied() {
      const n = toutes().length, a = h.regl();
      return (n ? `<button class="fautes" data-a="fautes">${ic('info')}${n > 1 ? L`${n} erreurs` : L`1 erreur`}</button>` : '') + `<button data-a="tab" aria-pressed="${!!a.tab}" title="${L`L’IA propose la suite pendant que vous écrivez. Tab l’accepte, Échap l’ignore.`}">${a.tab ? L`Tab : oui` : L`Tab : non`}</button>`;
    },
    actions: {
      tab() {
        const a = h.regl(); if (a.tab) { delete a.tab; o.draw(1); return h.peindre(); }
        const x = ia(); if (!x) return toast(L`Reliez d’abord une IA avec une clé API, ou installez Bob.`);
        dlg(`<h1 id="dt">${L`Compléter avec Tab`}</h1><p>${L`Pendant que vous écrivez, l’IA propose la suite en gris. Tab l’accepte, Échap l’ignore, ${/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} + → prend un seul mot.`}</p><p>${x.serveur ? L`Le morceau de fichier autour du curseur part vers ${esc(x.n)} à chaque pause. Cela consomme des tokens : prenez une IA rapide et peu chère.` : L`Tout se passe sur cet appareil, avec ${esc(x.n)}.`}</p>${btn('tabok', L`Allumer`)}${btn('rg:editeur', L`Choisir une autre IA`, 'alt')}${o.fermerBtn()}`);
      },
      tabok() { h.regl().tab = true; o.shut(); o.draw(1); h.peindre(); },
      fautes() {
        const l = toutes(), f = Map.groupBy(l, x => x.p);
        dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Erreurs`}</h1></div>${[...f].map(([p, l]) => `<h2>${esc(p)}</h2><div class="grp">${l.map(x => `<button class="rang" data-a="fauteva:${c_(p)}:${x.l}"><span>${esc(x.t)}<small>${L`Ligne ${x.l}`} · ${esc(x.s)}</small></span></button>`).join('')}</div>`).join('') || `<p class="soft">${L`Aucune erreur.`}</p>`}${l.length ? btn('fautesbob', L`Tout corriger avec Bob`) + btn('fautesnon', L`Effacer la liste`, 'alt') : ''}`, 'feuille');
      },
      fauteva(p, n) { o.shut(); o.X.atouvre(p, n); },
      fautesbob() { const l = toutes(), p = h.proj(); o.shut(); if (!l.length || E.busy) return; const s = [...new Set(l.map(x => x.s))]; if (s.length === 1) verif = { cmd: s[0], id: p.id, fil: conv().id, n: 0 }; demande(L`Corrigez ces erreurs :` + '\n\n' + dites(l)); },
      fautesnon() { const p = h.proj(); if (p) p.fautes = {}; o.shut(); signaler(); h.peindre(); },
      revuefin(k) { h.ed()?.finirRevue(k === '1'); },
    },
  };
}
