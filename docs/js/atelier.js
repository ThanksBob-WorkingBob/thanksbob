// Mode code de l'application de bureau : les fichiers et l'éditeur à droite, le terminal en bas, la discussion au milieu.
// Ces panneaux vivent à côté de #app : ils ne sont pas refaits à chaque affichage, le texte en cours d'écriture ne bouge pas.
import { autresFils, titreCite, tousGh } from './ensemble.js';
import { HM, L, REGION } from './langue.js';
import * as accesB from './acces.js';
import * as R from './regles.js';
import { aVoir } from './config.js';
import { ic } from './images.js';
import { chercher as chercheWeb, esc, profilNav, profilsNav } from './texte.js';
import * as pro from './pro.js';
import { nuit } from './nuit.js';
import { outilsWb } from './outils-wb.js';
import { plusWb } from './plus-wb.js';
import { effetsWb, iciMeme } from './effets-wb.js';
import { memePage, nomPage, pagesWb, releve } from './onglets.js';
import { causeCli, finLimite, global, guides, sansCredit } from './regles-wb.js';
import { THEMES } from './themes.js';
import { cotes, differences, reunir, sansEspaces } from './depot.js';
import { TOUS, commande, de, ecrit, prise, touches } from './raccourcis.js';
import { bord } from './tailles.js';
import { visible } from './espace.js';
import { aideEditeur } from './aide-editeur.js';
import { relecture } from './relecture.js';
import { designWb } from './design.js';
import { contexteCode } from './contexte-code.js';
import { PONT, pont, revenir, ecrire, secret, parBob } from './dossier.js';

const c_ = encodeURIComponent, d_ = decodeURIComponent, nomDe = p => p.split('/').at(-1);
export const COMMANDES = () => [
  ['expliquer', L`Explique ce dépôt`, L`Explique ce dépôt : à quoi il sert, comment il est rangé et par où commencer.`],
  ['revue', L`Relit le code et signale les problèmes`, L`Relis le code et dis ce qui peut poser problème, du plus grave au moins grave. Ne modifie rien.`],
  ['corriger', L`Cherche et corrige une erreur`, L`Cherche l’erreur suivante, trouve sa cause et corrige-la : `],
  ['tester', L`Écrit des essais`, L`Écris des essais pour `],
  ['nettoyer', L`Simplifie sans rien changer`, L`Simplifie ce code sans changer ce qu’il fait : `],
  ['version', L`Enregistre une version avec Git`, 'atversion'], ['terminal', L`Ouvre le terminal`, 'atterm'], ['nouveau', L`Commence une discussion neuve`, 'atneuf'], ['contexte', L`Montre ce que l’IA a en tête`, 'contexte'],
];

