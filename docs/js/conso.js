// Page Utilisation : coût, tokens et limite, jour par jour et IA par IA. Les chiffres viennent du journal gardé sur l'appareil (pro.js).
import { HM, L, REGION } from './langue.js';
import * as pro from './pro.js';
import * as dehors from './dehors.js';
import { PONT } from './dossier.js';
import { ic } from './images.js';
import { esc } from './texte.js';
import { CATALOGUE, MISTRAL5, logoIa } from './modeles.js';
import { depense, miens } from './classeurs.js';

const H = 36e5, NOMS = { ...Object.fromEntries(Object.entries(pro.PRO).map(([k, p]) => [k, p.f])), 'cli-claude': '', 'cli-codex': '', bob: '', srv: '', ici: '', autre: '' };
const ICI = new Set(CATALOGUE.map(x => x.n)), MIS = new Set(MISTRAL5.map(x => x.n)), ABO = { 'cli-claude': ['Claude', 'https://claude.ai/settings/usage', 'claude'], 'cli-codex': ['ChatGPT', 'https://chatgpt.com/codex/settings/usage', 'openai'] };
/** Le fournisseur d'une ligne du journal. Les anciennes lignes n'ont pas toutes leur origine : le nom de l'IA la donne quand il est connu. */
export const chezQui = id => /^cli-(claude|codex)/.test(id) ? id.split('~')[0] : /^(srv|ici|bob)~/.test(id) ? id.split('~')[0] : ICI.has(id) ? 'ici' : MIS.has(id) ? 'mistral' : id.includes('~') && pro.PRO[id.split('~')[0]] ? id.split('~')[0] : /^claude/.test(id) ? 'anthropic' : /^gpt-\d/.test(id) ? 'openai' : 'autre';
const jourDe = t => new Date(t).toLocaleDateString('sv');
/** Les cases du graphique : 24 heures, ou un jour par case. [clé, date] */
export function cases(p, t = Date.now()) {
  if (p === '1') return Array.from({ length: 24 }, (_, i) => { const d = new Date(t - (23 - i) * H); return [pro.heure(d), d]; });
  const m = new Date(t); m.setHours(12, 0, 0, 0);   // midi : un changement d'heure ne saute aucun jour
  return Array.from({ length: +p }, (_, i) => { const d = new Date(m); d.setDate(d.getDate() - (+p - 1 - i)); return [jourDe(d), d]; });
}
const somme = l => l[1] + l[2] + l[3] + l[4];
/** Tout ce que la page montre. `de` : '' ou un fournisseur. */
export function bilan(p, periode, de = '', t = Date.now()) {
  const j = (periode === '1' ? p.heures : p.conso) || {}, c = cases(periode, t).map(([k, d]) => ({ k, d, par: {}, cout: 0, tok: 0 })), ia = {}, chez = {}, type = { cout: [0, 0, 0, 0], tok: [0, 0, 0, 0] };
  const r = { c, ia, chez, type, cout: 0, tok: 0, n: 0, eco: 0, inconnu: false, estime: false };
  for (const x of c) for (const [id, l] of Object.entries(j[x.k] || {})) {
    const f = chezQui(id); if (de && f !== de) continue;
    const n = somme(l), P = pro.prix(id.replace(/^srv~/, '')), q = [l[1], l[2], l[3], l[4]], y = x.par[f] ||= { cout: 0, tok: 0 };
    for (const z of [x, y, r, ia[id] ||= { cout: 0, tok: 0, n: 0, f, connu: true, estime: false }, chez[f] ||= { cout: 0, tok: 0, n: 0, connu: true }]) { z.cout += l[5]; z.tok += n; if ('n' in z) z.n += l[0]; }
    if (!l[6]) ia[id].connu = chez[f].connu = false, r.inconnu = true; if (l[7]) ia[id].estime = r.estime = true;
    q.forEach((v, i) => { type.tok[i] += v; });
    if (P && l[5]) {   // le coût noté, réparti selon les prix de chaque sorte de token
      const part = q.map((v, i) => v * P[i]), s = part.reduce((a, b) => a + b, 0), k = l[5] / s;
      part.forEach((v, i) => { type.cout[i] += v * k; });
      r.eco += (l[2] * (P[0] - P[1]) - l[3] * (P[2] - P[0])) * k;
    }
  }
  return r;
}
/** Haut de l'échelle et nombre de traits, à des valeurs rondes. */
export function echelle(m) {
  if (!(m > 0)) return [1, 1];
  for (let e = 10 ** Math.floor(Math.log10(m) - 1); ; e *= 10) for (const k of [1, 2, 2.5, 5]) { const n = Math.ceil(m / (k * e) - 1e-9); if (n <= 4) return [n * k * e, Math.max(1, n)]; }
}
/** Une courbe douce qui passe par chaque valeur, sans jamais descendre sous zéro ni dépasser un sommet. */
export function courbe(v) {
  const n = v.length, d = v.slice(1).map((y, i) => y - v[i]), m = v.map((_, i) => i && i < n - 1 ? d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) : 0), f = x => +x.toFixed(3);
  return `M0 ${f(v[0])}` + d.map((_, i) => `C${f(i + 1 / 3)} ${f(v[i] + m[i] / 3)} ${f(i + 2 / 3)} ${f(v[i + 1] - m[i + 1] / 3)} ${i + 1} ${f(v[i + 1])}`).join('');
}

