// Working Bob : ce que les réglages changent à l'écran. L'IA dans le navigateur et sur un téléphone, les clics montrés dans les vidéos, la mise en forme pendant l'écriture,
// les fichiers cités par Bob, les sons, la couleur des groupes, la largeur du panneau par discussion.
import { L } from './langue.js';
import { PONT, pont } from './dossier.js';
import { colorer } from './regles-wb.js';
import * as tailles from './tailles.js';

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|[\w-]+\.localhost)$/i;
/** Une page de cet ordinateur ? L'IA n'ouvre et ne touche que celles-là. */
export const iciMeme = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) && LOCAL.test(x.hostname); } catch { return false; } };
const s = (p, req) => ({ type: 'object', properties: Object.fromEntries(Object.entries(p).map(([k, d]) => [k, { type: /^(x|y|x2|y2)$/.test(k) ? 'integer' : 'string', description: d }])), required: req, additionalProperties: false });
export const OUTILS_NAV = [
  { nom: 'page_ouvrir', dit: 'Open a page of the project running on this computer (localhost only) in the built-in browser. The person sees it. Returns its text.', schema: s({ adresse: 'For example http://localhost:3000/login' }, ['adresse']) },
  { nom: 'page_lire', dit: 'Read the page shown in the built-in browser: its address, its text, its buttons, links and fields with their numbers, and its last errors.', schema: s({}, []) },
  { nom: 'page_cliquer', dit: 'Click an element of the page by its number, given by page_lire.', schema: s({ numero: 'The number.' }, ['numero']) },
  { nom: 'page_ecrire', dit: 'Write in a field of the page by its number, given by page_lire. Never a real password.', schema: s({ numero: 'The number.', texte: 'The text.' }, ['numero', 'texte']) },
];
export const OUTILS_APP = [
  { nom: 'appareil_lire', dit: 'Read what is on the screen of the connected Android device or emulator: one line per element, with its place [x,y].', schema: s({}, []) },
  { nom: 'appareil_geste', dit: 'Act on the Android device: tape (x, y), glisse (x, y to x2, y2), ecrit (texte), or a key: retour, accueil, recents, entree, effacer.', schema: s({ geste: 'tape, glisse, ecrit, retour, accueil, recents, entree or effacer.', x: 'From appareil_lire.', y: 'From appareil_lire.', x2: 'End of the slide.', y2: 'End of the slide.', texte: 'Simple letters, digits and punctuation.' }, ['geste']) },
];
// Dans la page : les éléments utiles sont numérotés à chaque lecture. Le texte d'un mot de passe n'en sort pas.
const LIRE = `(()=>{const v=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width&&r.height&&c.visibility!=='hidden'};const l=[...document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[role=link],[role=tab],[role=checkbox],[contenteditable=true]')].filter(v).slice(0,150);window.__bob=l;return JSON.stringify({u:location.href,t:document.title,x:(document.body?.innerText||'').slice(0,12000),l:l.map((e,i)=>i+': '+e.tagName.toLowerCase()+(e.type?' '+e.type:'')+' '+(e.getAttribute('aria-label')||e.innerText||e.placeholder||e.name||'').replace(/\\s+/g,' ').trim().slice(0,80)+(e.value&&e.type!=='password'&&/INPUT|TEXTAREA|SELECT/.test(e.tagName)?' = '+String(e.value).slice(0,80):''))})})()`;
const CLIQUER = n => `(()=>{const e=window.__bob?.[${n}];if(!e||!e.isConnected)return 0;e.scrollIntoView({block:'center'});e.click();return 1})()`;
const ECRIRE = (n, t) => `(()=>{const e=window.__bob?.[${n}],t=${JSON.stringify(t).replace(/</g, '\\u003c')};if(!e||!e.isConnected)return 0;if(e.type==='password'||e.type==='file')return 2;e.focus();if(e.isContentEditable)e.textContent=t;else{const p=e.tagName==='TEXTAREA'?HTMLTextAreaElement:e.tagName==='SELECT'?HTMLSelectElement:HTMLInputElement;Object.getOwnPropertyDescriptor(p.prototype,'value').set.call(e,t)}e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return 1})()`;
// Pour une vidéo : un rond à chaque clic, et les touches en bas. Rien pour ce qui s'écrit dans un champ de mot de passe.
const MONTRE = v => `(()=>{window.__bobf?.();window.__bobf=null;if(!${v})return;const d=document,z=d.createElement('div');z.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;background:rgba(0,0,0,.82);color:#fff;font:600 20px system-ui;padding:8px 16px;border-radius:10px;opacity:0;transition:opacity .2s';d.documentElement.append(z);let t=0,s='';const c=e=>{const r=d.createElement('div');r.style.cssText='position:fixed;left:'+(e.clientX-22)+'px;top:'+(e.clientY-22)+'px;width:44px;height:44px;border-radius:50%;background:rgba(77,104,255,.45);z-index:2147483647;pointer-events:none';d.documentElement.append(r);r.animate([{transform:'scale(.4)',opacity:1},{transform:'scale(1.2)',opacity:0}],600).onfinish=()=>r.remove()},k=e=>{if(e.target.type==='password'||['Shift','Control','Alt','Meta'].includes(e.key))return;const m=(e.ctrlKey||e.metaKey?'Ctrl + ':'')+(e.altKey?'Alt + ':''),n=e.key===' '?'\\u2423':e.key;s=(m||n.length>1?m+n:s.length>24||/ /.test(s)?n:s+n);z.textContent=s;z.style.opacity=1;clearTimeout(t);t=setTimeout(()=>{z.style.opacity=0;s=''},1200)};addEventListener('pointerdown',c,true);addEventListener('keydown',k,true);window.__bobf=()=>{removeEventListener('pointerdown',c,true);removeEventListener('keydown',k,true);z.remove()}})()`;

