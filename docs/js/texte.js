// Texte des réponses : du Markdown des IA vers du HTML sûr. Rien ici ne touche à la page : tout se teste seul (tests/texte.test.mjs).
import { L } from './langue.js';
import { formule, maths } from './maths.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// Adresse d'un lien : seulement http(s), et le nom du site reste visible pour que la personne sache où elle va.
const site = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.hostname.replace(/^www\./, '') : ''; } catch { return ''; } };
// `s` est déjà échappé : « & » s'y écrit « &#38; ».
const adresse = s => s.replace(/&#38;/g, '&');
const lien = (texte, u, liens) => {
  const h = site(adresse(u));
  if (!h) return texte;
  if (!liens) return texte === u ? u : `${texte} (${h})`;
  return `<a class="ln" href="${u.replace(/"/g, '&#34;').replace(/'/g, '&#39;')}" target="_blank" rel="noopener noreferrer">${texte === u ? h : texte + `<i>${esc(h)}</i>`}</a>`;
};
// Les passages entre `…` sont mis de côté pour que rien n'y soit transformé.
const brut = s => s.replace(/&#(\d+);/g, (m, c) => String.fromCharCode(c));
const MOT = String.raw`\p{L}\p{N}_`;
// Gras, italique, barré. Les « _ » dans un mot (snake_case) restent tels quels.
const ton = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(new RegExp(`(^|[^${MOT}\\\\])__(?!\\s)(.+?)__(?![${MOT}]|\\.[${MOT}])`, 'gu'), '$1<b>$2</b>')
  .replace(/(^|[\s(])\*(?!\s)([^*]+?)\*(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>').replace(new RegExp(`(^|[^${MOT}\\\\])_(?![\\s_])([^_]+?)_(?![${MOT}]|\\.[${MOT}])`, 'gu'), '$1<i>$2</i>')
  .replace(/~~(?!\s)([^~]+?)~~/g, '<s>$1</s>');
// Fin d'une adresse écrite dans une phrase : la ponctuation n'en fait pas partie, une parenthèse seulement si elle en ferme une de l'adresse.
const bout = u => { let n = u.length; for (;;) { const c = u[n - 1], f = u.slice(0, n); if ('.,:!?'.includes(c) || c === ';' && !/&#\d+;$/.test(f) || c === ')' && f.split(')').length > f.split('(').length) n--; else return n; } };
const inl = (s, liens, mats = true) => {
  const codes = [], met = h => `\u0001${codes.push(h) - 1}\u0001`, si = f => mats ? f : m => m, remis = s => s.replace(/\u0001(\d+)\u0001/g, (m, i) => remis(codes[i]));
  // Les liens sont mis de côté eux aussi : rien ne se transforme dans une adresse.
  return remis(ton(s.replace(/`([^`]+)`/g, (m, c) => met(`<code>${c}</code>`))
    .replace(/\\\((.+?)\\\)/g, si((m, f) => met(maths(brut(f))))).replace(/\$\$(.+?)\$\$/g, si((m, f) => met(maths(brut(f), true)))).replace(/(^|[^\\$\w])\$([^$\n]{1,400}?)\$(?![\d$])/g, si((m, a, f) => formule(brut(f)) ? a + met(maths(brut(f))) : m))
    .replace(/\[([^\]\n]{1,200})\]\((https?:\/\/(?:[^\s()"'<>]|\([^\s()"'<>]*\)){1,500})\)/g, (m, t, u) => met(lien(t === u ? u : ton(t), u, liens)))
    .replace(/(^|[\s(«])(https?:\/\/(?:(?!&#6[02];)[^\s»"']){4,500})/g, (m, a, u) => { const n = bout(u); return n < 12 ? m : a + met(lien(u.slice(0, n), u.slice(0, n), liens)) + u.slice(n); })));
};
const bloc = l => `<pre><button class="cop" data-a="copie" aria-label="${L`Copier ce code`}">${L`Copier`}</button><code>${l.join('\n')}</code></pre>`;

/** `liens: false` : les adresses restent du texte, pour un enfant ou un message douteux. */
export const md = (t, { liens = true, formules = true, niv = 0 } = {}) => {
  let h = '', p = [], pre = null, tab = null, mat = null, cit = null; const ls = [];   // ls : les listes ouvertes, de la plus large à la plus imbriquée
  const ftab = () => { if (tab) h += '<div class="tab"><table>' + tab.map((c, i) => '<tr>' + c.map(y => i ? `<td>${y}</td>` : `<th>${y}</th>`).join('') + '</tr>').join('') + '</table></div>'; tab = null; };
  const vide = () => { if (p.length) h += '<p>' + p.join('<br>') + '</p>'; p = []; }, ferme = () => h += `</li></${ls.pop().g}>`, fin = () => { while (ls.length) ferme(); };
  const fcit = () => { if (cit) h += '<blockquote>' + md(cit.join('\n'), { liens, formules, niv: niv + 1 }) + '</blockquote>'; cit = null; };
  for (const r of t.split('\n')) {
    // Une citation : ses lignes se lisent comme un texte à part. Au-delà de quatre niveaux, les « > » de trop sont retirés.
    const c = !pre && !mat && /^ {0,3}>(.*)$/.exec(r);
    if (c) { if (!cit) { vide(); fin(); ftab(); cit = []; } cit.push(niv > 3 ? c[1].replace(/^[\s>]+/, '') : c[1].replace(/^ /, '')); continue; }
    fcit();
    if (/^\s*```/.test(r)) { if (pre) { h += bloc(pre); pre = null; } else { vide(); fin(); ftab(); pre = []; } continue; }
    if (pre) { pre.push(esc(r)); continue; }
    // Une formule sur plusieurs lignes : \[ … \] ou $$ … $$.
    if (mat) { const f = mat[0], i = r.indexOf(f); if (i < 0) { mat.push(r); continue; } h += maths(mat.slice(1).join('\n') + '\n' + r.slice(0, i), true); mat = null; continue; }
    const deb = formules && /^\s*(\\\[|\$\$)(.*)$/.exec(r);
    if (deb) { const f = deb[1] === '$$' ? '$$' : '\\]', i = deb[2].indexOf(f); if (i >= 0 && /^[\s.,;:]*$/.test(deb[2].slice(i + 2))) { vide(); fin(); ftab(); h += maths(deb[2].slice(0, i), true); continue; } if (i < 0) { vide(); fin(); ftab(); mat = [f, deb[2]]; continue; } }
    const x = inl(esc(r.replace(/\u0001/g, '')).replace(/&#(39|34);/g, (m, c) => String.fromCharCode(c)), liens, formules), li = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(x), ti = /^\s*#{1,6}\s+(.*)$/.exec(x);
    if (/^\s*\|.*\|/.test(r)) { vide(); fin(); if (!/^[\s|:-]+$/.test(r)) (tab ||= []).push(x.trim().replace(/^\||\|$/g, '').split('|').map(y => y.trim())); continue; }
    ftab();
    if (li) {
      vide(); const n = li[1].replace(/\t/g, '    ').length, g = li[2] ? 'ol' : 'ul', ta = !li[2] && /^\[([ xX])\]\s+(.*)$/.exec(li[3]);
      // Plus à droite que la liste ouverte : une liste dans le point d'avant. Plus à gauche : on revient à la liste du dessus, qui reprend son compte.
      while (ls.length && ls.at(-1).n > n + 1) ferme();
      let d = ls.at(-1);
      if (d && n <= d.n + 1) { if (d.g === g) h += '</li>'; else { ferme(); d = null; } }
      if (!d || n > d.n + 1) { h += li[2] && li[2] !== '1' ? `<ol start="${li[2]}">` : `<${g}>`; ls.push({ g, n }); }
      h += ta ? `<li class="tache"><span class="case" role="img" aria-label="${ta[1] === ' ' ? L`À faire` : L`Fait`}">${ta[1] === ' ' ? '☐' : '☑'}</span> ${ta[2]}` : `<li>${li[3]}`;
    }
    else if (ti) { vide(); fin(); h += `<h3>${ti[1]}</h3>`; }
    else if (!r.trim()) vide();
    else if (/^\s*([-*_])\1{2,}\s*$/.test(r)) { vide(); fin(); }
    else if (ls.length && /^(\s{2,}|\t)/.test(r)) h += '<br>' + x.trim();   // la suite d'un point, écrite en retrait
    else { fin(); p.push(x); }
  }
  if (pre) h += bloc(pre);
  if (mat) p.push(esc(mat.slice(1).join(' ')));
  fcit(); vide(); fin(); ftab();
  return h;
};

/** Texte nu, pour la lecture à voix haute et la copie. */
export const nu = t => t.replace(/```[\s\S]*?```/g, '').replace(/^[\s|:-]+$/gm, '').replace(/\[\d\]/g, '').replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1').replace(/ *\| */g, ', ').replace(/^, |, $/gm, '').replace(/^ {0,3}(?:> ?)+/gm, '').replace(/^(\s*[-*•] )\[[ xX]\] /gm, '$1').replace(/~~/g, '').replace(/[*_`#]/g, '');

/** Renvois [1] vers les sources d'une recherche. */
export const renvois = (h, s) => s ? h.replace(/\[(\d)\]/g, (m, n) => s[n - 1] ? `<a class="rv" href="${esc(s[n - 1].u)}" target="_blank" rel="noopener noreferrer" aria-label="${L`Source ${n}`}">${n}</a>` : '') : h;

/** Fichier HTML d'une réponse de l'outil « Coder », s'il y en a un : une réponse en mots n'en a pas. `entier` est faux si l'IA s'est arrêtée avant la fin du fichier.
 * `debut` : un fichier a commencé ; `avant`, `apres` : le texte autour. Un bloc de code d'un autre langage, ou « <html> » cité dans une phrase, n'est pas une page. */
export const pageDe = t => {
  const re = /```([\w-]*)[^\S\n]*\n([\s\S]*?)(```|$)/g; let m;
  while ((m = re.exec(t)) && !(/^html?$/i.test(m[1]) || !m[1] && /^\s*</.test(m[2])));
  const d = m ? -1 : t.search(/(^|\n)[^\S\n]*(<!doctype\s+html|<html[\s>])/i), brut = m ? m[2] : d < 0 ? '' : t.slice(d).trimStart();
  const h = brut.replace(/<\/html>[\s\S]*$/i, '</html>').trim(), a = m ? m.index : d, f = /<\/html>/i.exec(brut);
  // Un fichier complet se termine par </html>, ou au moins par la fin du bloc de code.
  return { h, entier: !!h && (/<\/html>\s*$/i.test(h) || !!m?.[3] && !/<html/i.test(h)), debut: a >= 0, avant: a < 0 ? t : t.slice(0, a), apres: m ? t.slice(m.index + m[0].length) : f ? brut.slice(f.index + 7) : '' };
};
export const extraire = t => { const { h, entier } = pageDe(t); return { h, entier }; };

// ---------- Recherche dans les discussions ----------
/** Sans accent ni majuscule : « Réponse » se trouve en écrivant « reponse ». */
export const plat = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Le passage d'un message où `q` se trouve : { avant, mot, apres }, sans les signes du Markdown, ou null. `q` est déjà passé par `plat`. */
export function extrait(t, q, large = 48) {
  t = String(t ?? ''); const i = q ? plat(t).indexOf(q) : -1; if (i < 0) return null;
  // Retirer les accents déplace à peine les lettres : on retrouve la place exacte dans un petit morceau autour.
  const d = Math.max(0, i - 8 - q.length), m = t.slice(d, i + q.length + 16); let a = -1, b = -1;
  for (let k = 0; k < m.length && a < 0; k++) for (let j = k + 1; j <= m.length; j++) { const x = plat(m.slice(k, j)); if (x === q) { a = k; b = j; break; } if (x.length > q.length) break; }
  if (a < 0) { a = i - d; b = a + q.length; }
  const net = x => x.replace(/[*_`#>|~]+/g, '').replace(/\s+/g, ' '), av = net(t.slice(Math.max(0, d + a - large), d + a)), ap = net(t.slice(d + b, d + b + large * 2));
  return { avant: d + a > large ? '…' + av.replace(/^\S*\s(?=.{12})/, '') : av, mot: t.slice(d + a, d + b), apres: ap };
}

// ---------- Dictée ----------
const sansAccent = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const proche = (a, b) => {   // une lettre d'écart au plus, pour les mots d'au moins cinq lettres
  if (a === b) return true; if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, n = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++n > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return n + (a.length - i) + (b.length - j) <= 1;
};
/** Écrit les mots du dictionnaire comme la personne les écrit : « anthropique » devient « Anthropic ». `mots` : séparés par des virgules. */
export function dictionnaire(t, mots) {
  const l = (mots || '').split(/[,;\n]/).map(m => m.trim()).filter(Boolean).slice(0, 200); if (!l.length) return t;
  for (const m of l.filter(m => /\s/.test(m))) t = t.replace(new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'giu'), m);
  const un = l.filter(m => !/\s/.test(m)).map(m => [sansAccent(m), m]);
  return t.replace(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu, w => { const n = sansAccent(w), x = un.find(([k]) => k === n) || un.find(([k]) => proche(k, n)); return x ? x[1] : w; });
}
/** Retire les hésitations et les mots dits deux fois, met une majuscule au début et un point à la fin. */
export function nettoyer(t) {
  t = t.replace(/(^|[\s,])(?:euh+|heu+|hum+|bah|ben|uh+|um+|erm+|ähm?|eh+m+)(?=[\s,.!?…]|$)[,]?/giu, '$1').replace(/(?<![\p{L}’'])(?!(?:nous|vous)(?![\p{L}]))([\p{L}’']+)(\s+\1(?![\p{L}’']))+/giu, '$1').replace(/\s+([,.…])/g, '$1').replace(/,\s*,/g, ',').replace(/\s{2,}/g, ' ').trim().replace(/^[,;]\s*/, '');
  if (!t) return '';
  t = t[0].toUpperCase() + t.slice(1);
  return /[.!?…:»"”)]$/.test(t) ? t : t + '.';
}

/** Mode diffusion : à l'écran seulement, les adresses e-mail, les adresses IP et les clés reconnues sont masquées. Le texte envoyé et copié ne change pas. */
export const masquer = t => String(t)
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '•••@•••')
  .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '•••.•••.•••.•••')
  .replace(/\b(sk-|ghp_|gho_|ghs_|github_pat_|glpat-|xox[abp]-|hf_|AKIA|AIza)[\w-]{8,}/g, (m, p) => p + '••••••••');

const MOTEURS = { '': 'https://duckduckgo.com/?q=', google: 'https://www.google.com/search?q=', bing: 'https://www.bing.com/search?q=', qwant: 'https://www.qwant.com/?q=', ecosia: 'https://www.ecosia.org/search?q=', brave: 'https://search.brave.com/search?q=' };
/** Ce que la barre d'adresse cherche quand on n'y écrit pas une adresse. */
export const chercher = (q, moteur = '') => (MOTEURS[moteur] || MOTEURS['']) + encodeURIComponent(q.trim());

/** Nom d'un profil du navigateur → ce qui le range sur l'ordinateur : lettres et chiffres seulement. */
export const profilNav = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24);
/** Les profils écrits dans les paramètres, « Travail, Perso » : sans doublon, six au plus. */
export const profilsNav = t => { const m = new Map(); for (const x of String(t || '').split(',').map(x => x.replace(/[:"<>&]/g, '').trim().slice(0, 24))) if (profilNav(x) && !m.has(profilNav(x))) m.set(profilNav(x), x); return [...m.values()].slice(0, 6); };
