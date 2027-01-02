// La dictée en ligne : la voix part chez le fournisseur choisi, avec la clé de la personne. Rien ne passe par Working Bob.
import { L } from './langue.js';

export const CODES = { french: 'fr', english: 'en', spanish: 'es', german: 'de', japanese: 'ja', korean: 'ko', italian: 'it', portuguese: 'pt', dutch: 'nl', polish: 'pl', ukrainian: 'uk', russian: 'ru', chinese: 'zh', arabic: 'ar', turkish: 'tr', hindi: 'hi' };
/** Du son en fichier WAV : tous les fournisseurs le lisent. */
export function wav(son, taux = 16000) {
  const b = new ArrayBuffer(44 + son.length * 2), v = new DataView(b), m = (i, t) => [...t].forEach((c, j) => v.setUint8(i + j, c.charCodeAt(0)));
  m(0, 'RIFF'); v.setUint32(4, 36 + son.length * 2, true); m(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, taux, true); v.setUint32(28, taux * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); m(36, 'data'); v.setUint32(40, son.length * 2, true);
  for (let i = 0; i < son.length; i++) { const x = Math.max(-1, Math.min(1, son[i])); v.setInt16(44 + i * 2, x < 0 ? x * 32768 : x * 32767, true); }
  return new Blob([b], { type: 'audio/wav' });
}
const fiche = (champs, f) => { const d = new FormData(); for (const [k, v] of Object.entries(champs)) if (v) d.append(k, v); d.append('file', f, 'voix.wav'); return d; };   // le fichier en dernier : xAI le demande
const base64 = async f => { const o = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); };
/** Un modèle retiré par son éditeur laisse la place au suivant. */
export const ENLIGNE = {
  openai: { n: 'OpenAI', url: 'https://api.openai.com/v1/audio/transcriptions', m: ['gpt-transcribe', 'gpt-4o-transcribe', 'whisper-1'], cle: 'https://platform.openai.com/api-keys', corps: (m, f, l) => fiche({ model: m, [m === 'gpt-transcribe' ? 'languages[]' : 'language']: l }, f) },
  xai: { n: 'Grok', url: 'https://api.x.ai/v1/stt', m: ['grok-voice-transcribe-2.0', ''], cle: 'https://console.x.ai', corps: (m, f, l) => fiche({ model: m, language: l, format: l && 'true' }, f) },
  openrouter: { n: 'OpenRouter', url: 'https://openrouter.ai/api/v1/audio/transcriptions', m: ['openai/gpt-4o-transcribe', 'openai/whisper-large-v3'], cle: 'https://openrouter.ai/settings/keys', corps: async (m, f, l) => JSON.stringify({ model: m, input_audio: { data: await base64(f), format: 'wav' }, ...l ? { language: l } : {} }) },
  elevenlabs: { n: 'ElevenLabs', url: 'https://api.elevenlabs.io/v1/speech-to-text', m: ['scribe_v3', 'scribe_v2', 'scribe_v1'], cle: 'https://elevenlabs.io/app/settings/api-keys', forme: /^\S{20,200}$/, tete: c => ({ 'xi-api-key': c }), corps: (m, f, l) => fiche({ model_id: m, language_code: l }, f) },
};
/** Fait transcrire un son. Une panne porte `dit`, la phrase à montrer. */
export async function transcrireEnLigne(k, cle, son, langue, va = fetch) {
  const e = ENLIGNE[k], f = wav(son), l = CODES[langue] || (Object.values(CODES).includes(langue) ? langue : ''), rate = t => Object.assign(new Error(t), { dit: t });
  for (const [i, m] of e.m.entries()) {
    const corps = await e.corps(m, f, l); let r;
    try { r = await va(e.url, { method: 'POST', headers: { ...e.tete ? e.tete(cle) : { Authorization: 'Bearer ' + cle }, ...typeof corps === 'string' ? { 'Content-Type': 'application/json' } : {} }, body: corps, credentials: 'omit', signal: AbortSignal.timeout(120000) }); }
    catch (x) { console.error(x); throw rate(L`${e.n} ne répond pas. Vérifiez votre connexion.`); }
    if (r.ok) return String((await r.json()).text || '').trim();
    const t = await r.text(); console.error('dictée', r.status, t.slice(0, 300));
    if (i < e.m.length - 1 && [400, 404, 422].includes(r.status)) continue;
    throw rate(r.status === 401 || r.status === 403 ? L`${e.n} a refusé votre clé. Reliez-la à nouveau.` : r.status === 402 || /insufficient_quota|quota_exceeded/.test(t) ? L`Votre compte ${e.n} n’a plus de crédit. Ajoutez-en sur son site.` : r.status === 429 ? L`${e.n} reçoit trop de demandes de votre compte. Attendez une minute.` : L`${e.n} n’a pas pu transcrire votre voix. Réessayez.`);
  }
}
