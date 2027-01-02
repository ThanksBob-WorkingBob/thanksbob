// Les clés que la personne voit : celles d'un dépôt dans « Environnement », la page « Clés » des paramètres, la carte d'une IA qui en demande une, celles trouvées dans un fichier .env, et celle collée par erreur dans un message.
// La page n'a jamais une clé déjà enregistrée : elle ne reçoit que des noms, des adresses et des dates (bureau/coffre-pont.js). Une clé tapée ici part droit à l'ordinateur et ne s'écrit nulle part ailleurs.
// Ce sont des actions de boutons (data-a), réunies dans X par app.js.
import { L, REGION } from './langue.js';
import { PONT, pont } from './dossier.js';
import { CONNUS, parNom, parService, trouver } from './cles-connues.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import * as coffre from './coffre.js';

const IA = { anthropic: 'claude', openai: 'openai', gemini: 'gemini', google: 'gemini', mistral: 'mistral', grok: 'grok', xai: 'grok', deepseek: 'deepseek', groq: 'groq', openrouter: 'openrouter', hf: 'hf' }, APP = { github: 'github', linear: 'linear', notion: 'notion', gmail: 'google', gagenda: 'google', gdrive: 'google', outlook: 'microsoft', oagenda: 'microsoft', microsoft: 'microsoft', paypal: 'paypal', clickup: 'clickup', wix: 'wix' }, CLES = ['elevenlabs', 'stripe', 'postgresql', 'gitlab', 'resend', 'replicate', 'cloudflare', 'vercel', 'npm'];
/** Le logo d'un service sur un carré blanc, ou sa première lettre. */
export const logoCle = (i, n) => { const f = CLES.includes(i) ? 'cles/' + i : IA[i] ? 'ia/' + IA[i] : APP[i] ? 'apps/' + APP[i] : ''; return `<span class="cll${f ? '' : ' ltrc'}" aria-hidden="true">${f ? `<img src="img/${f}.svg" alt="">` : esc((n || '?').trim()[0]?.toUpperCase() || '?')}</span>`; };
const verrou = () => `<svg class="clver" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>`;
const quand = t => { const j = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(t).setHours(12, 0, 0, 0)) / 864e5); return j <= 0 ? L`Aujourd’hui` : j === 1 ? L`Hier` : j < 30 ? L`Il y a ${j} jours` : new Date(t).toLocaleDateString(REGION, { day: 'numeric', month: 'long', year: 'numeric' }); };

