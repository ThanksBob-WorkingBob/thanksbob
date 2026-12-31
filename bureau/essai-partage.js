// Working Bob dans la vraie application : partager un classeur avec quelqu'un. Fausse IA, faux serveur, une seconde personne simulée.
import { _electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repondeur } from './banc.js';

const ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), ci = !!process.env.GITHUB_ACTIONS, win = process.platform === 'win32'; mkdirSync(PHOTOS, { recursive: true });
let rates = 0; const note = (t, c = true) => { if (!c) rates++; const m = `${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`; console.log(ci ? `::${c ? 'notice' : 'error'}::${m}` : m); };
const attends = ms => new Promise(r => setTimeout(r, ms)), jusqua = async f => { for (let i = 0; i < 60; i++) { if (await Promise.resolve().then(f).catch(() => 0)) return true; await attends(250); } return false; };
process.on('unhandledRejection', e => { note(String(e?.message || e).slice(0, 700), false); process.exit(1); });

const dossier = (nom, f) => { const d = join(mkdtempSync(join(tmpdir(), 'cls-')), nom); mkdirSync(d); for (const [p, h] of Object.entries(f)) writeFileSync(join(d, p), h); for (const a of [['init', '-q', '-b', 'main'], ['add', '-A'], ['-c', 'user.name=E', '-c', 'user.email=e@exemple.fr', 'commit', '-qm', 'Début']]) execFileSync('git', ['-C', d, ...a]); return d; };
const SITE = dossier('site', { 'accueil.js': 'export const port = 80;\n' }), API = dossier('api', { 'serveur.js': 'export const port = 3000;\n' });
const a = await _electron.launch({ args: [ICI, ...process.platform === 'linux' ? ['--no-sandbox'] : [], 'thanksbob://workingbob'], env: { ...process.env, ...win ? {} : { HOME: mkdtempSync(join(tmpdir(), 'maison-')) }, THANKSBOB_DONNEES: mkdtempSync(join(tmpdir(), 'donnees-')) } });
const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + e.message, false)); p.on('console', m => m.type() === 'error' && console.log('   ', m.text().slice(0, 300)));
await a.evaluate(({ BrowserWindow, dialog }, D) => { BrowserWindow.getAllWindows()[0].setContentSize(1600, 940); globalThis.choisi = D; globalThis.demandes = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [globalThis.choisi] }); dialog.showMessageBox = async (...x) => { globalThis.demandes.push(x.at(-1).message); return { response: 0, checkboxChecked: false }; }; }, SITE); repondeur(a, p); p.setDefaultTimeout(8000);
await p.waitForSelector('.wbd', { timeout: 30000 }); await p.evaluate(() => { localStorage['thanksbob-langue'] = 'fr'; location.reload(); }); await attends(1500); await p.waitForSelector('.wbd', { timeout: 15000 });
const action = async x => { await p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.querySelector('#app').append(b); b.click(); b.remove(); }, x); await attends(350); };

