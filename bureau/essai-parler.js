// La voix de Bob dans la vraie application : ses réglages, un service en ligne (faux), une voix téléchargée, et la voix de l'ordinateur quand l'une ou l'autre manque.
// VOIX_ESSAI=/dossier : aussi les vraies voix gratuites, prises dans ce dossier au lieu d'Internet. Sans lui, leur téléchargement échoue, et l'essai regarde ce que Bob en dit.
import { _electron } from 'playwright-core';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), ci = !!process.env.GITHUB_ACTIONS, VRAI = process.env.VOIX_ESSAI;
mkdirSync(PHOTOS, { recursive: true });
let rates = 0;
const note = (t, c = true) => { if (!c) rates++; const m = `${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`; console.log(ci ? `::${c ? 'notice' : 'error'}::${m}` : m); };
const attends = ms => new Promise(r => setTimeout(r, ms));
process.on('unhandledRejection', e => { note(String(e?.message || e).slice(0, 700), false); process.exit(1); });

const a = await _electron.launch({ args: [ICI, ...process.platform === 'linux' ? ['--no-sandbox'] : []], env: { ...process.env, WORKINGBOB_COFFRE: 'essai', WORKINGBOB_DONNEES: mkdtempSync(join(tmpdir(), 'bob-')) }, timeout: 60000 });
const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + e.message, false)); p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && console.log('   ', m.text().slice(0, 300)));
await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1300, 860));
await p.waitForSelector('.wbd', { timeout: 30000 }); await attends(800); await p.evaluate(() => { localStorage['thanksbob-langue'] = 'fr'; location.reload(); }); await attends(1500); await p.waitForSelector('.wbd', { timeout: 15000 });

// Un faux service : deux secondes de son, au format WAV.
const wav = s => { const n = 24000 * s, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(5000 * Math.sin(i / 20)), 44 + i * 2); return b; };
const dits = []; let refus = 0, sec = 1;
const tetes = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'cross-origin-resource-policy': 'cross-origin' };
await a.context().route(/api\.elevenlabs\.io/, async r => {
  const q = r.request(), u = q.url(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: tetes });
  if (/voices\?/.test(u)) return r.fulfill({ headers: tetes, json: { voices: [{ voice_id: 'us1', name: 'Adam', labels: { accent: 'american', language: 'en' } }, { voice_id: 'fr1', name: 'Chloé', labels: { accent: 'parisian', language: 'fr' } }, { voice_id: 'fr2', name: 'Lucien', labels: { language: 'fr' } }] } });
  if (refus) return r.fulfill({ status: 401, headers: tetes, body: '{"detail":{"status":"quota_exceeded"}}' });
  dits.push({ v: /speech\/([^?]+)/.exec(u)[1], t: q.postDataJSON().text, l: q.postDataJSON().language_code, a: Date.now() }); return r.fulfill({ headers: { ...tetes, 'content-type': 'audio/wav' }, body: wav(sec) });
});
let morceaux = 0;
await a.context().route(/huggingface\.co/, async r => {
  const u = r.request().url(); if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: tetes });
  const en = /phonon/.test(u), nom = u.split(/resolve\/[0-9a-f]+\//)[1], f = VRAI && join(VRAI, en && nom === 'tokenizer.json' ? 'onnx/tokenizer.json' : nom); if (!f || !existsSync(f)) return r.abort();
  morceaux++; const o = readFileSync(f), [, d, b] = /(\d+)-(\d+)/.exec(r.request().headers().range).map(Number); return r.fulfill({ status: 206, headers: tetes, body: o.subarray(d, b + 1) });
});
const poser = () => p.evaluate(() => {
  globalThis.dites = []; globalThis.duree = 300; globalThis.sons = []; let h = 0, u0 = null;
  Object.defineProperty(globalThis, 'speechSynthesis', { configurable: true, value: { speaking: false, getVoices: () => [{ name: 'Essai', voiceURI: 'essai', lang: 'fr-FR' }], pause() {}, resume() {}, cancel() { clearTimeout(h); const u = u0; u0 = null; u?.onerror?.({ error: 'interrupted' }); }, speak(u) { globalThis.dites.push(u.text); u0 = u; u.onstart?.({}); h = setTimeout(() => { u0 = null; u.onend?.({}); }, globalThis.duree); } } });
  globalThis.SpeechSynthesisUtterance = function (text) { this.text = text; };
  const s = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (t) { globalThis.sons.push([performance.now(), this.buffer.duration, Math.max(...this.buffer.getChannelData(0).slice(0, 48000))]); return s.call(this, t); };
  globalThis.joues = 0; const j = Audio.prototype.play; Audio.prototype.play = function () { globalThis.joues++; globalThis.dernier = this; return j.call(this); };
});
await poser();
const agir = x => p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.body.append(b); b.click(); b.remove(); }, x);
const jusque = async (f, ms = 15000) => { for (let t = 0; t < ms; t += 100) { if (await f()) return true; await attends(100); } return false; };
const dites = () => p.evaluate(() => globalThis.dites), toast = () => p.innerText('#toast'), S = f => p.$eval('.rwf .sc', f);

