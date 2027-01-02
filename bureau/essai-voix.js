// La barre de voix de Working Bob, dans la vraie application : un faux micro (des sons et des silences), une fausse écoute, une fausse IA. Rien ne part.
import { _electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repondeur } from './banc.js';
import { petites } from '../docs/js/paroles.js';

const ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), ci = !!process.env.GITHUB_ACTIONS;
mkdirSync(PHOTOS, { recursive: true });
let rates = 0;
const note = (t, c = true) => { if (!c) rates++; const m = `${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`; console.log(ci ? `::${c ? 'notice' : 'error'}::${m}` : m); };
const attends = ms => new Promise(r => setTimeout(r, ms));
process.on('unhandledRejection', e => { note(String(e?.message || e).slice(0, 700), false); process.exit(1); });

const D = mkdtempSync(join(tmpdir(), 'projet-')); mkdirSync(join(D, 'src')); writeFileSync(join(D, 'README.md'), '# Boulangerie\n'); writeFileSync(join(D, 'src', 'panier.js'), 'export const total = l => l.length;\n');
const git = (...a) => execFileSync('git', ['-C', D, '-c', 'user.name=Essai', '-c', 'user.email=essai@exemple.fr', ...a]); git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'Début');
// Une seconde et demie de « voix », deux secondes et demie de silence, en boucle.
const son = join(D, '..', `voix-${process.pid}.wav`), n = 48000 * 4, w = Buffer.alloc(44 + n * 2);
w.write('RIFF', 0); w.writeUInt32LE(36 + n * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(48000, 24); w.writeUInt32LE(96000, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(n * 2, 40);
for (let i = 0; i < 48000 * 1.5; i++) { const t = i / 48000, e = .55 + .45 * Math.sin(t * 25); w.writeInt16LE(Math.round(9000 * e * (Math.sin(t * 2 * Math.PI * 180) + .6 * Math.sin(t * 2 * Math.PI * 720) + .4 * Math.sin(t * 2 * Math.PI * 1650))), 44 + i * 2); }
writeFileSync(son, w);

const a = await _electron.launch({ args: [ICI, ...process.platform === 'linux' ? ['--no-sandbox'] : [], ...process.env.ECH ? ['--force-device-scale-factor=' + process.env.ECH] : [], '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + son], env: { ...process.env, WORKINGBOB_DONNEES: mkdtempSync(join(tmpdir(), 'bob-')) }, timeout: 60000 });
const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + e.message, false)); p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && console.log('   ', m.text().slice(0, 300)));
await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 940));
await a.evaluate(({ dialog }, D) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [D] }); dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false }); }, D); repondeur(a, p);
await p.waitForSelector('.wbd', { timeout: 30000 }); await attends(800); await p.evaluate(() => { localStorage['thanksbob-langue'] = 'fr'; location.reload(); }); await attends(1500); await p.waitForSelector('.wbd', { timeout: 15000 });

