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
const inl = (s, liens, mats = true) => {
  const codes = [], met = h => `\u0001${codes.push(h) - 1}\u0001`, si = f => mats ? f : m => m;
  return s.replace(/`([^`]+)`/g, (m, c) => met(`<code>${c}</code>`))
    .replace(/\\\((.+?)\\\)/g, si((m, f) => met(maths(brut(f))))).replace(/\$\$(.+?)\$\$/g, si((m, f) => met(maths(brut(f), true)))).replace(/(^|[^\\$\w])\$([^$\n]{1,400}?)\$(?![\d$])/g, si((m, a, f) => formule(brut(f)) ? a + met(maths(brut(f))) : m))
    .replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)"'<>]{1,500})\)/g, (m, t, u) => lien(t, u, liens))
    .replace(/(^|[\s(«])(https?:\/\/[^\s<>)»"']{4,500}?)(?=[.,;:!?]?(?:[\s)»]|$))/g, (m, a, u) => a + lien(u, u, liens))
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*(?!\s)([^*]+?)\*(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>')
    .replace(/\u0001(\d+)\u0001/g, (m, i) => codes[i]);
};
const bloc = l => `<pre><button class="cop" data-a="copie" aria-label="${L`Copier ce code`}">${L`Copier`}</button><code>${l.join('\n')}</code></pre>`;

/** `liens: false` : les adresses restent du texte, pour un enfant ou un message douteux. */
export const md = (t, { liens = true, formules = true } = {}) => {
  let h = '', l = '', p = [], pre = null, tab = null, mat = null;
  const ftab = () => { if (tab) h += '<div class="tab"><table>' + tab.map((c, i) => '<tr>' + c.map(y => i ? `<td>${y}</td>` : `<th>${y}</th>`).join('') + '</tr>').join('') + '</table></div>'; tab = null; };
  const vide = () => { if (p.length) h += '<p>' + p.join('<br>') + '</p>'; p = []; }, fin = () => { if (l) h += `</${l}>`; l = ''; };
  for (const r of t.split('\n')) {
    if (/^\s*```/.test(r)) { if (pre) { h += bloc(pre); pre = null; } else { vide(); fin(); ftab(); pre = []; } continue; }
    if (pre) { pre.push(esc(r)); continue; }
    // Une formule sur plusieurs lignes : \[ … \] ou $$ … $$.
    if (mat) { const f = mat[0], i = r.indexOf(f); if (i < 0) { mat.push(r); continue; } h += maths(mat.slice(1).join('\n') + '\n' + r.slice(0, i), true); mat = null; continue; }
    const deb = formules && /^\s*(\\\[|\$\$)(.*)$/.exec(r);
    if (deb) { const f = deb[1] === '$$' ? '$$' : '\\]', i = deb[2].indexOf(f); if (i >= 0 && /^[\s.,;:]*$/.test(deb[2].slice(i + 2))) { vide(); fin(); ftab(); h += maths(deb[2].slice(0, i), true); continue; } if (i < 0) { vide(); fin(); ftab(); mat = [f, deb[2]]; continue; } }
    const x = inl(esc(r.replace(/\u0001/g, '')).replace(/&#(39|34);/g, (m, c) => String.fromCharCode(c)), liens, formules), li = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(x), ti = /^\s*#{1,6}\s+(.*)$/.exec(x);
    if (/^\s*\|.*\|/.test(r)) { vide(); fin(); if (!/^[\s|:-]+$/.test(r)) (tab ||= []).push(x.trim().replace(/^\||\|$/g, '').split('|').map(y => y.trim())); continue; }
    ftab();
    if (li) { vide(); const g = li[1] ? 'ol' : 'ul'; if (l !== g) { fin(); h += li[1] && li[1] !== '1' ? `<ol start="${li[1]}">` : `<${g}>`; l = g; } h += `<li>${li[2]}</li>`; }
    else if (ti) { vide(); fin(); h += `<h3>${ti[1]}</h3>`; }
    else if (!r.trim()) vide();
    else if (/^\s*([-*_])\1{2,}\s*$/.test(r)) { vide(); fin(); }
    else { fin(); p.push(x); }
  }
  if (pre) h += bloc(pre);
  if (mat) p.push(esc(mat.slice(1).join(' ')));
  vide(); fin(); ftab();
  return h;
};

/** Texte nu, pour la lecture à voix haute et la copie. */
export const nu = t => t.replace(/```[\s\S]*?```/g, '').replace(/^[\s|:-]+$/gm, '').replace(/\[\d\]/g, '').replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1').replace(/ *\| */g, ', ').replace(/^, |, $/gm, '').replace(/[*_`#]/g, '');

/** Renvois [1] vers les sources d'une recherche. */
export const renvois = (h, s) => s ? h.replace(/\[(\d)\]/g, (m, n) => s[n - 1] ? `<a class="rv" href="${esc(s[n - 1].u)}" target="_blank" rel="noopener noreferrer" aria-label="${L`Source ${n}`}">${n}</a>` : '') : h;

/** Fichier HTML d'une réponse de l'outil « Coder ». `entier` est faux si l'IA s'est arrêtée avant la fin du fichier. */
export const extraire = t => {
  const m = /```(?:html)?\s*\n([\s\S]*?)(```|$)/i.exec(t), d = t.search(/<!doctype|<html/i), brut = m && /<\w/.test(m[1]) ? m[1] : d < 0 ? '' : t.slice(d);
  const h = brut.replace(/<\/html>[\s\S]*$/i, '</html>').trim();
  // Un fichier complet se termine par </html>, ou au moins par la fin du bloc de code.
  return { h, entier: /<\/html>\s*$/i.test(h) || !!m?.[2] && !/<html/i.test(h) };
};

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
