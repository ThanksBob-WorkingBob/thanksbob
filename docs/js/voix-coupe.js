// Ce qui se dit, coupé aux silences, et ce que Bob raconte. Sans rien du navigateur : s'essaie seul (tests/voix.test.mjs).
import { L } from './langue.js';
import { nu } from './texte.js';
import { aRelire } from './ensemble.js';

const TAUX = 16000;
export const force = b => { let s = 0; for (const x of b) s += x * x; return Math.sqrt(s / (b.length || 1)); };
/** Coupe le son en morceaux, à chaque silence. `silence` : le temps sans parler, en secondes, qui termine un morceau.
 *  Le bruit de la pièce est mesuré en continu : un ventilateur ne compte pas pour une voix. */
export class Coupe {
  constructor({ silence = .7, long = 14, max = 24 } = {}) { Object.assign(this, { silence, long, max, bruit: .004 }); this.vider(); }
  vider() { this.avant = []; this.l = []; this.parle = false; this.tu = this.voix = this.duree = 0; }
  get seuil() { return Math.max(.009, Math.min(.05, this.bruit * 2.8)); }
  /** Ajoute un bloc de son. Rend le morceau (Float32Array) qui vient de se finir, ou null. */
  pousse(b) {
    const f = force(b), d = b.length / TAUX, fort = f > this.seuil * (this.parle ? .6 : 1);
    // Le bruit baisse tout de suite et remonte lentement, plus lentement encore pendant qu'on parle.
    this.bruit = f < this.bruit ? this.bruit * .8 + f * .2 : Math.min(f, this.bruit * (this.parle ? 1.0008 : 1.01) + 1e-6);
    if (!this.parle) {
      this.avant.push(b); if (this.avant.length > 10) this.avant.shift();
      if (!fort) { this.voix = 0; return null; }
      this.voix += d; if (this.voix < .06) return null;
      this.parle = true; this.l = this.avant; this.avant = []; this.tu = 0; this.duree = this.l.length * d;
      return null;
    }
    this.l.push(b); this.duree += d;
    if (fort) { this.voix += d; this.tu = 0; } else this.tu += d;
    // Une longue phrase se coupe au premier souffle, sinon son texte se ferait attendre.
    return this.tu >= (this.duree > this.long ? Math.min(.25, this.silence) : this.silence) || this.duree >= this.max ? this.finir() : null;
  }
  /** Rend ce qui a été dit jusqu'ici, ou null. Un claquement de porte ne compte pas. */
  finir() {
    const l = this.l, garde = this.parle && this.voix >= .22; this.vider(); if (!garde) return null;
    const s = new Float32Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { s.set(x, i); i += x.length; }
    return s;
  }
}
/** Un texte entendu, sans ce que les moteurs inventent dans un silence. */
export const vraie = t => { t = String(t || '').replace(/[[(♪][^\])♪]{0,60}[\])♪]/g, ' ').replace(/\s+/g, ' ').trim(); return !/[\p{L}\p{N}]/u.test(t) || t.length < 90 && /amara\.org|sous-titr(es|age)\b.*(par|fr|soci)|^merci d.avoir regard|^thanks? (you )?for watching/i.test(t) ? '' : t; };
/** Des phrases courtes : la voix de l'ordinateur s'arrête au milieu d'un texte trop long, et se coupe mieux entre deux phrases. */
export function phrases(t, max = 220) {
  const l = [];
  for (const p of t.split(/\n+/)) for (let s of p.split(/(?<=[.!?…]["»”)]*)\s+|(?<=[。！？])/)) {
    s = s.trim(); if (!/[\p{L}\p{N}]/u.test(s)) continue;
    while (s.length > max) { let i = s.lastIndexOf(',', max); if (i < 60) i = s.lastIndexOf(' ', max); if (i < 60) i = max; l.push(s.slice(0, i + 1).trim()); s = s.slice(i + 1).trim(); }
    if (s) l.push(s);
  }
  return l;
}
/** Des changements attendent un accord : la voix ne le donne jamais, elle dit de cliquer. */
export const attend = c => aRelire(c?.gh) ? L`Les changements vous attendent à l’écran : c’est à vous de cliquer.` : '';
/** Ce que Bob raconte d'une discussion : son nom, les fichiers changés, ce qui attend un accord, puis sa dernière réponse. '' : rien à raconter. */
export function recit(c) {
  const g = c?.ms.findLast(x => !x.me && x.t && !x.e); if (!g) return '';
  const f = (g.gh || []).map(x => String(x.p || '').split('/').at(-1)).filter(Boolean), t = nu(g.t).trim(), l = [];
  if (c.t) l.push(/[.!?…。！？]\s*$/.test(c.t) ? c.t.trim() : c.t.trim() + '.');
  const noms = f.length > 3 ? L`${f.length} fichiers` : f.join(', ');
  if (f.length) l.push(g.fait ? L`J’ai changé ${noms}.` : L`J’ai préparé des changements : ${noms}.`);
  if (t) l.push(t);
  if (attend(c)) l.push(attend(c));
  return l.join('\n');
}