/** Une teinte stable pour un nom de groupe ou de projet. */
export const teinteDe = n => { let h = 0; for (const c of String(n)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h % 360; };

export function effetsWb(o, E, { regl, web, naviguer, montrer }, base) {
  const { conv } = o, erreurs = []; let montre = false;

  // ---------- Le navigateur ----------
  const attend = ms => new Promise(ok => setTimeout(ok, ms));
  const page = () => { const w = web(); if (!w) throw new Error('No page is open. Use page_ouvrir first.'); if (!iciMeme(w.getURL())) throw new Error('This page is not on this computer: it cannot be read or used.'); return w; };
  const lire = async () => { const w = page(), r = JSON.parse(await w.executeJavaScript(LIRE)); return `${r.t}\n${r.u}\n\n${r.x}\n\nElements:\n${r.l.join('\n')}${erreurs.length ? '\n\nErrors:\n' + erreurs.slice(-10).join('\n') : ''}`; };
  const calme = async () => { await attend(400); const fin = Date.now() + 10000; for (;;) { const w = web(); if (w && !w.isLoading() || Date.now() > fin) break; await attend(200); } await attend(300); };
  const num = n => { if (!/^\d{1,3}$/.test(String(n))) throw new Error('Give a number from page_lire.'); return +n; };
  const NAV = {
    async page_ouvrir({ adresse }) { const u = /^https?:\/\//.test(adresse) ? adresse : 'http://' + adresse; if (!iciMeme(u)) throw new Error('Only pages of this computer (localhost) can be opened.'); erreurs.length = 0; naviguer(u); await calme(); return lire(); },
    page_lire: () => lire(),
    async page_cliquer({ numero }) { if (!await page().executeJavaScript(CLIQUER(num(numero)), true)) throw new Error('This element is gone. Use page_lire again.'); await calme(); return lire(); },
    async page_ecrire({ numero, texte }) { const r = await page().executeJavaScript(ECRIRE(num(numero), texte), true); if (r === 2) throw new Error('The person must fill this field.'); if (!r) throw new Error('This element is gone. Use page_lire again.'); return 'Done.'; },
  };
  // ---------- Un téléphone Android ----------
  const appareil = async () => { const x = (await pont('appareils')).android.find(x => x.e === 'pret'); if (!x) throw new Error('No Android device is ready.'); return x.id; }, refus = 'The person refused. Do not ask again.';
  const APP = {
    async appareil_lire() { const r = await pont('appareilecran', await appareil()); return r === null ? refus : r || 'Empty screen.'; },
    async appareil_geste({ geste: g, x, y, x2, y2, texte }) { const r = await pont('appareilgeste', await appareil(), g === 'tape' ? { k: g, x, y } : g === 'glisse' ? { k: g, x, y, x2, y2 } : g === 'ecrit' ? { k: g, t: texte } : { k: 'touche', t: g }); if (r === null) return refus; await attend(800); return APP.appareil_lire(); },
  };
  /** Les outils de plus donnés à une IA reliée, selon les réglages. */
  function outilsIa(etape) {
    if (!PONT) return null; const a = regl(), l = [...a.navia ? OUTILS_NAV : [], ...a.appia ? OUTILS_APP : []]; if (!l.length) return null;
    return { outils: l, sait: n => l.some(x => x.nom === n), async executer(n, q) { etape('page', n.startsWith('page') ? q.adresse || L`Navigateur` : L`Téléphone`); return (NAV[n] || APP[n])(q); } };
  }
  function pageWeb(w) {
    if (!w.bobErreurs) { w.bobErreurs = 1; w.addEventListener('console-message', e => { if (e.level === 3 || e.level === 'error') { erreurs.push(String(e.message).slice(0, 300)); erreurs.splice(0, erreurs.length - 30); } }); }
    if (montre) w.executeJavaScript(MONTRE(true)).catch(e => console.error(e));
  }
  /** Les clics et les touches se voient, le temps d'une vidéo : dans la page du navigateur et dans Working Bob. */
  function montreClics(v) {
    montre = v; const w = web(); if (w) w.executeJavaScript(MONTRE(v)).catch(e => console.error(e));
    for (const [n, f] of [['pointerdown', rond], ['keydown', touche]]) v ? addEventListener(n, f, true) : removeEventListener(n, f, true);
  }
  const rond = e => { const r = document.createElement('div'); r.className = 'clicvu'; r.style.left = e.clientX - 22 + 'px'; r.style.top = e.clientY - 22 + 'px'; document.body.append(r); setTimeout(() => r.remove(), 600); };
  let tt = 0; const touche = e => { if (e.target.type === 'password' || !(e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; let z = document.querySelector('.touchevue'); if (!z) { z = document.createElement('div'); z.className = 'touchevue'; z.setAttribute('aria-hidden', 'true'); document.body.append(z); } z.textContent = (e.ctrlKey || e.metaKey ? 'Ctrl + ' : '') + (e.altKey ? 'Alt + ' : '') + e.key; clearTimeout(tt); tt = setTimeout(() => z.remove(), 1200); };

  // ---------- Sons ----------
  function son(k) {
    try { const c = new AudioContext(), t = c.currentTime; for (const [f, d, v] of { doux: [[520, .35, .05], [660, .4, .04]], cloche: [[1320, .9, .06], [1980, .6, .03]] }[k] || [[880, .15, .08]]) { const x = c.createOscillator(), g = c.createGain(); x.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); x.connect(g).connect(c.destination); x.start(); x.stop(t + d); } setTimeout(() => c.close(), 1200); } catch (e) { console.error(e); }
  }

  // ---------- Écriture mise en forme : le même texte, coloré, derrière celui qu'on tape ----------
  function riche(z) {
    const on = o.wb() && regl().riche && z, a = document.querySelector('#riche'); if (!on) { a?.remove(); z?.classList.remove('riche'); return; }
    let r = a; if (!r || r.nextElementSibling !== z) { a?.remove(); r = document.createElement('div'); r.id = 'riche'; r.setAttribute('aria-hidden', 'true'); z.before(r); z.classList.add('riche'); z.addEventListener('scroll', () => { r.scrollTop = z.scrollTop; }); }
    r.innerHTML = colorer(z.value); const c = getComputedStyle(z); for (const k of ['font', 'lineHeight', 'letterSpacing', 'padding', 'textAlign']) r.style[k] = c[k]; Object.assign(r.style, { left: z.offsetLeft + z.clientLeft + 'px', top: z.offsetTop + z.clientTop + 'px', width: z.clientWidth + 'px', height: z.clientHeight + 'px' }); r.scrollTop = z.scrollTop;
  }
  document.addEventListener('input', e => { if (e.target.id === 'say') riche(e.target); }); addEventListener('resize', () => riche(document.querySelector('#say')));

  // ---------- Après chaque affichage ----------
  let filVu = null;
  function habiller() {
    const a = regl(), c = E.S.v === 'chat' && conv(), r = document.documentElement, on = o.wb();
    riche(document.querySelector('#say'));
    const g = on && a.groupefond && c && (c.grp || c.gh?.d); r.classList.toggle('grpfond', !!g); if (g) r.style.setProperty('--grpt', teinteDe(g)); else r.style.removeProperty('--grpt');
    const v = on && +a.verre || 100; r.classList.toggle('verre', v < 100); if (v < 100) r.style.setProperty('--verre', Math.max(50, v) + '%'); else r.style.removeProperty('--verre');
    if (on && a.apercuh) r.dataset.ap = a.apercuh; else delete r.dataset.ap;
    // La largeur du panneau de droite : celle de cette discussion, si la personne le veut.
    if (on && a.panfil) { const k = c ? String(c.id) : ''; if (k !== filVu) { filVu = k; tailles.pourFil(k); } } else if (filVu !== null) { filVu = null; tailles.pourFil(''); }
    if (on && PONT && a.oufichier !== 'non' && c?.gh?.local) for (const x of document.querySelectorAll('.ai :not(pre)>code:not([data-a]):not([data-vu])')) { x.dataset.vu = 1; const m = /^([\w@.()[\]\-/ ]+\.\w{1,8})(?::(\d+))?$/.exec(x.textContent), p = m && o.fichierDe(m[1]); if (p) { x.dataset.a = `atcite:${encodeURIComponent(p)}:${m[2] || ''}`; x.setAttribute('role', 'button'); x.tabIndex = 0; } }
  }
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('code[data-a]')) e.target.click(); });
  // Les pull requests s'ouvrent ici, si la personne l'a choisi.
  document.addEventListener('click', e => { const a = e.target.closest?.('.sui'); if (a && PONT && regl().prici && o.wb()) { e.preventDefault(); o.X.go('home'); naviguer(a.href); } }, true);
  return { ...base, outilsIa, pageWeb, montreClics, son, habiller, montrer };
}
