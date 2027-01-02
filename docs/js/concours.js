// La même demande à plusieurs IA : chacune travaille à part, dans sa copie du dépôt. La personne compare, puis choisit. Rien n'arrive dans ses fichiers avant.
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { differences, finsDe, memeTexte } from './depot.js';
import * as dossier from './dossier.js';
import * as github from './github.js';

const duree = ms => { const s = Math.round(ms / 1000); return s < 60 ? L`${s} s` : L`${Math.floor(s / 60)} min ${s % 60}`; };
/** `h` : { nid(), reponse(c), libre(), copie(p, n), difs(l), cout(g), pic(x), montrer(ids) }. */
export function concoursWb(o, E, h) {
  const { $, btn, conv, D, dlg, draw, shut, toast } = o; let choix = new Set(), texte = '';
  const fil = id => E.S.chats.find(c => c.id === id), lieu = () => E.S.v === 'chat' ? conv()?.gh : E.S.v === 'home' ? o.atl().lieu() : null;
  const cles = g => g.local ? dossier : github;
  /** Ce qu'un essai a changé, comparé à son départ : [{ p, avant, apres }]. */
  async function change(c) {
    const g = c.gh, l = []; if (g.copie === 1 && c.lot.pt) {
      if (Object.keys(g.ch || {}).length) { await dossier.ecrire(g, g.ch, true); g.ch = {}; }
      for (const { p, e } of await dossier.pont('pointvoir', g.local, c.lot.pt)) { if (dossier.secret(p) || l.length >= 200) continue; const avant = e === 'D' ? null : await dossier.pont('pointlire', g.local, c.lot.pt, p), [y] = e === 'A' ? [{}] : await dossier.pont('lire', g.local, [p]); if (y.e && y.e !== 'absent' || avant === null && e !== 'D') { (l.sans ||= []).push(p); continue; } l.push({ p, avant, apres: y.h ?? null }); }
    } else { const base = { ...g, ch: c.lot.ch || {} }, e = await cles(g).etat(base); for (const [p, x] of Object.entries(g.ch || {})) { const avant = await cles(g).contenu(base, e, p).catch(() => undefined) ?? null; if (avant !== x.h) l.push({ p, avant, apres: x.h, s: x.s }); } }
    return l;
  }
  const comptes = l => l.reduce((n, x) => { const d = differences(x.avant ?? undefined, x.apres ?? '', 0); return { f: n.f + 1, plus: n.plus + d.plus, moins: n.moins + d.moins }; }, { f: 0, plus: 0, moins: 0 });
  function demander() {
    const g = lieu(); if (!g) return toast(L`Choisissez d’abord un dépôt.`); if (E.busy) return toast(L`Attendez la fin de la réponse.`);
    const git = g.local && g.br !== '', l = o.prets().filter(x => (x.pro || x.nuage || x.serveur || x.cli) && (!x.cli || git)); texte = E.brouillon.trim() || $('#say')?.value.trim() || ''; choix = new Set([...choix].filter(id => l.some(x => x.id === id))); if (!choix.size) for (const x of [o.mod(), ...l].filter((x, i, t) => x && l.some(y => y.id === x.id) && t.findIndex(y => y?.id === x.id) === i).slice(0, 2)) choix.add(x.id);
    if (l.length < 2) return toast(L`Il faut au moins deux IA en ligne reliées.`);
    dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`La même demande à plusieurs IA`}</h1></div><p class="soft">${git ? L`Chacune travaille dans son worktree. Vous comparez, puis vous gardez la meilleure.` : L`Chacune prépare ses modifications à part, sans rien écrire. Vous comparez, puis vous gardez la meilleure.`}${g.plus?.length ? ' ' + L`Seul le premier dépôt est concerné.` : ''}</p><textarea id="cot" rows="3" aria-label="${L`Votre demande`}" placeholder="${L`Votre demande`}">${esc(texte)}</textarea><div class="grp" id="col">${l.map(x => `<button class="rang" data-a="concchoix:${esc(x.id)}" aria-pressed="${choix.has(x.id)}">${h.pic(x)}<span>${esc(x.n)}<small>${x.cli ? L`Votre abonnement` : ''}</small></span>${ic('ok')}</button>`).join('')}</div><p class="soft">${L`Quatre au plus. Chaque IA compte dans votre utilisation.`}</p>${btn('concva', L`Lancer`)}`, 'feuille');
  }
  async function lancer() {
    const t = $('#cot').value.trim(); if (!t) return $('#cot').focus(); if (E.lecture) return toast(L`Un fichier est déjà en cours de lecture.`); if (choix.size < 2) return toast(L`Choisissez au moins deux IA.`); const l = [...choix].map(id => o.prets().find(x => x.id === id)).filter(Boolean); if (E.agents.length + l.length > 6) return toast(L`Trop de discussions travaillent déjà. Attendez que l’une d’elles finisse.`); if (o.besoin()) return;
    shut(); if (E.S.v !== 'chat') o.entamer(); const c = conv(), g = c.gh, dem = h.joindre({ me: 1, t }); E.brouillon = ''; const lot = h.nid(), git = g.local && g.br !== ''; await h.vider(); o.fixe(L`Je prépare les worktrees…`);
    // Ce qui n'est pas encore enregistré avec Git part aussi dans chaque copie : les IA voient les mêmes fichiers que la personne.
    let sales = []; if (git) try { const e = await dossier.pont('git', g.local); const v = e.fichiers.filter(f => !dossier.secret(f.p)).slice(0, 500); sales = (await dossier.pont('lire', g.local, v.map(f => f.p))).filter(y => !y.e || y.e === 'absent').map(y => ({ p: y.p, h: y.h ?? null })); } catch (e) { console.error(e); }
    // Les worktrees se préparent en même temps, et chaque IA part dès que le sien est prêt : aucune n'attend celui d'une autre.
    const avant = structuredClone(c.ms), faits = [], rang = new Map(), rates = []; let carte = null;
    const partir = (x, i, gh, pt) => {
      delete gh.plus; const n = { id: h.nid(), who: E.S.cur, a: 'code', t: `${x.n} · ${t}`.slice(0, 70), ms: structuredClone(avant), gh, ...c.cl ? { cl: c.cl } : {}, mo: x.id, ts: Date.now(), lot: { n: lot, de: c.id, ...pt ? { pt } : { ch: structuredClone(g.ch || {}), seul: 1 } }, ...c.res ? { res: { ...c.res } } : {} };
      n.ms.push({ ...dem }); E.S.chats.push(n); const f = { id: n.id, ia: x.id, n: x.n, t0: Date.now() }; rang.set(f, i);
      // La carte garde l'ordre choisi, quel que soit l'ordre d'arrivée des worktrees.
      const neuve = !carte; if (neuve) { if (!c.ms.length) c.t = t.slice(0, 70); carte = { t: L`Plusieurs IA travaillent sur cette demande.`, lot: faits, fixe: 1 }; c.ms.push(dem, carte); }
      const k = carte.lot.findIndex(y => rang.get(y) > i); carte.lot.splice(k < 0 ? carte.lot.length : k, 0, f); c.ts = Date.now(); h.reponse(fil(n.id)); if (neuve || E.S.v === 'chat' && E.S.conv === c.id) draw(neuve ? undefined : 1); else o.save();
    };
    await Promise.all(l.map(async (x, i) => {
      let gh = { ...g, plus: undefined, ch: structuredClone(g.ch || {}), av: null }, pt = '';
      if (git) try { const d = await h.copie({ id: g.local, d: g.d }, t.slice(0, 24) + ' ' + x.n); gh = { ...gh, local: d.id, src: g.src || g.local, d: d.d, copie: 1, ch: {} }; const y = await dossier.pont('lire', d.id, sales.map(f => f.p)), ec = sales.map((f, i) => ({ ...f, s: y[i].s || '' })).filter((f, i) => f.h !== (y[i].h ?? null)); if (ec.length) await dossier.pont('ecrire', d.id, ec); if (Object.keys(g.ch || {}).length) await dossier.ecrire({ local: d.id }, Object.fromEntries((await dossier.pont('lire', d.id, Object.keys(g.ch))).map(z => [z.p, { h: g.ch[z.p].h, s: z.s || '' }]))); pt = await dossier.pont('point', d.id); if (!pt) throw new Error('point'); }
        catch (e) { console.error(e); if (x.cli) return void rates.push(x); gh = { ...g, plus: undefined, ch: structuredClone(g.ch || {}), av: null }; pt = ''; }
      try { partir(x, i, gh, pt); } catch (e) { console.error(e); }
    }));
    // Une IA par abonnement ne travaille que dans un worktree : sans lui, elle ne part pas, et c'est dit.
    if (rates.length) toast(L`${rates[0].n} n’a pas pu avoir son worktree.`, 'alerte'); else $('#toast').hidden = true;
  }
  /** Une IA du lot a fini : ses chiffres sont gardés pour la carte. */
  async function apres(c, g, arret) {
    if (!c.lot) return; const de = fil(c.lot.de), m = de?.ms.find(x => x.lot?.some(f => f.id === c.id)), f = m?.lot.find(x => x.id === c.id); if (!f) return; f.fin = arret ? 'arret' : g.e ? 'ko' : 'ok'; f.ms = Date.now() - f.t0;
    try { f.d = comptes(await change(c)); } catch (e) { console.error(e); } if (E.S.v === 'chat' && E.S.conv === de.id) draw(1); else o.save();
  }
  const etat = f => E.occupe(f.id) ? L`Travaille…` : f.fin === 'ok' ? L`Terminé` : f.fin === 'arret' ? L`Arrêté` : f.fin === 'ko' ? L`A échoué` : fil(f.id) ? L`Interrompu` : L`Supprimée`;
  function carte(g) {
    const fini = g.lot.every(f => !E.occupe(f.id)), la = g.lot.filter(f => fil(f.id));
    return `<div class="lot">${g.lot.map(f => { const x = o.prets().find(y => y.id === f.ia); return `<div class="lotl${g.choisi === f.id ? ' oui' : ''}">${x ? h.pic(x) : ''}<span><b>${esc(f.n)}</b><small>${E.occupe(f.id) ? '<i class="tourne" aria-hidden="true"></i>' : ''}${etat(f)}${f.ms ? ' · ' + duree(f.ms) : ''}${f.d ? ` · ${f.d.f ? (f.d.f > 1 ? L`${f.d.f} fichiers` : L`1 fichier`) + ` <ins>+${f.d.plus}</ins> <del>−${f.d.moins}</del>` : L`aucun fichier changé`}` : ''}</small></span>${g.choisi === f.id ? `<em>${ic('ok')}${L`Gardée`}</em>` : ''}${fil(f.id) ? `<button class="mini" data-a="open:${f.id}">${L`Ouvrir`}</button>` : ''}</div>`; }).join('')}<div class="lotb">${la.length > 1 ? btn('conccomp', L`Comparer et choisir`, g.choisi || !fini ? 'alt' : '') + btn('conccote', L`Voir côte à côte`, 'alt') : ''}</div></div>`;
  }
  const carteDe = () => conv()?.ms.findLast(g => g.lot); let vus = new Map(), ici = 0;
  async function comparer(id) {
    const g = carteDe(); if (!g) return; const l = g.lot.filter(f => fil(f.id)); ici = +id || ici && l.some(f => f.id === ici) && ici || l[0].id; const f = l.find(x => x.id === ici), c = fil(ici), occ = E.occupe(ici);
    const corps = z => { const u = c.ms.at(-1); return `<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Comparer et choisir`}</h1></div><div class="seg0 cos" role="tablist">${l.map(x => `<button role="tab" aria-selected="${x.id === ici}" aria-pressed="${x.id === ici}" data-a="conccomp:${x.id}">${esc(x.n)}${x.d ? `<small>+${x.d.plus} −${x.d.moins}</small>` : ''}</button>`).join('')}</div><div class="rlz"><p class="soft">${etat(f)}${f.ms ? ' · ' + duree(f.ms) : ''}${u && h.cout(u) ? ' · ' + h.cout(u) : ''}</p>${u && !u.me ? `<div class="ai">${h.md(u.t)}</div>` : ''}${z}</div>${occ || g.choisi ? '' : btn('concgarde:' + ici, L`Garder le travail de ${esc(f.n)}`)}`; };
    dlg(corps(`<p class="soft">${L`Je rassemble les changements…`}</p>`), 'grandd'); const moi = ici; if (occ) { D.querySelector('.rlz').lastElementChild.remove(); return; }
    try { const x = await change(c); vus.set(moi, x); if (ici !== moi || !D.open || !D.querySelector('.cos')) return; dlg(corps(x.map(y => `<details class="dif"${x.length < 4 ? ' open' : ''}><summary>${esc(y.p)}${y.avant === null ? ` <small>${L`Nouveau`}</small>` : y.apres === null ? ` <small>${L`Retiré`}</small>` : ''}</summary>${h.difs(differences(y.avant ?? undefined, y.apres ?? '').l).h}</details>`).join('') || `<p>${L`Cette IA n’a changé aucun fichier.`}</p>`), 'grandd'); }
    catch (e) { console.error(e); toast(e.dit || L`Les changements n’ont pas pu être lus.`, 'alerte'); }
  }
  /** Le travail choisi revient dans la discussion de départ, en attente comme toute modification. */
  async function garder(id) {
    const c = conv(), g = carteDe(), f = g?.lot.find(x => x.id === +id), d = fil(+id); if (!f || !d || E.busy || !h.libre()) return; const u = d.ms.at(-1), l = vus.get(+id) || await change(d), rates = [...l.sans || []], ch = { ...c.gh.ch };
    try {
      const base = { ...c.gh, ch: {} }, e = await cles(c.gh).etat(base);
      for (const x of l) { const t = c.gh.ch?.[x.p] ? c.gh.ch[x.p].h : await cles(c.gh).contenu(base, e, x.p).catch(() => undefined) ?? null; if (!memeTexte(t, x.avant) && !memeTexte(t, x.apres)) { rates.push(x.p); continue; } if (memeTexte(t, x.apres)) continue; ch[x.p] = { h: finsDe(x.apres, t), s: c.gh.ch?.[x.p]?.s ?? e.tous.get(x.p)?.sha ?? '' }; }
    } catch (e) { console.error(e); return toast(e.dit || L`L’ordinateur n’a pas pu le faire. Réessayez ; le journal en dit plus dans Paramètres, Diagnostics.`, 'alerte'); }
    c.gh.ch = ch; g.choisi = f.id; const pris = l.filter(x => !rates.includes(x.p));
    c.ms.push({ me: 1, t: L`Garder le travail de ${f.n}` }, { t: (u && !u.me && !u.e ? u.t : L`C’est fait.`) + (rates.length ? '\n\n' + L`Ces fichiers n’ont pas pu être repris : ${rates.join(', ')}.` : '') + (g.lot.some(x => fil(x.id)?.gh?.copie === 1) ? '\n\n' + L`Les worktrees des essais se retirent dans Paramètres, Worktrees.` : ''), m: f.n, fixe: 1, el: 1, ...pris.length ? { gh: pris.map(x => ({ p: x.p, n: x.avant === null, ...x.apres === null ? { r: 1 } : {}, ...differences(x.avant ?? undefined, x.apres ?? '') })) } : {} });
    // Les discussions des essais ont servi : elles passent dans les archives, d'où elles peuvent revenir.
    for (const x of g.lot) { const y = fil(x.id); if (y && !E.occupe(y.id)) y.ar = 1; } c.ts = Date.now(); vus = new Map(); shut(); draw(); toast(L`Le travail de ${f.n} attend votre accord`, 'cadenas');
  }
  return { carte, apres, actions: { concours: demander, concva: lancer, conccomp: comparer, concgarde: garder, conccote: () => { const g = carteDe(); if (g) h.montrer(g.lot.map(f => f.id).filter(fil)); },
    concchoix(id) { if (choix.has(id)) choix.delete(id); else if (choix.size >= 4) return toast(L`Quatre IA au plus.`); else choix.add(id); for (const b of D.querySelectorAll('#col .rang')) b.setAttribute('aria-pressed', choix.has(b.dataset.a.slice(10))); } } };
}