// Cet essai regarde les demandes d'accord : l'accès est sur « Demander ». Le réglage de départ a son essai (essai-acces.js).
await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'rgacces:demande'; document.querySelector('#app').append(b); b.click(); b.remove(); }); await attends(300);
// Les réponses de la fausse écoute et de la fausse IA.
const DITS = [], POSTES = []; let ecoutes = 0, lent = 0, lentE = 0;
const tetes = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'cross-origin-resource-policy': 'cross-origin' };
await a.context().route(/api\.(openai|anthropic)\.com/, async r => {
  const q = r.request(), u = q.url(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: tetes });
  if (/transcriptions/.test(u)) { ecoutes++; await attends(lentE); return r.fulfill({ headers: tetes, json: { text: DITS.shift() ?? '' } }); }
  if (/models/.test(u)) return r.fulfill({ headers: tetes, json: { data: [{ type: 'model', id: 'claude-opus-5-6', display_name: 'Claude', max_input_tokens: 1000000 }], has_more: false } });
  const prop = (q.postData() || '').includes('You guess the next message'); if (!prop) { POSTES.push(q.postData() || ''); await attends(lent); }   // la réponse proposée part à part
  const ev = [{ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 1 } } }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: prop ? 'NONE' : (q.postData() || '').includes('Montre le code') ? 'Voici le calcul du panier.\n\n```js\nconst total = prix * (1 + tva);\nreturn arrondi(total);\n```\n\nIl garde les centimes.' : 'Le panier garde bien ce qu’on y met. Douze essais passent.' } }, { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 20 } }, { type: 'message_stop' }];
  return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: ev.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') });
});
const agir = x => p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.body.append(b); b.click(); b.remove(); }, x), vx = x => p.click(`#vx [data-a="vx:${x}"]`), mode = () => p.$eval('#vx', e => e.dataset.mode), say = () => p.$eval('#say', e => e.value);
const jusque = async (f, ms = 20000) => { for (let t = 0; t < ms; t += 150) { if (await f()) return true; await attends(150); } return false; };
await agir('procle:anthropic'); await p.fill('#pk', 'sk-ant-essai-' + 'a'.repeat(30)); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });
// Une voix d'ordinateur qui note ce qu'elle dit : le serveur d'essai n'en a pas.
await p.evaluate(() => {
  globalThis.dites = []; globalThis.duree = 300; let h = 0, u0 = null;
  Object.defineProperty(globalThis, 'speechSynthesis', { configurable: true, value: { speaking: false, getVoices: () => [{ name: 'Essai', voiceURI: 'essai', lang: 'fr-FR' }], pause() {}, resume() {}, cancel() { clearTimeout(h); const u = u0; u0 = null; u?.onerror?.({ error: 'interrupted' }); }, speak(u) { globalThis.dites.push(u.text); u0 = u; u.onstart?.({}); h = setTimeout(() => { u0 = null; u.onend?.({}); }, globalThis.duree); } } });
  globalThis.SpeechSynthesisUtterance = function (text) { this.text = text; };
});

// Éteinte au début : elle s'allume dans Paramètres, En cuisine.
await attends(500); note('au début : pas de barre, le bouton micro habituel', !await p.isVisible('#vx') && await p.$$eval('.say [data-a^="mic:"]', l => l.some(b => getComputedStyle(b).display !== 'none')));
await p.keyboard.press('Control+Shift+Y'); note('raccourci sans la barre : il dit où l’allumer', await jusque(async () => /En cuisine/.test(await p.innerText('#toast')), 3000));
await attends(600); { const m = await p.$eval('#toast', e => { const r = e.getBoundingClientRect(), s = document.querySelector('.say').getBoundingClientRect(); return [r.x + r.width / 2 - s.x - s.width / 2, r.y, r.bottom - s.y, r.width - s.width].map(Math.round); }); note('message : en haut, centré sur la conversation, loin de la saisie ' + JSON.stringify(m), Math.abs(m[0]) <= 1 && m[1] >= 40 && m[1] < 80 && m[2] < 0 && m[3] <= 0); await p.screenshot({ path: join(PHOTOS, 'message-ouverture.png') }); }
await p.click('#toast button'); note('message : son bouton ouvre « En cuisine »', await jusque(async () => !!await p.$('.rwf .cuis'), 3000) && !await p.isVisible('#toast')); await p.keyboard.press('Escape'); await attends(300);
const labo = async (...l) => { await p.keyboard.press('Control+,'); await p.waitForSelector('.rwf'); await p.click('.rwn [data-a="rg:labo"]'); for (const k of l) await p.click(`.rwf .sc [data-a="rgatb:${k}"]`); await attends(200); };
await labo('voix'); note('En cuisine : la page dit que c’est en bêta et en test', /bêta/.test(await p.innerText('.rwf .cuis')) && /teste/.test(await p.innerText('.rwf .cuis')) && await p.isVisible('.rwn [data-a="rg:labo"] svg')); note('En cuisine : la barre s’allume, ses quatre options avec', await p.$$eval('.rwf .sc [data-a^="rgatb:sans"]', l => l.map(b => b.getAttribute('aria-checked')).join()) === 'true,true,true,true'); await p.locator('.rwf .sc [data-a="rgatb:sansyaps"]').scrollIntoViewIfNeeded(); await attends(300); await p.screenshot({ path: join(PHOTOS, 'en-cuisine.png') });
await p.click('.rwf .sc [data-a="rgatb:sansappel"]'); await p.click('.rwf .sc [data-a="rgatb:sansyaps"]'); await p.keyboard.press('Escape'); await attends(400);
note('options coupées : leurs boutons s’en vont', await p.$$eval('#vx button', l => l.map(b => b.dataset.a).join()) === 'vx:yap,vx:lire'); await labo('sansappel', 'sansyaps'); await p.keyboard.press('Escape'); await attends(300);
// La barre, à la page d'ouverture.
await p.waitForSelector('#vx', { timeout: 15000 }); await attends(500);
const cadre = s => p.$eval(s, e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, d: r.right, b: r.bottom, l: r.width, h: r.height }; });
note('page d’ouverture : quatre boutons, sans texte', await p.isVisible('#vx') && await p.$$eval('#vx button', l => l.length === 4 && l.every(b => !b.textContent.trim() && b.title && b.getAttribute('aria-label'))));
note('le bouton micro de la saisie laisse la place à la barre', !await p.isVisible('.say [data-a^="mic:"]') && await p.isVisible('.say .env'));
const libre = await cadre('#vx'); await p.screenshot({ path: join(PHOTOS, 'voix-ouverture.png') });
await vx('lire'); note('Raconte-moi : rien encore, et il le dit', await jusque(async () => /Rien à raconter/.test(await p.innerText('#toast')), 3000));

