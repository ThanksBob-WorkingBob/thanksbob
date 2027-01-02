// La page Agents : la liste, puis chaque agent avec ses réglages, ses lancements et ses versions, et le détail d'un lancement étape par étape.
// Les calculs sont ailleurs : lancements.js (étapes), versions-agents.js (versions), regles.js (règles). Ici, seulement ce qui se voit et se touche.
// Vue gardée dans S : agv (l'agent, 'neuf', ou rien pour la liste), ago (l'onglet), agl (le lancement ouvert), age (l'étape choisie).
import { L, HM, REGION } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { EXEMPLES, jourDe, quand, rythme } from './fenetre.js';
import * as cx from './connexions.js';
import * as github from './github.js';
import { barres, fermee, traits } from './lancements.js';
import { DEPART, OUTILS, regle } from './regles.js';
import { differe, donneePr, reglagesDe, surveiller, versionDe } from './versions-agents.js';
import { prochain } from './taches.js';
import { vivant } from './agents-lance.js';
import { pageFlux } from './page-flux.js';

const c_ = encodeURIComponent;
export const dureeVue = ms => { const s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60); return s < 60 ? L`${s} s` : m < 60 ? s % 60 && m < 10 ? L`${m} min ${s % 60} s` : L`${m} min` : L`${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
const heure = t => new Date(t).toLocaleTimeString(REGION, HM());
/** Le moment, en clair : aujourd'hui, hier, ou la date. */
export const moment = (t, la = Date.now()) => { const j = d => new Date(d).setHours(0, 0, 0, 0), n = Math.round((j(la) - j(t)) / 864e5); return n === 0 ? L`aujourd’hui à ${heure(t)}` : n === 1 ? L`hier à ${heure(t)}` : quand(t); };
const grand = t => t[0].toUpperCase() + t.slice(1), bref = (t, n = 110) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t; };

/** `h` : { ouvreur (le bouton du menu masqué), md, etapes() : le nom de chaque genre d'étape, carte(id) : la demande d'accord d'un lancement }. */
export function pageAgents(o, E, h) {
  const { $, btn, dlg, draw, fermerBtn, go, shut, toast } = o, S = () => E.S, regl = () => S().at ||= { d: true }, liste = () => regl().taches || [], agent = id => liste().find(t => t.id == id), ag = () => o.atl().ctx.agents;
  let brou = null, err = '', depots = null, cherche = false;   // brou : { id, x : les réglages à l'écran, de : ceux d'avant, fait }
  const essais = new Map(); let dem = '', num = '', cmp = [0, 0];
  const ecran = (v, onglet = 'reg', lan = 0) => { const s = S(); s.agv = v; s.ago = onglet; s.agl = +lan || 0; delete s.age; };
  const montrer = () => { shut(); if (S().v === 'agents') draw(); else go('agents'); };

  // ---------- Ce qui se lit de la même façon partout ----------
  const ETATS = { ok: ['ok', () => L`Réussi`], rate: ['rate', () => L`Raté`], attend: ['attend', () => L`Attend votre accord`], cours: ['cours', () => L`Travaille`], stop: ['stop', () => L`Arrêté`], tard: ['rate', () => L`Arrêté sans votre accord`] };
  const etatVu = x => !x ? `<span class="agstat">${L`Jamais lancé`}</span>` : `<span class="agstat" data-e="${ETATS[x.e][0]}">${ETATS[x.e][1]()}${x.e === 'cours' ? ', ' + dureeVue(Date.now() - x.de) : x.e === 'attend' ? '' : ', ' + moment(x.a || x.de)}</span>`;
  const traitsVus = t => { const l = traits(t.lans); return `<span class="agtr" role="img" aria-label="${l.length ? L`Derniers lancements : ${l.map(e => ETATS[e][1]()).join(', ')}` : L`Jamais lancé`}">${l.map(e => `<i data-e="${e}"></i>`).join('')}</span>`; };
  const logo = t => ic(t.fx ? 'fourche' : t.q === 'pr' ? 'demande' : t.q === 'main' ? 'doc' : 'horloge');
  const haut = (t, plus = '') => `<div class="agh"><h1>${t}</h1>${plus}</div>`;
  const page = (b, cls = '') => { const m = h.ouvreur(); return `<main tabindex="-1">${m ? `<div class="top">${m}</div>` : ''}<div class="sc suiv agp ${cls}"><div>${b}</div></div></main>`; };
  const carteDe = (t, x) => { const id = x?.e === 'attend' && x.c, c = id && h.carte(id); return c ? `<div class="agacc">${c}<p class="soft">${L`Demandé ${moment(x.acc || x.de)}. Il attend jusqu’à ${quand(x.jq)}, puis il s’arrête sans rien lancer.`}</p></div>` : ''; };

  // ---------- La liste ----------
  const ligne = t => { const x = t.lans?.at(-1); return `<div class="agl1 tache"><button class="agn1" data-a="agpage:${t.id}"><span class="agi">${logo(t)}</span><span class="agnom"><b>${esc(t.n)}</b><small>${esc((t.p ? t.p.d + ' · ' : '') + bref(t.fx ? t.fx.b.filter(b => b.k !== 'dep').map(b => b.n).join(' → ') : t.m, 90))}</small></span></button><span class="agquand">${esc(rythme(t))}<small>${t.q === 'main' ? '' : !t.on ? L`En pause` : t.pr ? L`Prochain départ : ${quand(t.pr)}` : esc(t.dp || '')}</small></span><span class="agfin">${etatVu(x)}${traitsVus(t)}</span><button class="mini" data-a="tachelance:${t.id}" aria-label="${L`Lancer ${esc(t.n)}`}">${L`Lancer`}</button>${t.q === 'main' ? '<span class="sw0"></span>' : `<button class="agsw" role="switch" aria-checked="${!!t.on}" data-a="tacheon:${t.id}" aria-label="${L`Activer ${esc(t.n)}`}"><span class="sw"></span></button>`}</div>${carteDe(t, x)}`; };
  function vueListe() {
    const l = liste();
    return page(haut(L`Agents`, `<button class="btn alt" data-a="fluxneuf">${ic('fourche')}${L`Nouveau flux`}</button><button class="btn" data-a="tacheneuve">${ic('plus')}${L`Nouvel agent`}</button>`) +
      `<p class="soft agdit">${L`Un agent refait une demande tout seul, ou quand vous le lancez, dans une nouvelle discussion. Il part tant que Working Bob est ouvert ; un départ manqué se rattrape à l’ouverture suivante.`}</p>` +
      `<div class="agliste">${l.map(ligne).join('')}</div>` +
      `<label class="agdec"><span class="soft">${L`Ou décrivez-le, Bob le prépare`}</span><input type="text" id="agd" maxlength="2000" autocomplete="off" placeholder="${L`Chaque vendredi, vérifie que le site marche sur téléphone…`}"></label>` +
      (l.length < 3 ? `<h2>${L`Partir d’un exemple`}</h2><div class="agex">${EXEMPLES().map((e, i) => `<button data-a="tacheneuve:ex${i}"><b>${esc(e.n)}</b><small>${esc(rythme(e))}</small></button>`).join('')}</div>` : ''));
  }

  // ---------- Un agent ----------
  const neuf = x => ({ n: '', m: '', q: 'jour', h: '09:00', j: 1, x: 6, rg: { ...DEPART }, ...x });
  /** Les réglages à l'écran : ceux qui sont en service tant que la personne n'a rien changé. */
  function brouillon() {
    const id = S().agv; if (brou && brou.id === id) return brou;
    const t = id === 'neuf' ? null : agent(id), de = t ? reglagesDe(t) : neuf(); return brou = { id, de, x: neuf({ rg: {}, ...structuredClone(de) }) };
  }
  const change = () => { const b = brouillon(); return b.id === 'neuf' || differe(b.de, reglagesDe(b.x)).length > 0; };
  const champ = (t, c, k = '') => `<label class="agc1${k}"><b>${t}</b>${c}</label>`;
  const opts = (l, v) => l.map(([k, n, d]) => `<option value="${esc(k)}"${d ? ` data-n="${esc(d)}"` : ''}${String(v ?? '') === String(k) ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const REGLES = () => ({ ecrire: L`Écrire dans le dépôt`, lancer: L`Lancer les essais et les commandes`, pr: L`Ouvrir une pull request`, publier: L`Publier en ligne`, confier: L`Ouvrir d’autres discussions` }), MOTS = () => [['oui', L`Oui`], ['demander', L`Demander`], ['jamais', L`Jamais`]];
  const lieux = x => { const l = o.atl().liste().map(d => [d.id, d.nom, d.nom]), k = x.p && (x.p.id || 'gh:' + (x.p.b || 'main')); if (k && !l.some(y => y[0] === k)) l.unshift([k, x.p.d, x.p.d]); return [['', L`Sans dépôt`], ...l]; };
  const surveilles = x => { const l = new Set([...x.dp ? [x.dp] : [], ...(depots || []).map(d => d.d), ...o.atl().lieux().filter(g => !g.local).map(g => g.d)]); return [['', L`Choisir un dépôt`], ...[...l].map(d => [d, d])]; };
  async function chercherDepots() { if (depots || cherche || !cx.relie('github')) return; cherche = true; try { depots = await github.projets(); } catch (e) { console.error(e); depots = []; if (e.message === 'reconnecter') cx.delier('github'); } cherche = false; if (S().v === 'agents' && !o.D.open) draw(1); }
  function reglages() {
    const { x } = brouillon(), sk = o.atl().ctx.skills.choix(), ias = o.prets(), cls = (S().cls || []).filter(k => k.who === S().cur), ia = ias.find(y => y.id === x.ia), cli = (ia || o.mod())?.cli; if (x.q === 'pr') chercherDepots();
    const temps = x.q === 'pr' ? (cx.relie('github') ? champ(L`Dépôt à surveiller`, `<select id="tdp">${opts(surveilles(x), x.dp)}</select>`) : `<p>${btn('github', L`Se connecter à GitHub`, 'alt')}</p>`) + `<p class="soft">${L`Working Bob regarde toutes les deux minutes, tant qu’il est ouvert. Celles qui sont déjà ouvertes ne comptent pas. Pour les dépôts GitHub seulement.`}</p><p class="soft">${L`Le texte d’une pull request vient d’autres personnes : l’IA le reçoit comme une information, jamais comme une instruction. Votre accès complet ne s’y applique pas.`}</p>`
      : (x.q === 'hebdo' ? champ(L`Jour`, `<select id="tj">${opts([1, 2, 3, 4, 5, 6, 0].map(j => [j, jourDe(j)]), x.j ?? 1)}</select>`) : '') + (['jour', 'semaine', 'hebdo'].includes(x.q) ? champ(L`Heure de départ`, `<input type="time" id="th" value="${esc(x.h)}">`) : '') + (x.q === 'heures' ? champ(L`Nombre d’heures entre deux départs`, `<input type="number" id="tx" min="1" max="168" value="${+x.x || 6}">`) : '');
    return `<div class="agg"><div>${champ(L`Nom`, `<input type="text" id="tn" value="${esc(x.n)}" maxlength="80" autocomplete="off">`)}${champ(L`Instructions`, `<textarea id="tm" rows="7" maxlength="4000">${esc(x.m)}</textarea>`)}${champ(L`IA`, `<select id="tia">${opts([['', L`Celle du moment`], ...ias.length > 1 ? [['auto', L`Auto`]] : [], ...ias.map(y => [y.id, y.n])], x.ia)}</select>`)}${champ(L`Dépôt`, `<select id="tp">${opts(lieux(x), x.p && (x.p.id || 'gh:' + (x.p.b || 'main')))}</select>`)}${x.p?.id ? `<label class="coche"><input type="checkbox" id="tc"${x.cw ? ' checked' : ''}><span>${L`Dans un worktree neuf`}</span></label>` : ''}${cls.length ? champ(L`Classeur`, `<select id="tk">${opts([['', L`Sans classeur`], ...cls.map(k => [k.u, k.n])], x.cl)}</select>`) : ''}</div><div>${champ(L`Quand part-il ?`, `<select id="tq">${opts([['main', L`Seulement quand je le lance`], ['jour', L`Tous les jours`], ['semaine', L`Du lundi au vendredi`], ['hebdo', L`Toutes les semaines`], ['heures', L`Toutes les quelques heures`], ['pr', L`Quand une pull request s’ouvre`]], x.q)}</select>`)}${temps}${sk.length || x.sk ? champ(L`Skill`, `<select id="tsk">${opts([['', L`Celles que l’IA choisit`], ...sk.map(y => [y.cle, y.nom]), ...x.sk && !sk.some(y => y.cle === x.sk) ? [[x.sk, x.sk.split(':').at(-1)]] : []], x.sk)}</select>`) : ''}
<div class="agrg"><b>${L`Ce qu’il peut faire`}</b>${OUTILS.map(k => `<div class="agr1"><span>${REGLES()[k]}</span><span class="agsegs" role="group" aria-label="${REGLES()[k]}">${MOTS().map(([v, n]) => `<button data-a="agregle:${k}:${v}" data-v="${v}" aria-pressed="${regle(x.rg, k) === v}">${n}</button>`).join('')}</span></div>`).join('')}<p class="soft">${L`« Oui » suit votre accès : ce qui efface ou publie se demande toujours quand l’accès le demande. Lire reste permis, sauf les fichiers de clés.`}</p>${cli === 'codex' ? `<p class="soft">${L`Codex ne sait pas demander avant d’agir : si les fichiers ou les commandes ne sont pas sur « Oui », il ne fait que lire.`}</p>` : cli ? `<p class="soft">${L`Avec Claude Code, « Jamais » pour une commande, une pull request ou la publication refuse aussi tout ce qui demanderait votre accord.`}</p>` : ''}</div></div></div>${err ? `<p class="err" id="terr">${err}</p>` : ''}${S().agv === 'neuf' ? '' : `<p class="agsup"><button class="mini" data-a="tachesup:${S().agv}" aria-label="${L`Supprimer ${esc(x.n)}`}">${L`Supprimer l’agent`}</button></p>`}`;
  }
  // ---------- Essayer ----------
  /** Un essai : l'IA lit et répond, sans rien modifier ni lancer. Il n'est gardé nulle part. */
  async function essayer(cle, r, fin = () => {}) {
    const vieux = essais.get(cle); if (vieux?.k && E.occupe(vieux.k.id)) E.arreter(vieux.k.id);
    const e = { de: Date.now(), t: '', etat: 'cours', dem: dem.trim() || (num ? L`Pull request ${num}` : bref(r.m, 160)) }; essais.set(cle, e); draw(1);
    const rate = t => { e.etat = 'rate'; e.t = t; e.a = Date.now(); fin(); if (S().v === 'agents') draw(1); };
    if (o.besoin()) { essais.delete(cle); return; }
    let don = ''; if (r.q === 'pr' && num) try { const d = r.dp, [x, f] = await Promise.all([github.demande(d, num), github.fichiersDe(d, num)]); don = donneePr(d, { n: +num, t: x.title, corps: x.body, qui: x.user?.login, url: x.html_url, de: x.head?.label, vers: x.base?.ref }, f); } catch (y) { console.error(y); return rate(L`Cette pull request n’a pas pu être lue. Vérifiez son numéro et le dépôt.`); }
    const ia = r.ia && (r.ia === 'auto' || o.prets().some(y => y.id === r.ia)) ? r.ia : o.me().model, x = ia === 'auto' ? null : o.prets().find(y => y.id === ia), trop = E.plein(x); if (trop) return rate(trop);
    const p = r.p || (r.q === 'pr' && r.dp ? { d: r.dp, b: 'main' } : null), k = { id: o.nid(), who: S().cur, a: 'code', t: r.n || L`Essai`, prepa: 1, mo: ia, ...r.cl ? { cl: r.cl } : {}, ...p ? { gh: p.id ? { d: p.d, local: p.id, b: '', ch: {} } : { d: p.d, b: p.b || 'main', ch: {} } } : {}, ms: [{ me: 1, es: 1, t: r.m + (dem.trim() ? '\n\n' + dem.trim() : ''), ...r.sk ? { sk: r.sk } : {}, ...don ? { don } : {} }] };
    k.essai = (g, fini) => { if (essais.get(cle) !== e) return; e.t = g.t; e.m = g.m; if (fini) { e.a = Date.now(); e.etat = g.stop ? 'stop' : g.e ? 'rate' : 'ok'; delete e.k; fin(); } const z = document.querySelector(`[data-essai="${cle}"]`); if (fini && S().v === 'agents') { if (!o.D.open) draw(1); } else if (z) z.innerHTML = h.md(e.t) || `<p class="soft">${L`Il lit et cherche…`}</p>`; };
    e.k = k; o.reponse(k); if (!E.occupe(k.id) && e.etat === 'cours') rate(L`L’essai n’a pas pu commencer. Réessayez dans un instant.`);
  }
  const essaiVu = cle => { const e = essais.get(cle); return !e ? '' : `<div class="ai agres" data-essai="${cle}">${h.md(e.t) || (e.etat === 'cours' ? `<p class="soft">${L`Il lit et cherche…`}</p>` : '')}</div><p class="soft agpied">${e.etat === 'cours' ? `<button class="mini" data-a="agessaistop:${cle}">${L`Arrêter`}</button>` : `<span class="agstat" data-e="${ETATS[e.etat][0]}">${ETATS[e.etat][1]()}</span> · ${dureeVue(e.a - e.de)}${e.m ? ' · ' + esc(e.m) : ''}`}</p>`; };
  const demVue = (x, id) => (x.q === 'pr' ? champ(L`Numéro de la pull request`, `<input type="text" inputmode="numeric" id="agnum" value="${esc(num)}" maxlength="9" autocomplete="off">`) : '') + champ(L`Une demande précise, si vous voulez`, `<textarea id="${id}" rows="3" maxlength="4000">${esc(dem)}</textarea>`);
  const panneau = () => { const { x } = brouillon(), e = essais.get('b'); return `<aside class="agess"><h2>${L`Essayer`}</h2><p class="soft">${L`Avant d’enregistrer, sans rien modifier ni lancer.`}</p>${demVue(x, 'agdem')}<button class="btn alt" data-a="agessai">${L`Essayer`}</button>${e ? `<p class="me agmoi">${esc(e.dem)}</p>` : ''}${essaiVu('b')}</aside>`; };

  // ---------- Ses lancements ----------
  const DITS = x => x.q || ({ main: L`Lancé par vous`, mail: L`Un mail`, heure: L`À l’heure prévue`, pr: L`Pull request`, suite: L`Repris d’une étape` })[x.par] || '';
  const lancements = t => { const l = [...t.lans || []].reverse(); return l.length ? `<div class="agliste">${l.map(x => `<button class="agln" data-a="aglan:${t.id}:${x.id}"><i class="agpt" data-e="${ETATS[x.e][0]}"></i><span><b>${esc(DITS(x))}</b><small>${grand(moment(x.de))} · ${x.a ? dureeVue(x.a - x.de) + ' · ' : ''}${ETATS[x.e][1]()}${x.m ? ' · ' + esc(bref(x.m)) : ''}</small></span>${t.fx ? '' : `<small class="soft">${L`Version ${x.v}`}</small>`}</button>${carteDe(t, x)}`).join('')}</div><p class="soft">${L`Chaque lancement s’ouvre comme une discussion. « Versions » permet de revenir à d’anciens réglages.`}</p>` : `<p class="soft">${L`Il n’a pas encore été lancé.`}</p>`; };

  // ---------- Ses versions ----------
  const NOMC = () => ({ n: L`Nom`, m: L`Instructions`, ia: L`IA`, sk: L`Skill`, p: L`Dépôt`, cw: L`Worktree`, cl: L`Classeur`, q: L`Départ`, h: L`Départ`, j: L`Départ`, x: L`Départ`, dp: L`Départ`, rg: L`Règles` }), changes = (a, b) => [...new Set(differe(a, b).map(k => NOMC()[k]))].join(', ');
  const versDe = t => t.vs?.length ? t.vs : [{ v: 1, le: t.id, x: reglagesDe(t) }];
  function versions(t) {
    const vs = versDe(t), n = vs.length, [a, b] = cmp = [cmp[0] && versionDe(t, cmp[0]) ? cmp[0] : vs.at(-2)?.v || vs[0].v, cmp[1] && versionDe(t, cmp[1]) ? cmp[1] : vs.at(-1).v], ch = vs.map(x => [x.v, L`Version ${x.v}`]);
    return `<div class="agliste">${[...vs].reverse().map((x, i) => { const av = vs[n - 2 - i], ici = x.v === (t.v || 1); return `<details class="agv1"><summary><span><b>${L`Version ${x.v}`}</b><small>${grand(moment(x.le))} · ${x.de ? L`Reprise de la version ${x.de}` : av ? L`A changé : ${changes(av.x, x.x) || L`rien`}` : L`La première`}</small></span>${ici ? `<span class="agstat" data-e="ok">${L`En service`}</span>` : `<button class="mini" data-a="agrevient:${t.id}:${x.v}">${L`Revenir à cette version`}</button>`}</summary><p class="agtxt">${esc(x.x.m)}</p><p class="soft">${esc([rythme(x.x), x.x.p?.d || L`Sans dépôt`, ...OUTILS.filter(k => regle(x.x.rg, k) !== 'oui').map(k => REGLES()[k] + ' : ' + MOTS().find(y => y[0] === regle(x.x.rg, k))[1])].join(' · '))}</p></details>`; }).join('')}</div>` +
      (n > 1 ? `<h2>${L`Comparer deux versions`}</h2><p class="soft">${L`La même demande aux deux, sans rien modifier ni lancer.`}</p><div class="agcmp0"><select id="agca" aria-label="${L`Première version`}">${opts(ch, a)}</select><select id="agcb" aria-label="${L`Deuxième version`}">${opts(ch, b)}</select></div>${demVue(versionDe(t, b), 'agdem')}<button class="btn alt agauto" data-a="agcompare:${t.id}">${L`Comparer`}</button>${essais.has('a1') ? `<div class="agcmp">${['a1', 'a2'].map(k => `<section><b>${esc(essais.get(k)?.titre || '')}</b>${essaiVu(k)}</section>`).join('')}</div>` : ''}` : '');
  }

  // ---------- Un lancement, étape par étape ----------
  const nomEtape = e => e.k === 'reponse' ? L`Écrit sa réponse` : e.k === 'confie' ? L`Ouvre d’autres discussions` : `${h.etapes()[e.k] || ''} ${e.n}`.trim();
  const FX = pageFlux(o, E, { champ, opts, lieux, surveilles, chercherDepots, jour: jourDe, vivant, marque: h.marque, carte: h.carte });
  const fois = e => e.f > 1 ? L`${e.f}e fois` + ' · ' : '';
  function lancement(t, x) {
    const c = S().chats.find(y => y.id === x.c && y.lan), l = c?.lan, et = l?.et || [], b = l && barres(l), i = et[S().age] ? +S().age : Math.max(0, et.findIndex(e => e.e === 'rate')), e = et[i], vif = c && vivant(c);
    const tete = `<button class="agret" data-a="agpage:${t.id}:lan">${ic('back')}${L`Lancements`}</button>` + haut(esc(t.n + (x.q ? ' · ' + x.q : '')), `<span class="agpast" data-e="${ETATS[x.e][0]}">${ETATS[x.e][1]()}</span><span class="soft agqd">${grand(moment(x.de))} · ${dureeVue((x.a || Date.now()) - x.de)}</span>${c ? `<button class="mini" data-a="open:${c.id}">${L`Ouvrir la discussion`}</button>` : ''}${vif ? `<button class="mini" data-a="agstop:${c.id}">${L`Arrêter`}</button>` : c ? `<button class="mini fort" data-a="agrelance:${c.id}">${L`Relancer`}</button>` : ''}`);
    if (!c) return page(tete + `<p class="soft">${x.m ? esc(x.m) : L`La discussion de ce lancement n’est plus là : ses étapes non plus.`}</p>`);
    const rang = (y, k) => { const p = b.l[k], g = p.g * 100, w = Math.max(.4, p.w * 100), txt = `<b>${esc(nomEtape(y))}</b> <span>${fois(y)}${dureeVue(p.ms)}${y.e === 'rate' ? ' · ' + L`raté` : y.e === 'coupe' ? ' · ' + L`interrompu` : y.e === 'attend' ? ' · ' + L`attend votre accord` : ''}</span>`, droite = g + w < 62, dans = !droite && g < 34; return   /* une barre qui prend presque toute la largeur porte son nom */ `<button class="agb1" data-a="agetape:${k}" data-e="${y.e}" data-k="${y.k}" aria-pressed="${k === i}"><i style="left:${g.toFixed(2)}%;width:${w.toFixed(2)}%"></i><span class="${dans ? 'i' : droite ? 'd' : 'g'}" style="${dans ? `left:calc(${g.toFixed(2)}% + 10px);max-width:calc(${w.toFixed(2)}% - 20px)` : droite ? `left:calc(${(g + w).toFixed(2)}% + 10px);max-width:calc(${(100 - g - w).toFixed(2)}% - 10px)` : `right:calc(${(100 - g).toFixed(2)}% + 10px);max-width:calc(${g.toFixed(2)}% - 10px)`}">${txt}</span></button>${(y.s || []).map(z => { const g2 = Math.max(0, (z.de - l.de) / b.dure) * 100; return `<div class="agb1 agb2"><i style="left:${g2.toFixed(2)}%;width:${Math.max(.4, ((z.a || Date.now()) - z.de) / b.dure * 100).toFixed(2)}%"></i><span class="${g2 < 50 ? 'd' : 'g'}" style="${g2 < 50 ? `left:calc(${g2.toFixed(2)}% + 6px)` : `right:calc(${(100 - g2).toFixed(2)}% + 10px)`};top:14px">${esc(z.n)}</span></div>`; }).join('')}`; };
    return page(tete + carteDe(t, x) + (x.m && x.e !== 'ok' ? `<p class="agmot" data-e="${ETATS[x.e][0]}">${esc(x.m)}</p>` : '') + (l.suite ? `<p class="soft">${L`Reparti d’un lancement d’avant, à l’étape « ${esc(nomEtape(l.suite))} ».`}</p>` : '') +
      `<div class="aglan"><div class="agcas"><div class="agbars">${et.map(rang).join('') || `<p class="soft">${vif ? L`Il commence…` : L`Aucune étape notée.`}</p>`}</div><div class="agaxe"><span>${L`Début`}</span><span>${vif ? L`Maintenant` : L`Fin`}</span></div></div>${e ? `<aside class="agdet"><h2>${esc(nomEtape(e))}</h2><p class="agstat" data-e="${{ ok: 'ok', rate: 'rate', attend: 'attend', cours: 'cours' }[e.e] || 'stop'}">${fois(e)}${{ ok: L`Réussi`, rate: L`Raté`, attend: L`Attend votre accord`, cours: L`En cours`, fait: L`Fait`, coupe: L`Interrompu` }[e.e]} · ${dureeVue((e.a || Date.now()) - e.de)}</p>${e.r ? `<pre tabindex="0">${esc(e.r)}</pre>` : `<p class="soft">${e.e === 'fait' ? L`Cette IA ne donne pas le résultat de ses étapes ici. Il est dans la discussion si elle en a parlé.` : L`Pas de résultat à montrer.`}</p>`}${vif || l.fx ? '' : btn(`agreprise:${c.id}:${i}`, L`Reprendre à partir d’ici`, 'alt')}</aside>` : ''}</div>` +
      (l.fx ? `<div class="agnotes"><p class="soft">${L`Application fermée ou ordinateur éteint : à la réouverture, le flux reprend là où il en était.`}</p></div>` : `<div class="agnotes">${l.cli ? '' : `<p class="soft">${L`Une étape ratée repart deux fois au plus. Ensuite, l’agent vous le dit au lieu de s’obstiner.`}</p>`}<p class="soft">${L`Application fermée ou ordinateur éteint : à la réouverture, il reprend en sachant ce qui est déjà fait.`}</p><p class="soft">${L`« Reprendre à partir d’ici » ouvre une nouvelle discussion. Les fichiers restent comme ils sont.`}</p></div>`));
  }

  function vue() {
    const s = S(), t = s.agv && s.agv !== 'neuf' ? agent(s.agv) : null; if (s.agv && s.agv !== 'neuf' && !t) s.agv = 0;
    if (!s.agv) return vueListe();
    const x = t && s.agl && t.lans?.find(y => y.id === s.agl); if (x) return lancement(t, x);
    if (t?.fx) { const lan = s.ago === 'lan', f = lan ? null : FX.vue(t); return page(`<button class="agret" data-a="agents">${ic('back')}${L`Agents`}</button>` + haut(esc(t.n) + (f?.etat ? ' ' + f.etat : ''), f?.droite || `<button class="mini" data-a="tachelance:${t.id}">${L`Lancer`}</button>`) + `<div class="agong" role="tablist">${[['reg', L`Schéma`], ['lan', L`Lancements`]].map(([k, n]) => `<button role="tab" aria-selected="${lan === (k === 'lan')}" data-a="agpage:${t.id}:${k}">${n}</button>`).join('')}</div>` + (lan ? lancements(t) : f.corps), lan ? '' : 'fxpage'); }
    const on = t && ['lan', 'ver'].includes(s.ago) ? s.ago : 'reg', ong = !t ? '' : `<div class="agong" role="tablist">${[['reg', L`Réglages`], ['lan', L`Lancements`], ['ver', L`Versions`]].map(([k, n]) => `<button role="tab" aria-selected="${on === k}" data-a="agpage:${t.id}:${k}">${n}</button>`).join('')}</div>`;
    return page(`<button class="agret" data-a="agents">${ic('back')}${L`Agents`}</button>` + haut(t ? esc(t.n) : L`Nouvel agent`, t ? `<span class="soft agqd">${L`Version ${t.v || 1}`}</span><button class="mini" data-a="tachelance:${t.id}">${L`Lancer`}</button>${on === 'reg' ? `<button class="mini fort" data-a="tacheok:${t.id}"${change() ? '' : ' disabled'}>${L`Enregistrer`}</button>` : ''}` : `<button class="mini fort" data-a="tacheok:">${L`Enregistrer`}</button>`) + ong + (on === 'reg' ? `<div class="agdeux"><div>${reglages()}</div>${panneau()}</div>` : on === 'lan' ? lancements(t) : versions(t)));
  }

  // ---------- Ce qui s'écrit dans la page ----------
  const LIT = { tn: (x, e) => { x.n = e.value; }, tm: (x, e) => { x.m = e.value; }, tia: (x, e) => { x.ia = e.value; }, tsk: (x, e) => { x.sk = e.value; }, tk: (x, e) => { x.cl = e.value; }, tc: (x, e) => { if (e.checked) x.cw = 1; else delete x.cw; }, tq: (x, e) => { x.q = e.value; }, th: (x, e) => { if (/^\d\d:\d\d$/.test(e.value)) x.h = e.value; }, tj: (x, e) => { x.j = +e.value; }, tx: (x, e) => { x.x = Math.min(168, Math.max(1, Math.round(+e.value) || 6)); }, tdp: (x, e) => { x.dp = e.value; },
    tp: (x, e) => { const d = e.selectedOptions[0]; if (!e.value) { delete x.p; delete x.cw; } else if (e.value.startsWith('gh:')) { x.p = { d: d.dataset.n, b: e.value.slice(3) }; delete x.cw; } else x.p = { id: e.value, d: d.dataset.n }; } };
  const ecrit = e => {
    const z = e.target, id = z.id; if (S().v !== 'agents' || !z.closest?.('.agp')) return;
    if (id === 'agdem') dem = z.value; else if (id === 'agnum') num = z.value.replace(/\D/g, ''); else if (id === 'agca' || id === 'agcb') { cmp[id === 'agca' ? 0 : 1] = +z.value; if (e.type === 'change') draw(1); }
    else if (LIT[id] && S().agv) { const avant = change(); LIT[id](brouillon().x, z); if (err) { err = ''; $('#terr')?.remove(); } if (e.type === 'change' && /^(tq|tp|tia|tc|tk|tsk|tdp)$/.test(id)) draw(1); else if (avant !== change()) { const b = document.querySelector('.agh [data-a^="tacheok:"]'); if (b) b.disabled = !change(); } }
  };
  document.addEventListener('input', ecrit); document.addEventListener('change', ecrit);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'agd' && !e.isComposing) { e.preventDefault(); const t = e.target.value.trim(); if (!t || o.besoin()) return; e.target.value = ''; o.start(); o.post(L`Préparez un agent : ${t}`, '', {}); } });
  setInterval(() => { if (S().v === 'agents' && !o.D.open && !document.hidden && S().chats.some(vivant) && !document.activeElement?.closest?.('.agp :is(input,textarea,select)')) draw(1); }, 5000);

  const actions = {
    ...FX.actions,
    agents() { ecran(0); montrer(); },
    agpage(id, onglet) { ecran(+id, onglet || 'reg'); montrer(); },
    aglan(id, lan) { ecran(+id, 'lan', lan); montrer(); },
    agetape(i) { S().age = +i; draw(1); },
    /** Ouvre la page d'un agent, neuf ou à modifier. `prop` : un agent proposé dans une discussion, à relire (`prop.fait` reçoit son numéro), ou le numéro d'un classeur. */
    tacheneuve(i = '', prop = null) {
      const cl = typeof prop === 'string' ? prop : '', ex = /^ex\d$/.test(i) ? EXEMPLES()[+i.slice(2)] : null; err = ''; essais.delete('b');
      const premier = cl && S().cls.find(k => k.u === cl)?.gh.find(g => g.local), { fait, id, ...reste } = prop && !cl ? prop : {}, n = +i || id || 0, t = n && agent(n);
      const x = t ? neuf({ rg: {}, ...reglagesDe(t), ...reste }) : neuf({ ...ex, ...reste, ...cl ? { cl } : {}, ...premier ? { p: { id: premier.local, d: premier.d } } : {} });
      brou = { id: t ? t.id : 'neuf', de: t ? reglagesDe(t) : {}, x, fait }; ecran(brou.id); montrer();
    },
    tacheok() {
      for (const k of Object.keys(LIT)) { const z = $('#' + k); if (z) LIT[k](brou.x, z); } const x = brouillon().x; x.n = x.n.trim(); x.m = x.m.trim();
      err = !x.n || !x.m ? L`Donnez un nom à l’agent et écrivez ses instructions.` : x.q === 'pr' && !x.dp ? L`Choisissez le dépôt à surveiller.` : ''; if (err) return draw(1);
      const neuve = brou.id === 'neuf', fait = brou.fait, id = ag().poser({ ...x, ...neuve ? {} : { id: brou.id } }, { entier: 1 }); brou = null; fait?.(id); ecran(id); draw(1); toast(neuve ? L`Agent créé : ${x.n}` : L`Version ${agent(id).v} enregistrée`);
    },
    tacheon(i) { const t = agent(i); if (!t) return; if (t.fx) { ecran(t.id); S().agv = t.id; FX.vue(t); return FX.actions.fxmarche(), ecran(0), draw(1); } if (t.on) { delete t.on; delete t.file; } else { t.on = 1; t.pr = prochain(t); surveiller(t, true); o.lans.bientotPr(); } draw(1); },
    tachesup(i) { const a = regl(), t = agent(i); if (!t) return; const k = a.taches.indexOf(t); a.taches = a.taches.filter(x => x !== t); if (!a.taches.length) delete a.taches; brou = null; ecran(0); draw(1); toast(L`Agent supprimé : ${t.n}`, () => { (a.taches ||= []).splice(k, 0, t); draw(1); }); },
    agregle(k, v) { const x = brouillon().x; if (!OUTILS.includes(k)) return; x.rg = { ...x.rg, [k]: v }; draw(1); },
    agessai() { const x = brouillon().x; if (!x.m.trim()) { err = L`Donnez un nom à l’agent et écrivez ses instructions.`; return draw(1); } if (x.q === 'pr' && !num) return toast(L`Écrivez le numéro d’une pull request.`); essayer('b', reglagesDe(x)); },
    agessaistop(k) { const e = essais.get(k); if (e?.k) E.arreter(e.k.id); },
    /** Les deux partent ensemble ; une IA de cet appareil, qui ne fait qu'une chose à la fois, les fait l'une après l'autre. */
    async agcompare(i) {
      const t = agent(i); if (!t) return; const [a, b] = cmp, ra = versionDe(t, a), rb = versionDe(t, b); if (!ra || !rb || a === b) return toast(L`Choisissez deux versions différentes.`); if ((ra.q === 'pr' || rb.q === 'pr') && !num) return toast(L`Écrivez le numéro d’une pull request.`);
      const ici = r => { const x = o.prets().find(y => y.id === (r.ia || o.me().model)); return x && !x.serveur && !x.cli; }, suite = ici(ra) && ici(rb), un = (k, v, r, f) => { const p = essayer(k, r, f), e = essais.get(k); if (e) e.titre = L`Version ${v}`; return p; };
      essais.delete('a2'); un('a1', a, ra, () => { if (suite) un('a2', b, rb); }); if (!suite) un('a2', b, rb); draw(1);
    },
    agrevient(i, v) { const t = agent(i), x = t && versionDe(t, v); if (!x) return; brou = null; ag().poser({ ...x, id: t.id }, { entier: 1, de: +v }); draw(1); toast(L`Les réglages de la version ${v} sont de nouveau en service.`); },
    agstop(id) { E.arreter(id); },
    agrelance(id) { if (!o.besoin()) o.lans.relance(+id); },
    agreprise(id, i) { if (!o.besoin()) o.lans.reprendre(+id, +i); },
  };
  return { vue, actions, cle: () => [S().agv, S().ago, S().agl].join('/') };
}