/** Des modifications prêtes à montrer, selon les réglages (espaces masqués, côte à côte) : { h, plus, moins }. */
export function difVue(l, a = {}) {
  const d = a.difesp ? sansEspaces(l) : { l, plus: l.filter(x => x[0] === '+').length, moins: l.filter(x => x[0] === '-').length };
  // Le numéro de chaque ligne : celui d'avant pour une ligne retirée (et la colonne de gauche), celui d'après sinon. Les modifications gardées dans une discussion plus ancienne n'en ont pas.
  const haut = d.l.reduce((n, x) => Math.max(n, x[2] || 0, x[3] || 0), 0), pre = haut ? `<pre class="nl" style="--nl:${String(haut).length}ch">` : '<pre>';
  const no = !haut ? () => '' : (x, c) => ` data-n="${(c === 1 || !c && x[0] === '-' ? x[2] : x[3]) || ''}"`;
  const sp = (x, c) => { const [k, t] = x; return `<span${k === '+' ? ' class="p"' : k === '-' ? ' class="m"' : ''}${no(x, c)}>${esc((k || ' ') + ' ' + (x[4] ? x[4] > 1 ? L`${x[4]} lignes non montrées` : L`1 ligne non montrée` : t))}</span>`; };
  if (!a.difcote) return { ...d, h: pre + d.l.map(x => sp(x)).join('') + '</pre>' };
  const c = cotes(d.l);
  return { ...d, h: `<div class="duo">${pre}${c.map(x => sp(x[0], 1)).join('')}</pre>${pre}${c.map(x => sp(x[1], 2)).join('')}</pre></div>` };
}
const plat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function atelier(o, E) {
  const { $, btn, conv, dlg, draw, fermerBtn, toast, post, start, shut } = o;
  let proj = null, ed = null, edP = null, boite = null, vueD = 'fichiers', rech = '', trouves = null, git = null, lignesT = [], histo = [], pos = 0;
  const regl = () => E.S.at ||= { d: true };
  /** Les panneaux de Working Bob, avec ou sans projet. `vu` : un dossier est ouvert. */
  const la = () => PONT && innerWidth >= 900 && ['home', 'chat'].includes(E.S.v);
  const cleD = () => vu() ? 'd' : 'dh', droit = () => !!regl()[cleD()], surface = () => vu() || vueD === 'nav' ? vueD : 'menu';
  /** Disposition « éditeur » : le code au milieu, la discussion à droite. */
  const ide = () => !!regl().ide && vu() && droit();
  const vu = () => PONT && innerWidth >= 900 && E.S.v === 'chat' && !!conv()?.gh?.local;
  const dire = e => { console.error(e); toast(e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`, 'alerte'); };
  /** Le nom de la branche. Hors de toute branche (« detached HEAD »), la version sur laquelle le dossier se trouve. */
  /** L'endroit où l'IA lit, écrit et lance des commandes : [icône, nom]. */
  const enviro = g => g && !g.local ? ['globe', 'GitHub'] : g?.copie === 1 ? ['copy', L`Worktree`] : PONT ? ['ecran', L`Cet ordinateur`] : ['ecran', L`Cet appareil`];
  const nomBr = () => git.branche || (git.tete ? L`hors branche · ${git.tete}` : '?');

  // ---------- Fichiers ----------
  const neuf = id => ({ id, nom: conv()?.gh?.d || '', chemin: '', machine: '', l: [], ouverts: new Set(), onglets: [], actif: '', etats: new Map(), scripts: [] });
  async function charger(id) {
    // Ce qui vient d'être tapé dans le dossier d'avant s'écrit d'abord, depuis son état gardé : l'éditeur va montrer autre chose.
    if (proj && ed && proj.vu && proj.etats.has(proj.vu)) { proj.etats.get(proj.vu).e = ed.vue.state; proj.vu = ''; } vider();
    const p = proj = neuf(id); git = null; trouves = null; rech = ''; peindre();
    try {
      Object.assign(p, await pont('ouvrir', id)); await relister(p);
      const debut = ['README.md', 'index.html', 'package.json', 'src/index.js', 'main.py'].find(x => p.l.some(f => f.p === x)); if (debut && proj === p && regl().d) await ouvrir(debut);
    } catch (e) { p.panne = e.dit; dire(e); }
    if (proj === p) { peindre(); draw(1); }
  }
  // Deux relectures peuvent se croiser : seule la dernière partie compte, sinon un état plus vieux effacerait le plus neuf. Celle d'avant attend sa fin.
  let lus = 0, derniere = null;
  const relister = (p = proj) => p ? derniere = relire(p, ++lus) : Promise.resolve();
  async function relire(p, n) {
    const { l, plein } = await pont('liste', p.id); if (n !== lus) return derniere; p.l = l.sort((a, b) => a.p.localeCompare(b.p)); p.plein = plein;
    const [x] = await pont('lire', p.id, ['package.json']); p.scripts = [];
    if (x.h) try { const g = p.l.some(f => f.p === 'pnpm-lock.yaml') ? 'pnpm' : p.l.some(f => f.p === 'yarn.lock') ? 'yarn' : 'npm'; p.scripts = Object.keys(JSON.parse(x.h).scripts || {}).filter(k => /^[\w:.-]+$/.test(k)).slice(0, 12).map(k => `${g} run ${k}`); } catch {}
    const lu = await pont('git', p.id).catch(e => { if (e.message !== 'sansgit') console.error(e); return null; }); if (n !== lus) return derniere; if (p !== proj) return; git = lu;
    const g = E.S.v === 'chat' && conv()?.gh; if (g?.local === p.id) { const av = g.br; g.br = git?.branche || (git ? '?' : ''); if (git?.origine) g.og = git.origine; else delete g.og; if (av !== g.br) { o.peindreFils(); o.suivrePrs(); } }
  }
  /** Relit ce qui a pu changer hors de l'éditeur. */
  async function rafraichir() {
    const p = proj; if (!p) return;
    await vider();
    try {
      const b = git && nomBr(); await relister(p); if (proj === p && b !== (git && nomBr())) draw(1);   // la branche a changé dehors : la ligne sous la saisie le dit
      const l = [...p.etats.keys()]; if (l.length) for (const x of await pont('lire', p.id, l)) {
        const t = p.etats.get(x.p); if (!t || t.sale || t.revue) continue;
        if (x.e) { fermerOnglet(x.p); continue; }
        if (x.s !== t.s) { t.s = x.s; if (p.actif === x.p && !t.fige) ed.remplacer(x.h); else t.e = null; t.h = x.h; }
      }
      if (p.actif && proj === p) await ouvrir(p.actif, 0, true);
    } catch (e) { console.error(e); }
    peindre();
  }
  const mots = () => ({ Find: L`Chercher`, Replace: L`Remplacer`, next: L`suivant`, previous: L`précédent`, all: L`tout`, 'match case': L`majuscules`, regexp: L`expression`, 'by word': L`mot entier`, replace: L`remplacer`, 'replace all': L`tout remplacer`, close: L`fermer`, '$ unchanged lines': L`$ lignes pareilles`, surplace: L`Que voulez-vous changer ici ?`, surplaceok: L`Modifier`, surplacenon: L`Annuler`, surplacevif: L`J’écris…`, garder: L`Garder`, refuser: L`Refuser`, corriger: L`Corriger avec Bob`, syntaxe: L`Écriture inattendue ici` });
  const editeur = () => edP ||= import('../atelier/editeur.js').then(m => ed = m.creer($('#ated'), { change, curseur: etatLigne, garder: () => vider(true), mots: mots(), retour: !!regl().retour, suite: aide.suite, surplace: aide.surplace, rate: aide.rate, corriger: aide.corriger, revue: enRevue }));
  /** Une relecture dans l'éditeur commence ou finit : rien ne s'écrit sur le disque tant qu'elle dure. */
  const enRevue = on => { const t = proj?.etats.get(proj.vu); if (!t) return; if (on) { t.revue = 1; clearTimeout(tt); } else { delete t.revue; if (ed.texte() !== t.h) change(); else t.sale = false; } etatLigne(); };
  async function ouvrir(p, ligne = 0, doux = false) {
    const q = proj; if (!q) return;
    await editeur();
    if (q.actif && q.etats.has(q.actif) && q.vu === q.actif) q.etats.get(q.actif).e = ed.vue.state;
    const ch = conv()?.gh?.ch?.[p]; let t = q.etats.get(p);
    if (!t || !t.e || t.fige !== (ch ? ch.h ?? '' : undefined)) {
      const [x] = await pont('lire', q.id, [p]).catch(e => { dire(e); return [{ e: 1 }]; });
      if (q !== proj) return;
      if (x.e && !ch) { if (!doux) toast(x.e === 'gros' ? L`Ce fichier est trop gros pour l’éditeur.` : x.e === 'binaire' ? L`Ce fichier n’est pas du texte.` : L`Ce fichier n’existe plus.`); return; }
      // Le fichier a changé depuis la proposition, ailleurs que là où elle change : elle le suit, pour montrer ce qui sera vraiment écrit.
      if (ch && typeof ch.h === 'string' && typeof ch.b === 'string' && typeof x.h === 'string' && x.s !== ch.s) { const m = reunir(ch.b, x.h, ch.h); if (m !== null) Object.assign(ch, { h: m, s: x.s, b: x.h }); }
      // Une modification de Bob attend votre accord : le fichier montre les deux textes et ne s'écrit pas.
      t = { s: x.s || '', h: x.h || '', h0: (x.h || '').replace(/\r\n/g, '\n'), fige: ch ? ch.h ?? '' : undefined, e: ch ? ed.etat(p, ch.h ?? '', x.h || '') : ed.etat(p, x.h) }; q.etats.set(p, t);
    }
    if (!q.onglets.includes(p)) q.onglets.push(p);
    const bouge = q.vu !== p || ed.vue.state !== t.e; q.actif = q.vu = p; for (let i = p.indexOf('/'); i > 0; i = p.indexOf('/', i + 1)) q.ouverts.add(p.slice(0, i));
    if (bouge) { ed.poser(t.e, p); aide.signaler(); }
    if (ligne) ed.aller(ligne);
    peindre(); if (!doux) $('#atarbre [aria-current]')?.scrollIntoView({ block: 'nearest' });
  }
  function fermerOnglet(p) {
    const i = proj.onglets.indexOf(p); if (i < 0) return;
    proj.onglets.splice(i, 1); proj.etats.delete(p);
    if (proj.actif === p) { proj.actif = proj.vu = ''; const s = proj.onglets[Math.min(i, proj.onglets.length - 1)]; if (s) ouvrir(s); }
    peindre();
  }
  // ---------- La rangée d'onglets : les fichiers du dossier, puis les pages ----------
  const onglets = () => [...vu() && proj ? proj.onglets : [], ...Nav.liste()], devant = x => typeof x === 'string' ? surface() === 'fichiers' && proj.actif === x : surface() === 'nav' && Nav.ici() === x;
  const aller = x => { regl()[cleD()] = true; if (typeof x === 'string') return actions.atouvre(c_(x)); vueD = 'nav'; poser(); Nav.montrer(x); montrer(); };
  /** L'onglet `i` de `l` vient de partir alors qu'il était devant : son voisin prend la place. Il n'y en a plus : le panneau se ferme. */
  const suite = (l, i) => { const x = releve(l, i); if (x) return aller(x); regl()[cleD()] = false; vueD = vu() ? 'fichiers' : 'menu'; draw(1); };
  const fermes = [];   // { p : fichier, id : son dossier } ou { page }, et la place de chacun
  const ditFerme = (x, t) => { fermes.push(x); if (fermes.length > 30) fermes.shift(); toast(t, () => rouvrir(x), L`Rouvrir`); };
  function rouvrir(x = fermes.findLast(x => x.page || vu() && x.id === proj?.id)) {
    const i = fermes.indexOf(x); if (i < 0) return; fermes.splice(i, 1);
    if (x.page) { Nav.remettre(x.page, x.i); if (x.page.u) Nav.charger(x.page, x.page.u, x.page.doc); return aller(x.page); }
    if (proj?.id === x.id && vu()) { if (!proj.onglets.includes(x.p)) proj.onglets.splice(x.i, 0, x.p); aller(x.p); }
  }
  function fermerPage(p) {
    const l = onglets(), i = l.indexOf(p), la = devant(p), k = Nav.liste().indexOf(p); if (i < 0) return; Nav.fermer(p);
    if (p.u) ditFerme({ page: p, i: k }, L`« ${nomPage(p)} » est fermée`); if (la) suite(l, i); else peindre();
  }
  /** Fermer un fichier le range d'abord sur le disque, et ne l'efface jamais. S'il n'a pas pu s'enregistrer, la personne choisit. */
  async function fermerFichier(p, quandMeme) {
    const q = proj; if (!q?.onglets.includes(p)) return; if (!quandMeme) { await vider(); if (q !== proj) return; const t = q.etats.get(p); if (t?.sale || t?.revue) return document.querySelector('dialog[open]') ? undefined : void dlg(`<h1 id="dt">${L`${esc(nomDe(p))} n’est pas enregistré`}</h1><p>${t.revue ? L`Des changements attendent votre relecture. En fermant, ils ne sont pas gardés.` : L`Vos dernières modifications seraient perdues.`}</p>${btn('shut', L`Garder ouvert`)}${btn('atferme:' + c_(p) + ':1', L`Fermer sans enregistrer`, 'bad')}`); }
    const l = onglets(), i = l.indexOf(p), la = devant(p), k = q.onglets.indexOf(p); q.onglets.splice(k, 1); q.etats.delete(p); if (q.actif === p) q.actif = q.vu = '';
    attendre(q); ditFerme({ p, id: q.id, i: k }, L`« ${nomDe(p)} » est fermé`); if (la) suite(l, i); else peindre();
  }
  // Ce qui est écrit dans l'éditeur se garde tout seul, un instant après la dernière touche.
  let tt = 0, ecriture = Promise.resolve();
  function change() { const t = proj?.etats.get(proj.vu); if (!t || t.fige !== undefined || t.revue) return; t.sale = true; clearTimeout(tt); tt = setTimeout(vider, 900); etatLigne(); attendre(proj); }
  // L'ordinateur sait qu'il reste du texte à écrire : la fenêtre ne se ferme pas avant (bureau/principal.js).
  let dite = false;
  const reste = q => !!q && [...q.etats.values()].some(t => t.sale && !t.revue), attendre = q => { const v = reste(q); if (v !== dite && PONT) { dite = v; pont('sale', v).catch(() => {}); } };
  const vider = (dit, q = proj) => ecriture = ecriture.catch(() => {}).then(async () => {
    clearTimeout(tt); if (!q) return;
    for (const [p, t] of q.etats) {
      if (!t.sale || t.revue) continue;
      const h = ed.texte(q.vu === p ? null : t.e); t.sale = false;
      if (h === t.h) continue;
      try {
        const r = await pont('ecrire', q.id, [{ p, h, s: t.s }]);
        if (r.change) {
          // Le fichier a changé ailleurs pendant la frappe. Si les deux n'ont pas touché aux mêmes lignes, les textes se réunissent ; sinon la personne choisit.
          const [x] = await pont('lire', q.id, [p]).catch(() => [{}]), devant = q === proj && q.vu === p, bob = parBob(q.id, p, x.s);
          let m = typeof x.h === 'string' && typeof t.h === 'string' ? reunir(t.h, h, x.h) : null;
          const ici = m !== null && devant ? reunir(h, ed.texte(), m) : m;   // ce qui s'est tapé pendant la lecture reste
          const r2 = ici !== null && await pont('ecrire', q.id, [{ p, h: m, s: x.s }]);
          if (r2 && !r2.change) { t.h = m; t.s = r2.avant[0].s; if (devant) { ed.remplacer(ici); if (ici !== m) { t.sale = true; tt = setTimeout(vider, 900); } } else t.e = null; toast(bob ? L`Bob a aussi modifié ${nomDe(p)} : ses changements et les vôtres sont réunis.` : L`${nomDe(p)} a aussi changé ailleurs : ces changements et les vôtres sont réunis.`); continue; }
          t.sale = true; clearTimeout(tt); attendre(q); if (q === proj) conflit(p, bob); return;
        }
        t.h = h; t.s = r.avant[0].s; if (r.convertis) toast(L`${nomDe(p)} contient un caractère que son codage ne sait pas écrire : il est maintenant enregistré en UTF-8.`);
      } catch (e) { t.sale = true; dire(e); }
    }
    attendre(q); etatLigne(); if (dit === true) { toast(L`Enregistré`, 'ok'); relister().then(peindre, () => {}); }
  });
  const conflit = (p, bob) => dlg(`<h1 id="dt">${L`${esc(nomDe(p))} a changé ailleurs`}</h1><p>${bob ? L`Bob a modifié ce fichier pendant que vous l’écriviez, aux mêmes lignes que vous.` : L`Un autre programme a modifié ce fichier pendant que vous l’écriviez.`}</p>${btn('atmien:' + c_(p), L`Garder ma version`)}${btn('atautre:' + c_(p), bob ? L`Prendre celle de Bob` : L`Prendre l’autre`, 'alt')}`);

  // ---------- Affichage ----------
  const bt = (a, i, t, on) => `<button class="sq0" data-a="${a}" aria-label="${t}" title="${t}"${on === undefined ? '' : ` aria-pressed="${on}"`}>${ic(i)}</button>`;
  function poser() {
    if (boite) return;
    boite = document.createElement('div'); boite.id = 'atelier';
    boite.innerHTML = `<section id="atd" aria-label="${L`Fichiers du dépôt`}">${bord('projet')}<div class="att"><div class="seg0"></div><div id="atong" role="tablist" aria-label="${L`Onglets`}"></div><div class="atplus"></div></div><div class="atc"><div id="atarbre"></div><div class="ate">${bord('arbre')}<div id="ated"></div><div id="atvide"></div><div id="atlig"></div></div></div><div id="atmenu"></div><div id="atnav"><form class="atbar">${bt('atnavva:-1', 'back', L`Page précédente`)}${bt('atnavva:1', 'next', L`Page suivante`)}${bt('atnavva:0', 'relire', L`Recharger la page`)}<input id="atadr" type="text" inputmode="url" autocomplete="off" spellcheck="false" aria-label="${L`Adresse`}" placeholder="localhost:3000">${bt('atnavdehors', 'big', L`Ouvrir dans votre navigateur`)}${G.boutons(bt)}</form><div id="atdes" hidden></div><div id="atweb"></div></div></section>
      <section id="atb" aria-label="${L`Terminal`}">${bord('terminal')}<div class="att"><div id="attab" role="tablist"></div><span id="atscr"></span><span id="atout"></span></div><div id="atttys"></div><pre id="atsor" tabindex="0"></pre><label class="atcmd"><span aria-hidden="true">❯</span><input id="atcmd" autocomplete="off" spellcheck="false" aria-label="${L`Commande`}" placeholder="${L`Tapez une commande, puis Entrée`}"></label></section>`;
    document.body.append(boite);
    boite.addEventListener('submit', e => e.preventDefault());
    boite.querySelector('#atnav').addEventListener('click', e => { if (document.documentElement.classList.contains('atf') && !e.target.closest('button,input')) { regl()[cleD()] = true; draw(1); } });
    // Les onglets : la molette fait défiler la rangée, le bouton du milieu ferme, comme dans un navigateur.
    const rang = boite.querySelector('#atong'); rang.addEventListener('wheel', e => { if (!e.deltaX) rang.scrollLeft += e.deltaY; }, { passive: true }); rang.addEventListener('auxclick', e => { if (e.button === 1) { e.preventDefault(); e.target.closest('span:has(>[role=tab])')?.lastElementChild.click(); } });
    boite.addEventListener('input', e => { if (e.target.id === 'atq') { rech = e.target.value; trouves = null; arbre(); } });
    boite.addEventListener('keydown', e => {
      if (e.target.id === 'atq' && e.key === 'Enter') { e.preventDefault(); chercher(rech); }
      if (e.target.id === 'atadr' && e.key === 'Enter') { e.preventDefault(); if (e.target.value && e.target.value === Nav.dite()) { actions.atnavva(0); e.target.blur(); } else naviguer(e.target.value); }
      // Dans la rangée d'onglets : les flèches vont de l'un à l'autre, Suppr ferme.
      const tab = e.target.closest('#atong [role=tab]'); if (tab && /^(Arrow(Left|Right)|Home|End|Delete)$/.test(e.key)) { e.preventDefault(); const l = [...$('#atong').querySelectorAll('[role=tab]')], i = l.indexOf(tab); if (e.key === 'Delete') tab.nextElementSibling.click(); else l[{ Home: 0, End: l.length - 1 }[e.key] ?? (i + (e.key === 'ArrowLeft' ? l.length - 1 : 1)) % l.length].focus(); }
      if (e.target.id !== 'atcmd') return;
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const t = e.target.value, m = lignesT.findLast(x => x.fin === undefined); if (!t.trim() && !m) return; e.target.value = ''; if (m) { m.t += t + '\n'; pont('repondre', m.n, t); term(); } else lancer(t); }
      else if (/^Arrow(Up|Down)$/.test(e.key) && histo.length) { e.preventDefault(); pos = Math.max(0, Math.min(histo.length, pos + (e.key === 'ArrowUp' ? -1 : 1))); e.target.value = histo[pos] || ''; }
      else if (e.key === 'c' && e.ctrlKey && !getSelection().toString()) { const m = lignesT.findLast(x => x.fin === undefined); if (m) pont('arreter', m.n); }
    });
    addEventListener('focus', () => { if (vu()) rafraichir(); });
    addEventListener('pagehide', () => vider());
  }
  function arbre() {
    const z = $('#atarbre'); if (!z || !proj) return;
    let h = '';
    if (vueD === 'git') {
      h = git ? `<p class="soft">${git.fichiers.length ? L`Depuis la dernière version, sur ${esc(nomBr())}` : L`Rien n’a changé depuis la dernière version.`}</p>${git.fichiers.map(f => `<button data-a="atdif:${c_(f.p)}" title="${esc(f.p)}"><i class="e${/\?|A/.test(f.e) ? ' n' : /D/.test(f.e) ? ' d' : ''}">${/\?/.test(f.e) ? 'N' : esc(f.e[0])}</i><span>${esc(nomDe(f.p))}</span><small>${esc(f.p.slice(0, -nomDe(f.p).length))}</small></button>`).join('')}${git.fichiers.length ? btn('atversion', L`Enregistrer une version`) : ''}` : `<p class="soft">${L`Ce dossier n’utilise pas Git.`}</p>`;
    } else if (rech.trim()) {
      const q = rech.trim().toLowerCase(), l = proj.l.filter(f => f.p.toLowerCase().includes(q)).slice(0, 60);
      h = l.map(f => fic(f.p, 0, true)).join('') + (trouves ? `<h2>${L`Dans les fichiers`}</h2>${trouves.map(x => `<button class="tr" data-a="atouvre:${c_(x.p)}:${x.n}"><b>${esc(x.p)}:${x.n}</b><span>${esc(x.t)}</span></button>`).join('') || `<p class="soft">${L`Aucun résultat.`}</p>`}` : `<button data-a="atcherche">${ic('loupe')}<span>${L`Chercher « ${esc(rech.trim())} » dans les fichiers`}</span></button>`);
    } else {
      const r = { d: new Map(), f: [] }, ch = conv()?.gh?.ch || {};
      for (const p of new Set([...proj.l.map(f => f.p), ...Object.keys(ch)])) { let n = r; const m = p.split('/'); for (const x of m.slice(0, -1)) { if (!n.d.has(x)) n.d.set(x, { d: new Map(), f: [] }); n = n.d.get(x); } n.f.push(p); }
      const aller = (n, pre, k) => [...n.d].map(([x, y]) => { const p = pre + x, on = proj.ouverts.has(p); return `<button style="--k:${k}" data-a="atdos:${c_(p)}" aria-expanded="${on}"><i class="fl">${ic('next')}</i><span>${esc(x)}</span></button>${on ? aller(y, p + '/', k + 1) : ''}`; }).join('') + n.f.map(p => fic(p, k)).join('');
      h = aller(r, '', 0) || `<p class="soft">${proj.panne ? esc(proj.panne) : L`Ce dossier est vide.`}</p>`;
      if (proj.plein) h += `<p class="soft">${L`Trop de fichiers : seuls les 20 000 premiers sont montrés.`}</p>`;
    }
    z.innerHTML = h;
  }
  const fic = (p, k, tout) => { const ch = conv()?.gh?.ch?.[p], g = git?.fichiers.find(f => f.p === p), l = ch ? ch.h === null ? 'd' : '' : g ? /\?/.test(g.e) || g.e[0] === 'A' ? 'n' : g.e[0] === 'D' ? 'd' : 'm' : ''; return `<button style="--k:${k}"${l ? ` data-fe="${l}"` : ''} data-a="atouvre:${c_(p)}" title="${esc(p)}"${p === proj.actif ? ' aria-current="true"' : ''}><span>${esc(tout ? p : nomDe(p))}</span>${ch ? `<i class="e n">${ch.h === null ? L`à retirer` : L`à relire`}</i>` : g ? `<i class="e">${/\?/.test(g.e) ? 'N' : esc(g.e[0])}</i>` : ''}</button>`; };
  // Seul ce qui change est réécrit : la rangée garde son défilement, et un bouton son curseur.
  const rangee = (z, h) => { if (z.dit !== h) { const f = z.contains(document.activeElement) && document.activeElement.dataset.a; z.innerHTML = z.dit = h; if (f) z.querySelector(`[data-a="${CSS.escape(f)}"]`)?.focus({ preventScroll: true }); } };
  function bandeau() {
    const z = $('#atong'); if (!z) return; const avant = z.dit;
    rangee(z, onglets().map(x => { const f = typeof x === 'string', on = devant(x), t = esc(f ? nomDe(x) : nomPage(x)); return `<span class="${on ? 'on' : ''}"><button role="tab" aria-selected="${on}" tabindex="${on || !onglets().some(devant) ? 0 : -1}" data-a="${f ? 'atouvre:' + c_(x) : 'atpage:' + x.id}" title="${esc(f ? x : Nav.dite(x)) || t}">${ic(f || x.doc ? 'doc' : 'globe')}<b>${t}</b></button><button data-a="${f ? 'atferme:' + c_(x) : 'atpageferme:' + x.id}" aria-label="${L`Fermer ${t}`}" title="${L`Fermer ${t}`}">${ic('x')}</button></span>`; }).join(''));
    if (z.dit !== avant) z.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function peindre() {
    if (!boite) return;
    const v = surface(), on = vu(); $('#atd').dataset.v = v;
    const og = (k, i, t, n = '') => `<button data-a="atvue:${k}" aria-pressed="${v === k && !(k === 'fichiers' && proj?.actif)}" aria-label="${t}" title="${t}">${ic(i)}<span>${t}</span>${n ? ` <small>${n}</small>` : ''}</button>`, tete = $('#atd .att');
    rangee(tete.querySelector('.seg0'), on ? og('fichiers', 'projet', L`Fichiers`) + og('git', 'swap', L`Modifications`, git?.fichiers.length) : ''); bandeau();
    rangee(tete.querySelector('.atplus'), bt('atvue:menu', 'plus', L`Ouvrir un panneau`, v === 'menu') + '<span></span>' + (on && v === 'fichiers' ? bt('atneuffic', 'pen', L`Nouveau fichier`) + bt('atrelire', 'relire', L`Relire le dossier`) : '') + bt('atgrand', 'agrandir', L`Agrandir`, !!regl().g) + bt('atd', 'droite', L`Replier le panneau`));
    $('#atmenu').innerHTML = `<h2>${L`Ouvrir un panneau`}</h2>${SURFACES().map(([k, i, t, l, sans, va]) => `<button data-a="${va || 'atvue:' + k}"${on || sans ? '' : ' disabled'}>${ic(i)}<span>${t}</span><kbd>${l}</kbd></button>`).join('')}${on ? '' : `<p class="soft">${L`Ouvrez un dossier pour voir ses fichiers et ses modifications.`}</p>${btn('atdossier', L`Ouvrir un dossier`, 'alt')}`}`;
    tetT();
    if (!proj || !on) return;
    if (vueD === 'fichiers' && !$('#atq')) $('#atarbre').insertAdjacentHTML('beforebegin', `<input id="atq" type="search" placeholder="${L`Rechercher`}" aria-label="${L`Rechercher dans le dépôt`}"><button class="mini sensb" data-a="sens">${ic('ai')}${L`Chercher par le sens`}</button>`);
    if (vueD !== 'fichiers') $('#atq')?.remove(); else if ($('#atq').value !== rech) $('#atq').value = rech;
    arbre();
    $('#ated').hidden = !proj.actif; $('#atvide').hidden = !!proj.actif;
    $('#atvide').innerHTML = proj.actif ? '' : `<p>${L`Choisissez un fichier, ou demandez à Bob.`}</p>`;
    $('#ated').style.fontSize = (regl().taille || 13) + 'px';
    const s = $('#atscr'), l = [...regl().scripts?.[proj.id] || [], ...proj.scripts]; s.innerHTML = [...new Set(l)].slice(0, 6).map(x => `<button data-a="atlance:${c_(x)}">${esc(x.replace(/^(npm|yarn|pnpm) run /, ''))}</button>`).join('');
    etatLigne();
  }
  function etatLigne() {
    const z = $('#atlig'); if (!z || !proj) return;
    if (!proj.actif || !ed) { z.innerHTML = aide.toutes().length ? aide.pied() : ''; return; }
    const t = proj.etats.get(proj.actif), c = ed.choix(), p = proj.actif;
    z.innerHTML = t?.fige !== undefined ? `<span>${L`Modification proposée par Bob. Acceptez-la ou annulez-la dans la discussion.`}</span>` :
      t?.revue ? `<span>${L`Relisez ce qui change : rien n’est encore écrit.`}</span><span class="bv"></span><button data-a="revuefin:0">${L`Tout refuser`}</button><button data-a="revuefin:1">${L`Tout garder`}</button>` :
      `<span>${t?.sale ? L`Écriture…` : L`Enregistré`}</span><span>${L`Ligne ${c.l}, colonne ${c.c}`}</span><span class="bv">${secret(p) ? L`Fichier secret : jamais montré à une IA` : c.t ? L`Bob voit les lignes ${c.a} à ${c.b}` : L`Bob voit ce fichier`}</span>${/\.html?$/i.test(p) ? `<button data-a="atvoir:${c_(p)}">${L`Voir la page`}</button>` : ''}${secret(p) ? '' : aide.pied()}<button data-a="atfic:${c_(p)}">${L`Plus…`}</button>`;
  }
  async function chercher(q) { q = q.trim(); if (!q) return; await vider(); try { trouves = await pont('chercher', proj.id, q); } catch (e) { dire(e); } arbre(); }

  // ---------- Panneau de droite ----------
  const SURFACES = () => [['nav', 'globe', L`Navigateur`, 'N', 1, 'atpageneuve'], ['term', 'term', L`Terminal`, 'T', 1], ['fichiers', 'doc', L`Fichiers`, 'F'], ['git', 'swap', L`Modifications`, 'M']];
  /** Le profil choisi, s'il existe encore dans la liste des paramètres. */
  const profil = () => { const a = regl(), n = profilsNav(a.profils).find(x => x === a.profil); return n ? profilNav(n) : ''; };
  const adresse = t => { t = t.trim(); if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(t)) t = 'http://' + t; else if (/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]|$)/.test(t)) t = 'https://' + t; try { const u = new URL(t); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
  // Chaque page a son onglet (onglets.js). `dans` : la page qui y va ; `neuf` : un onglet de plus, ou celui où elle est déjà ; `doc` : un fichier du dépôt.
  const Nav = pagesWb({ $, toast, profil, dessine: () => bandeau(), change: (a, b) => G.change(a, b), prete: (w, la) => { M.pageWeb(w); G.page(w, la); } });
  function naviguer(t, { dans, neuf, doc = '' } = {}) {
    // Autre chose qu'une adresse : le moteur de recherche choisi (Paramètres, Navigateur).
    const u = adresse(t) || (t.trim() && !/^[a-z][\w+.-]*:/i.test(t.trim()) ? chercheWeb(t, regl().moteur) : ''); if (!u) return void toast(L`Cette adresse n’est pas possible.`);
    const neuf0 = !droit(); regl()[cleD()] = true; vueD = 'nav'; poser();
    const vide = Nav.ici() && !Nav.ici().u ? Nav.ici() : null, p = dans || (neuf ? Nav.liste().find(x => memePage(x.u, u) || doc && x.doc === doc) || vide : Nav.ici()) || Nav.neuve();
    Nav.charger(p, u, doc); $('#atadr').blur(); Nav.montrer(p); montrer(); if (neuf0) draw(1);   // le panneau vient de s'ouvrir : la discussion prend sa nouvelle largeur
    return p;
  }
  /** Une page de cet ordinateur déjà ouverte : ce qui se construit s'y montre, sans prendre la place d'un site que la personne lit. */
  const local = () => [Nav.ici(), ...Nav.liste()].find(x => x?.u && iciMeme(x.u));
  /** Un lien suivi dans l'application s'ouvre à côté de ce qui est déjà ouvert. */
  const lien = u => naviguer(u, { neuf: true });
  /** La page où l'IA travaille : celle qu'elle a déjà ouverte, une page du même site de cet ordinateur, sinon un onglet de plus. Rend son webview. */
  const pourIa = u => { const memeHote = x => { try { return iciMeme(u) && new URL(x.u).host === new URL(u).host; } catch { return false; } }, n = Nav.liste().length, p = naviguer(u, { dans: Nav.liste().find(memeHote) || Nav.liste().find(x => x.bob), neuf: true }); if (!p) return null; if (Nav.liste().length > n) p.bob = 1; return p.w; };

  // ---------- L'application se voit pendant qu'elle se construit ----------
  let tv = 0;
  /** Un fichier du projet vient de changer. La page montrée se recharge ; sinon, une page du projet s'ouvre dans le panneau. */
  function vif(p) {
    if (!p || regl().sansvif || !vu() || !proj || innerWidth < 1100) return; const id = proj.id, q = String(p).replace(/\\/g, '/');
    clearTimeout(tv); tv = setTimeout(() => {
      if (!vu() || proj?.id !== id) return;
      const ici = Nav.liste().filter(x => x.pret && iciMeme(x.u)); if (ici.length) { for (const x of ici) try { x.w.reloadIgnoringCache(); } catch (e) { console.error(e); } return; }
      if (Nav.liste().length || !/\.(html?|css|js)$/i.test(q)) return;
      const pages = proj.l.filter(f => /\.html?$/i.test(f.p)).map(f => f.p), la = /\.html?$/i.test(q) && pages.find(x => q === x || q.endsWith('/' + x)) || pages.find(x => /^(index|public\/index|docs\/index|src\/index)\.html?$/i.test(x));
      // Un projet qui se fabrique (Vite, Next…) se voit par son serveur, pas par ses fichiers.
      if (la && !proj.scripts.some(s => / (dev|start)$/.test(s))) pont('voir', id, la).then(u => { if (vu() && proj?.id === id && !Nav.liste().length) naviguer(u, { doc: la }); }, e => console.error(e));
    }, 700);
  }
  /** Une commande annonce l'adresse d'un site sur cet ordinateur : il s'affiche à côté de la discussion. */
  function serveurVu(m) {
    if (m.vif || regl().sansvif || !vu()) return; const u = /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0):\d{2,5}[^\s"'<>)\]]*/.exec(m.t.slice(-4000)); if (!u) return;
    m.vif = 1; if (!Nav.liste().length || local()) setTimeout(() => { if (m.fin === undefined && vu()) naviguer(u[0].replace('0.0.0.0', 'localhost'), { dans: local() }); }, 600);
  }

  // ---------- Terminaux ----------
  let ttys = [], ta = 'cmd', attente = [];
  const recevoirY = d => {
    const y = ttys.find(x => x.k === d.y); if (!y) return attente.push(d);
    if (d.t) y.t.ecrire(d.t, () => pont('ttylu', y.k, d.t.length).catch(() => {}));
    if (d.fin !== undefined) fermerY(y);
  };
  function fermerY(y) { const i = ttys.indexOf(y); if (i < 0) return; ttys.splice(i, 1); y.t.fermer(); y.el.remove(); if (ta === y.k) ta = ttys.at(-1)?.k ?? 'cmd'; if (!ttys.length && ta === 'cmd' && !lignesT.length) regl().t = false; draw(1); }
  let ouvreY = false;
  /** `x`, pour un travail confié à une IA en ligne : { id (projet), tache (message), outil, dir, ligne (commande écrite dans le terminal) }. */
  async function terminal(x = {}) {
    if (ouvreY) return; ouvreY = true;
    try {
      regl().t = true; montrer();
      const m = await import('../atelier/terminal.js'), r = await pont('tty', x.id || (vu() ? proj.id : ''), 80, 24, { tache: x.tache || '', outil: x.outil || '', dir: x.dir || '' });
      if (!r) { if (!ttys.length && !lignesT.length) regl().t = false; return draw(1); }
      const el = document.createElement('div'); el.className = 'attty'; ta = r.k; $('#atttys').append(el);
      const y = { ...r, el }; ttys.push(y); tetT();
      y.t = m.creer(el, { corps: regl().taille || 13, taper: t => pont('ttydit', r.k, t).catch(() => {}), taille: (c, l) => pont('ttytaille', r.k, c, l).catch(() => {}), lien: u => /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])[:/]/.test(u) ? lien(u.replace('0.0.0.0', 'localhost')) : open(u) });
      pont('ttytaille', r.k, ...y.t.taille()).catch(() => {});
      for (const d of attente.splice(0)) if (d.y === r.k) recevoirY(d);
      draw(1); y.t.focus(); if (x.ligne) pont('ttydit', r.k, x.ligne).catch(dire);
    } catch (e) { if (e.message === 'sansterm') { ta = 'cmd'; toast(L`Le terminal ne s’ouvre pas sur cet ordinateur. Vous pouvez lancer des commandes une par une.`, 'alerte'); draw(1); } else dire(e); }
    finally { ouvreY = false; }
  }
  function tetT() {
    const z = $('#attab'); if (!z) return;
    const cmd = ta === 'cmd', cote = !!regl().cote && ttys.length > 1 && !cmd;
    z.innerHTML = ttys.map((y, i) => `<button role="tab" aria-selected="${ta === y.k}" data-a="attty:${y.k}" title="${esc(y.nom)}">${ic('term')}${esc(y.ou)}${ttys.length > 1 ? ' ' + (i + 1) : ''}</button>`).join('') + (vu() ? `<button role="tab" aria-selected="${cmd}" data-a="attty:cmd">${L`Commandes`}</button>` : '') + bt('atneufterm', 'plus', L`Nouveau terminal`);
    $('#atout').innerHTML = (cmd ? '' : `<button class="txt" data-a="atmontre">${L`Montrer à Bob`}</button>`) + (ttys.length > 1 && !cmd ? bt('atcote', 'droite', L`Côte à côte`, cote) : '') + bt('atvideterm', 'del', cmd ? L`Effacer` : L`Arrêter ce terminal`) + bt('atterm', 'x', L`Masquer le terminal`);
    $('#atb').classList.toggle('cmd', cmd); $('#atttys').classList.toggle('cote', cote);
    for (const y of ttys) y.el.classList.toggle('on', y.k === ta);
    $('#atttys').dataset.vide = ttys.length ? '' : L`Appuyez sur + pour ouvrir un terminal.`;
  }

  const aide = aideEditeur(o, E, { regl, cli: (...x) => cli(...x), proj: () => proj, ed: () => ed, lancer: c => lancer(c), peindre: () => { if (vu()) etatLigne(); } });

  const relit = relecture(o, E, { libre: () => libre(), vider: () => vider(), rafraichir, ecrire: () => actions.atecrit(), oublier: l => { if (!proj) return; for (const p of l || [...proj.etats.keys()]) proj.etats.delete(p); proj.vu = ''; } });

  const ctx = contexteCode(o, E, { regl, projet: () => { const c = E.S.v === 'chat' && conv()?.gh; return c || null; } });

  // ---------- Commandes ----------
  const tot = [], net = t => t.replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b\[[0-?]*[ -/]*[@-~]|\x1b[@-Z\\-_]/g, '').replace(/\r\n/g, '\n').replace(/[^\n]*\r(?!\n)/g, '');
  const recevoir = (m, d) => { if (d.t) { m.t = (m.t + net(d.t)).slice(-300000); serveurVu(m); } if (d.fin !== undefined) { m.fin = d.fin; m.fini?.(); aide.lue(m); rafraichir(); } term(); };
  let ttt = 0; const VUE_T = 30000;
  function term() {
    cancelAnimationFrame(ttt); ttt = requestAnimationFrame(() => {
      const z = $('#atsor'); if (!z) return;
      const bas = z.scrollTop + z.clientHeight > z.scrollHeight - 30;
      // Chaque commande garde son morceau de page, et seul ce qui change est réécrit : « Arrêter » ne disparaît pas entre l'appui et le relâchement, même quand la commande écrit sans fin.
      for (const x of [...z.children]) if (!lignesT.some(m => m.el === x)) x.remove();
      if (!lignesT.length) z.innerHTML = `<span class="soft">${L`Les commandes se lancent dans le dossier du dépôt.`}</span>`;
      for (const m of lignesT) {
        if (!m.el) { m.el = document.createElement('div'); m.el.className = 'cm0'; m.el.innerHTML = '<div class="cq0"></div><span></span><div></div>'; }
        if (!m.el.isConnected) z.append(m.el);
        const [tete, sortie, pied] = m.el.children, etat = String(m.fin);
        if (m.etat !== etat) {
          m.etat = etat; tete.innerHTML = `<b>❯ ${esc(m.cmd)}</b>${m.bob ? ` <small>${L`demandé par Bob`}</small>` : ''}${m.fin === undefined ? ` <button data-a="atarrete:${m.n}">${L`Arrêter`}</button>` : ''}`;
          pied.className = m.fin === undefined ? '' : m.fin ? 'non' : 'oui'; pied.innerHTML = m.fin === undefined ? '' : `${m.fin ? L`Arrêtée avec une erreur (${m.fin})` : L`Terminée`}${m.fin && !m.bob ? ` <button data-a="atrepare:${m.n}">${L`Demander à Bob de corriger`}</button>` : ''}`;
        }
        // Tant qu'elle tourne, seule la fin de ce qu'elle écrit est montrée : le reste revient quand elle s'arrête.
        const long = m.fin === undefined && m.t.length > VUE_T, t = long ? L`(début masqué tant que la commande tourne)` + m.t.slice(m.t.indexOf('\n', m.t.length - VUE_T)) : m.t;
        if (m.vue !== t) sortie.textContent = m.vue = t;
      }
      if (bas) z.scrollTop = z.scrollHeight;
    });
  }
  /** Lance une commande. L'ordinateur demande l'accord lui-même. Rend { t, fin }, ou null si la personne refuse. */
  // La page s'en va (fermée, rechargée) pendant qu'un agent attend un accord : l'ordinateur rend la main sans rien lancer. Ce n'est pas un refus de la personne : l'agent ne doit ni le croire ni continuer, sa question est reposée au retour.
  let partie = false; for (const n of ['beforeunload', 'pagehide']) addEventListener(n, () => { partie = true; setTimeout(() => { partie = false; }, 5000); });
  async function lancer(cmd, bob, autre, fil, signal, niveau, agent, cles) {
    cmd = cmd.trim(); const q = autre ? { id: autre } : proj; if (!cmd || !q) return null;
    await vider();
    const renonce = () => pont('renoncer', q.id, cmd).catch(() => {}); if (bob) signal?.addEventListener('abort', renonce);
    let n; try { const x = pont('lancer', q.id, cmd, !!bob, bob ? niveau : '', bob && agent ? { fil, ...agent } : undefined, cles); n = await (bob ? o.attendre(x, fil) : x); if (!n && bob && agent && partie) await new Promise(() => {}); } catch (e) { if (bob) throw e; dire(e); return null; } finally { signal?.removeEventListener('abort', renonce); if (bob && agent) o.lans.repondu(fil); }
    if (n?.non) throw new Error(n.non);   // refusée par Working Bob lui-même : elle montrerait un secret
    if (!n && bob && signal?.aborted) throw Object.assign(new Error('arret'), { name: 'AbortError' });
    if (!n) { if (!bob) $('#atcmd').value = cmd; return null; }
    if (!bob) { if (histo.at(-1) !== cmd) histo.push(cmd); pos = histo.length; }
    const m = { n, cmd, t: '', bob, id: q.id }; lignesT.push(m); lignesT = lignesT.slice(-30); if (!autre || vu() && proj?.id === autre) { regl().t = true; ta = 'cmd'; } montrer();
    for (const d of tot.splice(0)) if (d.n === n) recevoir(m, d);
    term();
    if (!bob) return m;
    // Le bouton d'arrêt de la discussion arrête aussi la commande, et rend la main tout de suite.
    const coupe = () => { pont('arreter', n).catch(() => {}); return Object.assign(new Error('arret'), { name: 'AbortError' }); };
    if (m.fin === undefined && signal?.aborted) throw coupe();
    if (m.fin === undefined) { let tm, arret; try { await new Promise((ok, non) => { m.fini = ok; tm = setTimeout(ok, 120000); arret = () => non(coupe()); signal?.addEventListener('abort', arret); }); } finally { clearTimeout(tm); signal?.removeEventListener('abort', arret); } }
    return m;
  }

  // ---------- Place des panneaux ----------
  function montrer() {
    const on = la(), r = document.documentElement.classList, a = on ? regl() : {};
    if (liste() && !$('#say')?.value) { liste().remove(); choix = []; }   // message parti : sa liste de fichiers ne reste pas devant la carte d'accord
    if (on) { poser(); if (!vu() && ta === 'cmd' && ttys.length) ta = ttys[0].k; const id = vu() && conv().gh.local; if (id && proj?.id !== id) charger(id); else peindre(); }
    r.toggle('at', on); r.toggle('atd', on && droit()); r.toggle('ide', ide()); r.toggle('atb', !!a.t && (vu() || ttys.length > 0 || ouvreY)); r.toggle('atg', on && !!a.g); r.toggle('atf', on && !droit() && !!Nav.ici()?.u && !!a.navflotte && vueD === 'nav');
    if (on && a.t) term();
  }

  // ---------- Écrire un message : @ fichier, / commande ----------
  let choix = [], ici = 0;
  const liste = () => $('#atprop');
  function saisie(z) {
    const c = conv(); liste()?.remove(); choix = []; if (!z || !c || E.S.v !== 'chat') return; if (z.value) ctx.skills.chauffer(); const lf = vu() && proj?.l || [];
    const t = z.value.slice(0, z.selectionStart), a = /(^|\s)@([^\s@]*)$/.exec(t), b = /^\/(\S*)$/.exec(t), s = /(^|\s)([$:])([a-z0-9][\w-]*|)$/i.exec(t);
    if (a) { const q = a[2].toLowerCase(), met = x => mettre(z, t.slice(0, -a[2].length - 1) + x + ' ' + z.value.slice(z.selectionStart)); const dos = [...new Set(lf.flatMap(f => f.p.split('/').slice(0, -1).map((_, i, l) => l.slice(0, i + 1).join('/') + '/')))].filter(x => q && x.toLowerCase().includes(q)).sort((x, y) => !nomDe(x.slice(0, -1)).toLowerCase().startsWith(q) - !nomDe(y.slice(0, -1)).toLowerCase().startsWith(q) || x.length - y.length).slice(0, 3); choix = lf.filter(f => f.p.toLowerCase().includes(q)).sort((x, y) => !nomDe(x.p).toLowerCase().startsWith(q) - !nomDe(y.p).toLowerCase().startsWith(q) || x.p.length - y.p.length).slice(0, 8).map(f => ({ t: nomDe(f.p), s: f.p, f: () => mettre(z, t.slice(0, -a[2].length - 1) + f.p + ' ' + z.value.slice(z.selectionStart)) })); choix.unshift(...ctx.docs().filter(x => q && ('docs:' + x.n).toLowerCase().includes(q)).slice(0, 4).map(x => ({ t: '@docs:' + x.n, s: L`Documentation`, f: () => met('@docs:' + x.n) })), ...dos.map(x => ({ t: nomDe(x.slice(0, -1)) + '/', s: L`Dossier` + ' · ' + x, f: () => met(x) }))); choix.push(...autresFils(E.S.chats, c).filter(x => titreCite(x.t) && plat(x.t).includes(plat(q))).slice(0, 4).map(x => ({ t: titreCite(x.t), s: L`Discussion` + (x.gh ? ' · ' + nomDe(x.gh.d) : ''), f: () => mettre(z, t.slice(0, -a[2].length - 1) + `@[${titreCite(x.t)}] ` + z.value.slice(z.selectionStart)) }))); }
    else if (b) choix = [...COMMANDES(), ...guides(regl().guides).map(g => ['relire-' + plat(g.n).replace(/[^a-z0-9]+/g, '-'), L`Relit avec le guide « ${g.n} »`, L`Relis les modifications de ce dépôt en suivant ce guide. Ne modifie rien.` + '\n\n' + g.t + '\n']), ...ctx.agents.menu(), ...ctx.noms(lf.map(f => f.p)).map(([n, s]) => [n, s, `/${n} `])].filter(x => x[0].startsWith(b[1].toLowerCase())).map(x => ({ t: '/' + x[0], s: x[1], f: () => typeof x[2] === 'function' ? (mettre(z, ''), x[2]()) : /^(at\w+|contexte)$/.test(x[2]) ? (mettre(z, ''), o.X[x[2]]()) : mettre(z, x[2]) }));
    // Une skill : $nom l'appelle, :nom colle son texte dans le message.
    else if (s && (s[2] === '$' || s[3])) choix = ctx.noms(lf.map(f => f.p)).filter(x => x[0].includes(s[3].toLowerCase()) && (s[2] === '$' || x[2])).sort((x, y) => y[0].startsWith(s[3].toLowerCase()) - x[0].startsWith(s[3].toLowerCase())).slice(0, 10).map(([n, d, x]) => ({ t: s[2] + n, s: d, f: () => mettre(z, t.slice(0, -s[3].length - 1) + (s[2] === '$' ? '$' + n + ' ' : x) + z.value.slice(z.selectionStart)) }));
    if (!choix.length || !c) return;
    ici = 0; const r = z.closest('.say').getBoundingClientRect(), e = document.createElement('div'); e.id = 'atprop'; e.setAttribute('role', 'listbox'); e.style.cssText = `left:${r.left}px;width:${r.width}px;bottom:${innerHeight - r.top + 6}px`;
    document.body.append(e); prop();
  }
  const prop = () => { liste().innerHTML = choix.map((x, i) => `<button role="option" aria-selected="${i === ici}" data-a="atprend:${i}"><b>${esc(x.t)}</b><span>${esc(x.s)}</span></button>`).join(''); };
  const mettre = (z, t) => { liste()?.remove(); choix = []; z = $('#say') || z; z.value = t; z.dispatchEvent(new Event('input', { bubbles: true })); z.focus(); z.selectionStart = z.value.length; };
  addEventListener('keydown', e => {
    if (e.target.id === 'say' && liste()) {
      if (/^Arrow(Up|Down)$/.test(e.key)) { ici = (ici + (e.key === 'ArrowUp' ? choix.length - 1 : 1)) % choix.length; prop(); }
      else if (e.key === 'Enter' || e.key === 'Tab') choix[ici].f(); else if (e.key === 'Escape') liste().remove(); else return;
      e.preventDefault(); e.stopPropagation(); return;
    }
    if (e.target.id === 'palq' && e.key === 'Enter') { e.preventDefault(); return $('#pall button')?.click(); }
    if (prise.id || document.querySelector('dialog[open]')) return;
    // Les raccourcis (raccourcis.js) : ceux du début, ou ceux choisis dans les paramètres.
    const c = document.querySelector('.rw') ? '' : touches(e), term = !!e.target.closest?.('.attty'), x = commande(c, regl(), { term, nav: droit() && surface() === 'nav' && !!Nav.ici(), discussion: E.S.v === 'chat' });
    if (x && !(x[3] === 'projet' && !vu()) && !(term && !regl().quand?.[x[0]] && !e.metaKey && x[0] !== 'terminal' && /^ctrl\+([a-z]|shift\+[cv])$/.test(c))) {   // dans le terminal, Ctrl + une lettre lui appartient
      e.preventDefault(); e.stopPropagation(); return x[0] === 'fil' ? FAIRE.fil(x[4]) : FAIRE[x[0]]();
    }
    if (!la() || e.altKey || e.ctrlKey || e.metaKey) return;
    // Une lettre ouvre un panneau quand le menu de droite est affiché et que rien ne s'écrit.
    const s = droit() && surface() === 'menu' && !e.target.closest?.('input,textarea,[contenteditable],.attty') && SURFACES().find(x => x[3].toLowerCase() === e.key.toLowerCase());
    if (s && (vu() || s[4])) { e.preventDefault(); s[5] ? actions[s[5]]() : actions.atvue(s[0]); }
  }, true);
  // Les liens des réponses s'ouvrent dans le navigateur du panneau de droite, si la personne l'a choisi.
  document.addEventListener('click', e => { const a = e.target.closest?.('.ai a[href^="http"]'); if (a && la() && regl().liens) { e.preventDefault(); lien(a.href); } }, true);
  document.addEventListener('keydown', e => { if (e.target.id === 'clic' && e.key === 'Enter') { e.preventDefault(); actions.clicode(); } });
  document.addEventListener('input', e => { if (e.target.id === 'palq') $('#pall').innerHTML = palette(e.target.value); });
  document.addEventListener('focusout', e => { if (e.target.id === 'say') setTimeout(() => { if (document.activeElement?.id !== 'say') liste()?.remove(); }, 150); });

  // ---------- Commandes au clavier ----------
  const dans = () => E.S.v === 'chat' && conv(), filsVus = () => [...document.querySelectorAll('.thr [data-a^="open:"]')];
  const voisin = n => { const l = filsVus(), i = l.findIndex(b => b.hasAttribute('aria-current')); l[i < 0 ? n > 0 ? 0 : l.length - 1 : (i + n + l.length) % l.length]?.click(); };
  // Ctrl + K cherche partout : les discussions par leur titre, puis les agents et les commandes.
  const palette = q => (!q.trim() ? [] : E.S.chats.filter(c => c.who === E.S.cur && c.a === 'code' && c.ms.length && plat(c.t).includes(plat(q.trim()))).slice(-6).reverse()).map(c => `<button class="rang" data-a="open:${c.id}"><span>${esc(c.t)}</span>${ic('chat')}</button>`).join('') + ctx.agents.liste().map(t => [t.id, L`Lancer l’agent « ${t.n} »`]).filter(x => q.trim() && plat(x[1]).includes(plat(q.trim()))).map(x => `<button class="rang" data-a="tachelance:${x[0]}"><span>${esc(x[1])}</span></button>`).join('') + TOUS().filter(x => x[0] !== 'palette' && (x[3] !== 'projet' || vu()) && plat(x[1]).includes(plat(q.trim()))).map(x => `<button class="rang" data-a="raccfait:${x[0]}"><span>${x[1]}</span>${de(x, regl()) ? `<kbd>${ecrit(de(x, regl()))}</kbd>` : ''}</button>`).join('') || `<p class="soft">${L`Aucun résultat.`}</p>`;
  const FAIRE = {
    agents: () => o.X.agents(), agentneuf: () => o.X.tacheneuve(),
    palette() { dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Toutes les commandes`}</h1></div><input id="palq" type="search" autocomplete="off" placeholder="${L`Rechercher`}" aria-label="${L`Rechercher une discussion ou une commande`}"><div class="grp" id="pall">${palette('')}</div>`, 'feuille'); $('#palq').focus(); },
    dossier: () => actions.atdossier(), fichier() { regl().d = true; vueD = 'fichiers'; montrer(); $('#atq').focus(); $('#atq').select(); }, cherche() { regl().d = true; vueD = 'fichiers'; montrer(); $('#atq').focus(); },
    droite: () => o.X.atd(), grand: () => actions.atgrand(), menu: () => o.X.replier(), param: () => o.X.go('par'), usage: () => o.X.go('usage'), details: () => dans() && o.X.pan(),
    neuve() { if (vu()) return actions.atneuf(); start(); draw(); $('#say')?.focus(); }, sansprojet() { start(); draw(); $('#say')?.focus(); },
    chercherfil() { if (!$('#q')) o.X.replier(); $('#q')?.focus(); }, classeurs() { if (!$('[data-a="clsou"]')) o.X.replier(); o.X.clsou(); }, suiv: () => voisin(1), prec: () => voisin(-1), fil: n => filsVus()[n - 1]?.click(),
    epingler: () => dans() && o.X.epingle(conv().id), archiver: () => dans() && conv().ms.length && o.X.archive(conv().id), arreter: () => E.busy && o.X.stop(),
    refaire: () => dans() && conv().ms.length > 1 && !conv().ms.at(-1).me && o.X.refaire(), copier() { const c = dans(), i = c ? c.ms.findLastIndex(g => !g.me) : -1; if (i >= 0) o.X.copy(i); },
    ecrire: () => $('#say')?.focus(), dictee: () => o.vx.dicter() || o.X.mic(dans() ? conv().a : 'code'), appel: () => o.vx.faire('appel', 'sansappel'), raconte: () => o.vx.faire('lire', 'sansraconte'), yaps: () => o.vx.faire('boite', 'sansyaps'), ia: () => o.X.ia(), branche: () => actions.atbranches(),
    mode: () => o.X.modesuiv(), cotefils: () => o.X.tuiles(), concours: () => o.X.concours(), dispo: () => actions.atdispo(), vscode: () => o.X.vscode(), relire: () => dans() && actions.relire(), sens: () => actions.sens(), choisirel: () => { actions.atvue('nav'); actions.deschoisir(); }, annoter: () => actions.desannoter(),
    acces() { const a = regl(); if (accesB.lu(a.acces) === 'demande') delete a.acces; else a.acces = 'demande'; draw(1); toast(accesB.NOM(accesB.lu(a.acces))); },
    terminal: () => o.X.atterm(), neufterm: () => terminal(), cote: () => actions.atcote(), fermeterm: () => actions.atvideterm(),
    surplace: () => { if (ed && proj?.actif && regl().d && vueD === 'fichiers') { ed.surPlace(); $('#ated .cm-surplace input')?.focus(); } else toast(L`Ouvrez d’abord un fichier.`); }, tab: () => aide.actions.tab(), fautes: () => aide.actions.fautes(), enregistrer: () => vider(true), modifs: () => actions.atvue('git'), version: () => actions.atversion(), nav: () => actions.atvue('nav'), recharger: () => actions.atnavva(0),
    jeu() { const a = regl(); if (document.documentElement.classList.contains('clair')) { delete a.jeu; if (a.theme === 'clair') delete a.theme; } else a.jeu = 'clair'; draw(1); },
    reporter: () => dans() && conv().ms.length && o.X.reporter(conv().id), capture: () => capturer(), video: () => actions.video(), copies: () => actions.atcopies(), fenetre: () => dans() && conv().ms.length && o.X.detacher(conv().id), grouper: () => dans() && conv().ms.length && o.X.grouper(conv().id), inviter: () => dans() && conv().ms.length && o.X.inviter(conv().id), nuit: () => actions.nuitneuf(),
    zone: () => zone(1), zoneprec: () => zone(-1), prs: () => o.X.go('prs'), tickets: () => o.X.go('tickets'), reglecopies: () => o.X.rg('copies'), reglepartage: () => o.X.rg('partage'),
    consojour: () => conso('1'), consosem: () => conso('7'), consomois: () => conso('30'),
    citer() { const t = getSelection().toString().trim() || (ed && vu() ? ed.choix().t : ''); if (!t) return toast(L`Choisissez d’abord un passage.`); const z = $('#say'); if (z) mettre(z, (z.value.trim() ? z.value.trimEnd() + '\n\n' : '') + t.split('\n').map(l => '> ' + l).join('\n') + '\n\n'); },
    lu() { const c = dans(); if (c && c.ms.length) { c.nv = 1; E.S.conv = null; o.X.go('home'); } }, retitrer: () => dans() && conv().ms.length && o.titrer(conv(), 1), renommer: () => dans() && conv().ms.length && o.X.renommer(conv().id),
    nomfil() { const c = dans(); if (c) navigator.clipboard.writeText(String(c.id)).then(() => toast(L`Numéro copié`, 'ok'), () => {}); },
    effortplus: () => o.X.effort(1), effortmoins: () => o.X.effort(-1), fond: () => fond(), fondsuiv: () => fond(1), joindre: () => o.X.joindre(), compacter: () => dans() && conv().ms.length > 2 && o.X.compacter(),
rouvrir: () => rouvrir(), fermer() { if (!droit()) return; const x = onglets().find(devant); if (x) typeof x === 'string' ? fermerFichier(x) : fermerPage(x); }, explorer: () => actions.atexplorer(),
    adresse() { actions.atvue('nav'); setTimeout(() => { $('#atadr').focus(); $('#atadr').select(); }, 50); }, navarriere: () => actions.atnavva(-1), navavant: () => actions.atnavva(1), navdehors: () => actions.atnavdehors(),
    navcherche() { if (!Nav.ici()?.u) return actions.atvue('nav'); dlg(`<h1 id="dt">${L`Chercher dans la page`}</h1><label><b>${L`Texte`}</b><input type="text" id="nvq" autocomplete="off"></label>${btn('navtrouve', L`Chercher`)}${fermerBtn(L`Fermer`)}`); $('#nvq').focus(); },
    themesuiv() { const a = regl(), l = THEMES().map(x => x[0]), k = l[(l.indexOf(a.theme || '') + 1) % l.length]; if (k) a.theme = k; else delete a.theme; draw(1); },
    zoomplus: () => zoom(1), zoommoins: () => zoom(-1), zoomzero() { delete regl().corps; draw(1); },
  };
  const zoom = n => { const a = regl(), v = Math.max(12, Math.min(20, (+a.corps || 14) + n)); if (v === 14) delete a.corps; else a.corps = String(v); draw(1); };
  const conso = k => { o.X.rg('usage'); document.querySelector(`[data-a="consovue:p:${k}"]`)?.click(); };
  /** F6 : du menu à la discussion, puis au panneau de droite et au terminal. */
  function zone(n) { const l = ['nav.side', '#say', '#atd', '#atb'].map(s => document.querySelector(s)).filter(x => x?.offsetWidth), i = l.findIndex(x => x.contains(document.activeElement)), x = l[(i + n + l.length) % l.length]; if (!x) return; (x.matches('textarea') ? x : x.querySelector('.xterm-helper-textarea,button:not([disabled]),input,[tabindex="0"]'))?.focus(); }
  /** Envoie, puis laisse la place : la page d'ouverture, ou la discussion suivante. Bob continue derrière. */
  function fond(suiv) { if (E.busy || !$('#say')?.value.trim()) return; o.X.send(); setTimeout(() => { if (!E.busy || D_()) return; if (suiv) voisin(1); else o.X.go('home'); }, 300); }
  const D_ = () => !!document.querySelector('dialog[open]');

  // ---------- Captures d'écran (Paramètres, Captures d'écran) ----------
  let ecrans = [];
  async function capturer() {
    if (regl().sanscap || E.busy) return;
    try { ecrans = await pont('ecrans') || []; } catch (e) { return dire(e); }
    if (!ecrans.length) return toast(L`Aucune fenêtre à capturer.`);
    dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Que voulez-vous capturer ?`}</h1></div><div class="caps">${ecrans.map((x, i) => `<button data-a="atcapture:${i}"><img src="${x.v}" alt=""><span>${x.ecran ? L`Tout l’écran` : esc(x.nom)}</span></button>`).join('')}</div>`, 'feuille');
  }
  const bip = () => { const k = regl().capson; if (k) return M.son(k); try { const c = new AudioContext(), o1 = c.createOscillator(), g = c.createGain(); o1.frequency.setValueAtTime(880, c.currentTime); o1.frequency.exponentialRampToValueAtTime(440, c.currentTime + .12); g.gain.setValueAtTime(.08, c.currentTime); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + .15); o1.connect(g).connect(c.destination); o1.start(); o1.stop(c.currentTime + .16); setTimeout(() => c.close(), 400); } catch (e) { console.error(e); } };
  const eclair = () => { const d = document.createElement('div'); d.className = 'eclair'; document.body.append(d); setTimeout(() => d.remove(), 450); };

  // ---------- Ce qui suit les réglages, tant que l'application est ouverte ----------
  let dit = { eveil: false, zone: false }, prive = false, tour = 0, quitte = '', prend = '';
  function veiller() {
    if (!PONT) return;
    if (tour++ % ({ eco: 10, vif: 1 }[regl().fond] || 2)) return;
    if (quitte !== (regl().quitter || '')) { quitte = regl().quitter || ''; pont('quitter', quitte).catch(e => console.error(e)); }
    { const g = regl().capglobal && !regl().sanscap ? global(de(TOUS().find(x => x[0] === 'capture'), regl())) : ''; if (g !== prend) { prend = g; pont('captureglobale', g).then(ok => { if (g && !ok) { delete regl().capglobal; prend = ''; toast(L`Une autre application utilise déjà ce raccourci.`); draw(1); } }, e => console.error(e)); } }
    P.suivre();
    const a = regl(), veut = { eveil: !!(a.eveil && E.travail), zone: !!a.zone };
    for (const k of ['eveil', 'zone']) if (veut[k] !== dit[k]) { dit[k] = veut[k]; pont(k, veut[k]).catch(e => console.error(e)); }
    if (!prive) { prive = true; if (a.navprive) for (const x of ['', ...profilsNav(a.profils).map(profilNav)]) pont('navvide', x).catch(e => console.error(e)); }
    N.suivre();
    o.lans?.tour();   // les agents : départs à l'heure ou sur une pull request, accords qui attendent, reprises (agents-lance.js)
    // Discussions reportées : elles reviennent à l'heure dite.
    let revenu = false; for (const c of E.S.chats) if (c.rp && c.rp <= Date.now()) { delete c.rp; c.ts = Date.now(); revenu = true; }
    if (revenu) draw(1);
  }
  const N = nuit(o, E, { regl, terminal, libre: () => libre(), liste: () => { if (!rec) recents(); return rec || []; }, ouvrir: p => actions.atprojet(p.id, c_(p.d)) });
  const P = plusWb(o, E, { regl, libre: () => libre(), liste: () => { if (!rec) recents(); return rec || []; }, partir: t => partir(t), ouvrir: { projet: () => { if (vu()) return proj; const l = E.S.v === 'chat' ? null : lieu(); return l?.local ? { id: l.local, nom: l.d.split('/').at(-1) } : null; } } });
  const G = designWb(o, E, { web: () => Nav.web(), montrer: () => { regl()[cleD()] = true; vueD = 'nav'; montrer(); } });
  const M = effetsWb(o, E, { photo: r => G.photo(r), regl, web: w => Nav.web(w), toutes: () => Nav.liste().filter(x => x.pret).map(x => x.w), naviguer: lien, pourIa, montrer: w => { regl()[cleD()] = true; vueD = 'nav'; const p = Nav.liste().find(x => x.w === w); if (p) Nav.montrer(p); montrer(); } }, outilsWb(o, E, { regl, terminal, naviguer: lien, libre: () => libre(), projet: () => vu() ? proj : null, rafraichir, plus: P, filmweb: v => M.montreClics(v) }));
  /** Une suite d'étapes. Un agent a son propre départ (agents-lance.js). */
  async function partir(t) {
    if (t.q) return o.lans.partir(t, { ecran: true });
    const k = o.cls.de(t.cl); let p = t.p, src = ''; if (p?.id && t.cw) try { const de = p.id; p = await copieSeule(p, t.n, k?.b); src = de; } catch (e) { console.error(e); return toast(L`« ${t.n} » n’a pas pu créer son worktree.`, 'alerte'); }
    const trop = E.plein(o.mod()); if (trop) return toast(trop);
    shut(); start(); const c = conv();
    if (p?.id) c.gh = { d: p.d, local: p.id, b: '', ch: {}, ...src ? { src, copie: 1 } : {} }; else if (p?.d) c.gh = { d: p.d, b: p.b || 'main', ch: {} }; if (k) c.cl = k.u; c.tache = t.id;
    if (t.suite?.length) c.file = t.suite;
    rec = null; draw(); toast(t.n); post(t.m, '', {});   // {} : le message que la personne était en train d'écrire reste le sien
  }
  /** Une copie de travail neuve, sur une branche à son nom. */
  async function copieSeule(p, n, base = '') {
    const a = regl(), b = (a.prefixe || 'bob/') + (plat(n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'travail') + '-' + Date.now().toString(36).slice(-5), d = await pont('copieneuve', p.id, b, true, { ou: a.copou || '', distant: !!a.copdistant, vite: !!a.copvite, base });
    return { id: d.id, d: p.d.split('/').at(-1) + ' · ' + b.split('/').at(-1) };
  }
  if (PONT) setInterval(veiller, 1500);

  const nommer = (t, v, a, b) => dlg(`<h1 id="dt">${t}</h1><label><b>${L`Nom`}</b><input type="text" id="atn" value="${esc(v)}" autocomplete="off" spellcheck="false"></label><p class="err" id="atnerr" hidden></p>${btn(a, b)}${fermerBtn()}`);
  const erreurN = t => { const z = $('#atnerr'); if (z) { z.textContent = t; z.hidden = false; } else toast(t); };
  // Sans nom ni adresse, Git refuse d'enregistrer : ils se demandent ici, une fois par dépôt, et rien n'est préparé avant.
  let signee = '';
  async function versionner(m, qui) {
    try { await vider(); await pont('version', proj.id, regl().sanscredit ? sansCredit(m) || m : m, qui); }
    catch (e) {
      if (e.message !== 'identite') { console.error(e); return erreurN(e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`); }
      if (qui) return erreurN(L`Git refuse ce nom ou cette adresse.`);
      signee = m; dlg(`<h1 id="dt">${L`Qui enregistre cette version ?`}</h1><p>${L`« user.name » et « user.email » manquent. Ils seront réglés pour ce dépôt seulement.`}</p><label><b>${L`Nom`}</b><input type="text" id="atqn" autocomplete="name" maxlength="100"></label><label><b>${L`Adresse mail`}</b><input type="email" id="atqm" autocomplete="email" maxlength="200"></label><p class="err" id="atnerr" hidden></p>${btn('atquiok', L`Enregistrer la version`)}${fermerBtn()}`); return $('#atqn').focus();
    }
    shut(); toast(L`Version enregistrée`, 'ok'); await rafraichir(); draw(1);
  }
  const essaie = async f => { try { await f(); shut(); await rafraichir(); draw(1); } catch (e) { console.error(e); const z = $('#atnerr'); if (z) { z.textContent = e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`; z.hidden = false; } else dire(e); } };
  /** Rien ne travaille dans le dossier ouvert : ses fichiers et sa branche peuvent changer. */
  const libre = () => { if (!E.busy && !(vu() && E.agents.some(c => tousGh(c.gh).some(g => g.local === proj?.id)))) return true; toast(L`Attendez la fin de la réponse.`); return false; };

  // Claude Code et Codex de la personne : la réponse arrive morceau par morceau, par son numéro de marche.
  // `avance` : ce qu'un outil a dit avant que sa réponse soit attendue ici (un outil absent finit parfois avant). `etatsCli` : où en est chaque outil relié, revu à l'ouverture des paramètres.
  const clis = new Map(), avance = new Map(), etatsCli = {}, NOMS = { claude: 'Claude Code', codex: 'Codex' }, COMPTE = { claude: 'Claude', codex: 'ChatGPT' }; let dernierCli = 0;
/** Pourquoi l'abonnement n'a pas répondu : d'où cela vient, et ce qu'il reste à faire. `c` : la cause dite par l'outil, sinon lue dans son message. */
  const panneCli = (k, e = '', c = causeCli(e), fin = 0) => {
    const n = NOMS[k], q = COMPTE[k]; c ||= causeCli(e); if (c === 'absent' || c === 'connexion') etatsCli[k] = c === 'absent' ? { absent: 1 } : { ok: false };
    return c === 'regles' ? L`${n} n’a pas suivi les règles d’accès de Working Bob : je l’ai arrêté. Mettez-le à jour dans Paramètres, Fournisseurs, puis réessayez.`
      : c === 'vieux' ? L`La version de ${n} installée ici est trop ancienne. Mettez-la à jour dans Paramètres, Fournisseurs : un bouton le fait.`
      : c === 'lent' ? L`${n} ne répond pas. Réessayez ; si cela dure, touchez « Reconnecter » dans Paramètres, Fournisseurs.`
      : c === 'absent' ? L`${n} n’est plus sur cet ordinateur, ou sa commande de lancement est fausse. Touchez « Reconnecter » dans Paramètres, Fournisseurs : Working Bob le retrouve, ou propose de le réinstaller.`
      : c === 'connexion' ? L`${n} n’est pas connecté à votre abonnement. Touchez « Reconnecter » dans Paramètres, Fournisseurs.`
      : c === 'limite' ? fin ? L`Votre abonnement ${q} a atteint sa limite. Elle repart ${quandFin(fin)}. En attendant, choisissez une autre IA.` : L`Votre abonnement ${q} a atteint sa limite. En attendant, choisissez une autre IA.`
      : c === 'service' ? L`Les serveurs de ${q} ne répondent pas en ce moment. Réessayez dans quelques minutes, ou choisissez une autre IA.`
      : c === 'reseau' ? L`La connexion avec ${q} a été coupée. Vérifiez Internet, puis réessayez.`
      : c === 'plein' ? L`Cette discussion est trop longue pour ${q}. Ouvrez « Contexte » et touchez « Résumer », puis réessayez.`
      : c === 'ia' ? L`Votre abonnement ${q} ne donne pas accès à cette IA. Choisissez-en une autre.`
      : L`${n} s’est arrêté : ${e || '?'}`; };
  const quandFin = t => new Date(t).toLocaleString(REGION, t - Date.now() > 2e7 ? { weekday: 'long', hour: '2-digit', minute: '2-digit' } : HM());
  // Se connecter : trouver l'outil, l'installer s'il manque, ouvrir la page de son éditeur, puis l'ajouter à la liste des IA.
  let cliN = 0;
  const cmdCli = k => { const a = regl(), x = (a['cliargs' + k] || '').trim(); return (a['clicmd' + k] || (x ? k : '')) + (x ? ' ' + x : ''); }, ouCli = k => { const a = regl(); return [k, a['clicmd' + k] || '', a['clidir' + k] || '']; };
  const fenCli = (k, t, plus = '') => dlg(`<h1 id="dt">${L`Votre compte ${COMPTE[k]}`}</h1><div id="cliw" role="status"><p>${t}</p></div>${plus}`);
  const attendCli = (k, t, plus = '') => fenCli(k, t, plus + btn('clistop', L`Annuler`, 'alt'));
  const ratee = (k, t, detail, b) => fenCli(k, t, (detail ? `<pre class="errcli">${esc(detail)}</pre>` : '') + b + fermerBtn());
  /** `force` : « Reconnecter » repasse par la page de connexion, même si l'outil se dit connecté. */
  async function relierCli(k, apres, force) {
    const n = ++cliN, a = E.S.at ||= { d: true }; attendCli(k, L`Je cherche ${NOMS[k]} sur cet ordinateur…`);
    let r; try { r = await pont('clietat', ...ouCli(k)); } catch (e) { console.error(e); if (n === cliN) ratee(k, e.message === 'absent' ? L`Le dossier de configuration écrit dans les réglages n’existe pas.` : L`La commande de lancement écrite dans les réglages n’est pas possible.`, '', ''); return; }
    if (n !== cliN) return;
    if (r.absent && a['clicmd' + k]) return ratee(k, L`La commande de lancement écrite dans les réglages ne mène à aucun programme.`, a['clicmd' + k], btn('clinormale:' + k, L`Utiliser la commande normale`));
    if (r.absent && !apres) return installerCli(k);   // l'ordinateur demande l'accord et montre la commande
    if (r.absent) return fenCli(k, L`${NOMS[k]} n’est pas encore sur cet ordinateur. C’est l’outil gratuit qui permet d’utiliser votre abonnement ici : l’application Claude ou ChatGPT ne suffit pas.`, btn('cliinstalle:' + k, L`Installer`) + fermerBtn());
    if (r.lent || r.panne) return ratee(k, r.lent ? L`${NOMS[k]} est bien là, mais il ne répond pas.` : L`${NOMS[k]} est bien là, mais il ne démarre pas.`, r.panne, btn((a['cli' + k] ? 'cliconnecte:' : 'cliactive:') + k, L`Réessayer`));
    if (r.ok === false || force) return connecterCli(k);
    delete etatsCli[k]; a['cli' + k] = r.v || '1'; listerCli(k); o.me().model = 'cli-' + k; shut(); draw(1); toast(L`${COMPTE[k]} est prêt, avec votre abonnement.`, 'ok');
  }
  async function installerCli(k) {
    const n = ++cliN; attendCli(k, L`J’installe ${NOMS[k]}, l’outil gratuit qui permet d’utiliser votre abonnement ici. Une à deux minutes…`);
    let r; try { r = await pont('cliinstalle', k); } catch (e) { console.error(e); if (n === cliN) ratee(k, L`L’installation n’a pas marché.`, e.dit, btn('cliinstalle:' + k, L`Réessayer`)); return; }
    if (n !== cliN) return;
    if (!r) return shut();
    if (!r.ok) return ratee(k, L`L’installation n’a pas marché.`, r.panne, btn('cliinstalle:' + k, L`Réessayer`));
    return relierCli(k, true);
  }
  async function connecterCli(k) {
    const n = ++cliN; attendCli(k, L`J’ouvre la page de connexion…`);
    let r; try { r = await pont('cliconnecte', ...ouCli(k)); } catch (e) { console.error(e); r = { panne: e.dit }; }
    if (n !== cliN) return;
    if (!r.ok) return ratee(k, L`La connexion n’a pas abouti.`, r.panne, btn('cliconnecte:' + k, L`Réessayer`));
    return relierCli(k);
  }
  /** La page de connexion est ouverte : ce qu'il reste à faire, et de quoi la rouvrir. */
  const pageCli = d => { if (!$('#cliw')) return; attendCli(d.k, L`Acceptez sur la page qui vient de s’ouvrir, avec le compte de votre abonnement, puis revenez ici.`, `<a class="btn" href="${esc(d.page)}" target="_blank" rel="noopener">${L`Ouvrir la page`}</a>` + (d.k === 'claude' ? `<label><b>${L`Si la page donne un code, collez-le ici`}</b><input type="text" id="clic" autocomplete="off" spellcheck="false" data-seul="clicode"></label>${btn('clicode', L`Valider le code`, 'alt')}` : '')); };
  /** La fin de la limite d'utilisation de chaque IA, quand elle l'a dite (S.at.lims). */
  const limites = () => Object.fromEntries(Object.entries(regl().lims || {}).filter(([, t]) => t > Date.now()));
  const noteLimite = (k, t) => { if (t > Date.now()) ((E.S.at ||= { d: true }).lims ||= {})[k] = t; return t > Date.now() ? t : 0; };
  /** Les IA que l'abonnement propose, quand l'outil en garde la liste. */
  const listerCli = async k => { try { pro.retenirCli(k, await pont('climodeles', k, regl()['clidir' + k] || '')); } catch (e) { console.error(e.message); } };
  if (PONT) setTimeout(() => { if (regl().clicodex) listerCli('codex'); }, 2500);
  /** Les outils reliés sont-ils toujours là, toujours connectés ? Demandé quand la page des fournisseurs s'ouvre : elle ne dit « Connecté » que si c'est vrai. */
  let vuCli = 0;
  async function verifieClis() {
    if (!PONT || Date.now() - vuCli < 15000) return; vuCli = Date.now(); const a = regl();
    for (const k of Object.keys(NOMS)) if (a['cli' + k]) try {
      const r = await pont('clietat', ...ouCli(k)), av = JSON.stringify(etatsCli[k] || null), v = a['cli' + k];
      if (r.absent || r.ok === false) etatsCli[k] = r.absent ? { absent: 1 } : { ok: false }; else { delete etatsCli[k]; if (r.v && regl()['cli' + k]) regl()['cli' + k] = r.v; }
      if ((av !== JSON.stringify(etatsCli[k] || null) || v !== regl()['cli' + k]) && E.S.v === 'rg') draw(1);
    } catch (e) { console.error(e.message); }
  }
  /** `acces` : le réglage « Accès de Bob » ; `direct` : il laisse écrire. `modif(d)` : une modification à garder pour relecture, rend ce que l'outil en saura. `mesure(u, d)` : les tokens comptés par l'outil, même pour une réponse arrêtée. */
  async function cli(k, c, texte, { modele, effort, ultra, lecture, muet, acces, direct, images, ecrire, etape, plan, modif, mesure, signal, outils, executer, image, fichiers, attend, dit, suggere, essais }) {
    const a = regl(); let n;
    try { n = await pont('cli', k, c.gh?.local || null, { texte, dit, fil: c.id, agent: !!(c.lan || c.par), outils, suggere: !!suggere, plus: (c.gh?.plus || []).map(x => x.local).filter(Boolean), lecture, muet: !!muet, acces, direct: !!direct, images: images || [], sanscmd: !!a.sanslocal, session: c.cli?.[k] || '', modele: modele || a['climod' + k] || '', effort, ultra, cmd: cmdCli(k), dir: a['clidir' + k] || '' }); }
    catch (e) { throw Object.assign(new Error('cli'), { dit: panneCli(k, e.message) }); }
    if (n === null) throw Object.assign(new Error('cli'), { dit: L`Sans votre accord, ${NOMS[k]} ne peut pas répondre.`, refus: 1 });
    return new Promise((ok, non) => {
      let t = '';
      const arret = () => pont('arreter', n).catch(() => {});
      if (signal?.aborted) arret(); signal?.addEventListener('abort', arret);
      const recu = d => {
        if (d.neuf && t && !t.endsWith('\n\n')) t += '\n\n';
        if (d.t) { t += d.t; ecrire(t); }
        d.o?.forEach(x => etape(...x)); d.pl?.forEach(x => plan?.(x)); if (d.es) essais?.(...d.es);
        if (d.ch) return void Promise.resolve().then(() => modif(d.ch)).catch(e => { if (!e.pourIa) console.error(e); return e.pourIa || 'Working Bob could not record this change. Nothing was changed.'; }).then(r => pont('cliavis', n, d.ch.m, String(r))).catch(() => {});
        if (d.esp) c.esp = d.esp;
        // Un outil de Working Bob demandé par Claude Code ou Codex : il s'exécute ici, et sa réponse repart.
        if (d.ou) return void Promise.resolve().then(() => executer(d.ou.nom, d.ou.e)).catch(e => ({ t: String(e.message || e), rate: 1 })).then(r => pont('clioutil', n, d.ou.m, r)).catch(() => {});
        if (d.im) image?.(d.im);
        if (d.re) attend?.(d.re.c === 'service' ? L`${COMPTE[k]} est très demandé : nouvel essai en cours…` : L`${COMPTE[k]} se reconnecte…`);
        if (d.lim) noteLimite('cli-' + k, d.lim);
        if (d.fin === undefined) return;
        clis.delete(n); signal?.removeEventListener('abort', arret);
        if (d.s) (c.cli ||= {})[k] = d.s;
        if (d.u) mesure?.(d.u, d); if (d.fichiers) fichiers?.({ e: d.esp, l: d.fichiers });
        if (signal?.aborted) return non(Object.assign(new Error('arret'), { name: 'AbortError' }));
        if (d.e || !t.trim() && !d.r) return non(Object.assign(new Error('cli'), { dit: panneCli(k, d.e, d.cause, noteLimite('cli-' + k, finLimite(d.e)) || limites()['cli-' + k] || 0), brut: d.e || '', limite: (d.cause || causeCli(d.e)) === 'limite', fin: limites()['cli-' + k] || 0 }));
        delete etatsCli[k]; ok({ t: t.trim() || d.r, m: d.m, ctx: d.ctx });
      };
      dernierCli = Math.max(dernierCli, n); clis.set(n, recu); const tot = avance.get(n) || []; avance.delete(n); tot.forEach(recu);
    });
  }
  // Dossiers déjà ouverts, montrés à l'accueil de Working Bob.
  let rec = null;
  const recents = async () => { if (!PONT) return void (rec = []); try { rec = await pont('recents'); } catch (e) { rec = []; console.error(e); } if ((E.S.v === 'home' || E.S.v === 'rg')) draw(1); };
  if (PONT) {
    thanksbobBureau.suivre(d => { if (d.attend) return d.attend.fin ? partie || o.lans.repondu(d.attend.fil) : o.lans.attend(d.attend.fil, d.attend.cmd, d.attend.id); if (d.carte) return void o.carte(d.carte); if (d.cle) return void o.cles.recu(d.cle); if (d.ferme) return void vider().catch(() => {}).then(() => pont('range', !reste(proj))).catch(() => {}); if (d.gh) return o.X.ghattend(d.gh); if (d.cn) return pageCli(d.cn); if (d.onglet) { const x = commande(d.onglet, regl(), { nav: true }); return void (/^(fermer|rouvrir)$/.test(x?.[0]) && FAIRE[x[0]]()); } if (d.lims) return o.limsVues(d.lims); if (d.sug) return o.suiteCli(d.sug); if (d.tunnel) return M.recevoir(d); if (d.portail) return P.invite(d); if (d.quitter) return toast(d.quitter === 'long' ? L`Gardez les touches enfoncées pour quitter.` : L`Appuyez encore une fois pour quitter.`); if ('capture' in d) return recue(d.capture); if (d.terminal) return duTerminal(); if (d.y) return recevoirY(d); if (d.q) { const f = clis.get(d.q); if (f) f(d); else if (d.q > dernierCli) (avance.get(d.q) || avance.set(d.q, []).get(d.q)).push(d); return; } const m = lignesT.find(x => x.n === d.n); if (!m) return tot.push(d); recevoir(m, d); });
  }
  /** Une capture prise depuis une autre application. */
  async function recue(x) {
    if (!x || E.busy || D_()) return; if (['par', 'rg'].includes(E.S.v)) o.X.rgferme();
    try { const f = new File([await (await fetch(x.image)).blob()], (x.nom || L`Fenêtre`).replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 60) + '.png', { type: 'image/png' }); if (!regl().capmuet) bip(); const mots = regl().captexte ? await pont('textefenetre', x.id).catch(() => '') : ''; await o.X.fichier([f, ...mots ? [new File([mots], L`Texte de la fenêtre` + '.txt', { type: 'text/plain' })] : []]); } catch (e) { dire(e); }
  }
  /** « workingbob . » dans un terminal. */
  const duTerminal = async () => { try { const d = await pont('depuisterminal'); if (d) actions.atprojet(d.id, c_(d.nom)); } catch (e) { dire(e); } };
  if (PONT) setTimeout(duTerminal, 1500);
  // ---------- Page d'ouverture : où part le prochain travail ----------
  // Le classeur montré au-dessus de la saisie reste quand la personne prend un de ses dépôts, ou aucun.
  const retenir = l => { const k = E.S.v === 'home' && o.cls.ici(), garde = k && !l.cl && (l.sans || k.gh.some(g => memeLieu(g, l))); regl().lieu = { ...l, ...garde ? { cl: k.u } : {}, le: Date.now() }; delete regl().lieuplus; };
  const memeLieu = (x, y) => (x?.local || '') === (y?.local || '') && (x?.local ? true : x?.d === y?.d);
  /** Un dossier retiré de l'ordinateur, ou ouvert sur un autre, n'est plus proposé. */
  const present = l => !l.local || PONT && (!rec || rec.some(x => x.id === l.local));
  /** Projets de la personne, le dernier utilisé d'abord : ses discussions, les dossiers ouverts, les projets GitHub. */
  function lieux() {
    const l = E.S.chats.filter(c => c.who === E.S.cur && c.a === 'code' && c.gh && c.ms.length).map(c => ({ d: c.gh.d, local: c.gh.src || c.gh.local, b: c.gh.b, le: c.ts || 0, ...c.cl ? { cl: c.cl } : {} }));
    const r = regl().lieu; if (r && !r.sans) l.push(r);
    return [...l.sort((x, y) => y.le - x.le), ...(rec || []).map(x => ({ d: x.nom, local: x.id, le: 0 }))].filter((x, i, t) => present(x) && t.findIndex(y => memeLieu(x, y)) === i);
  }
  /** Le lieu montré au-dessus de la saisie : le dernier utilisé, sauf si la personne vient d'en choisir un autre. */
  function lieu(brut) {
    if (PONT && !rec) { rec = []; recents().then(() => {}); return null; }
    const l = lieux()[0], r = regl().lieu;
    return r?.sans && !(l?.le > r.le) ? brut ? r : null : l || null;
  }
  /** L'accès de Bob : celui du projet s'il en a un, sinon celui de partout. */
  const accesDe = (id, c) => { const x = o.cls.de(c?.cl)?.acces || (regl().projs?.[id] || regl().projs?.[c?.gh?.src])?.acces; return accesB.lu(x || regl().acces); }, accesIci = () => accesDe(conv()?.gh?.local, conv());
  /** L'accès complet n'est retenu qu'après un oui dans la fenêtre de l'ordinateur. */
  const accorde = async k => { if (k !== 'complet' || !PONT) return true; try { return await pont('accescomplet'); } catch (e) { dire(e); return false; } };
  const actions = {
    lieux() {
      const u = lieu(), l = lieux().slice(0, 12), ou = x => x.local ? rec?.find(y => y.id === x.local)?.ou || '' : 'GitHub' + (x.b ? ' · ' + x.b : '');
      const un = (a, i, t, s, on) => `<button class="rang" data-a="${a}" aria-pressed="${on}">${ic(i)}<span>${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</span>${on ? ic('ok') : ''}</button>`;
      dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Où travailler ?`}</h1></div><div class="grp">${l.map(x => un(`lieu:${x.local || ''}:${c_(x.d)}:${c_(x.b || '')}`, x.local ? 'projet' : 'code', x.d.split('/').at(-1), ou(x), !!u && memeLieu(x, u))).join('')}${un('lieu', 'chat', L`Sans dépôt`, '', !u)}</div>${PONT ? btn('atdossier', L`Ouvrir un dossier`) : ''}${btn('projetsgh', L`Dépôt GitHub`, PONT ? 'alt' : '')}`);
    },
    lieu(id = '', d = '', b = '') { d ? retenir(id ? { d: d_(d), local: id } : { d: d_(d), b: d_(b) }) : retenir({ sans: 1 }); shut(); draw(1); $('#say')?.focus(); },
    raccfait(id) { shut(); FAIRE[id]?.(); },
    async atcode() {
      let l = []; try { l = await pont('recents'); } catch (e) { return dire(e); }
      dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Dépôts`}</h1></div><p class="soft">${L`Bob lit et modifie un dossier de votre ordinateur.`}</p>${l.length ? `<div class="grp">${l.map(d => `<button class="rang" data-a="atprojet:${d.id}:${c_(d.nom)}">${ic('projet')}<span>${esc(d.nom)}<small>${esc(d.ou)}</small></span><i>${ic('next')}</i></button>`).join('')}</div>` : ''}${btn('atdossier', L`Ouvrir un dossier`)}${btn('projetsgh', L`Ouvrir un dépôt GitHub`, 'alt')}${btn('new:code', L`Commencer sans dépôt`, 'alt')}`, 'feuille');
    },
    async atcapture(i) {
      const x = ecrans[+i]; shut(); if (!x) return;
      try {
        const r = await pont('capture', x.id), f = new File([await (await fetch(r.image)).blob()], (x.ecran ? L`Écran` : r.nom || L`Fenêtre`).replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 60) + '.png', { type: 'image/png' });
        if (!regl().capmuet) bip(); if (!regl().capsansflash) eclair();
        const mots = regl().captexte && !x.ecran ? await pont('textefenetre', x.id).catch(e => { console.error(e); return ''; }) : '';
        await o.X.fichier([f, ...mots ? [new File([mots], L`Texte de la fenêtre` + '.txt', { type: 'text/plain' })] : []]);
      } catch (e) { dire(e); }
    },
    async cliactive(k) {
      const a = E.S.at ||= { d: true };
      if (a['cli' + k]) { delete a['cli' + k]; shut(); return draw(1); }
      await relierCli(k);
    },
    cliinstalle(k) { return installerCli(k); },
    cliconnecte(k) { return relierCli(k, false, true); },
    clinormale(k) { delete regl()['clicmd' + k]; return relierCli(k); },
    clistop() { cliN++; pont('clistop').catch(() => {}); shut(); },
    clicode() { const v = $('#clic')?.value.trim(); if (v) { pont('clicode', v).catch(() => {}); $('#clic').value = ''; } },
    async climaj(k) {
      const a = E.S.at ||= { d: true }; toast(L`Mise à jour de ${NOMS[k]}…`);
      try { await pont('climaj', k, a['clicmd' + k] || '', a['clidir' + k] || ''); a['cli' + k] = await pont('cliversion', k, a['clicmd' + k] || '', a['clidir' + k] || '') || '1'; toast(L`${NOMS[k]} est à jour.`, 'ok'); }
      catch (e) { console.error(e); toast(L`La mise à jour n’a pas marché. Lancez-la depuis le terminal.`, 'alerte'); }
      draw(1);
    },
    tachelance(i) { const t = (regl().taches || []).find(x => x.id == i); if (!t || o.besoin()) return; const trop = E.plein(o.mod()); if (trop) return toast(trop); o.X.rgferme?.(); partir(t); },
    async atdossier() { try { const d = await pont('choisir', regl().depart || ''); if (d) actions.atprojet(d.id, c_(d.nom)); } catch (e) { dire(e); } },
    navtrouve() { const t = $('#nvq').value; const web = Nav.web(); if (t && web) web.findInPage(t, { findNext: false }); },
    async capglobale() { const a = regl(); if (a.capglobal) delete a.capglobal; else { if (!global(de(TOUS().find(x => x[0] === 'capture'), a))) return toast(L`Choisissez d’abord un raccourci avec Ctrl et une lettre.`); a.capglobal = true; } draw(1); veiller(); }, capbip(k = '') { const a = regl(); if (k) a.capson = k; else delete a.capson; draw(1); bip(); },
    atprojet(id, nom) { shut(); retenir({ d: d_(nom), local: id }); start(); conv().gh = { d: d_(nom), local: id, b: '', ch: {} }; rec = null; draw(); $('#say')?.focus();
      if (regl().tirer) pont('tirer', id).then(r => { if (r === 'neuf') { toast(L`Dépôt mis à jour avec les dernières versions.`, 'ok'); rafraichir().then(() => draw(1), () => {}); } }, e => { if (e.message !== 'sansgit') console.error(e); }); },
    atautor: () => pont('autorisations').catch(dire),
    async atoublie(id) { try { await pont('oublier', id); await recents(); } catch (e) { dire(e); } },
    async atnavvide() { try { await pont('navvide', profil()); for (const x of Nav.liste()) if (x.pret) x.w.reload(); toast(L`Données du navigateur effacées`, 'ok'); } catch (e) { dire(e); } },
    atneuf() { const c = conv(), g = c?.gh; if (o.cls.de(c?.cl)) return actions.clsneuve(c.cl); if (g?.local) actions.atprojet(g.local, c_(g.d)); },
    atouvre(p, n) { const f = !regl().d; regl().d = true; vueD = 'fichiers'; montrer(); if (f) draw(1); ouvrir(d_(p), +n || 0); }, atferme(p, sans) { if (sans) shut(); return fermerFichier(d_(p), +sans); }, atpage(id) { const p = Nav.liste().find(x => x.id === +id); if (p) aller(p); }, atpageferme(id) { const p = Nav.liste().find(x => x.id === +id); if (p) fermerPage(p); },
    /** Un onglet de plus dans le navigateur : la page de départ choisie, sinon une page vide où écrire une adresse. */
    atpageneuve() { regl()[cleD()] = true; vueD = 'nav'; poser(); const u = adresse(regl().accueil || ''), vide = Nav.liste().find(x => !x.u) || Nav.neuve(); if (u) return void naviguer(u, { dans: vide }); Nav.montrer(vide); montrer(); $('#atadr').focus(); },
    atdos(p) { p = d_(p); proj.ouverts.has(p) ? proj.ouverts.delete(p) : proj.ouverts.add(p); arbre(); },
    atvue(v) {
      if (v === 'term') return terminal();
      regl()[cleD()] = true; vueD = v;
      if (v === 'nav') { poser(); if (!Nav.liste().length) return actions.atpageneuve(); if (!Nav.ici()) Nav.montrer(Nav.liste().at(-1)); if (!Nav.ici().u) { montrer(); $('#atadr').focus(); return; } }
      montrer(); if (v === 'git') relister().then(peindre, dire);
    },
    atgrand() { regl().g = !regl().g; draw(1); },
    atnavva(n) { const web = Nav.ici()?.w; if (!web) return; try { +n < 0 ? web.goBack() : +n ? web.goForward() : web.reload(); } catch (e) { console.error(e); } },
    atnavdehors() { const z = $('#atadr').value, u = z === Nav.dite() ? Nav.ici()?.u : adresse(z); if (u) open(u); },
    attty(k) { ta = k === 'cmd' ? k : +k; montrer(); if (k === 'cmd') $('#atcmd').focus(); else ttys.find(y => y.k === ta)?.t.focus(); },
    atneufterm: () => terminal(), atcote() { regl().cote = !regl().cote; draw(1); },
    atmontre() {
      const t = ttys.find(y => y.k === ta)?.t.lire().trim().slice(-6000); if (!t) return;
      if (E.S.v !== 'chat') { start(); draw(); }
      const z = $('#say'); mettre(z, (z.value.trim() ? z.value.trimEnd() + '\n\n' : '') + L`Voici ce que montre mon terminal :` + '\n```\n' + t + '\n```\n');
    }, atcherche: () => chercher(rech), atrelire: () => rafraichir(),
    atdispo() { if (!vu()) return toast(L`Ouvrez d’abord un dossier.`); const a = regl(); if (ide()) delete a.ide; else { a.ide = 1; a.d = true; if (vueD === 'menu') vueD = 'fichiers'; } draw(1); toast(a.ide ? L`L’éditeur au milieu, Bob à droite` : L`Bob au milieu, l’éditeur à droite`); },
    atd() { const k = cleD(); regl()[k] = !regl()[k]; draw(1); },
    atterm() {
      const ouvert = document.documentElement.classList.contains('atb'); if (ouvert) { regl().t = false; draw(1); return $('#say')?.focus(); }
      if (!ttys.length) return terminal();
      regl().t = true; if (ta === 'cmd') ta = ttys[0].k; draw(1); ttys.find(y => y.k === ta).t.focus();
    },
    atvideterm(ok) {
      const y = ttys.find(y => y.k === ta);
      if (y && regl().cterm && !ok) return dlg(`<h1 id="dt">${L`Arrêter ce terminal ?`}</h1><p>${L`Ce qui tourne dedans s’arrête aussi.`}</p>${btn('atvideterm:1', L`Arrêter`)}${fermerBtn()}`);
      if (ok) shut();
      if (y) { pont('ttyfin', y.k).catch(() => {}); return fermerY(y); } lignesT = lignesT.filter(m => m.fin === undefined); term();
    }, atlance: x => { shut(); lancer(d_(x)); }, atarrete: n => pont('arreter', +n).catch(dire),
    atrepare(n) { const m = lignesT.find(x => x.n == n); if (m) aide.reparer(m); },
    atprend(i) { choix[i]?.f(); },
    atneuffic() { nommer(L`Nouveau fichier`, proj.actif.includes('/') ? proj.actif.slice(0, proj.actif.lastIndexOf('/') + 1) : '', 'atneufok', L`Créer`); $('#atn').focus(); },
    atneufok() { const p = $('#atn').value.trim(); essaie(async () => { const r = await pont('ecrire', proj.id, [{ p, h: '', s: '' }]); if (r.change) throw Object.assign(new Error('existe'), { dit: L`Un fichier porte déjà ce nom.` }); await ouvrir(p); }); },
    atfic(p) { const x = d_(p); dlg(`<h1 id="dt">${esc(nomDe(x))}</h1><p class="soft">${esc(x)}</p>${btn('atrenom:' + p, L`Renommer`, 'alt')}${btn('atjette:' + p, L`Mettre à la corbeille`, 'alt')}${fermerBtn()}`); },
    atrenom(p) { nommer(L`Renommer`, d_(p), 'atrenomok:' + p, L`Renommer`); }, atrenomok(p) { const b = $('#atn').value.trim(); essaie(async () => { await vider(); await pont('renommer', proj.id, d_(p), b); fermerOnglet(d_(p)); await ouvrir(b); }); },
    atjette(p) { essaie(async () => { await vider(); await pont('jeter', proj.id, d_(p)); fermerOnglet(d_(p)); toast(L`Fichier mis à la corbeille`, 'ok'); }); },
    atvoir(p) { vider().then(() => pont('voir', proj.id, d_(p))).then(u => naviguer(u, { neuf: true, doc: d_(p) })).catch(dire); }, atexplorer: () => pont('explorer', proj.id).catch(dire),
    async atmien(p) { p = d_(p); shut(); const t = proj.etats.get(p); try { const [x] = await pont('lire', proj.id, [p]); t.s = x.s || ''; t.h = null; t.sale = true; await vider(); } catch (e) { dire(e); } },
    async atautre(p) { p = d_(p); shut(); const t = proj.etats.get(p); t.sale = false; t.e = null; t.s = ''; proj.vu = ''; await ouvrir(p); },
    async atdif(p) {
      p = d_(p); await vider();
      try { const [a, [b]] = await Promise.all([pont('base', proj.id, p), pont('lire', proj.id, [p])]), d = difVue(differences(a ?? undefined, b.h ?? '', 600).l, regl());
        dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${esc(nomDe(p))}</h1></div><p class="soft">${esc(p)} · +${d.plus} −${d.moins}</p><div class="dif large">${d.h}</div>${b.h === undefined ? '' : btn('atouvre2:' + c_(p), L`Ouvrir le fichier`)}`, 'grandd');
      } catch (e) { dire(e); }
    },
    atcite(p, n) { if (regl().oufichier === 'grand') regl().g = true; actions.atouvre(p, n); draw(1); },
    atouvre2(p) { shut(); actions.atouvre(p); },
    // ---------- Git ----------
    atversion() { if (!git) return toast(L`Ce dossier n’utilise pas Git.`); if (!git.fichiers.length) return toast(L`Rien n’a changé depuis la dernière version.`); dlg(`<h1 id="dt">${L`Enregistrer une version`}</h1><p class="soft">${L`Sur ${esc(nomBr())}. Rien ne part sur Internet.`}</p><div class="details"><p><b>${L`Fichiers`}</b><span>${git.fichiers.slice(0, 40).map(f => esc(f.p)).join('\n')}${git.fichiers.length > 40 ? '\n…' : ''}</span></p></div><label><b>${L`Ce qui change`}</b><input type="text" id="atn" maxlength="200" value="${esc((conv()?.ms.findLast(m => m.me)?.t || '').replace(/\s+/g, ' ').slice(0, 80))}"></label><p class="err" id="atnerr" hidden></p>${btn('atversok', L`Enregistrer`)}${o.redacteur() ? btn('atredige', L`Écrire le message avec l’IA`, 'alt') : ''}${fermerBtn()}`); },
    atversok() { const m = $('#atn').value.trim(); if (!m) { erreurN(L`Écrivez d’abord le message du commit.`); return $('#atn').focus(); } versionner(m); },
    atquiok() { const nom = $('#atqn').value.trim(), mel = $('#atqm').value.trim(); if (!nom || !/^[^\s@<>]+@[^\s@<>]+$/.test(mel)) return erreurN(L`Écrivez un nom et une adresse mail.`); versionner(signee, { nom, mel }); },
    async atredige() {
      const b = $('[data-a="atredige"]'), z = $('#atn'); if (!b || b.disabled) return; b.disabled = true; b.textContent = L`J’écris…`;
      try { await vider(); const l = git.fichiers.filter(f => !secret(f.p)).slice(0, 25), h = await Promise.all(l.map(async f => { const [a, [x]] = await Promise.all([pont('base', proj.id, f.p), pont('lire', proj.id, [f.p])]); return f.p + '\n' + differences(a ?? undefined, x.h ?? '', 1).l.map(([k, t]) => k + t).join('\n').slice(0, 3000); })); const t = await o.rediger(h.join('\n\n').slice(0, 24000)); if (t && z.isConnected) z.value = t.slice(0, 200); }
      catch (e) { console.error(e); toast(L`L’IA n’a pas pu écrire ce message.`, 'alerte'); }
      if (b.isConnected) { b.disabled = false; b.textContent = L`Écrire le message avec l’IA`; }
    },
    environ() {
      const g = conv()?.gh, ici = vu(), [i, n] = enviro(g), dit = !g ? L`Cette discussion n’a pas de dépôt. L’IA répond sans lire vos fichiers.` : !g.local ? L`L’IA lit et modifie ce dépôt directement sur GitHub, sans dossier sur votre ordinateur.` : g.copie === 1 ? L`Cette discussion a son propre worktree, sur sa branche. Vos fichiers d’origine ne changent pas.` : L`L’IA travaille dans le dossier de votre ordinateur, avec vos fichiers.`;
      const l = [[L`Dépôt`, g?.d], [L`Branche`, ici ? git && nomBr() : g?.br || g?.b], [L`Dossier`, ici && proj?.chemin], [L`Ordinateur`, ici && proj?.machine]].filter(x => x[1]);
      dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Environnement`}</h1></div><p class="envq">${ic(i)}<b>${esc(n)}</b></p><p class="soft">${dit}</p>${l.length ? `<dl class="envl">${l.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}${ici ? btn('atexplorer', L`Ouvrir le dossier`) + (git ? btn('atcopies', L`Worktrees`, 'alt') : '') : ''}${PONT && !g ? btn('atdossier', L`Ouvrir un dossier`) : ''}${o.cles?.env() || ''}`, 'feuille');
    },
    atbranches() { if (!git) return; dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Branche`}</h1></div><p class="err" id="atnerr" hidden></p><div class="grp">${git.branches.map(b => `<button class="rang" data-a="atbranche:${c_(b)}" aria-pressed="${b === git.branche}"><span>${esc(b)}</span>${b === git.branche ? ic('ok') : ''}</button>`).join('')}</div><label><b>${L`Nouvelle branche`}</b><input type="text" id="atn" value="${esc(regl().prefixe || '')}" autocomplete="off" spellcheck="false"></label>${btn('atbranche::1', L`Créer`)}${btn('atcopies', L`Worktrees`, 'alt')}`, 'feuille'); },
    atbranche(b, n) { if (!libre()) return; const x = n ? $('#atn').value.trim() : d_(b); if (x) essaie(async () => { await vider(); await pont('branche', proj.id, x, !!n); }); },
    // ---------- Scripts et accès ----------
    atscript() { dlg(`<h1 id="dt">${L`Ajouter un script`}</h1><p>${L`Une commande à garder sous la main pour ce dépôt.`}</p><label><b>${L`Commande`}</b><input type="text" id="atn" autocomplete="off" spellcheck="false" placeholder="npm test"></label>${btn('atscriptok', L`Ajouter`)}${fermerBtn()}`); $('#atn').focus(); },
    atscriptok() { const x = $('#atn').value.trim(); if (!x) return; const s = regl().scripts ||= {}; s[proj.id] = [...new Set([x, ...s[proj.id] || []])].slice(0, 12); shut(); draw(1); },
    atscriptnon(x) { const s = regl().scripts; s[proj.id] = s[proj.id].filter(y => y !== d_(x)); draw(1); },
    atacces() { const a = accesIci(); dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Accès de Bob`}</h1></div><div class="grp">${accesB.CHOIX().map(([k, t, s]) => `<button class="rang" data-a="ataccesok:${k}" aria-pressed="${a === k}"><span>${t}<small>${s}</small></span>${a === k ? ic('ok') : ''}</button>`).join('')}</div><p class="soft">${L`Les fichiers de clés et de mots de passe ne sont jamais montrés à une IA. Louer un serveur, ouvrir à Internet ou piloter un appareil demande toujours votre accord.`}</p>`, 'feuille'); },
    async ataccesok(k) { if (!await accorde(k)) return; const z = o.cls.ici(), p = regl().projs?.[conv()?.gh?.local]; if (z?.acces) z.acces = k; else if (p?.acces) p.acces = k; else regl().acces = k; shut(); draw(1); },
    async atcmdoublie(i) { const l = await pont('accescmds').catch(() => []), x = l[+i]; if (x) await pont('accesoublie', ...x).catch(dire); draw(1); actions.atcmds(); },
    /** Les commandes toujours autorisées, dépôt par dépôt : chacune se retire. */
    async atcmds() { const l = await pont('accescmds').catch(e => { dire(e); return []; }); dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Commandes toujours autorisées`}</h1></div>${l.length ? `<div class="grp">${l.map(([d, c], i) => `<div class="rang"><span><code>${esc(c.length > 200 ? c.slice(0, 200) + '…' : c)}</code><small>${esc(d.split(/[\\/]/).at(-1))}</small></span><button class="mini" data-a="atcmdoublie:${i}" aria-label="${L`Retirer ${esc(c.slice(0, 80))}`}">${L`Retirer`}</button></div>`).join('')}</div>` : `<p class="soft">${L`Aucune pour l’instant. Cochez « Toujours autoriser » sur une demande de Bob pour en ajouter une.`}</p>`}`, 'feuille'); },
    // ---------- Accepter ou annuler ce que Bob propose ----------
    async atecrit() { const c = conv(), g = c?.gh; if (!g?.local || !libre()) return; await vider(); try { for (const x of tousGh(g)) if (x.local && Object.keys(x.ch).length) { await ecrire(x, x.ch); x.ch = {}; } for (const p of Object.keys(g.av || {})) proj?.etats.delete(p); if (proj) proj.vu = ''; const ecrits = Object.keys(g.av || {}); await rafraichir(); draw(1); toast(L`Écrit dans vos fichiers`, 'ok'); vif(ecrits.find(p => /\.html?$/i.test(p)) || ecrits[0]); aide.ecrit(); } catch (e) { dire(e); } },
    async atretour() { const g = conv()?.gh; if (!tousGh(g).some(x => x.av) || !libre()) return; await vider(); try { for (const x of tousGh(g)) if (x.av) await revenir(x); await rafraichir(); draw(1); toast(L`Vos fichiers sont revenus comme avant`, 'ok'); } catch (e) { dire(e); } },
  };
  Object.assign(actions, N.actions, P.actions, M.actions, aide.actions, relit.actions, G.actions, ctx.actions);
  return {
    nuit: N, outils: M, recents, liste() { if (!rec) { rec = []; recents(); } return rec; },
    lieu, projetId: () => vu() && PONT ? proj?.id || '' : '', lieuIci: () => { const l = lieu(); return l && !l.sans ? l : null; },
    /** Sous la saisie de la page d'ouverture : ouvrir autre chose, et ce qui tourne la nuit. Sans IA, celles à relier. */
    suite() {
      const f = () => Object.entries(o.pro).map(([k, p]) => `<button data-a="pro:${k}">${ic(o.relie(k) ? 'ok' : 'plus')}<span><b>${o.compteIa(k) === 'codex' ? 'ChatGPT' : p.f}</b><em>${o.parOu(k)}</em></span></button>`).join('');
      return `<div class="wba"><div class="wbd">${PONT ? `<button class="btn alt" data-a="atdossier">${ic('projet')}${L`Ouvrir un dossier`}</button>` : ''}<button class="btn alt" data-a="projetsgh">${ic('code')}${L`Dépôt GitHub`}</button>${PONT && rec?.length ? `<button class="btn alt" data-a="nuitneuf">${ic('horloge')}${L`Confier pour la nuit`}</button>` : ''}${aVoir(regl().visite) ? `<button class="btn alt" data-a="${aVoir(regl().visite)}">${ic('etoiles')}${regl().visite ? L`Voir les nouveautés` : L`Visite guidée`}</button>` : ''}</div>${PONT ? N.accueil() : ''}${PONT && !o.mod() ? `<h2>${L`IA pour coder`}</h2><div class="wbi">${f()}<button data-a="besoin">${ic('cube')}<span><b>${L`Installer Bob`}</b><em>${L`Gratuit, sur cet appareil`}</em></span></button></div>` : ''}</div>`;
    },
    relit, ctx, cmdCli, apres: aide.apres, faire: a => FAIRE[a]?.(), vu, vif, montrer, vider, libre, copieSeule, ouvertIci: id => vu() && !!id && proj?.id === id, lancer: (x, b, autre, fil, signal, niveau, agent, cles) => b && regl().sanslocal ? Promise.reject(new Error('Commands are turned off on this computer. Do not ask again.')) : lancer(x, b, autre, fil, signal, niveau, agent, cles), rafraichir, saisie, actions, fichiers() { regl().d = true; vueD = 'fichiers'; montrer(); }, taille: () => peindre(), /* les règles d'un agent resserrent l'accès de la personne (regles.js) */ niveau: (id, c) => R.acces(accesDe(id, c), c?.rg, c?.inc), accorde, direct: (id, c) => R.ecritSeul((id ? accesDe(id, c) : accesIci()) !== 'demande', c?.rg), regl, lieux,
    /** Un fichier de la discussion, montré à côté d'elle ; celui que Working Bob ne sait pas montrer s'ouvre avec l'application de l'ordinateur, sur un geste de la personne seulement. */
    async montrer0(id, p, fil, geste) { if (fil && (E.S.conv !== fil || E.S.v !== 'chat')) return; if (visible(p)) return naviguer(await pont('voir', id, p)); if (geste) await pont('ouvrirfichier', id, p); },
    chercher: (q, id) => pont('chercher', id || proj.id, q),
    /** Un nom de fichier cité par Bob : son chemin dans le projet ouvert, s'il n'y en a qu'un. */
    /** `ids` : toutes les discussions gardées. */
    ranger(ids) { if (PONT) pont('espacesranges', ids).catch(e => console.error(e)); },
    fichierDe(p) { if (!vu() || !proj?.l) return ''; const q = p.replace(/^\.?\//, ''), l = proj.l.filter(x => x.p === q || x.p.endsWith('/' + q)); const e = l.find(x => x.p === q) || (l.length === 1 ? l[0] : null); return e && !secret(e.p) ? e.p : ''; }, large: () => la() && droit() && innerWidth < 1400,
    /** Ce que la personne a sous les yeux : fichier ouvert et passage choisi. */
    contexte() { if (!vu() || !regl().d || vueD !== 'fichiers' || !proj?.actif || !ed || secret(proj.actif)) return null; const c = ed.choix(); return { p: proj.actif, sel: c.t.slice(0, 6000), a: c.a, b: c.b }; },
    retour: () => ed?.retour(!!regl().retour),
    /** Ouvre ou ferme le panneau de droite. Rend son état d'avant. */
    panneau(v) { const k = cleD(), a = !!regl()[k]; if (a !== v) { regl()[k] = v; draw(1); } return a; },
    ide, boutons: () => la() ? (vu() ? bt('atdispo', 'swap', ide() ? L`Mettre Bob au milieu` : L`Mettre l’éditeur au milieu`, ide()) : '') + bt('atterm', 'bas', L`Terminal`, !!regl().t && (vu() || ttys.length > 0)) + bt('atd', 'droite', L`Panneau de droite`, droit()) : '',
    /** Sous la zone d'écriture : dossier, branche, accès. */
    cli, verifieClis, cliEtat: k => etatsCli[k] || null,
    acces: () => vu() && PONT ? { ic: accesB.IC[accesIci()], t: accesB.NOM(accesIci()) } : null,
    /** Où la session travaille, sur une seule ligne : la branche et l'environnement en toutes lettres, le reste en logos, avec leur nom au survol (demande du propriétaire). */
    ligne() {
      const g = conv()?.gh, ici = vu(), br = ici ? git ? nomBr() : '' : g?.br || g?.b || '', acc = accesB.NOM(accesIci()), b1 = (a, i, t, dit) => `<button data-a="${a}" title="${esc(dit)}">${ic(i)}<span>${esc(t)}</span></button>`;
      return (br ? b1(ici ? 'atbranches' : 'ghbranche', 'demande', br, L`Branche : ${br}`) : '') + b1('environ', ...enviro(g), L`Environnement`) + b1(PONT ? 'atcode' : 'projetsgh', 'dossier', g ? g.d.split('/').at(-1) : L`Sans dépôt`, g ? L`Dépôt : ${g.d}` : L`Ouvrir un dépôt`) + (ici ? `<button data-a="atacces" title="${acc}">${ic(accesB.IC[accesIci()])}${acc}</button>` : '');
    },
    /** Carte du projet, dans les détails. */
    carte() {
      if (!vu() || !proj) return '';
      const s = regl().scripts?.[proj.id] || [], sans = k => (regl().sanscarte || '').split(',').includes(k);
      return `${sans('projet') ? '' : `<section><h2>${L`Dépôt`}</h2>${proj.machine ? `<p>${ic('srv')}<span>${esc(proj.machine)}</span></p>` : ''}<p title="${esc(proj.chemin)}">${ic('projet')}<span>${esc(proj.chemin || proj.nom)}</span></p><button data-a="atexplorer">${ic('big')}<span>${L`Ouvrir le dossier`}</span></button>${git ? `<button data-a="atbranches">${ic('swap')}<span>${esc(nomBr())}</span>${git.fichiers.length ? `<em>${git.fichiers.length}</em>` : ''}</button>` : ''}<button data-a="projregle:${proj.id}">${ic('gear')}<span>${L`Régler ce dépôt`}</span></button></section>`}${sans('scripts') ? '' : `<section><h2>${L`Scripts`}</h2>${s.map(x => `<button data-a="atlance:${c_(x)}">${ic('next')}<span>${esc(x)}</span><i class="sup" role="button" data-a="atscriptnon:${c_(x)}" aria-label="${L`Retirer`}">${ic('x')}</i></button>`).join('')}${proj.scripts.map(x => `<button data-a="atlance:${c_(x)}">${ic('next')}<span>${esc(x)}</span></button>`).join('')}<button data-a="atscript">${ic('plus')}<span>${L`Ajouter un script`}</span></button></section>`}`;
    },
  };
}