export function consoVues(o, { ligne, seg }) {
  const vue = () => { const S = o.S(); return { p: ['1', '7', '30', '90'].includes(S.cv?.p) ? S.cv.p : '30', m: S.cv?.m || 'cout', de: S.cv?.de || '', r: S.cv?.r || 'ia' }; };
  const nomF = f => ABO[f] ? L`${ABO[f][0]}, abonnement` : f === 'srv' ? L`Votre serveur` : f === 'ici' ? L`Sur cet appareil` : f === 'bob' ? 'Thanks Bob' : NOMS[f] || L`Autres IA`,
    /** Tous les comptes reliés, même sans aucun token : les clés, les abonnements, le serveur. */
    relies = () => { const S = o.S(), p = moi(); return Object.keys(NOMS).filter(f => pro.PRO[f] ? pro.acces(p.id, f) || f === 'mistral' && p.mis : ABO[f] ? o.wb?.() && S.at?.[f.replace('-', '')] : f === 'srv' && S.srv?.l?.length); },
    nomIa = (id, noms) => { const f = chezQui(id), n = id.split('~').slice(1).join('~'); return !ABO[f] ? esc(noms[id] || id.split('~').at(-1)) : `${n ? esc(pro.nomCli(f.slice(4), n)) : L`Modèle choisi par ${ABO[f][0]}`} <small class="soft">${L`abonnement`}</small>`; },
     argent = pro.argent, grand = (m, x) => m === 'tok' ? pro.nombre(x.tok) : argent(x.cout);
  let vu = null;   // ce que la bulle du graphique montre
  const seul = () => o.S().people.find(p => p.id === o.S().cur), plein = () => !!o.wb?.();
  /** Le journal montré : celui de Bob, complété dans Working Bob par tout ce qui se passe ailleurs (dehors.js). */
  const moi = () => plein() ? dehors.total(seul(), chezQui, f => !!o.S().at?.['sansusage' + f.replace('cli-', '')]) : seul();
  const court = (d, p) => p === '1' ? d.toLocaleTimeString(REGION, { ...HM() }) : d.toLocaleDateString(REGION, { day: 'numeric', month: 'short' });

  const outils = () => {
    const { p, m, de } = vue(), l = [...new Set([...relies(), ...Object.values(moi().conso || {}).flatMap(j => Object.keys(j).map(chezQui))])];
    return `<label class="uf"><select data-cv="de" aria-label="${L`Fournisseur`}"><option value="">${L`Tous les fournisseurs`}</option>${Object.keys(NOMS).filter(f => l.includes(f) || f === de).map(f => `<option value="${f}"${f === de ? ' selected' : ''}>${nomF(f)}</option>`).join('')}</select></label>
      ${m === 'limites' ? '' : seg('consovue:p', [['1', L`24 h`], ['7', L`7 jours`], ['30', L`30 jours`], ['90', L`90 jours`]], p, L`Période`)}${seg('consovue:m', [['cout', L`Coût`], ['tok', L`Tokens`], ['limites', L`Limites`]], m, L`Ce qui est montré`)}`;
  };
  const graphe = (b, m, p) => {
    const fs = Object.keys(NOMS).filter(f => b.chez[f] && (m === 'tok' || b.chez[f].cout || b.chez[f].connu)), n = b.c.length, [haut, tr] = echelle(Math.max(...b.c.flatMap(x => fs.map(f => x.par[f]?.[m] || 0)), 0)), dit = v => !v ? '0' : m === 'tok' ? pro.nombre(v) : v < .01 ? v.toLocaleString(REGION, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', maximumSignificantDigits: 2 }) : argent(v);
    vu = { b, m, p, fs, haut };
    return `<div class="ug"><h2>${m === 'tok' ? p === '1' ? L`Tokens par heure` : L`Tokens par jour` : p === '1' ? L`Coût par heure` : L`Coût par jour`}</h2><div class="ugz"><div class="ugy" aria-hidden="true">${Array.from({ length: tr + 1 }, (_, i) => `<span style="bottom:${i / tr * 100}%">${b.tok || !i ? dit(haut * i / tr) : ''}</span>`).join('')}</div>
      <div class="ugc" role="img" aria-label="${L`Le détail est dans Répartition, Jour.`}">${Array.from({ length: tr + 1 }, (_, i) => `<i style="bottom:${i / tr * 100}%"></i>`).join('')}<svg viewBox="0 0 ${n - 1} 1" preserveAspectRatio="none" aria-hidden="true">${fs.map(f => { const c = courbe(b.c.map(x => 1 - (x.par[f]?.[m] || 0) / haut)); return `<g class="f-${f}"><path class="a" d="${c}V1H0Z"/><path class="t" d="${c}"/></g>`; }).join('')}</svg><b class="ugt" hidden></b><div class="ugb" hidden></div></div>
      <div class="ugx" aria-hidden="true">${[0, Math.floor(n / 2), n - 1].map(i => `<span>${court(b.c[i].d, p)}</span>`).join('')}</div></div></div>`;
  };
  /** `k` : la clé de sa limite dans S.at.lims, quand l'IA en a dit la fin. */
  const lien = (u, t, s, k) => { const fin = o.S().at?.lims?.[k]; return `<a class="item" href="${u}" target="_blank" rel="noopener"><span><b>${t}</b><span class="soft">${fin > Date.now() ? L`Limite atteinte jusqu’à ${new Date(fin).toLocaleTimeString(REGION, HM())}` : s}</span></span><span class="end">${ic('next')}</span></a>`; };
  const limites = p => {
    const mois = pro.depense(seul()), pc = p.bud ? Math.min(100, Math.round(mois / p.bud * 100)) : 0; const reste = !!o.S().at?.reste && !!o.wb?.();
    return `<div class="ut"><b class="nb">${argent(mois)}</b><p class="soft">${p.bud ? L`sur ${argent(p.bud)}` : L`Dépenses du mois`}${plein() ? ' · ' + L`dans Bob seulement` : ''} · ${L`estimation`}</p>${p.bud ? `<span class="jauge" role="progressbar" aria-label="${L`Limite du mois`}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${reste ? 100 - pc : pc}"><i style="width:${reste ? 100 - pc : mois ? Math.max(2, pc) : 0}%"></i></span><p class="soft">${pc >= 100 ? L`Limite atteinte : les IA branchées sont en pause.` : pc >= 80 ? L`Vous approchez de votre limite.` : reste ? L`${100 - pc} % restants. Retour à zéro le 1er du mois.` : L`${pc} % utilisés. Retour à zéro le 1er du mois.`}</p>` : ''}</div>
      <div class="rwc">${ligne('budget', L`Limite du mois`, p.bud ? argent(p.bud) : L`Aucune`)}${Object.entries(pro.PRO).filter(([f]) => pro.acces(p.id, f)).map(([f, x]) => lien(x.facture, L`Facture chez ${x.n}`, L`Crédit restant et limites`, f)).join('')}${relies().filter(f => ABO[f]).map(f => lien(ABO[f][1], L`Abonnement ${ABO[f][0]}`, L`Ce qu’il vous reste, sur son site`, f)).join('')}</div>`;
  };
  /** Ce que chaque fournisseur dit lui-même : limites de l'abonnement et crédit, tous appareils confondus. */
  const abonnements = (de = '') => {
    if (!plein()) return ''; const S = o.S(), v = dehors.etat(), reste = !!S.at?.reste, cartes = [];
    const quand = t => { const d = new Date(t), h = d.toLocaleTimeString(REGION, HM()); return d - Date.now() < 864e5 ? L`Remise à zéro à ${h}` : L`Remise à zéro ${d.toLocaleDateString(REGION, { weekday: 'long', day: 'numeric' })} à ${h}`; };
    const duree = k => { const n = parseInt(k); return !k ? L`Limite` : k.endsWith('j') ? n === 7 ? L`Semaine` : n >= 28 && n <= 31 ? L`Mois` : L`${n} jours` : L`${n} heures`; };
    for (const k of ['claude', 'codex']) {
      const f = 'cli-' + k, x = v.lims[k]; if (!S.at?.['cli' + k] || de && de !== f) continue;
      cartes.push([f, ABO[f][0], x?.plan ? x.plan[0].toUpperCase() + x.plan.slice(1) : '', x ? x.l.map(y => { const passe = y.fin && y.fin < Date.now(), u = passe ? 0 : Math.max(0, y.pc), n = Math.round(reste ? Math.max(0, 100 - u) : u), t = duree(y.k) + (y.n ? ' · ' + esc(y.n) : ''); return `<div class="ual${u >= 90 ? ' plein' : ''}"><p><span>${t}</span><b>${reste ? L`${n} % restants` : L`${n} % utilisés`}</b></p><span class="jauge" role="progressbar" aria-label="${t}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, n)}"><i style="width:${Math.min(100, n)}%"></i></span>${y.fin && !passe ? `<small>${quand(y.fin)}</small>` : ''}</div>`; }).join('')
        : `<p class="soft">${v.en || !v.le ? L`Je demande à ${ABO[f][0]}…` : L`${ABO[f][0]} ne donne pas ses limites ici.`}</p><a class="lien" href="${ABO[f][1]}" target="_blank" rel="noopener">${L`Voir sur son site`}</a>`]);
    }
    const c = v.credit, ligneC = (t, x) => `<p><span>${t}</span><b>${x}</b></p>`;
    if (c.openrouter && (!de || de === 'openrouter')) cartes.push(['openrouter', 'OpenRouter', L`Toute la clé`, ligneC(L`Aujourd’hui`, argent(c.openrouter.jour)) + ligneC(L`Ce mois-ci`, argent(c.openrouter.mois)) + (c.openrouter.reste === null ? '' : ligneC(L`Reste`, argent(c.openrouter.reste)))]);
    if (c.deepseek?.solde.length && (!de || de === 'deepseek')) cartes.push(['deepseek', 'DeepSeek', L`Tout le compte`, c.deepseek.solde.map(x => ligneC(L`Solde`, x.n.toLocaleString(REGION, { style: 'currency', currency: /^[A-Z]{3}$/.test(x.d) ? x.d : 'USD' }))).join('')]);
    for (const f of dehors.COMPTES) if (v.comptes[f] && (!de || de === f)) cartes.push([f, pro.PRO[f].n, L`Tout le compte`, ligneC(L`Facturé ce mois-ci`, argent(v.comptes[f].mois))]);
    return cartes.length ? `<div class="uab">${cartes.map(([f, n, s, h]) => `<section><h2>${logo(f)}${n}${s ? ` <small>${esc(s)}</small>` : ''}</h2>${h}</section>`).join('')}</div>` : '';
  };
  /** D'où viennent les chiffres, et ce qu'il reste à autoriser. */
  const ailleurs = () => {
    const v = dehors.etat(), S = o.S(), l = new Intl.ListFormat(REGION).format(['claude', 'codex'].filter(k => S.at?.['cli' + k]).map(k => k === 'claude' ? 'Claude Code' : 'Codex'));
    if (!PONT) return `<p class="soft uad">${L`Ici, seul ce qui passe par Bob est compté. L’application pour ordinateur compte aussi le reste.`}</p>`;
    if (!l || !v.le) return ''; if (v.cli) return `<p class="soft uad">${L`Compté : tout ce que ${l} fait sur cet ordinateur, même hors de Bob. Les pourcentages comptent aussi le site, le téléphone et vos autres ordinateurs.`}</p>`;
    return `<div class="uad"><p>${L`Les tokens ci-dessous viennent de Bob seulement. Working Bob peut aussi compter ce que ${l} fait en dehors.`}</p><button class="mini fort" data-a="consodehors">${L`Compter aussi le reste`}</button></div>`;
  };
  const entiers = () => { const v = dehors.etat(); return PONT && plein() ? `<h2 class="uae">${L`Compter un compte entier`}</h2><div class="rwc">${dehors.COMPTES.map(f => ligne('comptecle:' + f, pro.PRO[f].n, v.cles.includes(f) ? typeof v.panne[f] === 'string' ? esc(v.panne[f]) : L`Relié : tout est compté` : L`Avec une clé d’administration`)).join('')}</div><p class="soft">${L`Google, Mistral, xAI et Groq ne donnent pas leurs chiffres aux applications : pour eux, seul ce qui passe par Bob est compté.`}</p>` : ''; };
  /** Ce que chaque classeur a utilisé ce mois-ci, du plus gros au plus petit. */
  const parClasseur = () => {
    const S = o.S(), l = !plein() ? [] : miens(S).map(k => [k, depense(S, k).mois]).filter(([, x]) => x[0]).sort((x, y) => y[1][1] - x[1][1] || y[1][0] - x[1][0]); if (!l.length) return '';
    return `<h2>${L`Par classeur, ce mois-ci`}</h2><div class="rwc">${l.map(([k, [n, prix, inc]]) => ligne('clsva:' + k.u + ':regl', esc(k.n), `${L`${pro.nombre(n)} tokens`} · ${argent(prix)}${inc ? ' + ?' : ''}`)).join('')}</div>`;
  };
  function page() {
    const S = o.S(), pers = moi(), { p, m, de, r } = vue(); if (plein()) setTimeout(() => o.releverDehors?.(false, true)); if (m === 'limites') return `<div class="us">${abonnements()}${limites(pers)}${entiers()}</div>`;
    const b = bilan(pers, p, de), noms = Object.fromEntries(pro.modeles(pers.id).map(x => [x.api, x.n])), depuis = p === '1' ? Date.now() - 24 * H : new Date(b.c[0].d).setHours(0, 0, 0, 0), total = b[m] || 1;
    const dis = f => S.chats.filter(c => c.who === S.cur && (c.ts || 0) >= depuis && c.ms.some(g => g.u && (!f || chezQui(g.u.id) === f))).length, combien = n => plein() ? n === 1 ? L`1 discussion dans Bob` : L`${n} discussions dans Bob` : n === 1 ? L`1 discussion` : L`${n} discussions`;
    const pc = x => (x[m] / total).toLocaleString(REGION, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }), prix = (x, f = x.f) => ABO[f] ? L`Compris` : x.connu === false ? x.cout ? argent(x.cout) + ' + ?' : L`Prix inconnu` : x.cout ? argent(x.cout) : argent(0);
    const T = [L`Nouvelle entrée`, L`Lecture du cache`, L`Écriture du cache`, L`Sortie`], ty = b.type[m], st = ty.reduce((a, x) => a + x, 0);
    const jours = b.c.filter(x => x.tok).reverse(), ias = Object.entries(b.ia).sort((x, y) => y[1][m] - x[1][m] || y[1].tok - x[1].tok);
    const rang = (i, nom, x, f) => `<tr><td>${i + 1}</td><th scope="row"><span>${f ? logo(f) : ''}${nom}</span><i${f ? ` class="f-${f}"` : ''} style="width:${Math.max(.5, x[m] / total * 100)}%"></i></th><td>${prix(x)}</td><td>${pc(x)}</td><td>${x.estime ? '≈ ' : ''}${pro.nombre(x.tok)}</td></tr>`;
    return `<div class="us">${plein() ? abonnements(de) + ailleurs() : ''}<div class="uh"><div class="ut"><b class="nb">${grand(m, b)}</b><p class="soft">${combien(dis(de))} · ${L`estimation`}</p>${[...Object.entries(b.chez), ...relies().filter(f => !b.chez[f] && (!de || f === de)).map(f => [f, { cout: 0, tok: 0, n: 0, connu: true, vide: true }])].sort((x, y) => !!x[1].vide - !!y[1].vide || y[1][m] - x[1][m] || y[1].tok - x[1].tok).map(([f, x]) => `<div class="uq"><p><i class="f-${f}"></i>${logo(f)}<b>${nomF(f)}</b><span class="soft">${x.vide ? '' : combien(dis(f))}</span><strong>${m === 'tok' ? grand(m, x) : prix(x, f)}</strong></p><p class="soft">${x.vide ? S.at?.['sansusage' + f.slice(4)] && ABO[f] ? L`Relié, mais pas compté ici : voyez Fournisseurs.` : L`Relié, pas utilisé sur cette période.` : (m === 'tok' ? L`${pc(x)} des tokens` : ABO[f] ? L`Avec votre abonnement` : L`${pc(x)} du coût`) + ' · ' + (m === 'tok' ? prix(x, f) : L`${pro.nombre(x.tok)} tokens`)}</p></div>`).join('')}</div>${graphe(b, m, p)}</div>
      ${b.tok ? `<h2>${L`Totaux`}</h2><dl class="uv">${[[L`Tokens traités`, pro.nombre(b.tok)], [L`Entrée en cache`, pro.nombre(b.type.tok[1])], [L`Entrée hors cache`, pro.nombre(b.type.tok[0] + b.type.tok[2])], [L`Sortie`, pro.nombre(b.type.tok[3])], [L`Économies du cache`, argent(Math.max(0, b.eco))]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${st ? `<h2>${m === 'tok' ? L`Tokens par type` : L`Coût par type`}</h2><div class="uy" aria-hidden="true">${ty.map((x, i) => x ? `<i class="y${i}" style="flex-grow:${x / st}"></i>` : '').join('')}</div><ul class="ul">${T.map((t, i) => `<li><i class="y${i}"></i>${t} <b>${m === 'tok' ? pro.nombre(ty[i]) : argent(ty[i])}</b></li>`).join('')}</ul>` : ''}
      <div class="ur"><h2>${L`Répartition`}</h2>${seg('consovue:r', [['ia', L`Modèle`], ['jour', p === '1' ? L`Heure` : L`Jour`]], r, L`Répartition`)}</div><table class="uw"><thead><tr><th>#</th><th>${r === 'ia' ? L`Modèle` : p === '1' ? L`Heure` : L`Jour`}</th><th>${L`Coût`}</th><th>${L`Part`}</th><th>${L`Tokens`}</th></tr></thead><tbody>${r === 'ia' ? ias.map(([id, x], i) => rang(i, nomIa(id, noms), x, x.f)).join('') : jours.map((x, i) => rang(i, p === '1' ? court(x.d, p) : x.d.toLocaleDateString(REGION, { weekday: 'long', day: 'numeric', month: 'long' }), x)).join('')}</tbody></table>` : `<p>${L`Rien pour cette période.`}</p>`}
      ${parClasseur()}
      <p class="soft">${b.inconnu ? L`Le prix d’une IA n’est pas connu : son coût n’est pas compté.` + ' ' : ''}${L`Coûts estimés avec les prix publiés le ${new Date(pro.RELEVE).toLocaleDateString(REGION)}, hors taxes. Seule la facture de votre fournisseur fait foi. ≈ : tokens estimés.`}</p></div>`;
  }
  const logo = f => ABO[f] ? `<i class="pic lg" aria-hidden="true">${logoIa(ABO[f][2])}</i>` : pro.PRO[f] ? o.pic({ n: NOMS[f], e: pro.PRO[f].n }) : f === 'srv' || f === 'ici' ? `<i class="pic lg" aria-hidden="true">${ic(f === 'srv' ? 'srv' : 'appareils')}</i>` : '';

  // Bulle du graphique : elle suit la souris ou le doigt.
  const cacher = () => document.querySelectorAll('.ugt,.ugb').forEach(x => { x.hidden = true; });
  document.addEventListener('pointermove', e => {
    const z = e.target.closest?.('.ugc'); if (!z) return document.querySelector('.ugb:not([hidden])') && cacher(); if (!vu?.b.tok) return;
    const { b, m, p, fs } = vu, q = z.getBoundingClientRect(), n = b.c.length - 1, i = Math.max(0, Math.min(n, Math.round((e.clientX - q.left) / q.width * n))), x = b.c[i], t = z.querySelector('.ugt'), y = z.querySelector('.ugb');
    t.style.left = i / n * 100 + '%'; y.style.cssText = i > n / 2 ? `right:${(1 - i / n) * 100}%` : `left:${i / n * 100}%`; y.classList.toggle('g', i > n / 2);
    y.innerHTML = `<span class="soft">${p === '1' ? court(x.d, p) : x.d.toLocaleDateString(REGION, { weekday: 'short', day: 'numeric', month: 'short' })}</span>${fs.map(f => `<span><i class="f-${f}"></i>${nomF(f)} <b>${grand(m, x.par[f] || { cout: 0, tok: 0 })}</b></span>`).join('')}`; t.hidden = y.hidden = false;
  });
  document.addEventListener('change', e => { const k = e.target.dataset?.cv; if (k) { o.X().consovue(k, e.target.value); document.querySelector(`[data-cv="${k}"]`)?.focus(); } });
  return { page, outils };
}
