// Le schéma d'un flux (demande du propriétaire : librement modifiable, avec des flèches sans défaut). On déplace un élément, on tire une flèche, on ajoute avec « + », on règle en touchant.
// Ce qui est permis est dans flux-regles.js, le dessin des flèches dans flux-trace.js, la marche dans flux-marche.js. Tout s'enregistre au fur et à mesure ; « Annuler » revient en arrière.
import { L } from './langue.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import * as cx from './connexions.js';
import * as F from './flux-regles.js';
import { H, place, routes, trace, U, W } from './flux-trace.js';
import { DEPART } from './regles.js';
import { prochain } from './taches.js';
import { surveiller } from './versions-agents.js';

const BOITES = ['gmail', 'outlook'];
/** `h` : { md, champ, opts, lieux, surveilles, chercherDepots, jour(j), vivant(c), marque(s) : le logo d'une application }. */
export function pageFlux(o, E, h) {
  const { $, btn, dlg, draw, fermerBtn, toast, shut } = o, S = () => E.S, regl = () => S().at ||= { d: true }, flux = id => (regl().taches || []).find(t => t.id == id && t.fx);
  let qui = 0, sel = 0, selL = -1, hist = [], z = 1, px = 0, py = 0, voir = true, R = [], g = null, menu = null, pense = null, champ0 = null;   // qui : le flux à l'écran ; sel, selL : ce qui est choisi ; voir : tout montrer au prochain dessin
  const ici = () => flux(qui), D = () => ici().fx, apps = () => cx.relies().filter(s => s.id !== 'github'), liees = () => cx.relies().map(s => s.id), nomApp = id => cx.service(id)?.n || cx.liste().find(s => s.id === id)?.n || id;
  const garder = () => { hist.push(JSON.stringify({ fx: D(), n: ici().n })); if (hist.length > 60) hist.shift(); }, fait = () => { o.save(); draw(1); };
  /** Un changement de la personne : il se retient pour « Annuler ». */
  const change = f => { garder(); f(D()); fait(); };
  const QUAND = t => ({ main: L`Quand vous le lancez`, mail: L`Un mail arrive`, pr: L`Une pull request s’ouvre` })[t.q] || (t.q === 'heures' ? L`Toutes les ${+t.x || 6} heures` : t.q === 'hebdo' ? L`Chaque ${h.jour(t.j ?? 1)} à ${t.h}` : t.q === 'semaine' ? L`En semaine à ${t.h}` : L`Tous les jours à ${t.h}`);
  const DUREES = () => [[15, L`15 minutes`], [60, L`1 heure`], [180, L`3 heures`], [1440, L`1 jour`], [4320, L`3 jours`], [10080, L`7 jours`]];
  const nom = (b, t = ici()) => b.k === 'dep' ? QUAND(t) : b.n || { ag: L`Agent`, app: b.app ? nomApp(b.app) : L`Application`, acc: L`Votre accord`, att: L`Attendre` }[b.k];
  const sous = (b, t) => b.k === 'dep' ? L`Départ` + (t.q === 'mail' ? ' · ' + nomApp(t.mb || 'gmail') : t.q === 'pr' && t.dp ? ' · ' + t.dp : '') : b.k === 'att' ? DUREES().find(x => x[0] === b.mn)?.[1] || L`${b.mn} min` : b.k === 'acc' ? b.s || L`Vous relisez, vous validez` : b.s || (b.k === 'app' ? L`Dites quoi faire` : L`Dites ce qu’il fait`);
  const carre = (c, t) => `<i class="pic fxp" style="background:${c}" aria-hidden="true">${esc(t)}</i>`, app = id => h.marque(cx.service(id) || { id, n: nomApp(id) });
  const signe = (b, t = ici()) => b.k === 'dep' ? (t.q === 'mail' ? app(t.mb || 'gmail') : t.q === 'pr' ? app('github') : `<i class="pic fxp" style="background:#4a4a48" aria-hidden="true">${ic(t.q === 'main' ? 'doc' : 'horloge')}</i>`) : b.k === 'app' && b.app ? app(b.app) : b.k === 'acc' ? carre('#8a5a0b', '!') : b.k === 'att' ? carre('#4a4a48', '…') : b.k === 'app' ? carre('#4a4a48', '?') : carre(F.COULEURS[b.c ?? 0], (b.n || '?')[0].toUpperCase());
  const motDe = (l, t) => l.k === 'bou' ? ({ main: L`Puis il attend que vous le relanciez`, mail: L`Puis il attend le mail suivant et recommence`, pr: L`Puis il attend la pull request suivante et recommence` })[t.q] || L`Puis il attend le prochain départ et recommence` : l.k === 'ret' ? L`${l.t || L`Raté`} : retourne à « ${nom(F.bloc(D(), l.b))} », ${l.n || F.RETOURS} fois au plus` : l.t || '';
  const larg = (() => { let c = null; return t => { c ||= document.createElement('canvas').getContext('2d'); c.font = `600 14px ${getComputedStyle(document.body).fontFamily}`; return c.measureText(t).width + 18; }; })();
  const vif = t => S().chats.find(c => c.lan?.fx && c.lan.ag === t.id && h.vivant(c));

  // ---------- Le schéma ----------
  function schema() {
    const t = ici(), d = t.fx, v = vif(t)?.lan.fx.vif || {}, mq = new Set(F.manques(t, liees()).map(x => x.b)), prises = []; R = routes(d);
    const mots = R.map(r => { const m = motDe(r.l, t); if (!m) return null; const w = larg(m), [x, y] = place(d, R, r.p, w, prises); prises.push([x - w / 2 - 2, y - 14, x + w / 2 + 2, y + 14]); r.m = [x, y, w]; return [x, y, m]; }); let s = '', m = '';
    R.forEach((r, i) => { const [a, b] = trace(r.p), k = `data-k="${r.l.k || ''}"${selL === i ? ' data-sel="1"' : ''}`; s += `<g data-fxl="${i}" ${k}><path d="${a}" class="fxz"/><path class="fxt" d="${a}"/><path class="fxe" d="${b}"/></g>`; if (mots[i]) { const [x, y, q] = mots[i]; m += `<span class="fxmot" data-fxl="${i}" ${k} style="left:${x}px;top:${y}px">${esc(q)}</span>`; } const [x, y] = place(d, R, r.p, 24, prises); r.plus = [x, y]; m += r.l.k === 'bou' ? '' : `<button class="fxplus" data-fxplus="${i}" style="left:${x}px;top:${y}px" aria-label="${L`Ajouter un élément ici`}">+</button>`; });
    return `<svg aria-hidden="true">${s}</svg>${d.b.map(b => `<div class="fxb" data-fxb="${b.id}" data-k="${b.k}"${sel === b.id ? ' data-sel="1"' : ''}${mq.has(b.id) ? ' data-mq="1"' : ''} tabindex="0" role="button" aria-label="${esc(nom(b, t) + ', ' + sous(b, t))}" style="left:${b.x * U}px;top:${b.y * U}px"><div>${signe(b, t)}<b${v[b.id] === 'cours' ? ' class="fxvif"' : ''}>${esc(nom(b, t))}</b></div><p>${esc(sous(b, t))}</p>${v[b.id] === 'attend' || mq.has(b.id) ? '<i class="fxpt"></i>' : ''}<span class="fxtire" data-fxtire="${b.id}"></span></div>`).join('')}${m}`;
  }
  const pose = () => { const e = $('#fxm'); if (!e) return; e.style.transform = `translate(${px}px,${py}px) scale(${z})`; const f = $('#fxto'); f.style.backgroundSize = `${U * 2 * z}px ${U * 2 * z}px`; f.style.backgroundPosition = `${px}px ${py}px`; $('#fxpc').textContent = Math.round(z * 100) + ' %'; };
  let prevu = 0; const redessine = () => { prevu ||= requestAnimationFrame(() => { prevu = 0; const e = $('#fxm'); if (e && ici()) e.innerHTML = schema(); }); };
  function tout() {
    const c = $('#fxto'); if (!c || !ici()) return; const r = c.getBoundingClientRect(), X = [], Y = []; if (r.width < 40) return; for (const b of D().b) { X.push(b.x * U, b.x * U + W); Y.push(b.y * U, b.y * U + H); } for (const q of R) { for (const p of q.p) { X.push(p[0]); Y.push(p[1]); } if (q.m) { X.push(q.m[0] - q.m[2] / 2, q.m[0] + q.m[2] / 2); Y.push(q.m[1] - 12, q.m[1] + 12); } }
    const a = Math.min(...X), b = Math.max(...X), k = Math.min(...Y), d = Math.max(...Y); z = Math.max(.15, Math.min(1.05, (r.width - 64) / (b - a), (r.height - 110) / (d - k))); px = (r.width - (a + b) * z) / 2; py = (r.height - 30 - (k + d) * z) / 2; pose();
  }
  /** Les réglages s'ouvrent à droite : le schéma garde sa taille, et l'élément choisi reste sous les yeux. */
  const suivre = () => { const b = F.bloc(D(), sel), r = $('#fxto').getBoundingClientRect(); if (!b) return; const x = b.x * U * z + px, y = b.y * U * z + py; px += Math.min(0, r.width - 30 - x - W * z) + Math.max(0, 30 - x); py += Math.min(0, r.height - 30 - y - H * z) + Math.max(0, 30 - y); pose(); };
  const zoom = (f, e) => { const r = $('#fxto').getBoundingClientRect(), x = e ? e.clientX - r.left : r.width / 2, y = e ? e.clientY - r.top : r.height / 2, n = Math.max(.15, Math.min(1.6, z * f)); px = x - (x - px) * n / z; py = y - (y - py) * n / z; z = n; pose(); };

  // ---------- Les réglages de ce qui est choisi ----------
  const DITS = { suite: () => L`Reliez le départ à un premier élément.`, seul: b => L`« ${nom(b)} » n’est relié à rien avant lui.`, role: b => L`Dites ce que fait « ${nom(b)} ».`, app: b => L`Choisissez l’application de « ${nom(b)} ».`, quoi: b => L`Dites quoi faire dans « ${nom(b)} ».`, depot: () => L`Choisissez le dépôt à surveiller.`, relier: (b, x) => L`${nomApp(x.app)} n’est pas encore relié.` };
  const manque = () => { const t = ici(), l = F.manques(t, liees()), x = l[0]; return x ? `<p class="fxmq" role="status"><i class="fxpt"></i><span>${esc(DITS[x.q](F.bloc(t.fx, x.b), x))}${l.length > 1 ? ' ' + L`Et ${l.length - 1} autres points.` : ''}</span><button class="mini" data-a="${x.q === 'relier' ? 'apvoir:' + x.app : 'fxchoisir:' + x.b}">${x.q === 'relier' ? L`Relier` : L`Voir`}</button></p>` : ''; };
  const fer = `<button class="rond" data-a="fxferme" aria-label="${L`Fermer`}">${ic('x')}</button>`, zone = (k, v, r = 4, dit = '') => `<textarea data-fx="${k}" id="fx${k}" rows="${r}" maxlength="4000" placeholder="${esc(dit)}">${esc(v || '')}</textarea>`, ligne = (k, v, max = 60) => `<input type="text" data-fx="${k}" id="fx${k}" value="${esc(v || '')}" maxlength="${max}" autocomplete="off">`, liste = (k, l, v) => `<select data-fx="${k}" id="fx${k}">${h.opts(l, v)}</select>`, c1 = h.champ;
  const puces = b => { const l = new Map([...apps(), ...(b.aps || []).map(id => cx.service(id) || { id, n: nomApp(id) })].map(s => [s.id, s])), on = id => b.aps?.includes(id); return `<div class="fxg"><b>${L`Applications`}</b><div class="fxpu">${[...l.values()].map(s => `<button data-a="fxapp:${s.id}" aria-pressed="${!!on(s.id)}">${h.marque(s)}${esc(s.n)}</button>`).join('')}<button data-a="go:cx">${l.size ? L`En relier une autre` : L`Relier une application`}</button></div></div>`; };
  function panneau() {
    const t = ici(), d = t.fx, b = F.bloc(d, sel), l = d.l[selL]; if (!b && !l) return '';
    if (l) { const a = F.bloc(d, l.a), c = F.bloc(d, l.b); return `<aside class="fxr"><div class="fxh"><b>${L`Flèche`}</b>${fer}</div><p class="soft">${L`De « ${esc(nom(a))} » à « ${esc(nom(c))} »`}</p>${l.k === 'bou' ? `<p class="soft">${esc(motDe(l, t))}.</p>` : a.k === 'ag' || l.k === 'ret' ? c1(L`Dans quel cas ?`, `<input type="text" data-fxl0="t" id="fxt" value="${esc(l.t || '')}" maxlength="80" autocomplete="off" placeholder="${l.k === 'ret' ? L`Raté` : L`Toujours`}">`) + (l.k === 'ret' ? c1(L`Nombre de retours au plus`, `<select data-fxl0="n" id="fxn">${h.opts([1, 2, 3, 5, 10].map(n => [n, String(n)]), l.n || F.RETOURS)}</select>`) + `<p class="soft">${L`Au-delà, le flux s’arrête et vous le dit.`}</p>` : `<p class="soft">${L`L’agent choisit la suite d’après ces mots.`}</p>`) : `<p class="soft">${L`La suite part toujours.`}</p>`}<button class="btn alt fxro" data-a="fxretire">${L`Retirer la flèche`}</button></aside>`; }
    const ias = o.prets(), haut = `<div class="fxh">${signe(b)}<b>${esc(nom(b))}</b>${fer}</div>`, bas = `<button class="btn alt fxro" data-a="fxretire">${L`Retirer du flux`}</button>`;
    if (b.k === 'dep') {
      const quand = t.q === 'mail' ? c1(L`Boîte mail`, liste('mb', BOITES.map(x => [x, nomApp(x)]), t.mb || 'gmail')) + c1(L`Seulement si le mail contient`, ligne('mf', t.mf, 200)) + `<p class="soft">${L`Working Bob regarde toutes les deux minutes, tant qu’il est ouvert. Le mail vient de quelqu’un d’autre : l’IA le reçoit comme une information, jamais comme une instruction.`}</p>`
        : t.q === 'pr' ? (h.chercherDepots(), c1(L`Dépôt à surveiller`, liste('dp', h.surveilles(t), t.dp))) : (t.q === 'hebdo' ? c1(L`Jour`, liste('j', [1, 2, 3, 4, 5, 6, 0].map(j => [j, h.jour(j)]), t.j ?? 1)) : '') + (['jour', 'semaine', 'hebdo'].includes(t.q) ? c1(L`Heure de départ`, `<input type="time" data-fx="h" id="fxh" value="${esc(t.h || '09:00')}">`) : '') + (t.q === 'heures' ? c1(L`Nombre d’heures entre deux départs`, `<input type="number" data-fx="x" id="fxx" min="1" max="168" value="${+t.x || 6}">`) : '');
      return `<aside class="fxr">${haut}${c1(L`Nom du flux`, ligne('nom', t.n, 80))}${c1(L`Quand part-il ?`, liste('q', [['main', L`Seulement quand je le lance`], ['mail', L`Quand un mail arrive`], ['pr', L`Quand une pull request s’ouvre`], ['jour', L`Tous les jours`], ['semaine', L`Du lundi au vendredi`], ['hebdo', L`Toutes les semaines`], ['heures', L`Toutes les quelques heures`]], t.q))}${quand}${c1(L`Dépôt sur lequel il travaille`, `<select data-fx="p" id="fxp">${h.opts(h.lieux(t), t.p && (t.p.id || 'gh:' + (t.p.b || 'main')))}</select>`)}${t.p?.id ? `<label class="coche"><input type="checkbox" data-fx="cw" id="fxcw"${t.cw ? ' checked' : ''}><span>${L`Dans un worktree neuf`}</span></label>` : ''}<button class="btn alt fxro" data-a="fxsup">${L`Supprimer ce flux`}</button></aside>`;
    }
    if (b.k === 'ag') return `<aside class="fxr">${haut}${c1(L`Nom`, ligne('n', b.n))}${c1(L`Ce qu’il fait`, zone('s', b.s, 5))}${c1(L`IA`, liste('ia', [['', L`Celle du moment`], ...ias.length > 1 ? [['auto', L`Auto`]] : [], ...ias.map(y => [y.id, y.n])], b.ia))}<div class="fxg"><b>${L`Couleur`}</b><div class="fxco">${F.COULEURS.map((c, i) => `<button data-a="fxcoul:${i}" style="background:${c}" aria-pressed="${i === b.c}" aria-label="${L`Couleur ${i + 1}`}">${i === b.c ? ic('ok') : ''}</button>`).join('')}</div></div>${puces(b)}${t.p ? `<label class="coche"><input type="checkbox" data-fx="e" id="fxe"${b.e ? ' checked' : ''}><span>${L`Il peut modifier les fichiers du dépôt`}</span></label>` : ''}${bas}</aside>`;
    if (b.k === 'app') return `<aside class="fxr">${haut}${c1(L`Nom`, ligne('n', b.n))}${c1(L`Application`, liste('app', [['', L`Choisir une application`], ...new Map([...apps().map(s => [s.id, s.n]), ...b.app ? [[b.app, nomApp(b.app)]] : []])], b.app))}${c1(L`Ce qu’il fait`, zone('s', b.s, 4, L`Répond au mail avec le texte validé`))}<p class="soft">${L`Juste après « Votre accord », Bob envoie ce que vous avez lu sans redemander. Dans les autres cas, ou si le texte a changé, il demande. Un paiement ou une suppression se demande toujours.`}</p>${bas}</aside>`;
    if (b.k === 'acc') return `<aside class="fxr">${haut}${c1(L`Nom`, ligne('n', b.n))}${c1(L`Ce que vous vérifiez`, zone('s', b.s, 3))}<p class="soft">${L`Le flux attend votre réponse un jour au plus. Si vous refusez, rien ne part ; tirez une flèche vers un élément d’avant pour qu’il recommence.`}</p>${bas}</aside>`;
    return `<aside class="fxr">${haut}${c1(L`Nom`, ligne('n', b.n))}${c1(L`Combien de temps ?`, liste('mn', DUREES(), b.mn))}${bas}</aside>`;
  }
  const choix = () => { if (!menu) return ''; const it = (k, s, t) => `<button data-a="fxajoute:${k}">${s}<span>${esc(t)}</span></button>`; return `<div class="fxme" id="fxme" style="left:${menu.x}px;top:${menu.y}px"><small>${L`Un agent`}</small>${it('ag', carre(F.COULEURS[4], '+'), L`Nouvel agent`)}${it('ver', carre(F.COULEURS[2], 'V'), L`Vérificateur`)}<small>${L`Une application`}</small>${apps().slice(0, 7).map(s => it('app-' + s.id, h.marque(s), s.n)).join('')}${it('app', carre('#4a4a48', '?'), apps().length ? L`Une autre` : L`À choisir`)}<small>${L`Autre`}</small>${it('acc', carre('#8a5a0b', '!'), L`Votre accord`)}${it('att', carre('#4a4a48', '…'), L`Attendre`)}</div>`; };

  // ---------- La page ----------
  /** Rend { titre, droite, corps } pour la page des agents. */
  function vue(t) {
    if (qui !== t.id) { qui = t.id; sel = 0; selL = -1; hist = []; voir = true; menu = null; } const auto = t.q !== 'main', v = vif(t);
    const c = v?.lan.e === 'attend' ? h.carte(v.id) : '', corps = `${manque()}<div class="fxc"><div class="fxto" id="fxto" style="background-size:${U * 2 * z}px ${U * 2 * z}px;background-position:${px}px ${py}px"><div class="fxm" id="fxm" style="transform:translate(${px}px,${py}px) scale(${z})">${schema()}</div><svg class="fxf"><path id="fxfil"/></svg><div class="fxzo"><button data-a="fxzoom:-1" aria-label="${L`Réduire`}">−</button><span id="fxpc">${Math.round(z * 100)} %</span><button data-a="fxzoom:1" aria-label="${L`Agrandir`}">+</button><button data-a="fxtout">${L`Tout voir`}</button></div>${choix()}</div>${panneau() || (c ? `<aside class="fxr agacc">${c}</aside>` : '')}</div>`;
    if (voir) { voir = false; requestAnimationFrame(tout); }
    return { etat: v ? `<span class="agpast" data-e="${v.lan.e === 'attend' ? 'attend' : 'cours'}">${v.lan.e === 'attend' ? L`Attend votre accord` : L`Travaille`}</span>` : auto ? `<span class="agpast" data-e="${t.on ? 'ok' : ''}">${t.on ? L`En marche` : L`En pause`}</span>` : '',
      droite: `<button class="mini" data-a="fxannule"${hist.length ? '' : ' disabled'}>${L`Annuler`}</button><button class="mini" data-a="fxrange">${L`Ranger`}</button><button class="mini" data-a="fxdis"${pense ? ' disabled' : ''}>${pense ? L`Bob modifie le flux…` : L`Modifier en le disant`}</button>${v ? `<button class="mini" data-a="agstop:${v.id}">${L`Arrêter`}</button>` : `<button class="mini" data-a="tachelance:${t.id}">${L`Lancer`}</button>`}${auto ? `<button class="mini" data-a="fxmarche">${t.on ? L`Pause` : L`Mettre en marche`}</button>` : ''}<button class="mini fort" data-a="fxmenu">${L`Ajouter`}</button>`, corps };
  }

  // ---------- Les gestes ----------
  const pos = e => { const r = $('#fxto').getBoundingClientRect(); return [(e.clientX - r.left - px) / z, (e.clientY - r.top - py) / z]; };
  document.addEventListener('pointerdown', e => {
    const c = e.target.closest?.('#fxto'); if (!c || e.button || e.target.closest('button,.fxzo,.fxme')) return; if (menu) { menu = null; $('#fxme')?.remove(); }
    const tire = e.target.closest('[data-fxtire]'), b = e.target.closest('[data-fxb]'), l = e.target.closest('[data-fxl]'), x = b && F.bloc(D(), +b.dataset.fxb); g = { x: e.clientX, y: e.clientY, px, py, b: x, t: tire && +tire.dataset.fxtire, l: l && +l.dataset.fxl, av: JSON.stringify({ fx: D(), n: ici().n }), ...x ? { ox: x.x, oy: x.y } : {} };
  });
  document.addEventListener('pointermove', e => {
    if (!g) { const l = e.target.closest?.('[data-fxl]')?.dataset.fxl ?? e.target.closest?.('[data-fxplus]')?.dataset.fxplus; if (e.target.closest?.('#fxto')) for (const x of document.querySelectorAll('.fxplus')) x.classList.toggle('vu', x.dataset.fxplus === l); return; }
    if (!$('#fxto')) { g = null; return; } const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.m && Math.hypot(dx, dy) < 5) return; g.m = 1; e.preventDefault();
    if (g.t) { const a = F.bloc(D(), g.t), r = $('#fxto').getBoundingClientRect(); $('#fxfil').setAttribute('d', `M${(a.x * U + W) * z + px} ${(a.y * U + H / 2) * z + py}L${e.clientX - r.left} ${e.clientY - r.top}`); }
    else if (g.b) { const x = g.ox + Math.round(dx / z / U), y = g.oy + Math.round(dy / z / U); if (x !== g.b.x || y !== g.b.y) { g.b.x = x; g.b.y = y; redessine(); } } else { px = g.px + dx; py = g.py + dy; pose(); }
  });
  const fini = e => {
    if (!g) return; const q = g; g = null; $('#fxfil')?.setAttribute('d', ''); if (!ici() || !$('#fxto')) return;
    if (q.t && q.m) { const [x, y] = pos(e), b = D().b.find(b => x > b.x * U - 20 && x < b.x * U + W + 20 && y > b.y * U - 20 && y < b.y * U + H + 20); if (b && b.id !== q.t) { const l = F.lier(D(), q.t, b.id); if (l) { hist.push(q.av); selL = D().l.indexOf(l); sel = 0; } } return fait(); }
    if (q.b && q.m) { F.placer(D(), q.b); hist.push(q.av); return fait(); }
    if (!q.m) { sel = q.b ? q.b.id : 0; selL = !q.b && q.l != null ? q.l : -1; draw(1); }
  };
  document.addEventListener('pointerup', fini); document.addEventListener('pointercancel', () => { if (g?.b && g.m && ici()) { g.b.x = g.ox; g.b.y = g.oy; redessine(); } g = null; });
  document.addEventListener('wheel', e => { if (!e.target.closest?.('#fxto') || e.target.closest('.fxme')) return; e.preventDefault(); if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY / 300), e); else { px -= e.deltaX; py -= e.deltaY; pose(); } }, { passive: false });
  document.addEventListener('keydown', e => {
    if (S().v !== 'agents' || !$('#fxto') || o.D.open || e.target.closest?.('input,textarea,select')) return; const b = e.target.closest?.('[data-fxb]'), P = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && hist.length) { e.preventDefault(); e.stopPropagation(); return actions.fxannule(); }
    if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return actions.fxchoisir(b.dataset.fxb); } if (b && P) { e.preventDefault(); return change(d => { const x = F.bloc(d, +b.dataset.fxb); x.x += P[0]; x.y += P[1]; }); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && (sel && F.bloc(D(), sel)?.k !== 'dep' || selL >= 0)) { e.preventDefault(); actions.fxretire(); } if (e.key === 'Escape' && (sel || selL >= 0 || menu)) { e.stopPropagation(); actions.fxferme(); }
  }, true);
  // Ce qui s'écrit dans les réglages : retenu lettre après lettre, et le schéma suit. Un seul « Annuler » par champ.
  const ecrit = e => {
    const c = e.target, k = c.dataset?.fx, l = c.dataset?.fxl0; if (!k && !l || S().v !== 'agents' || !ici()) return; const t = ici(), b = F.bloc(D(), sel), v = c.type === 'checkbox' ? c.checked : c.value, cle = [sel, selL, k || l].join(); if (champ0 !== cle) { garder(); champ0 = cle; const a = document.querySelector('[data-a=fxannule]'); if (a) a.disabled = false; }
    if (l) { const x = D().l[selL]; if (!x) return; if (l === 'n') x.n = +v; else if (v.trim()) x.t = v.trim(); else delete x.t; }
    else if (b?.k === 'dep') {
      if (k === 'nom') { if (v.trim()) t.n = v.trim(); } else if (k === 'q') depart(t, { q: v }); else if (k === 'p') { const s = c.selectedOptions[0]; if (!v) { delete t.p; delete t.cw; for (const x of D().b) delete x.e; } else if (v.startsWith('gh:')) { t.p = { d: s.dataset.n, b: v.slice(3) }; delete t.cw; } else t.p = { id: v, d: s.dataset.n }; } else if (k === 'cw') v ? t.cw = 1 : delete t.cw; else if (k === 'h') { if (/^\d\d:\d\d$/.test(v)) depart(t, { h: v }); } else if (e.type === 'change') depart(t, { [k]: k === 'j' ? +v : k === 'x' ? Math.min(168, Math.max(1, Math.round(+v) || 6)) : v });
    } else if (b) { if (k === 'e') v ? b.e = 1 : delete b.e; else if (k === 'mn') b.mn = +v; else if ((k === 'ia' || k === 'app') && !v) delete b[k]; else b[k] = v; if (k === 'app' && v && (!b.n || cx.liste().some(s => s.n === b.n))) b.n = nomApp(v); }
    o.save(); if (e.type === 'change') { champ0 = null; draw(1); } else redessine();
  };
  document.addEventListener('input', ecrit); document.addEventListener('change', ecrit);
  let taille = ''; setInterval(() => { const c = $('#fxto'), w = c ? c.clientWidth + 'x' + c.clientHeight : ''; if (w && taille && w !== taille && !g) sel || selL >= 0 ? suivre() : tout(); taille = w; }, 250);   // le panneau s'ouvre ou la fenêtre change : tout reste visible

  /** Le départ change : ce qui est arrivé avant ne compte pas. */
  function depart(t, x) { Object.assign(t, x); t.h ||= '09:00'; delete t.fm; delete t.mv; delete t.file; if (t.q === 'mail') { t.mb ||= 'gmail'; t.ml = Date.now(); o.lans.bientotMail(); } else delete t.ml; surveiller(t, true); if (t.q === 'main') { delete t.on; delete t.pr; } else t.pr = prochain(t); if (t.q === 'pr') o.lans.bientotPr(); }
  // ---------- Les exemples, et « Modifier en le disant » ----------
  const EX = () => [
    { n: L`Demandes des clients`, d: L`Un mail arrive, un agent prépare la réponse, vous validez, elle part.`, q: 'mail', mb: 'gmail', b: [{ id: 1, k: 'dep' }, { id: 2, k: 'ag', c: 0, n: L`Tri`, s: L`Lis ce mail et dis ce que la personne demande : un problème à régler ou une simple question. Résume sa demande.` }, { id: 3, k: 'ag', c: 1, n: L`Correcteur`, s: L`Cherche la cause du problème décrit, et prépare une réponse claire avec la solution. Donne seulement le texte de la réponse, avec son objet.` }, { id: 4, k: 'ag', c: 2, n: L`Vérificateur`, s: L`Contrôle cette réponse : juste, polie, complète. Si elle convient, redonne-la mot pour mot, sans rien ajouter.` }, { id: 5, k: 'ag', c: 3, n: L`Réponses`, s: L`Réponds à la question de façon courte et polie. Donne seulement le texte de la réponse, avec son objet.` }, { id: 6, k: 'acc', n: L`Votre accord`, s: '' }, { id: 7, k: 'app', app: 'gmail', n: L`Répond au client`, s: L`Envoie cette réponse à la personne qui a écrit le mail.` }], l: [[1, 2], [2, 3, L`Un problème`], [2, 5, L`Une question`], [3, 4], [4, 6], [5, 6], [6, 7], [4, 3, L`Raté`], [7, 1]] },
    { n: L`Relire les pull requests`, d: L`Une pull request s’ouvre, un agent la relit, un autre contrôle sa relecture.`, q: 'pr', b: [{ id: 1, k: 'dep' }, { id: 2, k: 'ag', c: 0, n: L`Relecteur`, s: L`Relis cette pull request : erreurs, oublis, risques. Donne les points importants, avec le fichier et la ligne.` }, { id: 3, k: 'ag', c: 2, n: L`Vérificateur`, s: L`Vérifie chaque point de cette relecture dans le code. Garde seulement ceux qui sont vrais, et dis pourquoi.` }], l: [[1, 2], [2, 3], [3, 1]] },
    { n: L`Veille du matin`, d: L`Chaque matin, un agent cherche, un autre résume.`, q: 'semaine', b: [{ id: 1, k: 'dep' }, { id: 2, k: 'ag', c: 3, n: L`Recherche`, s: L`Cherche les nouvelles importantes de ces dernières 24 heures sur mon métier, avec leurs sources.` }, { id: 3, k: 'ag', c: 4, n: L`Résumé`, s: L`Résume ces nouvelles en cinq points courts, avec le lien de chacune.` }], l: [[1, 2], [2, 3], [3, 1]] },
    { n: L`Nouveau flux`, d: L`Un départ et un agent, à compléter.`, vide: 1, q: 'main', b: [{ id: 1, k: 'dep' }, { id: 2, k: 'ag', n: L`Nouvel agent`, s: '' }], l: [[1, 2]] }];
  const creer = e => { const a = regl(), l = a.taches ||= []; let id = Date.now(); while (l.some(x => x.id === id)) id++; const t = { id, n: e.n, q: e.q, h: '09:00', j: 1, x: 6, v: 1, rg: { ...DEPART }, fx: F.ranger(F.propre({ b: e.b, l: e.l.map(([a, b, t]) => ({ a, b, t })) })) }; if (e.mb) t.mb = cx.relie('gmail') || !cx.relie('outlook') ? e.mb : 'outlook'; if (t.mb === 'outlook') for (const b of t.fx.b) if (b.app === 'gmail') b.app = 'outlook'; depart(t, {}); l.push(t); o.save(); return t; };   // il part en pause : la personne le met en marche
  /** L'IA rend un schéma entier ; la personne le voit, et « Annuler » remet l'ancien. */
  function modifier(t, texte) {
    if (o.besoin() || pense) return; const connues = cx.liste().filter(s => s.id !== 'github').map(s => ({ id: s.id, n: s.n, on: cx.relie(s.id) })), x = o.iaDe(0), trop = E.plein(x); if (trop) return toast(trop);
    const k = { id: o.nid(), who: S().cur, a: 'code', t: t.n, prepa: 1, mo: o.me().model, aps: [], ms: [{ me: 1, es: 1, t: `${texte}\n\n[Working Bob: change this flow as the person asks above, and answer with the whole new flow as one \`\`\`json block: {"nom":…,"depart":…,"b":[…],"l":[…]}. Keep the ids of what stays. ${F.CONSIGNE}]\n\n${F.enJson(t, connues.slice(0, 90))}` }] };
    pense = k; k.essai = (r, fin) => { if (!fin) return; pense = null; const y = !r.e && !r.stop && F.lireFlux(r.t, connues.map(a => a.id)); if (!flux(t.id)) return; if (!y) { if (!r.stop) toast(r.e ? r.t : L`Bob n’a pas su faire ce changement. Dites-le autrement.`); return draw(1); }
      hist.push(JSON.stringify({ fx: t.fx, n: t.n })); const vieux = new Map(t.fx.b.map(b => [b.id + b.k, b])); for (const b of y.fx.b) { const a = vieux.get(b.id + b.k); if (a?.ia && !b.ia) b.ia = a.ia; if (!t.p) delete b.e; } t.fx = y.fx; if (y.n) t.n = y.n; if (Object.keys(y.dep).some(q => y.dep[q] !== t[q])) depart(t, y.dep); sel = 0; selL = -1; voir = true; o.save(); draw(1); toast(L`Flux modifié`, () => actions.fxannule()); };
    o.reponse(k); if (!E.occupe(k.id)) pense = null; draw(1);
  }

  const actions = {
    fluxneuf() { dlg(`<h1 id="dt">${L`Nouveau flux`}</h1><p class="soft">${L`Plusieurs agents qui se passent le travail, dans l’ordre que vous dessinez.`}</p><div class="agex fxex">${EX().map((e, i) => `<button data-a="fluxcree:${i}"><b>${esc(e.vide ? L`Partir de rien` : e.n)}</b><small>${esc(e.d)}</small></button>`).join('')}</div><label><b>${L`Ou décrivez-le, Bob le dessine`}</b><textarea id="fxdit" rows="3" maxlength="4000" placeholder="${L`Quand un client écrit, range sa demande dans Notion et prépare une réponse…`}"></textarea></label>${btn('fluxdecrit', L`Dessiner`)}${fermerBtn()}`); },
    fluxcree(i) { const t = creer(EX()[+i] || EX()[3]); shut(); o.X.agpage(t.id, 'reg'); },
    fluxdecrit() { const d = $('#fxdit').value.trim(); if (!d) return $('#fxdit').focus(); if (o.besoin()) return; const t = creer(EX()[3]); shut(); o.X.agpage(t.id, 'reg'); modifier(t, d); },
    fxmanque(id) { o.X.agpage(id, 'reg'); toast(L`Il reste un point à compléter avant de lancer ce flux.`); },
    fxannule() { const x = hist.pop(), t = ici(); if (!x || !t) return; const y = JSON.parse(x); t.fx = y.fx; t.n = y.n; sel = 0; selL = -1; champ0 = null; fait(); },
    fxrange() { change(d => F.ranger(d)); requestAnimationFrame(tout); }, fxtout() { tout(); }, fxzoom(s) { zoom(+s > 0 ? 1.2 : 1 / 1.2); }, fxferme() { sel = 0; selL = -1; menu = null; draw(1); }, fxchoisir(i) { sel = +i; selL = -1; draw(1); },
    fxmarche() { const t = ici(); if (t.on) { delete t.on; delete t.fm; delete t.file; } else { if (F.manques(t, liees()).length) return toast(L`Il reste un point à compléter avant de mettre ce flux en marche.`); depart(t, {}); t.on = 1; } fait(); },
    fxsup() { const a = regl(), t = ici(), k = a.taches.indexOf(t); a.taches = a.taches.filter(x => x !== t); if (!a.taches.length) delete a.taches; o.X.agents(); toast(L`Flux supprimé : ${t.n}`, () => { (a.taches ||= []).splice(k, 0, t); draw(1); }); },
    fxretire() { change(d => { if (selL >= 0) d.l.splice(selL, 1); else if (F.bloc(d, sel)?.k !== 'dep') F.retirer(d, sel); }); sel = 0; selL = -1; draw(1); },
    fxcoul(i) { change(d => { F.bloc(d, sel).c = +i; }); }, fxapp(a) { change(d => { const b = F.bloc(d, sel), l = b.aps || []; b.aps = l.includes(a) ? l.filter(x => x !== a) : [...l, a]; if (!b.aps.length) delete b.aps; }); },
    fxmenu() { const r = $('#fxto').getBoundingClientRect(); menu = menu ? null : { x: r.width - 236, y: 10, l: -1 }; draw(1); },
    fxajoute(k) {
      const m = menu, N = { ag: { k: 'ag', n: L`Nouvel agent` }, ver: { k: 'ag', c: 2, n: L`Vérificateur`, s: L`Contrôle ce résultat. S’il convient, redonne-le mot pour mot ; sinon, dis ce qui ne va pas.` }, acc: { k: 'acc', n: L`Votre accord` }, att: { k: 'att', n: L`Attendre`, mn: 60 } }[k] || { k: 'app', ...k.startsWith('app-') ? { app: k.slice(4), n: nomApp(k.slice(4)) } : { n: '' } }; menu = null; if (!m || D().b.length >= F.MAX_B) return draw(1);
      change(d => {
        const b = { id: Math.max(...d.b.map(x => x.id)) + 1, x: 0, y: 0, s: '', ...N }; if (b.k === 'ag') b.c ??= b.id % F.COULEURS.length; const l = d.l[m.l];
        if (l) { const a = F.bloc(d, l.a), c = F.bloc(d, l.b), pas0 = F.PLEIN.w + 6; [b.x, b.y] = m.ou; if (!l.k && c.x > a.x && c.x - a.x < 2 * pas0) { const pas = a.x + 2 * pas0 - c.x, x = c.x; for (const q of d.b) if (q.x >= x) q.x += pas; b.x = a.x + pas0; b.y = Math.abs(a.y - c.y) > 2 ? c.y : a.y; } d.b.push(b); F.placer(d, b); d.l.splice(m.l, 1); F.lier(d, l.a, b.id, { t: l.t, k: l.k, n: l.n }); F.lier(d, b.id, l.b, { k: l.k, n: l.n }); }
        else { const r = $('#fxto').getBoundingClientRect(); b.x = Math.round(((r.width / 2 - px) / z - W / 2) / U); b.y = Math.round(((r.height / 2 - py) / z - H / 2) / U); d.b.push(b); F.placer(d, b); }
        sel = b.id; selL = -1;
      }); requestAnimationFrame(suivre);
    },
    fxdis() { const t = ici(); dlg(`<h1 id="dt">${L`Modifier « ${esc(t.n)} »`}</h1><label><b>${L`Que faut-il changer ?`}</b><textarea id="fxdit" rows="4" maxlength="4000" placeholder="${L`Ajoute une vérification de l’orthographe avant mon accord…`}"></textarea></label>${btn('fxdisok', L`Modifier`)}${fermerBtn()}`); },
    fxdisok() { const d = $('#fxdit').value.trim(); if (!d) return $('#fxdit').focus(); shut(); modifier(ici(), d); },
  };
  document.addEventListener('click', e => { const p = e.target.closest?.('[data-fxplus]'); if (p) { const c = $('#fxto').getBoundingClientRect(), r = p.getBoundingClientRect(), i = +p.dataset.fxplus, [x, y] = R[i].plus; menu = { x: Math.max(8, Math.min(r.right - c.left + 6, c.width - 236)), y: Math.max(8, Math.min(r.top - c.top, c.height - 400)), l: i, ou: [Math.round((x - W / 2) / U), Math.round((y - H / 2) / U)] }; draw(1); } else if (menu && !e.target.closest?.('.fxme,[data-a=fxmenu]')) { menu = null; draw(1); } });
  return { vue, actions };
}
