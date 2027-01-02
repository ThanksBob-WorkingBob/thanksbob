// Ce que partagent les essais de Working Bob dans la vraie application : elle s'ouvre avec des données neuves, une fausse IA répond, rien ne part sur Internet.
import { _electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export const ICI = import.meta.dirname, PHOTOS = join(ICI, 'sortie', 'photos'), ci = !!process.env.GITHUB_ACTIONS, win = process.platform === 'win32'; mkdirSync(PHOTOS, { recursive: true });
process.env.WORKINGBOB_COFFRE ??= 'essai';   // un Linux d'essai n'a pas de trousseau : le coffre y marche quand même (principal.js). essai-coffre.js essaie aussi sans.
let rates = 0; export const ratees = () => rates; export const note = (t, c = true) => { if (!c) rates++; const m = `${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`; console.log(ci ? `::${c ? 'notice' : 'error'}::${m}` : m); };
export const attends = ms => new Promise(r => setTimeout(r, ms)), jusqua = async (f, n = 60) => { for (let i = 0; i < n; i++) { if (await Promise.resolve().then(f).catch(() => 0)) return true; await attends(250); } return false; };
process.on('unhandledRejection', e => { note(String(e?.message || e).slice(0, 700), false); process.exit(1); });
/** L'en-tête tel que l'ordinateur l'envoie : Playwright voit la demande avant que la clé y soit mise. */
export const enVrai = (a, h, u) => a.evaluate((_, [h, u]) => coffreEssai.poserEntetes(h, u)?.h || h, [h, u]);
export const git = (d, ...a) => execFileSync('git', ['-C', d, '-c', 'user.name=E', '-c', 'user.email=e@exemple.fr', ...a], { encoding: 'utf8' });
export const dossier = (nom, f) => { const d = join(mkdtempSync(join(tmpdir(), 'banc-')), nom); mkdirSync(d); for (const [p, h] of Object.entries(f)) { mkdirSync(dirname(join(d, p)), { recursive: true }); writeFileSync(join(d, p), h); } git(d, 'init', '-q', '-b', 'main'); git(d, 'add', '-A'); git(d, 'commit', '-qm', 'Début'); return d; };

/** Répond aux cartes d'accord d'un vrai clic, comme le fait la fausse fenêtre de l'ordinateur : la question va dans `demandes`, la réponse suit `globalThis[cle]` (0 : oui). */
export const repondeur = (a, p, cle = 'reponse') => { let fini = false; const r = { pause: false }; p.on('close', () => { fini = true; });
  (async () => { while (!fini) { await attends(120); if (r.pause) continue; try {
    const t = await p.evaluate(() => { const c = document.querySelector('.carteac:not(.cleq)'); return c && [c.querySelector('p').textContent, ...[...c.querySelectorAll('pre')].map(x => x.textContent)].join('\n'); }); if (!t) continue;
    await attends(420); const oui = await a.evaluate((_, [cle, t]) => { (globalThis.demandes ||= []).push(t); return !globalThis[cle]; }, [cle, t]);
    await p.click(`.accb [data-acc="${oui ? 'oui' : 'non'}"]`, { timeout: 4000 }); await p.waitForFunction(t => { const c = document.querySelector('.carteac:not(.cleq)'); return !c || c.querySelector('p').textContent + '\n' + (c.querySelector('pre')?.textContent || '') !== t; }, t.split('\n').slice(0, 2).join('\n'), { timeout: 1500 }).catch(() => {});
  } catch { if (p.isClosed()) fini = true; } } })(); return r; };

/** Ouvre Working Bob. `ouvert` : le dossier que rend « Ouvrir un dossier ». */
export async function ouvrir(ouvert, { acces = 'demande', donnees = '', args = [], env = {} } = {}) {   // donnees : le dossier de données, quand l'essai le regarde (essai-ancien.js)
   // la plupart des essais regardent les demandes d'accord ; essai-acces.js garde le réglage de départ
  const maison = mkdtempSync(join(tmpdir(), 'maison-'));
  const a = await _electron.launch({ args: [ICI, ...process.platform === 'linux' ? ['--no-sandbox'] : [], ...args], env: { ...process.env, ...env, ...win ? {} : { HOME: maison }, WORKINGBOB_DONNEES: donnees || mkdtempSync(join(tmpdir(), 'donnees-')) } });
  const p = await a.firstWindow(); p.on('pageerror', e => note('page : ' + (e.stack || e.message).slice(0, 500), false)); p.on('console', m => m.type() === 'error' && console.log('   ', m.text().slice(0, 300)));
  await a.evaluate(({ BrowserWindow, dialog }, D) => { BrowserWindow.getAllWindows()[0].setContentSize(1600, 940); globalThis.choisi = D; globalThis.demandes = []; globalThis.reponse = 0; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [globalThis.choisi] }); dialog.showMessageBox = async (...x) => { globalThis.demandes.push(x.at(-1).message + '\n' + (x.at(-1).detail || '')); return { response: globalThis.reponse, checkboxChecked: false }; }; }, ouvert);
  const cartes = repondeur(a, p);
  await p.waitForSelector('.wbd', { timeout: 30000 }); await p.evaluate(() => { localStorage['thanksbob-langue'] = 'fr'; location.reload(); }); await attends(1500); await p.waitForSelector('.wbd', { timeout: 15000 });
  const action = async x => { await p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.querySelector('#app').append(b); b.click(); b.remove(); }, x); await attends(350); };
  // La fausse IA : `R` dit ce qu'elle répond, dans l'ordre. Un élément est une liste de textes et d'outils [nom, arguments], ou une fonction qui la rend d'après la demande. `lent` : son temps de réponse.
  // La réponse proposée (docs/js/suite.js) est une demande à part : `ia.suite` dit ce qu'elle propose, rien au départ.
  // La deuxième IA de la file d'attente (docs/js/attente.js) a ses propres listes : `prepas` ce qu'elle reçoit, `ia.prepa` ce qu'elle répond, `ia.lentPrepa` son temps.
  const vus = [], prepas = [], R = [], ia = { lent: 120 }, tetes = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' }; let n = 0;
  const IAS = [['claude-opus-5-6', 'Claude Opus 5.6'], ['claude-sonnet-5-6', 'Claude Sonnet 5.6'], ['claude-haiku-5-5', 'Claude Haiku 5.5']];
  await a.context().route(/api\.anthropic\.com/, async r => {
    const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...tetes, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (q.url().includes('/models')) return r.fulfill({ headers: tetes, json: { data: IAS.map(([id, nom]) => ({ type: 'model', id, display_name: nom, max_input_tokens: 1000000 })), has_more: false } });
    const d = q.postDataJSON(), prepa = JSON.stringify(d.system || '').includes('Queued message. The person wrote'), suite = JSON.stringify(d.messages).includes('Here is the end of a discussion between a person'); let l; if (suite) l = [ia.suite || 'NONE']; else if (prepa) { prepas.push(d); l = ia.prepa || ['Notes de la deuxième IA.']; } else { vus.push(d); l = R.shift() || ['(rien de prévu)']; } if (typeof l === 'function') l = l(d); const outils = l.some(x => typeof x !== 'string');
    const ev = [{ type: 'message_start', message: { id: 'm' + ++n, type: 'message', role: 'assistant', model: d.model, content: [], stop_reason: null, usage: { input_tokens: 900, output_tokens: 1 } } }, ...l.flatMap((x, i) => typeof x === 'string'
      ? [{ type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: i, delta: { type: 'text_delta', text: x } }, { type: 'content_block_stop', index: i }]
      : [{ type: 'content_block_start', index: i, content_block: { type: 'tool_use', id: 'o' + n + i, name: x[0], input: {} } }, { type: 'content_block_delta', index: i, delta: { type: 'input_json_delta', partial_json: JSON.stringify(x[1]) } }, { type: 'content_block_stop', index: i }]), { type: 'message_delta', delta: { stop_reason: outils ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 20 } }, { type: 'message_stop' }];
    await attends(prepa ? ia.lentPrepa ?? 120 : ia.lent); return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: ev.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') }).catch(() => {});
  });
  await action('procle:anthropic'); await p.fill('#pk', 'sk-ant-essai-' + 'a'.repeat(30)); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });
  if (acces !== 'auto') await action('rgacces:' + acces);
  const calme = () => jusqua(() => p.evaluate(() => !document.querySelector('#vif')), 100), envoie = async t => { await p.fill('#say', t); await p.click('[data-a="send"]'); }, dire = async t => { await envoie(t); await attends(700); await calme(); await attends(300); };
  return { a, p, maison, cartes, action, vus, prepas, R, ia, calme, envoie, dire, corps: () => p.innerText('body'), recu: () => JSON.stringify(vus.at(-1)), photo: n => p.screenshot({ path: join(PHOTOS, n + '.png') }),
    // « Ouvrir un dossier » est derrière le « + » du menu : l'action part comme d'un bouton.
    async projet() { await action('atdossier'); await p.waitForSelector('#atarbre button', { timeout: 15000 }); await attends(500); },
    async fin() { await a.close().catch(() => {}); console.log(rates ? `${rates} ratés` : 'tout passe'); process.exit(rates ? 1 : 0); } };
}