export const clesWb = (o, E) => {
  const { $, btn, D, dlg, draw, fermerBtn, shut, toast, X } = o;
  const tete = (t, a = 'shut') => `<div class="tete-f"><button class="sq0" data-a="${a}" aria-label="${a === 'shut' ? L`Fermer` : L`Retour`}">${ic(a === 'shut' ? 'x' : 'back')}</button><h1 id="dt">${t}</h1></div>`;
  const dire = e => { console.error(e.message); toast(e.dit || L`La clé n’a pas pu être gardée. Réessayez.`, 'alerte'); };
  const ditCourte = () => L`Cet ordinateur n’a pas de coffre sûr : la clé est gardée jusqu’à la fermeture de Working Bob.`;
  /** Où sont les clés de ce qu'on regarde : le dépôt de la discussion, sinon la discussion elle-même. */
  const ouIci = () => { const c = o.conv(), g = c?.gh || (c ? null : o.atl().lieuIci?.()); return g ? g.local ? { id: g.local } : g.d ? { d: g.d } : null : c ? { fil: String(c.id) } : null; };

  // ---------- « Environnement » ----------
  let ici = null, l = [], deplie = '', retour = '';   // le lieu montré, ses clés, celle dont le menu est ouvert, et la feuille d'où l'on vient
  const ligne = (x, i) => `<div class="clr">${logoCle(x.i, x.n)}<span><b>${esc(x.n)}</b>${x.n !== x.v ? ` <code>${esc(x.v)}</code>` : ''}<small${x.prog ? ' class="clprog"' : ''}>${x.prog ? L`Donnée au programme, avec votre accord` : L`Ne part que vers ${esc(x.h.join(', '))}`}${x.g === 'partout' ? ' · ' + L`Partout` : ''}</small></span><button class="sq0" data-a="clemenu:${i}" aria-expanded="${deplie === x.place}" aria-label="${L`Options de ${esc(x.n)}`}">${ic('points')}</button></div>${deplie === x.place ? `<div class="clact"><button class="mini" data-a="cleremplace:${i}">${L`Remplacer`}</button><button class="mini rouge" data-a="clesuppr:${i}">${L`Supprimer`}</button></div>` : ''}`;
  const serveur = () => { const a = o.atl().regl(); return ici?.id && a.nuith ? a.nuith : ''; };
  const inter = (m, t, on, s) => `<button class="clmach" role="switch" aria-checked="${on}" data-a="clemachine:${m}"><span>${t}<small>${s}</small></span><i class="sw"></i></button>`;
  const section = d => {
    l = d.l; const http = d.l.map((x, i) => [x, i]).filter(([x]) => !x.prog), prog = d.l.map((x, i) => [x, i]).filter(([x]) => x.prog), s = serveur();
    return `<div class="clt"><h2>${ici.fil ? L`Clés de cette discussion` : L`Clés du dépôt ${esc(d.nom)}`}</h2><button class="mini fort" data-a="cleneuve">${L`Ajouter`}</button></div>`
      // Le cadenas vert ne couvre que les clés que l'ordinateur garde pour lui : pas celles qu'un programme reçoit.
      + (!d.sur ? `<div class="clnon" role="note"><span>${ditCourte()}</span></div>` : http.length || !prog.length ? `<div class="clsur" role="note">${verrou()}<span><b>${L`Chiffrées sur cet ordinateur`}</b><small>${L`L’IA ne lit pas vos clés et n’a pas le droit de les lire.`}</small></span></div>` : '')
      + http.map(([x, i]) => ligne(x, i)).join('') + (prog.length ? `<h3 class="clg">${L`Données à un programme`}</h3>${prog.map(([x, i]) => ligne(x, i)).join('')}<p class="soft">${L`Un programme que vous acceptez reçoit la vraie clé : il peut la lire, la garder ou l’envoyer.`}</p>` : '')
      + `<p class="soft">${ici.fil ? L`Cette discussion n’a pas de dépôt : ses clés ne servent qu’ici.` : L`Toutes les discussions et tous les worktrees de ce dépôt s’en servent. Rien d’autre à régler.`}</p>`
      + (ici.fil ? '' : `<div class="clmachs">${inter('ici', L`Cet ordinateur`, d.ici, d.ici ? L`Allumé au départ` : L`Éteint : Bob ne se sert d’aucune clé ici`)}${s ? inter('nuit', L`Mon serveur`, !!d.machines?.[s], d.machines?.[s] ? L`Reçoit les clés données à un programme` : L`Éteint : aucune clé n’y part sans vous`) : ''}</div>`);
  };
  const remplir = async () => { const z = $('#clenv'); if (!z || !ici) return; try { const d = await pont('clesdepot', ici); if (z.isConnected) z.innerHTML = section(d); } catch (e) { console.error(e.message); if (z.isConnected) z.remove(); } };
  const revenir = () => { if (retour === 'rg') { shut(); charger(); } else if (retour === 'env') X.environ(); else shut(); };

  // ---------- La page « Clés » des paramètres ----------
  let tout = null, lisait = false;
  const charger = async () => { if (lisait) return; lisait = true; try { const d = await pont('clestout'), av = JSON.stringify(tout); tout = d; if (JSON.stringify(d) !== av) draw(1); } catch (e) { console.error(e.message); } finally { lisait = false; } };
  /** Où une clé se change, quand ce n'est pas ici : là où elle a été donnée. [où elle sert, remplacer, supprimer] */
  const gerer = x => ({ ia: () => [L`IA et voix`, x.b === 'elevenlabs' ? 'vbcle:elevenlabs' : 'procle:' + x.b, 'pronon:' + x.b], mis: () => [L`IA et voix`, 'mistral', 'misnon'], srv: () => [L`Votre serveur d’IA`, 'srv', 'srvnon'],
    acces: () => x.b.startsWith('forge-') ? [L`Pull requests et tickets`, 'forge:' + x.b.slice(6), 'forgeoter:' + x.b.slice(6)] : [L`Applications`, 'app:' + (x.i || x.b), ''], mcp: () => [L`Serveur MCP`, 'rg:mcp', ''], cli: () => [L`Outil de votre abonnement`, 'rg:code', ''],
    partout: () => [L`Partout`, 'cleremplace:' + x.place, 'clesuppr:' + x.place], depot: () => [L`Dépôt ${esc(x.d)}`, 'cleremplace:' + x.place, 'clesuppr:' + x.place], fil: () => [L`Une discussion`, 'cleremplace:' + x.place, 'clesuppr:' + x.place] })[x.g]?.() || ['', '', ''];
  const page = k => {
    charger(); if (!tout) return k.titre(L`Clés`) + `<p class="soft" role="status">${L`Un instant…`}</p>`;
    const m = tout.l.filter(x => !(x.g === 'acces' && x.place.endsWith('/suite')) && !(['ia', 'acces', 'mis'].includes(x.g) && x.a !== String(E.S.cur))).sort((a, b) => b.le - a.le), http = m.filter(x => !x.prog), prog = m.filter(x => x.prog);
    const un = x => { const [ou, rem, sup] = gerer(x); return `<div class="clr">${logoCle(x.i || x.b, x.n)}<span><b>${esc(x.n)}</b>${x.n !== x.v && /^(partout|depot|fil|mcp|cli)$/.test(x.g) ? ` <code>${esc(x.v)}</code>` : ''}<small${x.prog ? ' class="clprog"' : ''}>${x.prog ? L`Donnée au programme` : esc(x.h.join(', '))} · ${ou}</small></span><time>${quand(x.le)}</time>${rem ? `<button class="mini" data-a="${esc(rem)}">${sup ? L`Remplacer` : L`Gérer`}</button>` : ''}${sup ? `<button class="mini rouge" data-a="${esc(sup)}">${L`Supprimer`}</button>` : ''}</div>`; };
    return k.titre(L`Clés`) + `<div class="clpg"><div class="clt"><h2>${L`Clés`}</h2><button class="mini fort" data-a="cleneuve:rg">${L`Ajouter`}</button></div>`
      + (!tout.sur ? `<div class="clnon" role="note"><span>${ditCourte()} ${L`Les clés enregistrées avant restent comme elles étaient, sans être chiffrées.`}</span></div>` : prog.length && !http.length ? '' : `<div class="clsur" role="note">${verrou()}<span><b>${L`Chiffrées sur cet ordinateur`}</b><small>${L`L’IA ne lit pas vos clés et n’a pas le droit de les lire.`}</small></span></div>`)
      + (m.length ? http.map(un).join('') : `<p class="soft">${L`Aucune clé pour l’instant.`}</p>`) + (prog.length ? `<h2 class="clg">${L`Données à un programme`}</h2>${prog.map(un).join('')}<p class="soft">${L`Un programme que vous acceptez reçoit la vraie clé : il peut la lire, la garder ou l’envoyer.`}</p>` : '')
      + `<p class="soft">${L`Une clé enregistrée ne se relit pas, même par vous. Elle se remplace ou se supprime.`}</p></div>`;
  };

  // ---------- Ajouter, remplacer ----------
  const trouvee = a => String(a).includes('/') ? tout?.l.find(x => x.place === a) : l[+a];
  const neuve = (e = '', v = {}) => dlg(tete(L`Ajouter une clé`, retour ? 'cleretour' : 'shut') + `<label><b>${L`Service ou nom de la variable`}</b><input type="text" id="cln" list="clserv" autocomplete="off" spellcheck="false" maxlength="80" value="${esc(v.n || '')}" placeholder="ElevenLabs"></label><datalist id="clserv">${CONNUS.filter(s => s.n).map(s => `<option value="${esc(s.n)}">`).join('')}</datalist>
    <label><b>${L`Votre clé`}</b><input type="password" id="clv" autocomplete="off"></label><label><b>${L`La seule adresse où elle part`}</b><input type="text" id="cla" autocomplete="off" spellcheck="false" maxlength="200" value="${esc(v.a || '')}" placeholder="api.elevenlabs.io"></label><p class="soft">${L`Laissez l’adresse vide si c’est un programme qui a besoin de la clé, comme un mot de passe de base de données. Il la recevra avec votre accord.`}</p>
    ${ici ? `<label><b>${L`Où elle sert`}</b><select id="clo"><option value=""${v.p ? '' : ' selected'}>${ici.fil ? L`Dans cette discussion` : L`Dans ce dépôt`}</option><option value="1"${v.p ? ' selected' : ''}>${L`Partout`}</option></select></label>` : `<p class="soft">${L`Elle servira partout. Pour un seul dépôt, ajoutez-la depuis « Environnement ».`}</p>`}<p class="err" role="alert"${e ? '' : ' hidden'}>${esc(e)}</p>${btn('cleneuveok', L`Enregistrer`)}${fermerBtn()}`);
  // Le nom d'un service connu, ou la forme de la clé, remplit le reste.
  document.addEventListener('input', e => { const n = $('#cln'), a = $('#cla'), v = $('#clv'); if (!n || !a || !v || !D.open) return; if (e.target === a) a.dataset.main = '1'; let s = null; if (e.target === n) s = parService(n.value) || parNom(n.value); if (e.target === v) { s = trouver(v.value)[0]?.s; if (s?.n && !n.value) n.value = s.n; } if (s && !a.dataset.main) a.value = s.h.replace('https://', ''); });
  const variable = t => { const s = CONNUS.find(x => x.n && x.n.toLowerCase() === t.toLowerCase()); return s ? [s.v, s.n, s.i] : /^[A-Za-z_]\w*$/.test(t) && (t === t.toUpperCase() || t.includes('_')) ? [t.toUpperCase(), parNom(t)?.n || t.toUpperCase(), parNom(t)?.i || ''] : [(t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, '_$1') || 'CLE') + '_KEY', t, parService(t)?.i || '']; };

  // ---------- Les clés trouvées dans un fichier .env ----------
  let vus = null, vuesId = '', rangees = null;
  /** À l'ouverture d'un dépôt. Rien n'attend cette recherche. */
  const chercher = async id => { vuesId = id; vus = null; try { const x = await pont('clestrouvees', id); if (vuesId === id && x.length) { vus = { id, l: x }; draw(1); } } catch (e) { console.error(e.message); } };
  const carteEnv = id => vus?.id !== id ? '' : `<section class="clenv" role="region" aria-label="${L`Clés trouvées`}"><b>${vus.l.length > 1 ? L`${vus.l.length} clés trouvées dans ce dépôt` : L`Une clé trouvée dans ce dépôt`}</b><p>${vus.l.length > 1 ? L`L’application les a repérées seule, sans IA. Au coffre, elles seront chiffrées.` : L`L’application l’a repérée seule, sans IA. Au coffre, elle sera chiffrée.`}</p><div class="clpu">${vus.l.slice(0, 12).map(x => `<span>${esc(x.v)}</span>`).join('')}${vus.l.length > 12 ? `<span>+ ${vus.l.length - 12}</span>` : ''}</div><div class="accb"><button class="btn bleu" data-a="cletrouverange">${L`Mettre au coffre`}</button><button class="btn alt" data-a="cletrouvelaisse">${L`Laisser comme ça`}</button></div></section>`;

  // ---------- Une IA demande une clé ----------
  const file = []; let tape = '';
  const fini = n => { const i = file.findIndex(x => x.n === n); if (i < 0) return; const [x] = file.splice(i, 1); if (!i) { tape = ''; if (file[0]) file[0].vu = performance.now(); } x.fini(); draw(1); };
  const repondre = oui => { const x = file[0]; if (!x || performance.now() - x.vu < 400) return; const v = tape.trim(); if (oui && !v) return $('.cleq input')?.focus(); pont('clerep', x.n, oui ? v : '').catch(dire); fini(x.n); if (oui) tout = null; };
  const carte = () => { const x = file[0]; if (!x) return ''; const dit = x.hote ? L`Elle ne part que vers ${esc(x.hote)}.` : L`Elle est donnée au programme, avec votre accord à chaque fois.`;
    return `<section class="carteac cleq" role="dialog" aria-label="${L`${esc(x.service)} demande une clé`}"><div class="clqt">${logoCle(x.logo, x.service)}<div><b>${L`${esc(x.service)} demande une clé`}</b>${x.pourquoi ? `<span>${esc(x.pourquoi)}</span>` : ''}<span${x.hote ? '' : ' class="clprog"'}>${dit}</span></div></div>${x.connu ? '' : `<p class="clprog">${L`Working Bob ne connaît pas cette adresse. Vérifiez que c’est bien celle du service.`}</p>`}<input type="password" aria-label="${L`Votre clé`}" placeholder="${x.deja ? L`Votre nouvelle clé` : L`Votre clé`}" autocomplete="off" data-clev><p class="clv${x.hote ? '' : ' clprog'}">${verrou()}<span>${!x.sur ? L`Gardée jusqu’à la fermeture de Working Bob. L’IA ne la verra pas.` : x.hote ? L`Chiffrée sur cet ordinateur. L’IA ne la verra pas.` : L`Chiffrée sur cet ordinateur. Un programme que vous acceptez pourra la lire.`}</span></p><div class="accb"><button class="btn bleu" data-cle="oui">${L`Enregistrer`}</button><button class="btn alt" data-cle="non">${L`Pas maintenant`}</button>${x.ou ? `<a href="${esc(x.ou)}" target="_blank" rel="noopener">${L`Où la trouver ?`}</a>` : ''}</div></section><p class="soft clsous">${L`La clé n’entre jamais dans la discussion. Bob reprend dès qu’elle est enregistrée.`}</p>`; };
  // Seul un vrai geste compte, comme pour une carte d'accord (accord-carte.js).
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-cle]'); if (!b || !b.closest('.cleq')) return; e.preventDefault(); e.stopPropagation(); if (e.isTrusted) repondre(b.dataset.cle === 'oui'); }, true);
  document.addEventListener('input', e => { if (e.target.matches?.('[data-clev]')) { tape = e.target.value; e.stopPropagation(); } }, true);
  document.addEventListener('keydown', e => { if (e.target.matches?.('[data-clev]') && e.key === 'Enter' && e.isTrusted && !e.repeat) { e.preventDefault(); e.stopPropagation(); repondre(true); } }, true);

  // ---------- Une clé collée dans un message ----------
  let colle = null; const passe = new Set();
  const nomDe = x => x.s.n || L`une clé privée`;
  /** Avant l'envoi : rend vrai si le message contient une clé, et le dit. `suite` : l'envoi. */
  const retenir = (t, suite) => {
    const x = trouver(t).filter(x => !passe.has(x.v)); if (!x.length) return false; colle = { x, suite };
    const range = PONT && x.every(y => y.s.v);
    dlg(`<h1 id="dt">${x.length > 1 ? L`Ce message contient ${x.length} clés` : L`Ce message contient une clé`}</h1><p>${L`Reconnu : ${esc([...new Set(x.map(nomDe))].join(', '))}. Envoyée ainsi, elle part chez l’IA et reste dans la discussion.`}</p>${range ? `<p class="soft">${coffre.sur ? L`Au coffre, elle est chiffrée, et le message ne garde que son nom.` : ditCourte()}</p>${btn('clecollerange', L`Mettre au coffre`)}` : ''}${btn('clecolleote', L`La retirer du message`, range ? 'alt' : '')}${btn('clecolleenvoie', L`Envoyer quand même`, 'alt')}${fermerBtn()}`); return true;
  };
  const sans = f => { let t = E.brouillon; for (const y of colle.x) t = t.split(y.v).join(f(y)); E.brouillon = t; const z = $('#say'); if (z) { z.value = t; z.dispatchEvent(new Event('input', { bubbles: true })); } };

  return {
    page, carte, carteEnv, retenir, contient: t => t.length > 12 && trouver(t).length > 0, attend: () => file.length,
    /** La section des clés, dans la feuille « Environnement » : elle se remplit une fois la feuille ouverte. */
    env() { if (!PONT) return ''; ici = ouIci(); deplie = ''; if (!ici) return ''; retour = 'env'; setTimeout(remplir); return `<section id="clenv" class="cldep"></section>`; },
    /** Après chaque dessin : ce qui est tapé dans la carte n'est pas dans la page, il y revient ici. Et un dépôt qui s'ouvre est regardé une fois. */
    placer(id) {
      const z = document.querySelector('.cleq input'); if (z && z.value !== tape) z.value = tape; if (z && file[0] && !file[0].la) { file[0].la = 1; if (!D.open && !(document.activeElement?.matches('input,textarea') && document.activeElement.value)) z.focus(); }
      let b = document.querySelector('#clef'); const t = file.length && !document.querySelector('.ft .cleq') ? carte() : ''; if (!t) b?.remove(); else { if (!b) { b = document.createElement('div'); b.id = 'clef'; document.body.append(b); } if (b.dataset.n !== String(file[0].n)) { b.dataset.n = file[0].n; b.innerHTML = t; } }
      if (PONT && id && id !== vuesId) chercher(id);
    },
    async recu(d) { if (d.fin) return fini(d.fin); if (!await pont('clevu', d.n).catch(() => false)) return; file.push({ ...d, vu: performance.now(), fini() {} }); o.attendre(new Promise(ok => { file.at(-1).fini = ok; })); if (E.S.nrep) o.avertir(L`Bob attend une clé`); draw(1); },
    actions: {
      cleretour: revenir,
      cleneuve(de) { retour = de === 'rg' ? 'rg' : 'env'; if (de === 'rg') ici = null; neuve(); $('#cln').focus(); },
      async cleneuveok() {
        const t = $('#cln').value.trim(), v = $('#clv').value.trim(), a = $('#cla').value.trim(), p = !ici || $('#clo')?.value === '1'; if (!t) return $('#cln').focus(); if (!v) return $('#clv').focus(); const b = $('[data-a="cleneuveok"]'); if (b.disabled) return; b.disabled = true; const [nom, service, i] = variable(t);
        try { const r = await pont('clesajoute', ici, { nom, v, adresse: a, service, i, partout: p }); toast(r.court ? ditCourte() : L`Clé enregistrée`, r.court ? 'cadenas' : 'ok'); tout = null; revenir(); } catch (e) { console.error(e.message); neuve(e.dit, { n: t, a, p }); $('#clv').value = v; }
      },
      clemenu(i) { const x = l[+i]; deplie = deplie === x?.place ? '' : x?.place || ''; remplir(); },
      cleremplace(a) { const x = trouvee(a); if (!x) return; retour = String(a).includes('/') ? 'rg' : 'env'; colle = { place: x.place }; dlg(tete(L`Remplacer la clé ${esc(x.n)}`, 'cleretour') + `<p class="soft">${x.prog ? L`Donnée au programme, avec votre accord` : L`Ne part que vers ${esc(x.h.join(', '))}`}</p><label><b>${L`Votre nouvelle clé`}</b><input type="password" id="clv" autocomplete="off" data-seul="cleremplaceok"></label><p class="err" role="alert" hidden></p>${btn('cleremplaceok', L`Enregistrer`)}${fermerBtn()}`); $('#clv').focus(); },
      async cleremplaceok() { const v = $('#clv')?.value.trim(); if (!v) return $('#clv')?.focus(); try { const r = await pont('clesremplace', colle.place, v); toast(r.court ? ditCourte() : L`Clé remplacée`, r.court ? 'cadenas' : 'ok'); tout = null; revenir(); } catch (e) { const z = $('.err'); z.textContent = e.dit; z.hidden = false; } },
      clesuppr(a) { const x = trouvee(a); if (!x) return; retour = String(a).includes('/') ? 'rg' : 'env'; colle = { place: x.place }; dlg(`<h1 id="dt">${L`Supprimer la clé ${esc(x.n)} ?`}</h1><p>${L`Elle s’efface de cet ordinateur. Elle marche encore chez ${esc(x.n)} tant que vous ne la retirez pas là-bas.`}</p>${btn('clesupprok', L`Supprimer`)}${btn('cleretour', L`Annuler`, 'alt')}`); },
      async clesupprok() { try { await pont('clesretire', colle.place); tout = null; revenir(); toast(L`Clé supprimée`, 'ok'); } catch (e) { dire(e); } },
      async clemachine(m) {
        const s = serveur(), on = $(`[data-a="clemachine:${m}"]`)?.getAttribute('aria-checked') !== 'true'; if (m === 'nuit' && on) return dlg(`<h1 id="dt">${L`Envoyer des clés à votre serveur ?`}</h1><p>${L`Au prochain travail de nuit de ce dépôt, ${esc(s)} recevra les clés données à un programme, en vrai. L’IA et les programmes qui travaillent là-bas pourront les lire.`}</p><p class="soft">${L`Les clés qui ne partent que vers une adresse restent sur cet ordinateur.`}</p>${btn('clemachineok', L`Envoyer ces clés`)}${btn('cleretour', L`Annuler`, 'alt')}`);
        try { await pont('clesmachine', ici, m === 'nuit' ? s : 'ici', on); await remplir(); } catch (e) { dire(e); }
      },
      async clemachineok() { try { await pont('clesmachine', ici, serveur(), true); } catch (e) { dire(e); } X.environ(); },
      async cletrouvelaisse() { const x = vus; vus = null; draw(1); if (x) await pont('cleslaisse', x.id).catch(dire); },
      async cletrouverange() {
        const x = vus; if (!x) return; try { rangees = { id: x.id, ...await pont('clesrange', x.id, x.l.map(y => y.v)) }; } catch (e) { return dire(e); } vus = null; tout = null; draw(1);
        const n = rangees.faits.length, f = rangees.f.map(esc).join(', ');
        dlg(`<h1 id="dt">${n > 1 ? L`${n} clés sont au coffre` : L`La clé est au coffre`}</h1><p>${n > 1 ? L`Elles sont encore écrites dans ${f}, sans être chiffrées. Voulez-vous les effacer de ce fichier ?` : L`Elle est encore écrite dans ${f}, sans être chiffrée. Voulez-vous l’effacer de ce fichier ?`}</p><p class="soft">${L`Le nom y reste, sans la valeur. Une clé du coffre ne se relit pas : gardez-la ailleurs si vous en avez besoin. Un programme qui lit ce fichier tout seul ne trouvera plus la clé.`}</p>${rangees.suivis.length ? `<p class="soft">${L`Git suit ce fichier : ses anciennes versions contiennent encore les clés. Le plus sûr est de les changer chez le service.`}</p>` : ''}${rangees.autres.length ? `<p class="soft">${L`Une valeur différente dans un autre fichier reste où elle est : ${esc(rangees.autres.join(', '))}.`}</p>` : ''}${btn('cleeffaceenv', L`Effacer du fichier`)}${btn('cleresteenv', L`Laisser dans le fichier`, 'alt')}`);
      },
      async cleeffaceenv() { const x = rangees; rangees = null; shut(); if (!x) return; try { const n = await pont('cleseffacenv', x.id, x.faits); toast(n > 1 ? L`${n} clés effacées du fichier` : n ? L`Clé effacée du fichier` : L`Rien à effacer`); o.atl().rafraichir?.(); } catch (e) { toast(e.dit || L`Le fichier n’a pas changé.`, 'alerte'); } },
      cleresteenv() { rangees = null; shut(); },
      async clecollerange() {
        if (!colle?.x) return; const ou = ouIci(), faits = []; try { for (const y of colle.x) { const url = y.s.i === 'postgresql' || !y.s.h; let nom = y.s.v, n = 2; while (faits.includes(nom)) nom = y.s.v + '_' + n++; await pont('clesajoute', ou, { nom, v: y.v, adresse: url ? '' : y.s.h, service: y.s.n || nom, i: y.s.i, partout: !ou }); faits.push(nom); y.nom = nom; } } catch (e) { shut(); return dire(e); }
        const suite = colle.suite; sans(y => y.nom); colle = null; tout = null; shut(); toast(faits.length > 1 ? L`Clés enregistrées` : L`Clé enregistrée`, 'ok'); suite();
      },
      clecolleote() { if (!colle?.x) return; sans(() => ''); colle = null; shut(); $('#say')?.focus(); },
      clecolleenvoie() { if (!colle?.x) return; for (const y of colle.x) passe.add(y.v); const f = colle.suite; colle = null; shut(); f(); },
    },
  };
};
