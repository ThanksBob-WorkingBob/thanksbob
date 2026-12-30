// Choix de l'IA d'une discussion : fournisseurs à gauche, IA au milieu, niveau de réflexion à droite.
// Ce sont des actions de boutons (data-a). app.js les réunit dans X et leur passe `o`, ses fonctions, et `E`, ses variables qui changent.
import { L } from './langue.js';
import { BUREAU } from './config.js';
import { CATALOGUE, logoIa } from './modeles.js';
import * as pro from './pro.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import * as auto from './auto.js';

const NIVEAUX = () => [['low', L`Faible`], ['medium', L`Moyenne`], ['high', L`Élevée`], ['xhigh', L`Très élevée`], ['max', L`Maximale`]];
const mac = /Mac/.test(navigator.platform);

export const actionsModele = (o, E) => {
  const { enAuto, conv, btn, D, dlg, draw, kid, me, mod, mod_, pic, prets, shut, X } = o;
  let groupe = '', cherche = '', liste = [];
  const lieu = x => x.pro || x.de || (x.id.startsWith('mi-') ? 'mistral' : x.serveur ? 'ligne' : 'ici');
  const choisissables = () => prets().filter(x => !kid() || (me().allow || []).includes(x.id));
  /** Les favoris de la personne. Sans favori : l'IA actuelle, puis la meilleure de chaque fournisseur. */
  const favoris = () => {
    const l = choisissables(), f = (me().fav || []).map(id => l.find(x => x.id === id)).filter(Boolean); if (f.length) return f;
    const vus = new Set(), t = mod() ? [mod()] : []; if (t[0]) vus.add(lieu(t[0]));
    for (const f of Object.keys(pro.PRO)) { const c = l.filter(x => x.pro === f), moi = l.find(x => x.de === f); if (moi && !t.some(y => y.id === moi.id)) t.push(moi); if (c.length && !vus.has(f)) { vus.add(f); const m = pro.conseillee(c.map(x => ({ id: x.api }))), y = c.find(x => x.api === m.id); if (!t.some(z => z.id === y.id)) t.push(y); } }
    for (const x of l) if (!vus.has(lieu(x))) { vus.add(lieu(x)); if (!t.some(y => y.id === x.id)) t.push(x); }
    return t;
  };
  const rail = () => {
    const l = choisissables(), a = k => l.some(x => lieu(x) === k), logo = logoIa;
    const b = [['', ic('favori'), L`Favoris`], ['ici', ic('cube'), L`Sur cet appareil`], ...kid() ? [] : [['anthropic', logo('claude'), 'Claude'], ['openai', logo('openai'), 'GPT']], ...Object.entries(pro.PRO).filter(([k, p]) => p.url && a(k)).map(([k, p]) => [k, logo({ google: 'gemini', xai: 'grok' }[k] || k), p.f]), ...a('ligne') ? [['ligne', ic('globe'), L`En ligne`]] : []];
    return b.map(([k, i, t]) => `<button data-a="cigr:${k}" aria-pressed="${groupe === k}" aria-label="${t}" title="${t}">${i}</button>`).join('') + (kid() ? '' : `<button class="fin" data-a="ciplus" aria-label="${L`Ajouter une IA`}" title="${L`Ajouter une IA`}">${ic('plus')}</button>`);
  };
  const milieu = () => {
    const q = cherche.trim().toLowerCase(), l = choisissables(), f = me().fav || [];
    liste = q ? l.filter(x => (x.n + ' ' + x.e).toLowerCase().includes(q)) : groupe ? l.filter(x => lieu(x) === groupe) : favoris();
    if (!liste.length) {
      if (!q && pro.PRO[groupe]) return `<div class="civide"><p>${o.parOu(groupe)}</p>${btn('pro:' + groupe, L`Relier ${pro.PRO[groupe].n}`)}</div>`;
      return `<div class="civide"><p>${q ? L`Aucune IA ne porte ce nom.` : L`Aucune IA installée.`}</p>${q || kid() ? '' : btn('citout', L`Voir toutes les IA`)}</div>`;
    }
    const a = l.length > 1 && (q ? 'auto'.startsWith(q) : !groupe) ? `<div class="cil"><button data-a="ciok:auto" aria-pressed="${enAuto()}"><i class="pic" aria-hidden="true">${ic('auto')}</i><span><b>${L`Auto`}</b><small>${L`L’IA la moins chère qui suffit, à chaque demande`}</small></span>${BUREAU ? `<kbd>${mac ? '⌘' : 'Ctrl '}0</kbd>` : ''}</button></div>` : '';
    return a + liste.map((x, i) => `<div class="cil"><button data-a="ciok:${x.id}" aria-pressed="${!enAuto() && mod()?.id === x.id}">${pic(x)}<b>${esc(x.n)}${x.cli ? ` <small>${L`votre abonnement`}${x.mo ? '' : ' · ' + L`modèle choisi par l’outil` + (E.S.at?.['clivu' + x.cli] ? ' : ' + esc(pro.nomCli(x.cli, E.S.at['clivu' + x.cli])) : '')}</small>` : ''}</b>${BUREAU && i < 9 ? `<kbd>${mac ? '⌘' : 'Ctrl '}${i + 1}</kbd>` : ''}</button><button class="cif" data-a="cifav:${x.id}" aria-pressed="${f.includes(x.id)}" aria-label="${f.includes(x.id) ? L`Retirer ${esc(x.n)} des favoris` : L`Mettre ${esc(x.n)} en favori`}">${ic('favori')}</button></div>`).join('');
  };
  const droite = () => {
    if (enAuto()) return `<p><b>${L`Auto`}</b></p><ul class="ciau">${auto.NIVEAUX().map((t, n) => { const x = o.autoPrend(n); return `<li><small>${t}</small><span>${pic(x)}${esc(x.n)}</span></li>`; }).join('')}</ul><small>${L`Bob classe votre demande sur cet appareil, sans dépenser de token. Il compare ensuite les prix.`}</small>${kid() ? '' : `<button data-a="autoregle">${ic('gear')}${L`Choisir ces IA`}</button>`}`;
    const x = mod(), n = pro.effortsDe(x), a = pro.effort(me(), x);
    return `<p><b>${L`Réflexion`}</b><span>${x ? esc(x.n) : ''}</span></p>` + (n.length ? (x.cli ? `<button data-a="cinv:" aria-pressed="${!a}">${L`Celle de l’outil`}${a ? '' : ic('ok')}</button>` : '') + NIVEAUX().filter(([k]) => n.includes(k)).map(([k, t]) => `<button data-a="cinv:${k}" aria-pressed="${a === k}">${t}${a === k ? ic('ok') : ''}</button>`).join('') + (pro.ultra(x) || o.wb() ? '' : `<small>${L`Plus elle réfléchit, plus la réponse prend de temps et de tokens.`}</small>`) : `<small>${L`Cette IA n’a pas de réglage de réflexion.`}</small>`)
      + (pro.ultra(x) ? `<button class="ciul" data-a="ciultra" aria-pressed="${!!me().ultra}"><span><b>Ultracode</b><small>${L`Plusieurs Claude se partagent le travail. Pour les gros chantiers : votre limite part bien plus vite.`}</small></span>${me().ultra ? ic('ok') : ''}</button>` : '');
  };
  const pied = () => { const a = o.acces?.(); return a ? `<button data-a="atacces">${ic(a.direct ? 'droit' : 'cadenas')}${a.t}</button>` : ''; };
  const montre = () => { for (const [c, f] of [['.cir', rail], ['.cim', milieu], ['.cid', droite]]) D.querySelector(c).innerHTML = f(); };
  const ouvrir = () => {
    const b = [...document.querySelectorAll('#app [data-a="ia"]')].find(x => x.offsetWidth)?.getBoundingClientRect();
    dlg(`<h1 id="dt" class="sr">${L`Choisir votre IA`}</h1><div class="cir" role="group" aria-label="${L`Fournisseurs`}"></div><div class="cic"><label>${ic('loupe')}<input type="search" id="ciq" placeholder="${L`Rechercher une IA`}" aria-label="${L`Rechercher une IA`}" autocomplete="off" spellcheck="false" value="${esc(cherche)}"></label><div class="cim"></div></div><div class="cid" role="group" aria-label="${L`Réflexion`}"></div>${pied() ? `<div class="cip">${pied()}</div>` : ''}<button class="sq0 cix" data-a="shut" aria-label="${L`Fermer`}" title="${L`Fermer`}">${ic('x')}</button>`, 'cia');
    montre();
    if (b && innerWidth >= 900) { const h = D.offsetHeight, l = D.offsetWidth; D.style.left = Math.max(12, Math.min(b.right - l, innerWidth - l - 12)) + 'px'; D.style.top = Math.max(12, b.top - h - 8 >= 12 ? b.top - h - 8 : Math.min(b.bottom + 8, innerHeight - h - 12)) + 'px'; }
    if (innerWidth >= 900) D.querySelector('#ciq').focus();
  };
  D.addEventListener('input', e => { if (e.target.id === 'ciq') { cherche = e.target.value; D.querySelector('.cim').innerHTML = milieu(); } });
  D.addEventListener('keydown', e => {
    if (!D.classList.contains('cia')) return;
    if (BUREAU && (e.ctrlKey || e.metaKey) && /^\d$/.test(e.key)) { const x = e.key === '0' ? { id: 'auto' } : liste[e.key - 1]; if (x) { e.preventDefault(); X.ciok(x.id); } return; }
    if (e.key === 'Enter' && e.target.id === 'ciq') { e.preventDefault(); const b = D.querySelector('.cil>button'); if (b) b.click(); return; }
    if (!/^Arrow(Up|Down)$/.test(e.key)) return;
    const l = [D.querySelector('#ciq'), ...D.querySelectorAll('.cil>button:first-child')], i = l.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); l[Math.max(0, Math.min(l.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
  });
  return {
    ia() { if (E.busy) return; groupe = cherche = ''; ouvrir(); },
    cigr(k) { groupe = k; cherche = ''; D.querySelector('#ciq').value = ''; montre(); },
    ciok(id) { if (id === 'auto' ? choisissables().length < 2 : !mod_(id)) return; me().model = id; draw(1); shut(); },
    cinv(k) { const x = mod(); (me().eff ||= {})[pro.cleEffort(x)] = k; draw(1); montre(); },
    ciultra() { me().ultra = !me().ultra; draw(1); montre(); },
    /** Un cran de réflexion de plus ou de moins, au clavier. */
    effort(n) { const x = mod(), l = enAuto() ? [] : pro.effortsDe(x); if (!l.length) return o.toast(L`Cette IA n’a pas de réglage de réflexion.`); const k = l[Math.max(0, Math.min(l.length - 1, l.indexOf(pro.effort(me(), x)) + +n))]; (me().eff ||= {})[pro.cleEffort(x)] = k; draw(1); o.toast(L`Réflexion : ${NIVEAUX().find(y => y[0] === k)[1]}`); },
    cifav(id) { const f = me().fav ||= []; me().fav = f.includes(id) ? f.filter(x => x !== id) : [...f, id]; draw(1); montre(); },
    ciplus(e = '') { dlg(`<h1 id="dt">${L`Ajouter une IA`}</h1>${o.champCle('', e)}<div class="marques3">${Object.entries(pro.PRO).sort(([a], [b]) => (b === 'openrouter') - (a === 'openrouter')).sort(([a], [b]) => !!o.compteIa(b) - !!o.compteIa(a)).map(([k, p]) => `<button data-a="pro:${k}">${pic({ n: p.f, e: p.n })}<span><b>${p.f}</b><small>${o.parOu(k)}</small></span></button>`).join('')}<button data-a="citout"><i class="pic" aria-hidden="true">${ic('cube')}</i><span><b>${L`Toutes les IA`}</b><small>${L`${CATALOGUE.length} IA gratuites, sur cet appareil`}</small></span></button></div>${o.fermerBtn()}`); },
    autodit(i) {
      const g = conv()?.ms[i], a = g?.au; if (!a) return;
      const r = (t, v) => `<p><b>${t}</b><span>${v}</span></p>`, fort = i == conv().ms.length - 1 && !g.e && !E.busy && o.plusForte(conv(), a);
      dlg(`<div class="tete-f"><button class="sq0" data-a="shut" aria-label="${L`Fermer`}">${ic('x')}</button><h1 id="dt">${L`Pourquoi cette IA ?`}</h1></div><div class="details">${r(L`Demande`, auto.NIVEAUX()[a.n])}${r(L`Raison`, auto.RAISONS()[a.p] || (a.p === 'salut' ? o.wb() ? L`Demande courte.` : L`Un bonjour, un merci : la plus rapide suffit.` : ''))}${a.ch ? r(L`Choix`, L`Le vôtre, dans les paramètres`) : a.sp ? r(L`Choix`, L`${esc(a.sp)} ne voit pas les photos.`) : ''}${g.e ? '' : r(L`IA qui a répondu`, esc(g.m))}${a.rel && !g.e ? r(L`Remplace`, L`${esc(a.rel)}, qui ne répondait pas`) : ''}${g.u ? r(L`Coût estimé`, g.u.d === null ? L`Prix inconnu` : g.u.d ? pro.argent(g.u.d) : String(g.u.id).startsWith('cli-') ? L`Compris dans votre abonnement` : L`Gratuit`) : ''}${a.eco ? r(L`Économie estimée`, L`${pro.argent(a.eco[1])} de moins qu’avec ${esc(a.eco[0])}`) : ''}</div>${fort ? btn('refaireplus', L`Refaire avec une IA plus forte`) : ''}`);
    },
    citout() { shut(); X.go('mod'); },
    autoregle() { shut(); X.rg('auto'); },
    autoremet() { delete me().niv; delete me().nivn; draw(1); },
  };
};
