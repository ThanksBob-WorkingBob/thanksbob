// Relais des grands modèles : rien d'autre que du texte et des images jointes ne part chez l'hébergeur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { messagesSurs, outilsSurs } from '../supabase/functions/ia/controle.ts';

const IMAGE = 'data:image/jpeg;base64,AAAA';
const avecImage = url => [{ role: 'user', content: [{ type: 'text', text: 'Que voyez-vous ?' }, { type: 'image_url', image_url: { url } }] }];

test('une discussion simple passe telle quelle', () => {
  const l = [{ role: 'system', content: 'Tu es Bob.' }, { role: 'user', content: 'Bonjour' }, { role: 'assistant', content: 'Bonjour !' }];
  assert.deepEqual(messagesSurs(l), { messages: l, images: 0 });
});

test('une image jointe passe et se compte', () => {
  assert.equal(messagesSurs(avecImage(IMAGE)).images, 1);
});

test('une adresse à télécharger est refusée, quelle que soit l’écriture', () => {
  for (const url of ['http://169.254.169.254/latest/meta-data', 'https://exemple.fr/a.png', 'file:///etc/passwd', ' data:image/png;base64,AAAA', 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,AA AA']) {
    assert.equal(messagesSurs(avecImage(url)), null, url);
  }
  // L'ancien contrôle lisait le texte brut : un espace suffisait à le tromper.
  const brut = '[{"role":"user","content":[{"type":"image_url","image_url": {"url": "http://10.0.0.1/"}}]}]';
  assert.equal(messagesSurs(JSON.parse(brut)), null);
});

test('les autres façons de faire télécharger sont refusées', () => {
  const autres = [
    { type: 'image_url', image_url: 'http://10.0.0.1/' },
    { type: 'input_image', image_url: 'http://10.0.0.1/' },
    { type: 'video_url', video_url: { url: 'http://10.0.0.1/' } },
    { type: 'audio_url', audio_url: { url: 'http://10.0.0.1/' } },
    { type: 'file', file: { file_id: 'x' } },
    { type: 'text', text: 'ok', image_url: { url: 'http://10.0.0.1/' } },
  ];
  for (const p of autres.slice(0, 5)) assert.equal(messagesSurs([{ role: 'user', content: [p] }]), null, p.type);
  // Un champ en trop n'est pas recopié.
  assert.deepEqual(messagesSurs([{ role: 'user', content: [autres[5]] }]).messages[0].content, [{ type: 'text', text: 'ok' }]);
  assert.deepEqual(messagesSurs([{ role: 'user', content: 'a', images: ['http://10.0.0.1/'] }]).messages, [{ role: 'user', content: 'a' }]);
});

test('une image n’est acceptée que dans un message de la personne', () => {
  for (const role of ['system', 'assistant', 'tool']) assert.equal(messagesSurs([{ role, tool_call_id: 'a', content: [{ type: 'image_url', image_url: { url: IMAGE } }] }]), null, role);
});

test('les appels d’outils gardent leur forme', () => {
  const l = [
    { role: 'user', content: 'Mes mails ?' },
    { role: 'assistant', content: '', tool_calls: [{ id: 'appel00', type: 'function', function: { name: 'chercher', arguments: '{"q":"facture"}' } }] },
    { role: 'tool', tool_call_id: 'appel00', content: 'Rien.' },
  ];
  assert.deepEqual(messagesSurs(l).messages, l);
  assert.equal(messagesSurs([{ role: 'assistant', content: null, tool_calls: l[1].tool_calls }]).messages[0].content, '');
  assert.equal(messagesSurs([{ role: 'tool', content: 'x' }]), null);
  assert.equal(messagesSurs([{ role: 'assistant', content: '', tool_calls: [{ id: 'a', function: { name: 'x', arguments: {} } }] }]), null);
});

test('les formes inconnues sont refusées', () => {
  for (const x of [null, 'texte', [], [null], [{ role: 'developer', content: 'a' }], [{ role: 'user' }], [{ role: 'user', content: 3 }], [{ role: 'user', content: [null] }], Array(201).fill({ role: 'user', content: 'a' })]) {
    assert.equal(messagesSurs(x), null, JSON.stringify(x)?.slice(0, 60));
  }
});

test('les outils sont reconstruits, seize au plus', () => {
  const o = { type: 'function', function: { name: 'chercher', description: 'Cherche', parameters: { type: 'object', properties: {} } } };
  assert.deepEqual(outilsSurs([{ ...o, autre: 1 }]), [o]);
  assert.deepEqual(outilsSurs(undefined), []);
  assert.equal(outilsSurs(Array(20).fill(o)).length, 16);
  for (const x of ['a', [{ type: 'web_search' }], [{ type: 'function', function: { name: 'a b' } }], [{ type: 'function', function: { name: 'a', parameters: 'x' } }]]) assert.equal(outilsSurs(x), null);
});
