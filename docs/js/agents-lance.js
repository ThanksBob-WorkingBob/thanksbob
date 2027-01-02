// Les lancements d'agents dans Working Bob : le départ, les étapes notées pendant que l'IA travaille, l'accord qui attend, la reprise après une fermeture, la fin.
// Le moteur est dans lancements.js, sans écran. Le détail d'un lancement vit dans sa discussion (c.lan), l'agent n'en garde qu'une ligne (t.lans).
import { L } from './langue.js';
import { PONT } from './dossier.js';
import * as cx from './connexions.js';
import * as github from './github.js';
import * as M from './lancements.js';
import { dues, prochain } from './taches.js';
import { DEPART, propres } from './regles.js';
import { manques, depart, donneeMail, mailsNeufs } from './flux-regles.js';
import { fluxEnMarche } from './flux-marche.js';
import { donneePr, nouvelles, reglagesDe, versionDe } from './versions-agents.js';

/** Une panne qui peut passer toute seule : réseau coupé, serveur surchargé. */
const passagere = e => !!e && !e.refus && !e.limite && e.name !== 'AbortError' && (e.status === 429 && !(e.fin > Date.now() + 6e5) || e.status >= 500 || e.name === 'TypeError' && /fetch|network|load/i.test(e.message) || /^(Failed to fetch|NetworkError|HTTP 5\d\d|HTTP 429)/.test(e.message || ''));
export const vivant = c => !!c?.lan && !M.fermee(c.lan);

