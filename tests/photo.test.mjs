// Images et documents joints : reconnaître un fichier, savoir quelle IA voit, partager la place, renvoyer les bonnes images.
import test from 'node:test';
import assert from 'node:assert/strict';
import { genre, partager, pieceEntiere, porter, refusVue, tailles, voit, vueDite } from '../docs/js/photo.js';

const o = (...l) => { const b = new Uint8Array(32); let i = 0; for (const x of l) for (const c of typeof x === 'string' ? [...x].map(c => c.charCodeAt(0)) : [x]) b[i++] = c; return b; };
test('le format d’une image se lit dans ses octets, pas dans son nom', () => {
  assert.equal(genre(o(0x89, 'PNG')), 'png'); assert.equal(genre(o(0xff, 0xd8, 0xff, 0xe0)), 'jpeg'); assert.equal(genre(o('GIF89a')), 'gif'); assert.equal(genre(o('RIFF', 1, 2, 3, 4, 'WEBPVP8 ')), 'webp');
  assert.equal(genre(o(0, 0, 0, 32, 'ftypavif')), 'avif'); for (const m of ['heic', 'heix', 'mif1', 'hevc']) assert.equal(genre(o(0, 0, 0, 24, 'ftyp' + m)), 'heic'); assert.equal(genre(o('II*', 0)), 'tiff'); assert.equal(genre(o('BM', 9, 9, 9, 0)), 'bmp');
  for (const x of ['BMW est une marque', '%PDF-1.7', 'PK\x03\x04', 'RIFF1234WAVE', '']) assert.equal(genre(o(x)), '', x); assert.equal(genre(o(0, 0, 0, 24, 'ftypisom')), '', 'une vidéo');
});
test('aucune IA qui voit n’est écartée, aucune IA de texte ne reçoit d’image', () => {
  for (const x of ['gpt-6.3-astra', 'gpt-6-luna', 'gpt-5.4-mini', 'gpt-4o', 'gpt-4.1', 'gpt-4-turbo', 'claude-opus-5-6', 'claude-haiku-5-5', 'google~gemini-4-neon', 'mistral~mistral-5-flash', 'mistral~mistral-small-latest', 'mistral~pixtral-large', 'xai~grok-4.7', 'xai~grok-2-vision', 'groq~meta-llama/llama-4-scout-17b', 'llama3.2-vision:11b', 'qwen3-vl:8b', 'qwen2.5vl:7b', 'qwen3.5:4b', 'gemma3:27b', 'gemma-4-E4B-it', 'deepseek-vl2', 'deepseek-ocr', 'phi-4-multimodal', 'kimi-k2.5', 'glm-4.5v', 'minicpm-v', 'llava:13b', 'une-ia-inconnue']) assert.equal(voit(x), true, x);
  for (const x of ['deepseek~deepseek-v4-pro', 'deepseek~deepseek-chat', 'deepseek-r1:14b', 'groq~openai/gpt-oss-120b', 'groq~llama-3.3-70b-versatile', 'llama3.1:8b', 'llama2', 'qwen3:8b', 'qwen2.5-coder:7b', 'groq~qwen/qwen3-32b', 'mixtral:8x7b', 'mistral:7b', 'mistral~codestral-latest', 'gemma2:9b', 'phi4', 'moonshotai/kimi-k2-instruct', 'xai~grok-3', 'xai~grok-code-fast-1', 'gpt-3.5-turbo']) assert.equal(voit(x), false, x);
});
test('ce que la liste d’un fournisseur dit passe avant le nom', () => {
  assert.equal(vueDite({ architecture: { input_modalities: ['text', 'image'] } }), 1); assert.equal(vueDite({ architecture: { input_modalities: ['text'] } }), 0); assert.equal(vueDite({ capabilities: { vision: true } }), 1); assert.equal(vueDite({ capabilities: { vision: false } }), 0);
  assert.equal(vueDite({ capabilities: ['completion', 'multimodal'] }), 1); assert.equal(vueDite({ capabilities: ['completion'] }), 0); assert.equal(vueDite({ id: 'x' }), undefined);
});
test('un refus d’image se distingue des autres pannes', () => {
  const e = (status, message, recu) => Object.assign(new Error(message), { status, recu });
  for (const [s, m] of [[400, 'Failed to deserialize the JSON body: messages[1]: unknown variant `image_url`, expected `text`'], [404, 'No endpoints found that support image input'], [400, 'this model does not support image input'], [500, 'image input is not supported - hint: you may need to provide the mmproj']]) { assert.ok(refusVue(e(s, m)), m); assert.ok(refusVue(e(s, 'HTTP ' + s, m)), m); }
  for (const [s, m] of [[400, 'image exceeds 5 MB maximum'], [400, 'Could not process image'], [401, 'this key does not support image input'], [429, 'image rate'], [400, 'max_tokens is not supported']]) assert.ok(!refusVue(e(s, m)), m);
});
test('taille : jamais agrandie sauf une image minuscule, jamais de côté nul', () => {
  assert.deepEqual(tailles(8000, 6000, 1568), { w: 1568, h: 1176, W: 1568, H: 1176 }); assert.deepEqual(tailles(900, 600, 1568), { w: 900, h: 600, W: 900, H: 600 }); assert.deepEqual(tailles(5000, 3, 1568), { w: 1568, h: 1, W: 1568, H: 32 }); assert.deepEqual(tailles(1, 1, 1568), { w: 1, h: 1, W: 32, H: 32 });
});
test('plusieurs documents se partagent la place : les courts entiers, les longs coupés, et c’est écrit', () => {
  const r = partager([['long', 'a'.repeat(5000)], ['court', 'b'.repeat(100)], ['autre', 'c'.repeat(5000)]], 3100); assert.deepEqual(r.coupes, ['long', 'autre']); assert.match(r.texte, /b{100}/); assert.equal(r.texte.match(/a{99,}/)[0].length, 1500); assert.match(r.texte, /1500 caractères sur 5000/);
  assert.deepEqual(partager([['un', 'texte']], 100), { texte: 'texte', coupes: [] });
});
test('les images de la discussion repartent : la demande d’abord, les plus récentes ensuite, et le reste est dit', () => {
  const m = (...k) => ({ me: 1, t: 'x', im: k[0], ...k[1] ? { imgs: k.slice(1) } : {} }), a = m('a1', 'a2'), b = m('b1'), c = m('c1', 'c2'), ms = [a, { t: 'r' }, b, { t: 'r' }, c], p = n => porter(ms, n, k => k);
  let r = p(6); assert.deepEqual([a, b, c].map(g => r.get(g).ims.length), [2, 1, 2]); assert.equal(r.get(a).note, '');
  r = p(4); assert.deepEqual([a, b, c].map(g => r.get(g).ims), [['a1'], ['b1'], ['c1', 'c2']]); assert.match(r.get(a).note, /non renvoyées : 1/);
  r = p(1); assert.deepEqual([a, b, c].map(g => r.get(g).ims.length), [0, 0, 1], 'une IA de l’appareil n’en lit qu’une');
  r = p(0); assert.ok([a, b, c].every(g => !r.get(g).ims.length)); assert.match(r.get(c).note, /non transmises : 2/);
  r = porter([a], 6, k => k === 'a1' ? 'x' : null); assert.match(r.get(a).note, /absentes de cet appareil : 1/);
  const g = m(...'0123456789'); assert.equal(porter([g], 3, k => k).get(g).ims.length, 10, 'celles de la demande partent toutes');
});
test('une pièce jointe d’avant (un texte, une image) se lit comme les autres', () => {
  assert.deepEqual(pieceEntiere({ nom: 'n', texte: 't', image: 'i' }), { parle: undefined, son: undefined, docs: [['n', 't']], images: [{ nom: 'n', b: 'i', lu: '' }] }); assert.deepEqual(pieceEntiere(null).images, []);
});