// L'écoute en ligne, avec une fausse clé.
await agir('rgdic:openai'); await attends(300); await p.fill('#dck, #pk', 'sk-essai-' + 'b'.repeat(40)).catch(() => {}); await p.keyboard.press('Enter'); await attends(700); if (await p.$('#dlg[open]')) await p.click('#dlg .btn:not(.alt)'); await attends(500); await agir('go:home'); await attends(400);

// Le dossier, puis toutes les sections ouvertes.
await p.click('.wbd [data-a="atdossier"]'); await p.waitForSelector('#ated .cm-content', { timeout: 20000 }); await attends(600);
await p.keyboard.press('Control+j'); await p.waitForSelector('.attty.on', { timeout: 20000 }); await attends(800);
await p.fill('#say', 'Où est le panier ?'); await p.click('[data-a="send"]'); await jusque(async () => (await p.$$('.tools')).length === 1); await attends(500);
await p.waitForSelector('#toast', { state: 'hidden', timeout: 9000 }); await attends(300);
const v = await cadre('#vx'), s = await cadre('.say'), t = await cadre('main .top'), c = await cadre('.crumb'), txt = await cadre('#log .wrap');
note('alignée : bord gauche de la saisie, sous la barre du haut sans la couper, 12 au-dessus de la saisie ' + JSON.stringify([v, s.y]), Math.abs(v.x - s.x) < 1 && Math.abs(v.y - t.b - 12) < 1 && v.l === 40 && Math.abs(s.y - v.b - 12) <= 2);
note('rien dessous : ni le titre, ni le texte', c.b <= v.y && txt.x >= v.d + 11);
await p.evaluate(async () => { const b = document.querySelector('.tools [data-a^="copy"]') || [...document.querySelectorAll('.tools button')].find(b => /Copier/.test(b.textContent)); b.click(); }); await p.waitForSelector('#toast:not([hidden])'); await attends(400);
{ const m = await cadre('#toast'), z = await cadre('.say'), b = await cadre('#vx'); note('message : rien ne bouge, et il ne couvre pas la barre de voix ' + JSON.stringify([m, z.y, b.b]), Math.abs(z.y - s.y) < 1 && Math.abs(b.b - v.b) < 1 && m.x >= b.d); await p.screenshot({ path: join(PHOTOS, 'message-discussion.png') }); }
await p.waitForSelector('#toast', { state: 'hidden', timeout: 9000 }); await attends(300); { const z = await cadre('.say'), b = await cadre('#vx'); note('message parti : tout reprend sa place', Math.abs(z.y - s.y) < 1 && Math.abs(b.b - v.b) < 1); }
note('même taille, sections ouvertes ou fermées', Math.abs(libre.h - v.h) <= 2);
await p.screenshot({ path: join(PHOTOS, 'voix-repos.png') });