// Fausses IA : ce qu'elles répondent, dans l'ordre.
const vus = [], R = [], tetes = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' }; let n = 0;
await a.context().route(/api\.anthropic\.com/, async r => {
  const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...tetes, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (q.url().includes('/models')) return r.fulfill({ headers: tetes, json: { data: [{ type: 'model', id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', max_input_tokens: 1000000 }], has_more: false } });
  vus.push(q.postDataJSON()); const l = R.shift() || ['(rien de prévu)'], outils = l.some(x => typeof x !== 'string');
  const ev = [{ type: 'message_start', message: { id: 'm' + ++n, type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 900, output_tokens: 1 } } }, ...l.flatMap((x, i) => typeof x === 'string'
    ? [{ type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: i, delta: { type: 'text_delta', text: x } }, { type: 'content_block_stop', index: i }]
    : [{ type: 'content_block_start', index: i, content_block: { type: 'tool_use', id: 'o' + n + i, name: x[0], input: {} } }, { type: 'content_block_delta', index: i, delta: { type: 'input_json_delta', partial_json: JSON.stringify(x[1]) } }, { type: 'content_block_stop', index: i }]), { type: 'message_delta', delta: { stop_reason: outils ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 20 } }, { type: 'message_stop' }];
  await attends(120); return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: ev.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') });
});
await action('procle:anthropic'); await p.fill('#pk', 'sk-ant-essai-' + 'a'.repeat(30)); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });
const calme = () => jusqua(() => p.evaluate(() => !document.querySelector('#vif'))), dire = async t => { await p.fill('#say', t); await p.click('[data-a="send"]'); await attends(700); await calme(); await attends(300); }, corps = () => p.innerText('body');
const recu = () => JSON.stringify(vus.at(-1).messages);   // tout ce que l'IA a sous les yeux

const photo = x => p.screenshot({ path: join(PHOTOS, `partage-${x}.png`) }), tout = () => JSON.stringify(vus.at(-1)), visible = x => p.isVisible(x);
const toast = () => p.innerText('#toast').catch(() => ''), cls = async n => (await p.$$eval('nav.side .clnom', (l, n) => l.find(x => x.innerText.trim() === n)?.dataset.a.split(':')[1], n));

// ---------- Un classeur, une discussion, une instruction, un souvenir, un fichier ----------
await p.click('[data-a="atdossier"]'); await p.waitForSelector('.sousay [data-a="depotplus"]'); R.push(['Le flan coûte 3,40 €.']); await dire('Combien coûte le flan ?');
await p.hover('nav.side .gpr'); await p.click('nav.side [data-a^="clsdepot:"]'); await p.fill('#cln', 'Boulangerie'); await p.click('[data-a^="clsok"]'); await attends(400); const A = await cls('Boulangerie');
for (const t of ['Les prix sont en euros, taxes comprises', 'Écrire en français très simple']) { await action('clsinstr:' + A); await p.fill('#clx', t); await p.click('#dlg [data-a^="clsinstrok"]'); await attends(200); } await action('clsmem:' + A); await p.fill('#mt', 'Le fournil ferme le lundi'); await p.click('#dlg [data-a^="clsmemok"]');
await action('clsva:' + A + ':fich'); { const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-a^="clsfplus"]')]); await ch.setFiles({ name: 'tarifs.csv', mimeType: 'text/csv', buffer: Buffer.from('produit;prix\ncroissant;1,20\n') }); await jusqua(async () => /tarifs\.csv/.test(await corps())); }

// ---------- Partager avec quelqu'un : un faux serveur, qui ne voit que du chiffré, et une seconde personne ----------
const P = await import('../docs/js/partage-classeur.js'), Y = await import('../docs/js/synchro.js'), srv = new Map(), jetons = new Map(), envois = [];
const rpc = (q, f, b) => {
  const x = srv.get(b.p), d = x?.m[q]?.droit; if (f === 'partage_creer') { const id = crypto.randomUUID(); srv.set(id, { version: 1, donnees: b.p_donnees, m: { [q]: { droit: 'proprio', nom: b.p_nom } } }); return id; }
  if (f === 'partage_entrer') { const j = jetons.get(b.p_jeton); jetons.delete(b.p_jeton); if (!j) return null; srv.get(j.p).m[q] = { droit: j.droit, nom: b.p_nom }; return j.p; } if (f === 'partage_lire') return !d ? null : { version: x.version, donnees: x.version === b.p_version ? null : x.donnees, droit: d, membres: Object.entries(x.m).map(([u, y]) => ({ u, ...y, moi: u === q })) };
  if (f === 'partage_ecrire') { if (!['proprio', 'modifier'].includes(d)) throw new Error('interdit'); if (x.version !== b.p_version) return false; x.version++; x.donnees = b.p_donnees; return true; } if (f === 'partage_nom') x.m[q].nom = b.p_nom; if (f === 'partage_inviter') jetons.set(b.p_jeton, { p: b.p, droit: b.p_droit });
  if (f === 'partage_droit') { if (b.p_droit) x.m[b.p_qui].droit = b.p_droit; else delete x.m[b.p_qui]; } if (f === 'partage_supprimer') srv.delete(b.p); return null;
};
await a.context().route(/supabase\.co/, async r => { const q = r.request(), t = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'cross-origin-resource-policy': 'cross-origin' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: t }); const f = /rpc\/(\w+)/.exec(q.url())?.[1]; if (!f?.startsWith('partage_')) return r.fulfill({ status: 404, headers: t, json: {} }); envois.push(q.postData()); return r.fulfill({ headers: t, json: rpc('moi', f, q.postDataJSON()) }); });
await action('clsva:' + A + ':regl'); note('partage : rien n’est promis sans compte', !/Peut modifier/.test(await corps()));
await p.evaluate(() => { localStorage['thanksbob-compte'] = JSON.stringify({ 1: { cle: 'x.' + btoa('{"sub":"moi","aal":"aal1"}') + '.x', suite: 's', fin: Date.now() + 9e8, email: 'essai@exemple.fr' } }); }); await attends(700); await p.reload(); await p.waitForSelector('nav.side .clnom', { timeout: 20000 }); await attends(800);
await action('clsva:' + A + ':regl'); await jusqua(() => visible('.clpage [data-a^="clspt:"]')); await p.click('.clpage [data-a^="clspt:"]'); await p.click('#dlg [data-a^="clsptok"]'); await p.waitForSelector('[data-a$=":modifier"]', { timeout: 15000 }); await p.click('[data-a$=":modifier"]'); await p.waitForSelector('#dlg .cs'); await photo('inviter');
const code = await p.innerText('#dlg .cs'), inv = await P.lireInvitation(code); await p.click('#dlg [data-a="shut"]'); note('partage : l’invitation porte la clé, le serveur ne voit que du chiffré', !!inv && !envois.join().includes(inv.cle) && !/fournil|taxes comprises|Boulangerie/.test(envois.join()));
const S2 = { nid: 1, cur: 1, mem: [], chats: [], cls: [{ id: 1, u: 'k2', who: 1, n: '?', gh: [], c: [], pt: { id: inv.id, cle: inv.cle, droit: 'lire' } }] }, k2 = S2.cls[0], T2 = new Map(); rpc('camille', 'partage_entrer', { p_jeton: inv.jeton, p_nom: await P.nomChiffre('Camille', inv) });
const passe2 = () => P.echangerClasseur({ S: () => S2, k: k2, nom: 'Camille', distant: { lire: id => rpc('camille', 'partage_lire', { p: id }), ecrire: (id, v, d) => rpc('camille', 'partage_ecrire', { p: id, p_version: v, p_donnees: d }) }, lire: f => T2.get(f.id), garder: (f, t) => T2.set(f.id, t) });
await passe2(); note('partage : l’autre personne reçoit instructions, souvenirs et fichiers, aucune discussion', k2.n === 'Boulangerie' && k2.c.length === 2 && S2.mem[0]?.t === 'Le fournil ferme le lundi' && /croissant/.test([...T2.values()].join()) && !S2.chats.length);
const flan = await p.$$eval('nav.side .thr>button.cldans', l => l.find(x => /Combien coûte/.test(x.innerText)).dataset.a.slice(5)); await action('clsrecu:' + flan); await p.click('#dlg [data-a^="clsptfil"]'); await attends(200); await jusqua(async () => { await passe2(); return S2.chats.length; }); note('partage : une discussion part quand la personne le décide', S2.chats.length === 1 && /flan/.test(S2.chats[0].t));
S2.chats[0].ms.push({ me: 1, t: 'Et le croissant ?' }); k2.c.push('Tutoyer les clients'); await passe2(); await p.evaluate(() => dispatchEvent(new Event('online'))); await attends(900); await action('open:' + flan); note('partage : le message de l’autre arrive, avec son nom', await jusqua(async () => /Camille[\s\S]*Et le croissant/.test(await corps()))); await photo('partage-fil');
R.push(['1,20 €.']); await dire('Réponds-lui'); note('partage : l’IA sait que ce n’est pas la même personne', /Written by Camille, another person/.test(tout()) && /Tutoyer les clients/.test(tout())); await action('clsva:' + A + ':regl'); await photo('personnes'); note('partage : chacun avec son droit', /Vous[\s\S]*Propriétaire[\s\S]*Camille/.test(await p.innerText('.clpage'))); await p.click('.clpage [data-a^="clsptnon"]'); await attends(400); note('partage : une personne retirée ne lit plus rien', await passe2().then(() => false, e => e.message === 'sorti'));
{ const cle = Y.nouveauCode(), id = crypto.randomUUID(), S3 = { nid: 1, cur: 1, mem: [], chats: [], cls: [{ id: 1, u: 'z', who: 1, n: 'Mairie', i: 'globe', k: 'rouge', gh: [], c: ['Phrases courtes'] }] }; srv.set(id, { version: 1, donnees: await Y.chiffrer(P.extrait(S3, S3.cls[0], 'Sam'), cle, id), m: { sam: { droit: 'proprio', nom: await P.nomChiffre('Sam', { id, cle }) } } }); const i = await P.invitation({ id, cle }); jetons.set(i.jeton, { p: id, droit: 'lire' });
  await action('clsneuf'); await p.click('#dlg [data-a="clsptentre"]'); await p.fill('#clpi', i.texte); await p.click('[data-a="clsptva"]'); note('partage : entrer avec un code', await jusqua(async () => /Phrases courtes/.test(await p.innerText('.clpage')) && !!await cls('Mairie'))); const Z = await cls('Mairie'); await action('clsinstrnon:' + Z + ':0'); note('partage : qui peut lire ne peut pas modifier', /Phrases courtes/.test(await p.innerText('.clpage')) && /pas le modifier/.test(await toast())); await photo('lecteur'); await action('clsptfin:' + Z + ':1'); await attends(400); await action('clssup:' + Z + ':1'); await attends(300); }
await action('clsptfin:' + A + ':1'); await attends(500); note('partage : arrêté, la copie en ligne est supprimée', !srv.has(inv.id) && !!await cls('Boulangerie'));
await attends(400); await a.close(); console.log(rates ? rates + ' raté(s)' : 'tout passe'); process.exit(rates ? 1 : 0);