/** `h` : { seul (fenêtre à part), ailleurs(id), envoyer(c, g, écran), copie, lancer(cmd, dépôt, c, signal), choisie, peindre, avis, ditAttend, panne }. */
export function lancementsWB(o, E, h) {
  const S = () => E.S, regl = () => S().at ||= { d: true }, agent = id => (regl().taches || []).find(t => t.id === id), fil = id => S().chats.find(c => c.id === id);
  const noter = c => { const t = agent(c.lan.ag); if (t) t.lans = M.ranger(t.lans, M.ligne(c.lan, c.id)); o.save(); h.peindre(c); };
  const courante = l => l.et.findLast(e => !e.a);

  // ---------- Un flux : des agents enchaînés (flux-marche.js) ----------
  const FL = fluxEnMarche(o, E, { noter, carte: (q, s) => h.carte(q, s), confier: (c, g, x, s) => h.confier(c, g, x, s), fini() {},
    attend(id, texte, e) { const c = fil(id); M.attendre(c.lan, e, e.n); c.lan.acc.sans = 1; noter(c); h.ditAttend(c); }, repondu(id, e) { const c = fil(id); if (vivant(c)) M.repondu(c.lan, e); } });
  const lies = () => cx.relies().map(s => s.id), pretFlux = t => !manques(t, lies()).length;
  /** Ce qui fait partir un flux lancé à la main : le dernier mail reçu, ou la pull request ouverte la plus récente. */
  async function dernier(r) {
    if (r.q === 'mail') { const b = r.mb || 'gmail', m = (await cx.mails(b, 0, r.mf || ''))[0]; if (!m) throw Object.assign(new Error('rien'), { dit: L`Aucun mail ne correspond pour l’instant.` }); return duMail(b, m); }
    if (r.q === 'pr') { const x = (await github.ouvertes(r.dp)).sort((a, b) => b.n - a.n)[0]; if (!x) throw Object.assign(new Error('rien'), { dit: L`Aucune pull request n’est ouverte dans ce dépôt.` }); return duPr(r, x.n); }
    return {};
  }
  const duMail = async (b, m) => ({ q: m.ob || m.de, don: donneeMail({ ...m, t: await cx.texteMail(b, m.id) }), tete: L`Mail de ${m.de}` + '\n' + L`Objet : ${m.ob}` });

  // ---------- Le départ ----------
  const nomPar = (t, q) => t.n + (q ? ' · ' + q : '');
  /** Un départ qui n'a pas pu commencer laisse quand même une trace dans la liste de l'agent. */
  const manque = (t, x, m) => { t.lans = M.ranger(t.lans, { id: o.nid(), c: 0, v: t.v || 1, par: x.par, ...x.q ? { q: x.q } : {}, de: Date.now(), a: Date.now(), e: 'rate', m }); o.save(); h.peindre(); };
  /**
   * Lance un agent. `x` : { par : 'main', 'heure', 'pr' ou 'suite', q (titre), don (donnée jointe), v (version), dj (étapes déjà faites), gh (le dépôt d'un lancement repris), ecran : sa discussion s'ouvre }.
   * Parti seul, il ne prend jamais l'écran de la personne.
   */
  async function partir(t, x = {}) {
    const r = x.v && versionDe(t, x.v) || reglagesDe(t), k = o.cls.de(r.cl), ecran = !!x.ecran; x.par ||= 'main';
    if (r.fx) { if (!pretFlux(t)) { if (ecran) { o.X.fxmanque(t.id); return; } return manque(t, x, L`Ce flux n’est pas complet.`); } if (ecran && !x.don) try { x = { ...x, ...await dernier(r) }; } catch (e) { console.error(e); if (e.message === 'reconnecter') cx.delier(r.q === 'pr' ? 'github' : r.mb || 'gmail'); return o.toast(e.dit || L`Ce qui fait partir ce flux n’a pas pu être lu. Réessayez dans un instant.`); } }
    t.der = Date.now(); if (t.q && x.par !== 'suite') t.pr = prochain(t);
    let gh = x.gh, p = r.p;
    if (!gh && p?.id && (r.cw || regl().lieudef === 'copie')) try { const de = p.id; p = await h.copie(p, r.n, k?.b); gh = { d: p.d, local: p.id, b: '', ch: {}, src: de, copie: 1 }; } catch (e) { console.error(e); const m = L`« ${t.n} » n’a pas pu créer son worktree.`; manque(t, x, m); return o.toast(m); }
    gh ||= p?.id ? { d: p.d, local: p.id, b: '', ch: {} } : p?.d ? { d: p.d, b: p.b || 'main', ch: {} } : null;
    const ia = r.ia && (r.ia === 'auto' || o.prets().some(y => y.id === r.ia)) ? r.ia : o.me().model, rg = propres(r.rg);
    const c = { id: o.nid(), who: S().cur, a: 'code', t: nomPar(t, x.q), ms: [], ts: Date.now(), mo: ia, agent: t.id, tache: t.id, ...k ? { cl: k.u } : {}, ...gh ? { gh } : {}, ...rg ? { rg } : {}, ...x.don ? { inc: 1 } : {} };
    c.lan = M.neuf({ id: c.id, ag: t.id, v: x.v || t.v || 1, par: x.par, ...x.q ? { q: x.q } : {}, ...rg ? { rg } : {}, ...x.de ? { suite: x.de } : {} });
    const g = { me: 1, t: r.m, ...r.sk ? { sk: r.sk } : {}, ...x.don ? { don: x.don } : {}, ...x.dj ? { dj: x.dj } : {} };
    S().chats.push(c); const nom = c.t;
    if (r.fx) { c.lan.fx = { t: { n: t.n }, d: r.fx, st: depart(r.fx), ...x.don ? { don: x.don } : {}, ...x.tete ? { tete: x.tete } : {} }; c.ms.push({ me: 1, t: x.tete || L`Lance le flux « ${t.n} ».`, ...x.don ? { don: x.don } : {} }); FL.mener(c); o.toast(L`Flux lancé : ${t.n}`, () => o.X.open(c.id), L`Ouvrir`); o.peindreFils(); return c; }
    if (ecran) { o.shut(); S().conv = c.id; h.choisie(c); o.go('chat'); o.toast(L`Agent lancé : ${t.n}`); }
    h.envoyer(c, g, ecran);
    if (c.ms.length) { c.t = nom; if (ecran) o.draw(1); else { h.avis(L`Agent lancé : ${t.n}`, c.id); o.peindreFils(); } } else if (!ecran) { S().chats = S().chats.filter(y => y !== c); manque(t, x, L`Aucune IA n’était prête.`); }
    return c;
  }

  // ---------- Pendant : appelé par app.js ----------
  const debut = (c, x) => { if (!vivant(c)) return; c.lan.e = 'cours'; c.lan.ia = x.n; if (x.cli) c.lan.cli = x.cli; else delete c.lan.cli; noter(c); };
  /** Une étape vue passer (Claude Code, Codex, une IA sans outil) : on sait quand elle commence, pas si elle a réussi. */
  const vu = (c, k, n) => { if (!vivant(c) || k === 'pense') return; const e = courante(c.lan); if (e) M.ferme(e, { su: false }); M.ouvre(c.lan, { k, n }); noter(c); };
  /** Une étape faite par Working Bob pour l'IA. Une panne de passage repart deux fois au plus ; une étape qui a raté trois fois de suite ne repart plus, et l'IA doit le dire. */
  async function etape(c, k, n, faire, { lit } = {}) {
    if (!vivant(c)) return faire();
    if (M.epuisee(c.lan, k, n)) return 'This step already failed three times in this run: the app does not start it again. Tell the person what failed and stop there.';
    return M.mener(c.lan, { k, n }, faire, {
      texte: r => r?.im ? '' : String(r?.t ?? r ?? ''), rate: r => typeof r === 'string' && (/^(Warning.*\n)?Exit code (?!0\n)/.test(r) || /^The person refused/.test(r)),
      repart: e => lit && passagere(e), pause: i => new Promise(ok => setTimeout(ok, i * 2000)), change: () => noter(c),
    });
  }
  /** L'ordinateur va demander un accord pour cette commande ; puis la réponse est arrivée. Le branchement de Claude Code et de Codex peut appeler les deux de la même façon. */
  // Sans dépôt (une question de l'application), ou quand c'est une discussion ouverte par le lancement qui attend, ce n'est pas une commande à reposer telle quelle : après une fermeture, le lancement reprend.
  const mene = id => { const c = fil(id); return vivant(c) ? c : c?.par && vivant(fil(c.par)) ? fil(c.par) : null; };
  const attend = (id, cmd, depot) => { const c = mene(id); if (!c) return; M.attendre(c.lan, courante(c.lan), cmd); delete c.lan.acc.sans; if (depot && c.id === id) c.lan.acc.p = depot; else c.lan.acc.sans = 1; noter(c); h.ditAttend(c); };
  const repondu = id => { const c = mene(id); if (!vivant(c) || c.lan.e !== 'attend') return; M.repondu(c.lan, courante(c.lan)); noter(c); };

  // ---------- La fin ----------
  const relancer = c => { if (c.lan.fx) return void FL.mener(c); const l = c.ms.at(-1), dj = M.dejaFait(c.lan.et); if (l?.me) { if (dj) l.dj = dj; } else c.ms.push({ me: 1, t: L`Reprise de ce lancement.`, rs: 1, ...dj ? { dj } : {} }); c.ts = Date.now(); o.reponse(c); };
  const clore = (c, e, m) => { M.finir(c.lan, e, m); c.ms.push({ t: m, m: 'Bob', e: 1, ts: Date.now() }); c.nv = 1; noter(c); };
  const TARD = () => L`Votre accord n’est pas arrivé à temps : ce lancement s’est arrêté. La commande qui attendait n’a pas été lancée.`;
  /** Une réponse vient de finir. `panne` : l'erreur qui l'a arrêtée ; `bientot` : l'application la relancera d'elle-même. */
  function fini(c, g, { arret, panne, bientot } = {}) {
    if (!vivant(c)) return; const l = c.lan, der = l.et.findLast(e => e.a), ouverte = courante(l);
    if (ouverte) M.ferme(ouverte, l.cli && !arret ? { su: false } : { coupee: true });
    if (l.tard) { delete l.tard; g.t = TARD(); g.e = 1; delete g.stop; delete g.nf; M.finir(l, 'tard', g.t); return noter(c); }
    const rep = { k: 'reponse', n: '', de: ouverte?.a || der?.a || l.de, a: Date.now(), e: arret ? 'coupe' : g.e || g.pq ? 'rate' : 'ok', r: M.court(g.pq || g.t) };
    l.et.push(rep); if (l.rr) rep.f = l.rr + 1;
    if (arret) M.finir(l, 'stop');
    else if (g.e || g.pq) {
      if (bientot) return noter(c);
      if (passagere(panne) && (l.rr || 0) < M.REPARTS) {
        l.rr = (l.rr || 0) + 1; const n = l.rr; g.t += ' ' + L`Bob réessaie dans un instant.`;
        setTimeout(() => { if (!vivant(c) || E.occupe(c.id) || !S().chats.includes(c) || l.rr !== n) return; if (c.ms.at(-1) === g) c.ms.pop(); relancer(c); }, n * 5000); return noter(c);
      }
      M.finir(l, 'rate', g.pq || g.t);
    } else { const x = l.et.find(e => e.e === 'rate' && e.k !== 'reponse' && M.epuisee(l, e.k, e.n)); M.finir(l, x ? 'rate' : 'ok', x ? L`« ${x.n} » a raté trois fois de suite.` : ''); }
    noter(c);
  }

  // ---------- La reprise, à l'ouverture ----------
  const retours = [];
  /** L'application s'est fermée pendant des lancements : chacun reprend, repose sa question, ou dit pourquoi il s'arrête. */
  function auRetour() {
    if (h.seul) return;
    for (const c of S().chats) {
      if (!vivant(c) || c.who !== S().cur || h.ailleurs(c.id)) continue; const k = M.rouvrir(c.lan);
      if (k === 'tard') clore(c, 'tard', TARD()); else if (k === 'vieux') clore(c, 'rate', L`L’application s’est fermée plusieurs fois pendant ce lancement : il s’est arrêté. Relancez-le quand vous voulez.`); else { retours.push([c, k]); noter(c); }
    }
  }
  /** La question est reposée par l'ordinateur, toujours, même si l'accès de la personne a changé. Rien ne part avant sa réponse. */
  async function reposer(c) {
    const { q, p } = c.lan.acc, s = new AbortController(), finir = E.occuper(c, o.iaDe(c.id), s); c.lan.reposer = 1; let r = null, arret = false;
    try { r = await etape(c, 'lance', q, async () => { const x = await h.lancer(q, p, c, s.signal); return x ? 'Exit code ' + x.fin + '\n' + x.t.slice(-20000) : 'The person refused this command. Do not ask again.'; }); }
    catch (e) { arret = s.signal.aborted; if (!arret) console.error(e.message); }
    finir(); delete c.lan.reposer;
    if (!vivant(c)) return; if (c.lan.tard) { delete c.lan.tard; return clore(c, 'tard', TARD()); }
    if (arret) return clore(c, 'stop', L`Lancement arrêté.`);
    repondu(c.id); delete c.lan.acc; c.lan.e = 'cours'; relancer(c);
  }

  // ---------- Quand une pull request s'ouvre ----------
  let prLe = 0, prEn = false;
  async function voirPr() {
    const l = (regl().taches || []).filter(t => t.on && t.q === 'pr' && t.dp); if (!l.length || prEn || !navigator.onLine || !cx.relie('github') || Date.now() - prLe < 120000) return;
    prEn = true; prLe = Date.now();
    for (const d of new Set(l.map(t => t.dp))) try {
      const pr = await github.ouvertes(d); for (const t of l.filter(t => t.dp === d && t.on)) { const r = nouvelles(t, pr); t.file = [...t.file || [], ...r.l.map(x => x.n)].slice(-30); t.dn = Math.max(r.dn, ...r.l.map(x => x.n)); if (!t.file.length) delete t.file; }   // retenu avant le départ : jamais deux fois la même
      o.save();
    } catch (e) { console.warn('pull request', e.message); if (e.message === 'reconnecter') { cx.delier('github'); break; } }
    prEn = false;
  }
  const duPr = async (t, n) => { const [x, f] = await Promise.all([github.demande(t.dp, n), github.fichiersDe(t.dp, n)]); return { x, q: L`Pull request ${n}`, ...!t.p ? { gh: { d: t.dp, b: x.base?.ref || 'main', ch: {} } } : {}, don: donneePr(t.dp, { n, t: x.title, corps: x.body, qui: x.user?.login, url: x.html_url, de: x.head?.label, vers: x.base?.ref }, f) }; };
  async function partirPr(t) {
    const n = t.file[0]; let x, reste;
    try { ({ x, ...reste } = await duPr(t, n)); } catch (e) { console.warn('pull request', e.message); if (e.message === 'reconnecter') cx.delier('github'); if (/404/.test(e.message)) { t.file.shift(); if (!t.file.length) delete t.file; } prAttend = Date.now() + 120000; return; }
    t.file = t.file.filter(y => y !== n); if (!t.file.length) delete t.file; o.save(); if (x.state !== 'open' || !t.on) return;
    await partir(t, { par: 'pr', ...reste });
  }

  // ---------- Quand un mail arrive ----------
  let mlLe = 0, mlEn = false;
  async function voirMails() {
    const l = (regl().taches || []).filter(t => t.on && t.q === 'mail' && t.fx && cx.relie(t.mb || 'gmail')); if (!l.length || mlEn || !navigator.onLine || Date.now() - mlLe < 120000) return;
    mlEn = true; mlLe = Date.now();
    for (const t of l) { const b = t.mb || 'gmail'; try {
      t.ml ||= Date.now(); const n = mailsNeufs(t, await cx.mails(b, t.ml, t.mf || '', t.mv || [])); if (!n.length) continue;
      t.fm = [...t.fm || [], ...n].slice(-30); t.mv = [...t.mv || [], ...n.map(x => x.id)].slice(-200); o.save();   // retenus avant le départ : jamais deux fois le même
    } catch (e) { console.warn('mail', e.message); if (e.message === 'reconnecter') { cx.delier(b); h.avis(L`« ${t.n} » ne reçoit plus les mails : reliez de nouveau l’application.`); } } }
    mlEn = false;
  }
  async function partirMail(t) {
    const m = t.fm[0]; let r; try { r = await duMail(t.mb || 'gmail', m); } catch (e) { console.warn('mail', e.message); if (/404/.test(e.message)) t.fm = t.fm.filter(y => y.id !== m.id); mlAttend = Date.now() + 120000; return; }
    t.fm = t.fm.filter(y => y.id !== m.id); if (!t.fm.length) delete t.fm; o.save(); if (t.on) await partir(t, { par: 'mail', ...r });
  }

  // ---------- Toutes les quelques secondes (atelier.js) ----------
  let pris = false, prAttend = 0, mlAttend = 0;
  /** Bob est-il libre pour un départ qui n'a pas été demandé à l'instant ? Un lancement qui attend la personne n'occupe personne. */
  const libre = () => !!o.mod() && E.agents.every(c => c.lan?.e === 'attend' || c.lan?.dodo || c.par && fil(c.par)?.lan?.e === 'attend') && !E.plein(o.mod());
  async function tour() {
    if (h.seul || pris) return; pris = true;
    try {
      for (const c of S().chats) if (vivant(c) && M.tropTard(c.lan) && E.occupe(c.id) && !c.lan.tard) { c.lan.tard = 1; E.arreter(c.id); }
      if (retours.length && o.mod()) { const i = retours.findIndex(([c, k]) => k === 'accord' || libre()); if (i >= 0) { const [[c, k]] = retours.splice(i, 1); if (vivant(c) && !E.occupe(c.id)) { if (k === 'accord') reposer(c); else relancer(c); } return; } }
      const l = regl().taches, t = dues(l)[0]; if (t && libre()) return void await partir(t, { par: 'heure' });
      const p = (l || []).find(y => y.on && y.q === 'pr' && y.file?.length); if (p && Date.now() > prAttend && libre()) return void await partirPr(p);
      const ml = (l || []).find(y => y.on && y.q === 'mail' && y.fm?.length); if (ml && Date.now() > mlAttend && libre()) return void await partirMail(ml);
      voirPr().catch(e => console.error(e)); voirMails().catch(e => console.error(e));
    } catch (e) { console.error(e); } finally { pris = false; }
  }
  /** Repart d'une étape, dans une discussion neuve : l'IA apprend ce qui a été fait avant, les fichiers restent comme ils sont. */
  const reprendre = (id, i) => { const c = fil(id), t = c?.lan && agent(c.lan.ag); if (!t) return; const d = c.ms.find(g => g.me), { ch, ...gh } = c.gh || {}; return partir(t, { par: 'suite', q: c.lan.q, v: c.lan.v, don: d?.don, dj: M.dejaFait(M.avant(c.lan, i)), de: { c: id, n: c.lan.et[i]?.n || '', k: c.lan.et[i]?.k }, ...c.gh ? { gh: { ...gh, ch: {} } } : {}, ecran: true }); };
  const relance = id => { const c = fil(id), t = c?.lan && agent(c.lan.ag); if (!t) return; return partir(t, { q: c.lan.q, don: c.ms.find(g => g.me)?.don, ...c.lan.fx?.tete ? { tete: c.lan.fx.tete } : {}, ...!t.p && c.gh ? { gh: { d: c.gh.d, b: c.gh.b, ch: {} } } : {}, ecran: true }); };
  return { partir, debut, vu, etape, attend, repondu, fini, auRetour, tour, reprendre, relance, agent, fil, vivant, DEPART, PONT, bientotPr() { prLe = 0; }, bientotMail() { mlLe = 0; } };
}