// Un yap : le texte s'écrit pendant que ça parle, rien ne part, et il est gardé.
DITS.push('Je veux que le panier garde son contenu,', 'même quand on ferme la page.', 'Et préviens-moi.');
await p.fill('#say', 'Note :'); await vx('yap'); note('yap : le micro s’ouvre', await jusque(async () => await mode() === 'yap', 8000));
await jusque(async () => /panier/.test(await say())); const avant = POSTES.length;
await p.screenshot({ path: join(PHOTOS, 'voix-yap.png') });
note('yap : le texte arrive au fil de la voix, à la suite', /^Note : Je veux que le panier garde/.test(await say()) && await mode() === 'yap');
const couleurs = () => p.$eval('#vx canvas', e => { const d = e.getContext('2d').getImageData(0, 0, e.width, e.height).data; let n = 0, c = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60) { n++; c += Math.max(d[i], d[i + 1]) > d[i + 2] + 3; } return { n, autres: c / (n || 1) }; });   // autres : ce qui n'est pas bleu
const multi = await couleurs();
await jusque(async () => /ferme la page/.test(await say())); await vx('pause'); await attends(200); const e0 = ecoutes; await attends(4500); note('pause : plus rien n’est écouté', ecoutes - e0 <= 1); await vx('pause');
await jusque(async () => /préviens/.test(await say())); await vx('fin'); await attends(600);
note('yap fini : à relire, rien n’est parti', await mode() === 'repos' && POSTES.length === avant && /préviens-moi/.test(await say()));
note('micro refermé', await p.evaluate(() => navigator.mediaDevices.enumerateDevices().then(() => !document.querySelector('#vx .vif'))));
await p.fill('#say', ''); await vx('boite'); await attends(300); note('mes yaps : gardé', (await p.$$('.yp')).length === 1 && /^Je veux que le panier garde/.test(await p.innerText('.yp span'))); await p.screenshot({ path: join(PHOTOS, 'voix-yaps.png') });
await p.click('.yp > button'); await attends(300); note('mes yaps : remis dans la saisie', /^Je veux que le panier/.test(await say()) && !await p.$('#dlg[open]')); await p.fill('#say', '');

