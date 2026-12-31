// La voix de Bob : celle de l'ordinateur, une voix téléchargée, ou un service en ligne. Tout ce qui se lit à voix haute passe par ici.
// Une phrase se prépare pendant que la précédente se dit : on n'attend que la première. Si une voix tombe en panne, celle de l'ordinateur finit le texte.
import { L, LANGUE } from './langue.js';
import { wav } from './dictee.js';
import { phrase } from './reglages.js';
import { phrases } from './voix-coupe.js';
import { VOIX, langueDite, posees } from './voix-liste.js';
import { SERVICES, direEnLigne, voixDuService } from './voix-service.js';

const TAUX = 24000;
/** `S()` : les réglages. `cle(k)` : la clé d'un service. `kid()` : un enfant n'envoie rien en ligne. */
export function voixDeBob({ S, cle, kid, toast }) {
  let tour = 0, pause = false, arreter = null, geler = null, fil = null, nums = 0, recu = 0, occupe = false; const attentes = new Map();
  const reg = () => S().vb || {}, vite = () => ({ '0.8': .85, '1.2': 1.2 })[S().vit] || 1;
  /** Qui parle : '' (l'ordinateur), 'ici' (une voix téléchargée) ou un service. Un choix devenu impossible revient à l'ordinateur. */
  const qui = () => { const q = reg().q || ''; return q === 'ici' ? posees().length ? q : '' : SERVICES[q] && !kid() && cle(q) ? q : ''; };
  const voixIci = l => { const p = posees(), a = p.includes(l) ? l : ''; return a && (VOIX[reg()[a]]?.l === a ? reg()[a] : Object.keys(VOIX).find(k => VOIX[k].l === a)); };

  // ---------- La voix téléchargée ----------
  const demander = (msg, vu) => { fil ||= (() => { const w = new Worker(new URL('voix-locale.js', import.meta.url), { type: 'module' }); const tomber = e => { fil = null; recu = 0; w.terminate(); for (const f of [...attentes.values()]) f({ erreur: e }); attentes.clear(); }; w.onerror = e => { e.preventDefault?.(); tomber(e.message || 'fil'); }; w.onmessage = ({ data: d }) => { if (d.recu) { recu = d.recu; for (const f of attentes.values()) f(d); } else attentes.get(d.n)?.(d); }; w.finir = () => tomber('annule'); return w; })(); const n = ++nums; attentes.set(n, d => { if (d.fin || d.erreur) attentes.delete(n); vu(d); }); fil.postMessage({ n, ...msg }); return n; };
  /** Télécharge la voix d'une langue. Rend une promesse ; `vu` est appelé en chemin. */
  const installer = (l, vu) => new Promise((ok, non) => demander({ prendre: l }, d => { if (d.recu) vu?.(d.recu); else { recu = 0; if (d.erreur) non(new Error(d.erreur)); else { localStorage.setItem('thanksbob-voix-' + l, 1); ok(); } } }));
  const chauffer = () => { if (qui() === 'ici') { const v = voixIci(LANGUE) || voixIci(posees()[0]); if (v) demander({ dire: '', voix: v }, () => {}); } };

  // ---------- Préparer une phrase ----------
  const preparer = (q, t, l, signal) => {
    if (q === 'ici') {
      const v = voixIci(l) || voixIci(LANGUE) || voixIci(posees()[0]), s = { l: [], fin: false, vu: null }; if (!v) return null;
      s.n = demander({ dire: t, voix: v }, d => { if (d.recu) return; if (d.son) s.l.push(d.son); else { s.fin = true; s.erreur = d.erreur; } s.vu?.(); }); return s;
    }
    const v = reg()[q]?.id, p = (async () => direEnLigne(q, cle(q), t, v || (reg()[q] = await voixDuService(q, cle(q), LANGUE).then(l => l[0])).id, l, signal))(); p.catch(() => {}); return p;
  };
  // ---------- Faire entendre ----------
  const element = (b, battre) => new Promise(ok => {
    const u = URL.createObjectURL(b), a = new Audio(u), fin = x => { arreter = geler = null; URL.revokeObjectURL(u); ok(x); };
    a.playbackRate = vite(); a.ontimeupdate = battre; a.onended = () => fin(''); a.onerror = () => fin('panne'); arreter = () => { a.pause(); fin('coupe'); }; geler = p => p ? a.pause() : a.play().catch(() => fin('panne'));
    if (!pause) a.play().catch(() => fin('panne'));
  });
  let ctx = null;
  /** Les morceaux d'une phrase se suivent dès qu'ils arrivent. À une autre vitesse, la phrase attend d'être entière, pour garder la hauteur de la voix. */
  const morceaux = async (s, battre) => {
    const entier = () => new Promise(ok => { const v = () => s.fin && ok(''); s.vu = v; arreter = () => ok('coupe'); v(); });
    if (vite() !== 1) { if (await entier()) return 'coupe'; if (s.erreur) return 'panne'; if (!s.l.length) return ''; const n = new Float32Array(s.l.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of s.l) { n.set(x, i); i += x.length; } return element(wav(n, TAUX), battre); }
    ctx ||= new AudioContext({ sampleRate: TAUX }); if (!pause) await ctx.resume();
    return new Promise(ok => {
      let t = 0, i = 0, reste = 0; const joues = new Set(), h = setInterval(() => { if (joues.size && !pause) battre(); }, 120), fin = x => { clearInterval(h); arreter = geler = null; s.vu = null; for (const n of joues) try { n.stop(); } catch {} ok(x); };
      arreter = () => fin('coupe'); geler = p => p ? ctx.suspend() : ctx.resume();
      s.vu = () => {
        for (; i < s.l.length; i++) { const b = ctx.createBuffer(1, s.l[i].length, TAUX), n = ctx.createBufferSource(); b.copyToChannel(s.l[i], 0); n.buffer = b; n.connect(ctx.destination); t = Math.max(t, ctx.currentTime + .03); n.start(t); t += b.duration; reste++; joues.add(n); n.onended = () => { joues.delete(n); if (!--reste && s.fin && i === s.l.length) fin(''); }; }
        if (s.erreur) fin('panne'); else if (s.fin && !reste) fin('');
      }; s.vu();
    });
  };
  const ordinateur = (p, battre, langue) => new Promise(ok => {
    // Certaines voix ne disent jamais qu'elles ont fini : passé un temps large, on continue.
    const u = phrase(p, S(), langue); let s = 0, dit = false; const h = setInterval(() => { if (pause) return; s += .5; if (!dit && s >= 1.5 && !speechSynthesis.getVoices().length) fin('panne'); else if (s > 6 + p.length * .16) { fin(''); speechSynthesis.cancel(); } }, 500), fin = x => { clearInterval(h); arreter = geler = null; ok(x); };
    arreter = () => fin('coupe'); geler = p => speechSynthesis[p ? 'pause' : 'resume'](); u.onstart = u.onboundary = () => { dit = true; battre(); }; u.onend = () => fin(''); u.onerror = e => fin(/cancel|interrupt/.test(e.error) ? 'coupe' : 'panne'); speechSynthesis.speak(u);
  });
  const taire = () => { tour++; pause = false; occupe = false; if (fil) fil.postMessage({ stop: nums }); arreter?.(); try { speechSynthesis.resume(); speechSynthesis.cancel(); } catch {} };
  /** Des phrases trop courtes demandées une à une à un service hachent la voix : les suivantes partent ensemble. */
  const grouper = l => { const r = []; for (const p of l) if (r.length > 1 && r.at(-1).length + p.length < 240) r[r.length - 1] += ' ' + p; else r.push(p); return r; };
  /** Lit un texte. Rend '' (fini), 'coupe' ou 'panne' (aucune voix ici). */
  const lire = async (t, battre = () => {}, langue = '') => {
    // Une phrase trop courte pour se reconnaître (« Hello, Bob. ») garde la langue du texte entier.
    taire(); const base = langue || langueDite(t, LANGUE), n = tour, stop = new AbortController(); occupe = true; let q = qui(), l = phrases(t, q === 'ici' ? 150 : 220); if (q && q !== 'ici') l = grouper(l);
    const suite = new Map(), prend = i => { if (q && l[i] && !suite.has(i)) suite.set(i, preparer(q, l[i], langueDite(l[i], base), stop.signal)); };
    try {
      for (let i = 0; i < l.length; i++) {
        let r = 'panne', dit = '';
        if (q) try {
          prend(i); const s = suite.get(i); suite.delete(i);
          if (q === 'ici') { prend(i + 1); r = s ? await morceaux(s, battre) : 'panne'; if (s?.erreur) console.error('voix', s.erreur); }
          else { const b = await Promise.race([s, new Promise(ok => { arreter = () => ok(null); })]); if (n !== tour) return 'coupe'; prend(i + 1); r = await element(b, battre); }
        } catch (e) { if (n !== tour) return 'coupe'; console.error(e); dit = e.dit || ''; }
        if (n !== tour) return 'coupe';
        if (r === 'panne') {
          if (q) { q = ''; stop.abort(); toast((dit || L`La voix choisie n’a pas marché.`) + ' ' + L`Bob continue avec la voix de l’ordinateur.`); }
          if (!speechSynthesis.getVoices().length) await new Promise(ok => setTimeout(ok, 300)); if (n !== tour) return 'coupe';
          r = await ordinateur(l[i], battre, langueDite(l[i], base)); if (n !== tour) return 'coupe';
        }
        if (r) return r;
      }
      return '';
    } catch (e) { console.error(e); return n === tour ? 'panne' : 'coupe'; } finally { stop.abort(); if (n === tour) occupe = false; }
  };
  return { lire, taire, chauffer, installer, qui, voixIci, recu: () => recu, parle: () => occupe || !!globalThis.speechSynthesis?.speaking,
    geler(p) { pause = p; geler?.(p); }, fermer: () => fil?.finir() };
}