// ---------- Réglages ----------
await p.keyboard.press('Control+,'); await p.waitForSelector('.rwf'); await p.click('.rwn [data-a="rg:voix"]'); await attends(300);
note('réglages : la voix de Bob a son choix, à part de la dictée', await S(e => e.querySelectorAll('[data-a^="rgvq:"]').length) === 7 && /elle se choisit à part/.test(await p.innerText('.rwf .sc')) && await p.$eval('[data-a="rgvq:"]', b => b.getAttribute('aria-pressed') === 'true'));
note('réglages : chaque choix a son dessin', await p.$$eval('[data-a^="rgvq:"]', l => l.every(b => b.querySelector('.dess svg'))));
await p.screenshot({ path: join(PHOTOS, 'parler-reglages.png') });

// ---------- Un service en ligne ----------
await p.click('[data-a="rgvq:elevenlabs"]'); note('service sans clé : il la demande, et dit les droits à donner', await jusque(() => p.isVisible('#vbk'), 3000) && /Text to Speech/.test(await p.innerText('#dlg')));
await p.fill('#vbk', 'cle-essai-' + 'a'.repeat(30)); await p.click('#dlg [data-a^="vbcleok:"]'); await p.waitForSelector('#dlg [data-a^="vbprend:"]', { timeout: 8000 });
note('voix du compte : les natives d’abord, les autres à part avec leur accent', (await p.innerText('#dlg')).replace(/\s+/g, ' ').match(/natives.*Chloé.*Lucien.*avec leur accent.*Adam/i) !== null); await p.screenshot({ path: join(PHOTOS, 'parler-service.png') });
await p.locator('#dlg button', { hasText: 'Chloé' }).click(); note('voix choisie : elle parle aussitôt, en français', await jusque(() => dits.length === 1) && dits[0].v === 'fr1' && dits[0].l === 'fr' && /je suis Bob/.test(dits[0].t) && await jusque(() => p.evaluate(() => globalThis.joues === 1)) && !(await dites()).length);
note('voix choisie : la page donne son nom', /Chloé/.test(await p.innerText('[data-a="vbvoix:elevenlabs"]')));
await attends(1400);
await p.keyboard.press('Escape'); await attends(300);
// ---------- Le service n'a plus de crédit ----------
refus = 1; const n0 = dits.length; await agir('essai'); note('plus de crédit : la voix de l’ordinateur prend la suite', await jusque(async () => (await dites()).some(t => /je suis Bob/.test(t)), 5000) && dits.length === n0); note('plus de crédit : Bob le dit ' + await toast(), /plus de crédit/.test(await toast()) && /voix de l’ordinateur/.test(await toast())); refus = 0;

// ---------- Une voix téléchargée ----------
await agir('rg:voix'); await attends(400); await p.click('[data-a="rgvq:ici"]'); await p.waitForSelector('#dlg [data-a="vbok:fr"]'); note('télécharger : la taille, l’auteur et la licence sont dits avant', /121 Mo/.test(await p.innerText('#dlg')) && /Kyutai/.test(await p.innerText('#dlg')) && /CC BY 4\.0/.test(await p.innerText('#dlg'))); await p.screenshot({ path: join(PHOTOS, 'parler-telecharger.png') });
await p.click('#dlg [data-a="vbok:fr"]');
if (!VRAI) { note('téléchargement coupé : Bob le dit, et garde la voix d’avant ' + await toast(), await jusque(async () => /s’est arrêté/.test(await toast()), 20000) && await p.$eval('[data-a="rgvq:elevenlabs"]', b => b.getAttribute('aria-pressed') === 'true')); }
else {
  note('voix française : installée', await jusque(async () => /prête/.test(await toast()), 90000)); await attends(300); note('voix française : elle est dans la liste', /Estelle/.test(await p.innerText('.rwf .sc'))); await p.screenshot({ path: join(PHOTOS, 'parler-ici.png') });
  const essai = async (x, mot) => { await p.evaluate(() => { globalThis.sons.length = 0; globalThis.dites.length = 0; }); const t0 = await p.evaluate(() => performance.now()); await agir(x); const ok = await jusque(() => p.evaluate(() => globalThis.sons.length > 0), 30000); await attends(4500); const s = await p.evaluate(() => globalThis.sons); note(`${mot} : du son, sans la voix de l’ordinateur, premier son en ${Math.round(s[0]?.[0] - t0)} ms, ${s.reduce((a, x) => a + x[1], 0).toFixed(1)} s en ${s.length} morceaux`, ok && s.some(x => x[2] > .02) && !(await dites()).length); };
  await essai('essai', 'voix française'); await essai('essai', 'voix française, deuxième fois');
  const m0 = morceaux; await agir('vbprendre:en'); await p.click('#dlg [data-a="vbok:en"]'); await jusque(async () => /prête/.test(await toast()) && /Harper/.test(await p.innerText('.rwf .sc')), 90000); await essai('vbici:maeve', 'voix anglaise'); note('voix anglaise : les morceaux viennent une fois', morceaux > m0);
  await agir('vboter:fr'); await attends(600); note('supprimer : la voix quitte l’appareil, l’autre reste', /Ajouter les voix françaises/.test(await p.innerText('.rwf .sc')) && /Harper/.test(await p.innerText('.rwf .sc'))); await agir('vboter:en'); await attends(600);
}
await a.close(); console.log(rates ? rates + ' ratés' : 'tout passe'); process.exit(rates ? 1 : 0);