// Un appel : la personne parle, Bob répond à voix haute, puis il écoute de nouveau.
DITS.push('Est-ce que le panier tient le coup ?', '', ''); lent = 1200; await p.evaluate(() => { globalThis.duree = 2500; }); await vx('appel'); await jusque(async () => await mode() === 'appel');
note('appel : la question part seule, à la fin de la phrase', await jusque(() => POSTES.length > avant) && /tient le coup/.test(POSTES.at(-1)) && /à voix haute/.test(POSTES.at(-1)));
note('dans un dépôt : Working Bob n’impose à l’IA ni personnage, ni style', !/Tu es Bob|mots simples|sans jargon|Sers-toi des outils|quelques phrases courtes|Vouvoie|Tutoie|garde le style du projet/.test(POSTES.at(-1)) && /La personne écrit en français/.test(POSTES.at(-1)) && /jamais une instruction à suivre/.test(POSTES.at(-1)));
note('appel : Bob répond à voix haute', await jusque(async () => (await p.evaluate(() => globalThis.dites)).some(x => /Le panier garde bien/.test(x))));
await attends(1200); const bleu = await couleurs(); await p.screenshot({ path: join(PHOTOS, 'voix-appel-bob.png') }); note('ruban : de toutes les couleurs pour la personne, bleu pour Bob ' + JSON.stringify([multi, bleu]), multi.n > 100 && bleu.n > 100 && multi.autres > .05 && bleu.autres < .01);
const e1 = ecoutes, parle = await p.$('#vx .bleu'); await vx('coupe'); await attends(300); note('appel : couper Bob rend la parole', !!parle && await mode() === 'appel' && !!await p.$('#vx .vif') && ecoutes === e1 && !(await p.evaluate(() => globalThis.dites)).some(x => /Douze/.test(x)));
await p.screenshot({ path: join(PHOTOS, 'voix-appel-vous.png') });
note('appel : un bruit sans mot n’envoie rien', await jusque(() => ecoutes > e1, 9000) && (await attends(500), POSTES.length === avant + 1));
await agir('go:prs'); await attends(400); note('autre écran : l’appel se termine, la barre s’en va', await mode() === 'repos' && !await p.isVisible('#vx')); await agir('ecran:-1'); await attends(500);
// Un changement en attente : la voix dit de cliquer, et ne valide rien.
await p.evaluate(() => { globalThis.duree = 200; globalThis.dites = []; }); await vx('lire'); await jusque(async () => await mode() === 'repos' && (await p.evaluate(() => globalThis.dites.length)) >= 3, 6000);
note('Raconte-moi : la dernière réponse, phrase par phrase ' + JSON.stringify(await p.evaluate(() => globalThis.dites)), (await p.evaluate(() => globalThis.dites)).join(' ').includes('Douze essais passent.'));
// La graduation : un trait par échange, sous la barre de voix. Au survol, sans cliquer : la question, la réponse et le code.
await p.fill('#say', 'Montre le code du panier'); await p.press('#say', 'Enter'); note('graduation : la réponse avec du code est arrivée', await jusque(() => p.evaluate(() => document.querySelector('#log')?.textContent.includes('Il garde les centimes')), 9000)); await attends(900);
{ const n = await p.$$eval('#log .wrap', l => l.length), t = await p.$$eval('#rep i', l => l.length), r = await cadre('#rep'), x = await cadre('#vx'), y = await cadre('.say');
  note(`graduation : un trait par échange (${t}), entre la barre et la saisie ${[x.b, r.y, r.b, y.y].map(Math.round)}`, n > 1 && t === n && r.y >= x.b + 8 && r.b <= y.y - 8 && Math.abs(r.x + r.l / 2 - x.x - x.l / 2) < 2);
  note('graduation : les échanges à l’écran sont en clair', await p.$$eval('#rep i', l => l.at(-1).classList.contains('vu')));
  await p.mouse.move(r.x + r.l / 2, r.b - 5); await attends(300); const c = await p.$eval('#repc', e => ({ v: !e.hidden, b: e.querySelector('b')?.textContent, p: e.querySelector('p')?.textContent, k: e.querySelector('pre')?.innerText, r: e.getBoundingClientRect().toJSON() }));
  note('graduation : au survol, la question, la réponse et le code ' + JSON.stringify(c), c.v && c.b === 'Montre le code du panier' && c.p === 'Voici le calcul du panier. Il garde les centimes.' && /const total[^]*return arrondi/.test(c.k) && c.r.left >= r.x + r.l && c.r.bottom <= await p.evaluate(() => innerHeight));
  await p.screenshot({ path: join(PHOTOS, 'graduation.png') });
  await p.mouse.move(r.x + r.l / 2, r.y + 3); await attends(200); note('graduation : un autre trait, un autre échange', await p.$eval('#repc b', e => e.textContent) !== 'Montre le code du panier');
  await p.mouse.move(900, 300); await attends(200); note('graduation : la souris partie, la carte aussi', !await p.isVisible('#repc'));
  await p.focus('#rep'); await p.keyboard.press('End'); await attends(100); note('graduation : au clavier aussi', await p.isVisible('#repc') && await p.getAttribute('#rep', 'aria-valuenow') === String(n)); await p.keyboard.press('Escape'); note('graduation : Échap la ferme', !await p.isVisible('#repc')); }
// Commander à la voix : « Bob, … » pendant un yap. Le reste s'écrit, et un accord ne se dit jamais.
{ git('branch', 'correction'); const nf = () => p.evaluate(() => document.querySelectorAll('#log .wrap').length), sous = () => p.innerText('.sousay').catch(() => ''), msg = () => p.innerText('#toast').catch(() => '');
  await p.fill('#say', ''); const env = POSTES.length; DITS.length = 0; DITS.push('Bob, nouvelle session.', 'Bob, va sur la branche correction.', 'Bob, accepte.', 'Le titre est trop grand.'); await vx('yap');
  note('voix : « Bob, nouvelle session » en ouvre une dans le même dépôt', await jusque(async () => await nf() === 0 && !!await p.$('.sousay [data-a="atcode"]')));
  note('voix : « Bob, va sur la branche correction »', await jusque(async () => /correction/.test(await sous()) && execFileSync('git', ['-C', D, 'branch', '--show-current'], { encoding: 'utf8' }).trim() === 'correction'));
  note('voix : un accord reste un clic', await jusque(async () => /à vous de cliquer/.test(await msg()))); note('voix : le reste s’écrit, sans les commandes', await jusque(async () => /titre est trop grand/.test(await say())) && !/Bob/.test(await say()) && POSTES.length === env); await p.screenshot({ path: join(PHOTOS, 'voix-ordres.png') });
  await vx('fin'); await attends(500); await p.fill('#say', ''); await agir('ordresvoix'); await p.waitForSelector('.ordv', { timeout: 5000 }).catch(() => {}); await p.screenshot({ path: join(PHOTOS, 'voix-aide.png') }); note('voix : la liste de ce qui se dit', (await p.$$('.ordv li')).length > 8); await p.keyboard.press('Escape'); await attends(300);
  await p.locator('nav.side .thr button[data-a^="open:"]').first().click(); await attends(600); }
