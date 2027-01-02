// La voix de Bob faite par un service en ligne, avec la clé de la personne. Le texte lu part chez ce service, jamais chez Working Bob.
// OpenAI n'y est pas : ses voix à la demande s'arrêtent le 6 janvier 2027.
import { L } from './langue.js';

const REG = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', de: 'de-DE', ja: 'ja-JP', ko: 'ko-KR' };
const porteur = c => ({ Authorization: 'Bearer ' + c }), b64 = (s, type) => new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))], { type });
const court = l => String(l || '').toLowerCase().split(/[-_]/)[0].replace(/^gb$/, 'en');
/** Chez OpenRouter, le nom d'une voix porte sa langue : « fr-FR-Marc », « aura-2-agathe-fr », « fr_marie_neutral ». */
export function voixOR(modeles) {
  const l = [];
  for (const m of modeles) for (const v of m.supported_voices || []) {
    let x = /^([a-z]{2})-([A-Z]{2})-([^:]+)/.exec(v); if (x) { l.push({ id: `${m.id}|${v}`, n: x[3], l: x[1], d: x[2] === 'GB' ? 'gb' : x[2] === 'US' ? 'us' : '', m: m.name || m.id }); continue; }
    x = /^aura-2-([a-z]+)-([a-z]{2})$/.exec(v) || /^(?:en|fr|gb)_([a-z]+)_neutral$/.exec(v) && [0, /_([a-z]+)_/.exec(v)[1], v.slice(0, 2)]; if (x) l.push({ id: `${m.id}|${v}`, n: x[1][0].toUpperCase() + x[1].slice(1), l: court(x[2]), d: x[2] === 'gb' ? 'gb' : '', m: m.name || m.id });
  }
  // Une même voix existe chez plusieurs modèles : la première suffit.
  const vu = new Set(); return l.filter(v => { const k = v.n + v.l + v.m.split(/[/:]/)[0]; return !vu.has(k) && vu.add(k); });
}
/** Chaque service : ses voix, puis comment dire un texte. Une voix : { id, n : son nom, l : sa langue maternelle ('*' : toutes), d : une précision }. */
export const SERVICES = {
  elevenlabs: { n: 'ElevenLabs', cle: 'https://elevenlabs.io/app/settings/api-keys', forme: /^\S{20,200}$/, tete: c => ({ 'xi-api-key': c }),
    liste: () => 'https://api.elevenlabs.io/v2/voices?page_size=100',
    voix: j => (j.voices || []).map(v => { const w = v.verified_languages || [], a = v.labels?.language || (/american|british|australian|irish|english/i.test(v.labels?.accent || '') ? 'en' : ''); return { id: v.voice_id, n: v.name, l: court(a) || court(w[0]?.language), d: [v.labels?.accent, v.labels?.gender].filter(Boolean).join(', '), m: '' }; }),
    dire: (t, v, l) => [`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(v)}?output_format=mp3_44100_128`, { text: t, model_id: 'eleven_flash_v2_5', ...l ? { language_code: l } : {} }] },
  mistral: { n: 'Mistral', cle: 'https://console.mistral.ai/api-keys', tete: porteur,
    liste: () => 'https://api.mistral.ai/v1/audio/voices?limit=100&type=all',
    voix: j => (j.items || []).map(v => ({ id: v.id, n: v.name, l: court(v.languages?.[0]), d: /gb/i.test(v.languages?.[0]) ? 'gb' : '' })),
    dire: (t, v) => ['https://api.mistral.ai/v1/audio/speech', { model: 'voxtral-mini-tts-2603', input: t, voice_id: v, response_format: 'mp3' }], son: async r => b64((await r.json()).audio_data, 'audio/mpeg') },
  google: { n: 'Gemini', cle: 'https://aistudio.google.com/apikey', tete: c => ({ 'x-goog-api-key': c }),
    liste: l => `https://generativelanguage.googleapis.com/v1beta/voices?page_size=100&language_code=${REG[l] || l}`,
    voix: j => (j.voices || []).map(v => ({ id: v.id || String(v.name || '').split('/').at(-1), n: v.display_name || v.id, l: court(v.language_code), d: v.accent || '' })),
    dire: (t, v) => ['https://generativelanguage.googleapis.com/v1beta/interactions', { model: 'gemini-3.8-flash-tts', input: [{ type: 'user_input', content: [{ type: 'text', text: t }] }], response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice: v }] } }],
    son: async r => b64((await r.json()).steps.filter(s => s.type === 'model_output').flatMap(s => s.content).findLast(c => c.type === 'audio').data, 'audio/wav') },
  xai: { n: 'Grok', cle: 'https://console.x.ai', tete: porteur, liste: () => 'https://api.x.ai/v1/tts/voices',
    voix: j => (j.voices || []).map(v => ({ id: v.voice_id, n: v.name || v.voice_id, l: '*', d: '' })),
    dire: (t, v, l) => ['https://api.x.ai/v1/tts', { text: t, voice_id: v, language: l || 'auto' }] },
  openrouter: { n: 'OpenRouter', cle: 'https://openrouter.ai/settings/keys', tete: porteur, liste: () => 'https://openrouter.ai/api/v1/models?output_modalities=speech', voix: j => voixOR(j.data || []),
    dire: (t, v) => { const [model, voice] = v.split('|'); return ['https://openrouter.ai/api/v1/audio/speech', { model, voice, input: t, response_format: 'mp3' }]; } },
};
const rate = t => Object.assign(new Error(t), { dit: t });
async function demander(k, cle, url, corps, signal, va) {
  const e = SERVICES[k]; let r;
  try { r = await va(url, { method: corps ? 'POST' : 'GET', headers: { ...e.tete(cle), ...corps ? { 'Content-Type': 'application/json' } : {} }, ...corps ? { body: JSON.stringify(corps) } : {}, credentials: 'omit', signal: AbortSignal.any([AbortSignal.timeout(30000), ...signal ? [signal] : []]) }); }
  catch (x) { if (signal?.aborted) throw x; console.error(x); throw rate(L`${e.n} ne répond pas. Vérifiez votre connexion.`); }
  if (r.ok) return r;
  const t = await r.text().catch(() => ''); console.error('voix', k, r.status, t.slice(0, 300));
  throw rate(/missing_permissions/.test(t) ? L`Votre clé ${e.n} n’a pas le droit de parler. Sur son site, donnez-lui « Text to Speech » et la lecture des voix (« Voices »).`
    : r.status === 402 || /insufficient_quota|quota_exceeded|paid_plan_required/.test(t) ? L`Votre compte ${e.n} n’a plus de crédit, ou cette voix demande une offre payante.` : r.status === 401 || r.status === 403 ? L`${e.n} a refusé votre clé. Reliez-la à nouveau.` : r.status === 429 ? L`${e.n} reçoit trop de demandes de votre compte. Attendez une minute.` : L`${e.n} n’a pas pu lire ce texte.`);
}
/** Les voix du compte, celles de la langue `l` d'abord : `ici` dit si la voix a l'accent de cette langue. */
export async function voixDuService(k, cle, l, va = fetch) {
  const e = SERVICES[k], v = e.voix(await (await demander(k, cle, e.liste(l), null, null, va)).json()).filter(v => v.id && v.n).map(v => ({ ...v, ici: v.l === l || v.l === '*' }));
  return v.sort((a, b) => b.ici - a.ici);
}
/** Le son d'un texte (Blob). Une panne porte `dit`, la phrase à montrer. */
export async function direEnLigne(k, cle, t, v, l, signal, va = fetch) {
  const e = SERVICES[k], r = await demander(k, cle, ...e.dire(t, v, l), signal, va);
  try { return e.son ? await e.son(r) : await r.blob(); } catch (x) { if (signal?.aborted) throw x; console.error(x); throw rate(L`${e.n} n’a pas pu lire ce texte.`); }
}