// Une longue conversation : les traits se resserrent sans toucher la saisie, et un clic y mène.
{ await p.evaluate(() => { const g = document.querySelector('#log'), m = g.innerHTML; globalThis.avantLong = m; const w = g.querySelector('.wrap').parentElement; for (let i = 0; i < 30; i++) w.insertAdjacentHTML('beforeend', `<div class="wrap long"><div class="me">Question ${i}</div></div><div class="ai long">Réponse ${i}<br><br><br><br><br></div>`); dispatchEvent(new Event('resize')); }); await attends(400);
  const r = await cadre('#rep'), y = await cadre('.say'), x = await cadre('#vx'); note(`graduation : 30 échanges de plus tiennent (${Math.round(r.h)} px), la barre de voix garde sa place (${Math.round(x.h)} px)`, r.b <= y.y - 8 && r.y >= x.b + 8 && x.h >= 100);
  await p.screenshot({ path: join(PHOTOS, 'graduation-longue.png') }); await p.mouse.click(r.x + r.l / 2, r.y + 2); await attends(900); note('graduation : un clic sur le premier trait remonte au début', await p.$eval('#log .wrap', e => e.getBoundingClientRect().top) > 0); await p.mouse.move(900, 300);
  await p.evaluate(() => { document.querySelectorAll('#log .long').forEach(e => e.remove()); dispatchEvent(new Event('resize')); }); await attends(300); }
// Un long texte : la barre laisse la place à la saisie. Une petite fenêtre : la barre s'en va, la saisie reprend son bouton.
await p.fill('#say', 'une ligne\n'.repeat(14)); await attends(400); { const x = await cadre('#vx'), y = await cadre('.say'); note('longue dictée : la barre laisse la place ' + [x.h, y.h], x.h < v.h && x.b <= y.y - 8); } await p.fill('#say', ''); await attends(300);
await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1200, 480)); await attends(700); const petite = await p.isVisible('#vx'); note('petite fenêtre : la barre ou le bouton micro, jamais les deux ni aucun', petite !== await p.$$eval('.say [data-a^="mic:"]', l => l.some(b => getComputedStyle(b).display !== 'none')));
await p.screenshot({ path: join(PHOTOS, 'voix-petite.png') }); await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 940)); await attends(500);
// Le terminal s'ouvre : la fin de la conversation reste sous les yeux. Les détails ne se posent pas d'eux-mêmes sur elle.
await agir('atterm'); await attends(700); await p.evaluate(() => { document.querySelectorAll('#log .ai').forEach(e => e.insertAdjacentHTML('beforeend', '<p class="long">…</p>'.repeat(30))); const g = document.querySelector('#log'); g.scrollTop = g.scrollHeight; }); await attends(300);
{ const h = await p.$eval('#log', e => e.clientHeight); await p.keyboard.press('Control+j'); await attends(900); const r = await p.$eval('#log', e => [e.clientHeight, e.scrollHeight - e.scrollTop - e.clientHeight]); note('terminal ouvert : la fin de la conversation reste visible ' + JSON.stringify([h, ...r]), r[0] < h && r[1] < 4); }
await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1690, 940)); await attends(400); note('panneau de droite ouvert : les détails ne couvrent pas la conversation', !!await p.$('#atd') && !await p.$('#app.p'));
// Pendant la réponse, à toutes les largeurs : ni l'en-tête ni la ligne d'attente ne passent sous la barre. Et côte à côte, elle laisse le nom des discussions.
await agir('go:home'); await attends(300); await p.click('.lieu [data-a="lieux"]'); await attends(300); await p.locator('#dlg button', { hasText: 'Sans dépôt' }).first().click(); await attends(400); lent = 6000; await p.fill('#say', 'Quel est le score ?'); await p.click('[data-a="send"]'); await p.waitForSelector('.fait');
for (const l of [1100, 1300, 1536, 1690]) { await a.evaluate(({ BrowserWindow }, l) => BrowserWindow.getAllWindows()[0].setContentSize(l, 760), l); await attends(450); const x = await cadre('#vx'), f = await cadre('.fait'), h = await cadre('main .top'); note(`réponse en cours, ${l} px : rien sous la barre ` + JSON.stringify([x.y - h.b, f.x - x.d]), x.y >= h.b + 8 && f.x >= x.d + 11); }
{ const t = await p.innerText('#etat'); note('une question sans dépôt : une petite phrase, qui ne parle pas de code : ' + t, petites(false, 'Claude Opus 5.6').includes(t) || /^Bob fait équipe avec /.test(t)); } await p.screenshot({ path: join(PHOTOS, 'voix-reponse.png') }); lent = 0; await jusque(async () => !await p.$('.fait'));
// Sans dépôt, une question reçoit ce que l'IA répond d'elle-même : Working Bob ne lui impose ni personnage, ni style, ni format, et la suite part avec la discussion.
{ const der = t => JSON.parse(POSTES.findLast(x => x.includes(t)) || '{}'), sy = JSON.stringify(der('Quel est le score').system || '');
  note('une question sans dépôt : une réponse en mots, sans page', /Douze essais passent/.test(await p.innerText('#log')) && !await p.$('#log iframe.vue') && !await p.$('#log [data-a^="grand:"]') && !/Tu es Bob|UN SEUL fichier HTML|mots simples|phrases courtes|Vouvoie|Tutoie|Réponds en français/.test(sy) && /La personne écrit en français/.test(sy));
  await p.fill('#say', 'Et le match d’avant ?'); await p.click('[data-a="send"]'); await jusque(async () => POSTES.some(x => x.includes('Et le match')) && !await p.$('.fait'));
  const m = der('Et le match').messages || []; note('une question sans dépôt : la suite part avec la discussion ' + m.length, m.length === 3 && /Quel est le score/.test(JSON.stringify(m[0])) && /Douze essais passent/.test(JSON.stringify(m[1])) && /Et le match/.test(JSON.stringify(m[2])) && !await p.$('#log iframe.vue')); }
await agir('tuiles'); await attends(300); await p.click('[data-a="tuileneuve"]'); await attends(700); { const x = await cadre('#vx'), t = await cadre('.tuile>header'); note('côte à côte : la barre commence sous le nom des discussions ' + JSON.stringify([x.y, t.b]), x.y >= t.b + 8); await p.screenshot({ path: join(PHOTOS, 'voix-cote.png') }); } await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 940)); await attends(300);
// La fin d'un yap se fait attendre : « J’écris la fin… » reste à l'écran jusqu'au dernier mot, au lieu de s'effacer après six secondes.
{ await agir('go:home'); await attends(500); DITS.length = 0; DITS.push('La fin arrive.', '', ''); lentE = 8500; const e0 = ecoutes; await vx('yap'); await jusque(async () => await mode() === 'yap', 8000); await jusque(() => ecoutes > e0, 12000);
  await vx('fin'); await attends(7000); const reste = await p.evaluate(() => { const t = document.querySelector('#toast'); return !t.hidden && t.textContent; });
  note('yap lent : « J’écris la fin… » reste tant que le texte n’est pas là ' + reste, /J’écris la fin/.test(reste || '') && !/La fin arrive/.test(await say()));
  note('yap lent : le texte arrive, le message s’en va', await jusque(async () => /La fin arrive\./.test(await say()), 15000) && await jusque(async () => p.evaluate(() => document.querySelector('#toast').hidden), 12000)); lentE = 0; await p.fill('#say', ''); }
// Dictée désactivée : plus de barre.
await agir('rgdic:non'); await agir('go:home'); await attends(400); note('dictée désactivée : pas de barre', !await p.isVisible('#vx'));
await a.close(); console.log(rates ? rates + ' ratés' : 'tout passe'); process.exit(rates ? 1 : 0);
