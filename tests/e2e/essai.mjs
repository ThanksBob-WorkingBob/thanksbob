// Essai de bout en bout, dans un vrai navigateur, avec un serveur d'IA factice : node tests/e2e/essai.mjs
// Rien ne sort de la machine : toute adresse extérieure est coupée.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { site, ia, estSuite, sansSuite } from './serveurs.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = +process.env.PORT_ESSAI || 8770, IA = PORT + 1, ICI = `http://127.0.0.1:${PORT}/`;
const serveur = await site(PORT), faux = await ia(IA);
const nav = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });   // CHROMIUM : un navigateur déjà là, sans télécharger celui de Playwright
let rates = 0;
const pause = ms => new Promise(r => setTimeout(r, ms));

async function ouvrir(o = {}) {
  const ctx = o.ctx || await nav.newContext({ viewport: o.tel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: !!o.tel, hasTouch: !!o.tel, serviceWorkers: o.sw ? 'allow' : 'block', locale: o.langue || 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route(u => !['127.0.0.1', 'localhost'].includes(new URL(u).hostname), r => r.abort());
  if (o.routes) await o.routes(ctx);
  await ctx.route(u => !['127.0.0.1', 'localhost'].includes(new URL(u).hostname), r => estSuite(r.request().postData()) ? sansSuite(r) : r.fallback());
  const p = await ctx.newPage(), soucis = [];
  p.on('pageerror', e => soucis.push('erreur : ' + e.message));
  p.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/ERR_FAILED|net::|Failed to fetch|supabase|GL Driver|default-src 'none'|img-src data: blob:|Refused to (connect|load)|Fetch API cannot load|CSP (img-src|connect-src|default-src)/.test(t)) soucis.push('console : ' + t.slice(0, 300)); });
  await p.addInitScript(() => addEventListener('securitypolicyviolation', e => console.error('CSP ' + e.violatedDirective + ' ' + e.blockedURI)));
  p.on('pageerror', e => { if (/sandboxed/.test(e.message)) soucis.pop(); });   // artefact de l'outil d'essai dans l'aperçu
  if (o.avant) await p.addInitScript(o.avant);
  await p.goto(ICI + (o.page || '')); await p.waitForSelector(o.page ? 'main h1' : '#app main');
  return { ctx, p, soucis };
}
const titre = p => p.locator('#app h1').first().textContent();
const toucher = async (p, a) => { await p.locator(`[data-a="${a}"]`).first().click(); await pause(250); };
/** Une action de l'application, comme d'un bouton. */
const faire = async (p, a) => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await pause(300); };
async function relierServeur(p) {
  await p.evaluate(() => document.querySelector('[data-a="go:mod"]')?.click()); await pause(300);
  await p.evaluate(() => document.querySelector('[data-a="shut"]')?.click());
  await p.goto(ICI); await p.waitForSelector('#app main');
}
async function dire(p, t) { await p.fill('#say', t); await p.keyboard.press('Enter'); await p.waitForSelector('#vif', { state: 'detached', timeout: 20000 }); await pause(400); }

// ETAPES=mot : seulement les étapes dont le nom contient ce mot, pour chercher une panne.
// PARTIE=1/3 : une étape sur trois, à partir de la première. Les trois parties ensemble font tout ; chacune tient en quelques minutes.
const [PART, PARTS] = (process.env.PARTIE || '1/1').split('/').map(Number); let rang = 0, faites = 0;
if (!(PART >= 1 && PART <= PARTS)) throw new Error('PARTIE s’écrit 1/3, 2/3 ou 3/3.');
// Le navigateur d'essai montre les écrans de l'application sans l'ordinateur derrière : ce qui demande l'ordinateur s'essaie dans bureau/.
async function etape(nom, f) {
  if (process.env.ETAPES && !new RegExp(process.env.ETAPES, 'i').test(nom) || rang++ % PARTS !== PART - 1) return;
  faites++; try { await f(); console.log('ok   ' + nom); }
  catch (e) { rates++; console.log('RATÉ ' + nom + '\n     ' + String(e.message).split('\n').slice(0, 6).join('\n     ')); }
}
// État de départ : profil prêt, serveur d'IA factice choisi, mode sans compte accepté.
const pret = port => { if (origin !== 'null' && !localStorage.getItem('essai')) { localStorage.setItem('essai', 1); localStorage.setItem('thanksbob1', JSON.stringify({ v: 'home', step: 1, cur: 1, memOn: true, mem: [], perso: [], srv: { url: 'http://127.0.0.1:' + port, cle: '', l: ['bob-essai'] }, conv: null, nid: 10, code: '', gpu: true, people: [{ id: 1, n: 'Moi', r: 'parent', sans: 1, model: 's-bob-essai' }], chats: [] })); } };
const avant = `(${pret})(${IA})`;

await etape('langues : l’application suit la langue de l’appareil, puis celle qu’on choisit', async () => {
  const { p, ctx, soucis } = await ouvrir({ langue: 'en-US' });
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'en');
  assert.match(await p.locator('nav.side').innerText(), /New chat[\s\S]*Agents[\s\S]*Your chats will show up here\./);
  await faire(p, 'go:par'); assert.equal(await titre(p), 'Settings / General');
  // Un texte ajouté depuis la traduction est traduit lui aussi : rien ne reste en français.
  await toucher(p, 'rg:prive');
  assert.equal(await titre(p), 'Settings / Privacy');
  assert.match(await p.locator('#app main').innerText(), /What leaves the device/);
  await toucher(p, 'rg:apparence'); await toucher(p, 'langue'); await toucher(p, 'parler_:fr');
  await p.waitForSelector('#app main'); await pause(400);
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'fr');
  assert.match(await p.locator('#app').innerText(), /Discussions|Langue/);
  assert.deepEqual(soucis, []);
  await ctx.close();
});
await etape('premier écran : la saisie, sans compte demandé, et l’IA se choisit à la première demande', async () => {
  const { p, ctx, soucis } = await ouvrir();
  assert.equal(await p.title(), 'Working Bob'); assert.equal(await p.evaluate(() => document.documentElement.className.includes('wb')), true);
  assert.equal(await p.locator('#version').count(), 0, 'le numéro de version ne flotte plus sur l’écran');
  // Sans IA : la saisie est là, rien à chercher tant qu'il n'y a rien, et le premier envoi propose de choisir une IA.
  assert.equal(await p.locator('#say').getAttribute('placeholder'), 'Choisissez une IA pour commencer');
  assert.match(await p.locator('nav.side').innerText(), /Nouvelle discussion[\s\S]*Agents[\s\S]*Discussions[\s\S]*Vos discussions apparaîtront ici\./);
  assert.deepEqual(await p.locator('[data-a="ia"]').evaluateAll(l => l.map(e => e.outerHTML.slice(0, 300))), [], 'aucune IA à montrer');
  await p.fill('#say', 'Bonjour'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlg[open]');
  assert.equal(await p.locator('#dlg h1').textContent(), 'Choisir une IA');
  assert.deepEqual(await p.locator('#dlg [data-a]').evaluateAll(l => l.map(e => e.dataset.a)), ['pro:anthropic', 'pro:openai', 'vite:m3', 'shut']);
  await toucher(p, 'shut'); assert.equal(await p.inputValue('#say'), 'Bonjour', 'la demande n’est pas perdue');
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('commencer avec Claude, sans installer d’IA', async () => {
  const routes = ctx => ctx.route(/api\.anthropic\.com/, r => r.fulfill({ status: r.request().method() === 'OPTIONS' ? 204 : 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: r.request().method() === 'OPTIONS' ? '' : JSON.stringify({ data: [{ type: 'model', id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', max_input_tokens: 1000000 }], has_more: false }) }));
  const { p, ctx, soucis } = await ouvrir({ routes });
  await p.fill('#say', 'Bonjour'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlg[open]'); assert.equal(await p.locator('#dlg [data-a="pro:openai"]').count(), 1); await toucher(p, 'pro:anthropic');
  await p.fill('#pk', 'sk-ant-essai-' + 'a'.repeat(30)); await p.waitForSelector('#dlg', { state: 'hidden' }); await pause(300);
  assert.equal(await p.locator('.wbd').count(), 1); assert.equal(await p.locator('[data-a^="besoin"], .installer').count(), 0, 'plus rien à installer');
  assert.equal(await p.locator('#say').getAttribute('placeholder'), 'Poser une question'); assert.match(await p.locator('.say .ia').innerText(), /Claude/);
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('affichage : rien ne se recouvre en haut d’une discussion, un mot très long ne fait pas défiler la page', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant, tel: 1 });

  await dire(p, 'Un' + 'mottrèslong'.repeat(20));
  const v = await p.evaluate(() => { const l = document.querySelector('#log'), b = [...document.querySelectorAll('.top > *')].map(e => e.getBoundingClientRect()).filter(r => r.width).sort((a, b) => a.left - b.left); return { large: l.scrollWidth - l.clientWidth, dessus: b.some((r, i) => i && r.left < b[i - 1].right - 1), nom: document.querySelector('.top .nom')?.offsetWidth }; });
  assert.ok(v.large <= 1, 'la page ne défile pas sur le côté'); assert.equal(v.dessus, false, 'les boutons du haut ne se recouvrent pas'); assert.ok(v.nom > 30, 'le nom de l’IA se lit');
  await toucher(p, 'filmenu'); assert.match(await p.locator('#dlg').innerText(), /Épingler[\s\S]*Archiver[\s\S]*Supprimer/);
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('mode Auto : une IA par niveau, dans les paramètres', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant.replace("l: ['bob-essai']", "l: ['bob-essai', 'grand-modele']"), tel: 1 });
  const agis = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.querySelector('#app').append(b); b.click(); }, a); await pause(300); };
  await agis('rg:auto'); assert.equal(await p.locator('select[data-niv]').count(), 3); const id = await p.locator('[data-niv="2"] optgroup option').last().getAttribute('value');
  await p.selectOption('[data-niv="2"]', id); await pause(300); assert.equal(await p.inputValue('[data-niv="2"]'), id, 'le choix reste après l’affichage');
  if (process.env.PHOTO) await p.screenshot({ path: process.env.PHOTO });
  await toucher(p, 'autoremet'); await pause(400); assert.equal(await p.inputValue('[data-niv="2"]'), ''); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(soucis, []); await ctx.close();
});

// Faux fournisseurs à clé pour le mode Auto. `regle(f, modele)` rend { status, headers } ou { coupe: 1 } pour faire tomber une IA.
const GPT = [['gpt-6-luna', 'GPT-6 Luna'], ['gpt-6.1-terra', 'GPT-6.1 Terra'], ['gpt-6.3-astra', 'GPT-6.3 Astra']].map(([id, n]) => ({ id, n, c: 1050000 }));
const DS = [['deepseek~deepseek-v4-flash', 'DeepSeek V4 Flash'], ['deepseek~deepseek-v4-pro', 'DeepSeek V4 Pro']].map(([id, n]) => ({ id, n, c: 128000 }));
const avecCles = (cles, p1 = {}) => `(${(cles, p1) => {
  if (origin === 'null' || localStorage.getItem('essai')) return; localStorage.setItem('essai', 1);
  localStorage.setItem('thanksbob-cles', JSON.stringify({ 1: Object.fromEntries(Object.entries(cles).map(([f, l]) => [f, { cle: 'sk-' + (f === 'openai' ? 'a' : '0').repeat(32), l }])) }));
  localStorage.setItem('thanksbob1', JSON.stringify({ v: 'home', step: 1, cur: 1, memOn: true, mem: [], perso: [], conv: null, nid: 10, code: '', gpu: true, people: [{ id: 1, n: 'Moi', r: 'parent', sans: 1, model: 'auto', ...p1 }], chats: [] }));
}})(${JSON.stringify(cles)}, ${JSON.stringify(p1)})`;
const fournisseurs = (vus, regle = () => null) => async ctx => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*' }, sse = l => l.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('');
  const h = f => async r => {
    const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const modele = q.postDataJSON()?.model, t = `Réponse de ${modele}.`, x = regle(f, modele); vus.push(f + ':' + modele);
    if (x?.coupe) return r.abort('connectionreset');
    if (x) return r.fulfill({ status: x.status, headers: { ...cors, 'content-type': 'application/json', ...x.headers }, body: JSON.stringify({ error: { message: 'faux ' + x.status } }) });
    r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: f === 'openai'
      ? sse([{ type: 'response.output_text.delta', delta: t }, { type: 'response.completed', response: { status: 'completed', model: modele, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] }], usage: { input_tokens: 5000, output_tokens: 2000 } } }])
      : sse([{ choices: [{ delta: { content: t } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 5000, completion_tokens: 2000, total_tokens: 7000 } }]) + 'data: [DONE]\n\n' });
  };
  await ctx.route('https://api.openai.com/**', h('openai')); await ctx.route('https://api.deepseek.com/**', h('deepseek'));
};
const agis = async (p, a) => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.querySelector('#app').append(b); b.click(); b.remove(); }, a); await pause(300); };
const GROS = 'Crée une architecture pour gérer les paiements et la sécurisation', derniere = p => p.locator('.ai').last();
const pourquoi = async p => { await p.locator('[data-a^="autodit"]').last().click(); await pause(300); return p.locator('#dlg').innerText(); };

await etape('mode Auto : une IA qui ne répond pas est remplacée aussitôt, puis laissée de côté', async () => {
  for (const [nom, panne] of [['401', { status: 401 }], ['429', { status: 429, headers: { 'retry-after': '3600' } }], ['500', { status: 500 }], ['coupure', { coupe: 1 }]]) {
    const vus = [], { p, ctx } = await ouvrir({ avant: avecCles({ openai: GPT, deepseek: DS }), routes: fournisseurs(vus, f => f === 'openai' ? panne : null) });
    await dire(p, GROS);
    assert.equal(vus[0], 'openai:gpt-6.3-astra', nom); assert.equal(vus.length, 2, nom + ' : une autre IA reprend seule, ' + vus); assert.match(vus[1], /^deepseek:/, nom + ' : d’abord un autre fournisseur');
    assert.equal(await p.locator('.ai.err').count(), 0, nom + ' : aucune erreur à l’écran'); assert.match(await derniere(p).innerText(), /Réponse de deepseek/);
    assert.match(await p.locator('p.rel').innerText(), /^GPT-6\.3 Astra ne répondait pas : DeepSeek V4 \w+ a répondu\.$/, nom + ' : le remplacement est dit');
    assert.match(await pourquoi(p), /Remplace\s+GPT-6\.3 Astra, qui ne répondait pas/); await toucher(p, 'shut');
    // La demande suivante, puis une autre discussion : l'IA en panne n'est pas reprise.
    await dire(p, 'Refactor the entire codebase and fix the race condition'); assert.equal(vus.length, 3, nom + ' : ' + vus); assert.notEqual(vus[2], 'openai:gpt-6.3-astra', nom + ' : la demande suivante ne retourne pas à l’IA en panne');
    await agis(p, 'go:home'); await dire(p, GROS); assert.equal(vus.length, 4, nom + ' : ' + vus); assert.notEqual(vus[3], 'openai:gpt-6.3-astra', nom + ' : une autre discussion non plus');
    if (nom !== '500') assert.ok(vus.slice(1).every(v => v.startsWith('deepseek:')), nom + ' : tout le fournisseur est laissé de côté, ' + vus);
    assert.equal(await p.locator('.ai.err').count(), 0); await ctx.close();
  }
});

await etape('mode Auto : sans autre IA possible, ou avec une IA choisie exprès, l’erreur reste et rien ne change en silence', async () => {
  // Un seul fournisseur, clé refusée par une limite d'une heure : l'erreur dit la fin de la limite, et propose de réessayer.
  let vus = [], { p, ctx } = await ouvrir({ avant: avecCles({ openai: GPT }), routes: fournisseurs(vus, () => ({ status: 429, headers: { 'retry-after': '3600' } })) });
  await dire(p, GROS); assert.deepEqual(vus, ['openai:gpt-6.3-astra'], 'aucune autre IA du même compte n’est essayée');
  assert.match(await derniere(p).innerText(), /Votre limite chez OpenAI se termine/, 'le délai donné par le fournisseur est lu'); assert.equal(await p.locator('[data-a="refaire"]').count(), 1); assert.equal(await p.locator('p.rel').count(), 0);
  await ctx.close();
  // Une IA seule est surchargée : une autre du même fournisseur répond.
  vus = []; ({ p, ctx } = await ouvrir({ avant: avecCles({ openai: GPT }), routes: fournisseurs(vus, (f, m) => m === 'gpt-6.3-astra' ? { status: 503 } : null) }));
  await dire(p, GROS); assert.deepEqual(vus, ['openai:gpt-6.3-astra', 'openai:gpt-6.1-terra']); assert.match(await p.locator('p.rel').innerText(), /GPT-6\.3 Astra ne répondait pas : GPT-6\.1 Terra a répondu\./);
  await ctx.close();
  // Une demande refusée (400) : une autre IA ne ferait pas mieux.
  vus = []; ({ p, ctx } = await ouvrir({ avant: avecCles({ openai: GPT, deepseek: DS }), routes: fournisseurs(vus, f => f === 'openai' ? { status: 400 } : null) }));
  await dire(p, GROS); assert.deepEqual(vus, ['openai:gpt-6.3-astra']); assert.equal(await p.locator('.ai.err').count(), 1);
  await ctx.close();
  // L'IA choisie par la personne, hors du mode Auto : jamais remplacée.
  vus = []; ({ p, ctx } = await ouvrir({ avant: avecCles({ openai: GPT, deepseek: DS }, { model: 'p-gpt-6.3-astra' }), routes: fournisseurs(vus, f => f === 'openai' ? { status: 500 } : null) }));
  await dire(p, GROS); assert.deepEqual(vus, ['openai:gpt-6.3-astra']); assert.match(await derniere(p).innerText(), /OpenAI est surchargé/); assert.equal(await p.locator('[data-a="refaire"]').count(), 1);
  await toucher(p, 'refaire'); await p.waitForSelector('#vif', { state: 'detached' }); await pause(300); assert.deepEqual(vus, ['openai:gpt-6.3-astra', 'openai:gpt-6.3-astra'], '« Réessayer » garde l’IA choisie');
  await ctx.close();
});

await etape('mode Auto : « Refaire avec une IA plus forte » prend une IA plus forte, ou ne se propose pas', async () => {
  const plus = async p => { await pourquoi(p); const b = p.locator('#dlg [data-a="refaireplus"]'); if (!await b.count()) { await toucher(p, 'shut'); return false; } await b.click(); await p.waitForSelector('#vif', { state: 'detached' }); await pause(400); return true; };
  // Après une demande simple, une demande moyenne : c'est la réponse refaite qui compte, pas l'échange d'avant.
  let vus = [], { p, ctx, soucis } = await ouvrir({ avant: avecCles({ openai: GPT }), routes: fournisseurs(vus) });
  await dire(p, 'Bonjour'); await dire(p, 'Corrige cette erreur dans le panier'); assert.deepEqual(vus, ['openai:gpt-6-luna', 'openai:gpt-6.1-terra']);
  assert.ok(await plus(p)); assert.equal(vus[2], 'openai:gpt-6.3-astra'); assert.match(await pourquoi(p), /Vous avez demandé une IA plus forte/);
  assert.equal(await p.locator('#dlg [data-a="refaireplus"]').count(), 0, 'la plus forte a répondu : le bouton n’est plus proposé');
  assert.deepEqual(soucis, []); await ctx.close();
  // Deux IA, la demande simple est allée à la moins forte.
  vus = []; ({ p, ctx } = await ouvrir({ avant: avecCles({ openai: GPT.slice(1) }), routes: fournisseurs(vus) }));
  await dire(p, 'Bonjour'); assert.deepEqual(vus, ['openai:gpt-6.1-terra']); assert.ok(await plus(p)); assert.equal(vus[1], 'openai:gpt-6.3-astra');
  await ctx.close();
  // Le niveau Simple confié à la plus forte : rien de plus fort à proposer.
  vus = []; ({ p, ctx } = await ouvrir({ avant: avecCles({ openai: GPT }, { niv: { 0: 'p-gpt-6.3-astra' } }), routes: fournisseurs(vus) }));
  await dire(p, 'Bonjour'); assert.deepEqual(vus, ['openai:gpt-6.3-astra']); assert.equal(await plus(p), false); assert.equal(vus.length, 1);
  await ctx.close();
});

await etape('mode Auto : l’IA montrée est celle qui sera prise, et un choix devenu indisponible est dit', async () => {
  // Une IA notée lente ici est évitée : les paramètres, le choix d'IA et l'envoi disent la même chose.
  let vus = [], { p, ctx, soucis } = await ouvrir({ avant: avecCles({ openai: GPT, deepseek: DS }, { lent: ['p-gpt-6-luna', 'p-deepseek~deepseek-v4-flash'] }), routes: fournisseurs(vus) });
  await agis(p, 'rg:auto'); const dit = (await p.locator('[data-niv="0"] option').first().textContent()).replace('Automatique : ', '');
  await agis(p, 'go:home'); await toucher(p, 'ia'); assert.equal((await p.locator('.ciau li span').first().innerText()).trim(), dit, 'le choix d’IA montre la même'); await toucher(p, 'shut');
  await dire(p, 'Bonjour'); assert.equal(vus.length, 1); assert.ok(!/luna|flash/.test(vus[0]), vus[0]); assert.match(await p.locator('[data-a^="autodit"]').last().innerText(), new RegExp(dit.replace(/[.]/g, '\\.') + '$'), 'et c’est elle qui répond');
  // Une IA choisie pour un niveau, puis sa clé retirée : le choix reste, montré comme indisponible.
  await agis(p, 'rg:auto'); await p.selectOption('[data-niv="0"]', 'p-deepseek~deepseek-v4-pro'); await pause(1000);
  await p.evaluate(() => { const t = JSON.parse(localStorage.getItem('thanksbob-cles')); delete t[1].deepseek; localStorage.setItem('thanksbob-cles', JSON.stringify(t)); });
  await p.reload(); await p.waitForSelector('#app main'); await agis(p, 'rg:auto');
  assert.equal(await p.locator('[data-niv="0"]').evaluate(s => s.selectedOptions[0].textContent), 'DeepSeek V4 Pro (indisponible)'); assert.equal(await p.locator('[data-a="autoremet"]').count(), 1);
  await agis(p, 'go:home'); await dire(p, 'Merci'); assert.match(vus.at(-1), /^openai:/, 'une autre IA répond en attendant');
  await agis(p, 'rg:auto'); await toucher(p, 'autoremet'); await pause(300); assert.equal(await p.inputValue('[data-niv="0"]'), ''); assert.equal(await p.locator('[data-niv="0"] option').count(), 4, 'le choix indisponible est parti');
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('mode Auto : « Pourquoi cette IA ? » dit l’économie, et tout y est traduit', async () => {
  const vus = [], { p, ctx, soucis } = await ouvrir({ avant: avecCles({ openai: GPT }), langue: 'en-US', routes: fournisseurs(vus) });
  await dire(p, 'Hello'); assert.deepEqual(vus, ['openai:gpt-6-luna']);
  const t = await pourquoi(p); assert.match(t, /Why this AI\?[\s\S]*Request\s+Simple[\s\S]*AI that answered\s+GPT-6 Luna[\s\S]*Estimated cost[\s\S]*Estimated saving\s+\$?[\d.,]+ ?\$? less than with GPT-6\.3 Astra/);
  assert.ok(!/\bIA\b|Demande|Raison|Coût|Économie/.test(t), 'rien ne reste en français : ' + t);
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('« À propos » : le nom, la bêta, le numéro, les pages légales et la visite guidée', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant, tel: 1 });
  const aller = async a => { await p.evaluate(a => document.querySelector(`[data-a="${a}"]`).click(), a); await pause(300); };
  await faire(p, 'go:par'); assert.equal(await titre(p), 'Paramètres');
  await aller('rg:compte'); assert.equal(await p.locator('[data-a="effcompte"]').count(), 0, 'sans compte, rien à supprimer'); await aller('rgretour');
  await aller('rg:propos');
  const t = await p.locator('#app main').innerText();
  assert.match(t, /Working Bob \(Beta\) \d+\.\d+\.\d+ · /, 'le nom, la bêta et le numéro'); assert.doesNotMatch(t, /Thanks Bob/);
  assert.deepEqual(await p.locator('#app main a').evaluateAll(l => l.map(a => a.href)), ['https://thanksbob.app/', 'https://thanksbob.app/confidentialite.html', 'https://app.thanksbob.app/']);
  assert.equal(await p.locator('#app main [data-a="visite:0"]').count(), 1, 'la visite guidée se revoit d’ici');
  await aller('rg:legal'); assert.match(await p.locator('#app main').innerText(), /Informations légales/);
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('une réponse : liens sûrs, code à copier, texte sélectionnable, rien d’injecté', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  assert.equal(await p.locator('.wbd').count(), 1);
  await dire(p, 'Donne-moi un lien');
  const ai = p.locator('.ai').last();
  assert.equal(await ai.locator('a.ln').first().getAttribute('href'), 'https://www.exemple.fr/notice?a=1&b=2');
  assert.match(await ai.locator('a.ln').first().textContent(), /la notice.*exemple\.fr/);
  assert.equal(await ai.locator('a.ln').count(), 2);
  assert.equal(await ai.locator('img').count(), 0, 'le HTML d’une réponse reste du texte');
  assert.notEqual(await p.title(), 'pirate');
  // Sous la réponse : des logos, le reste dans « Plus… ».
  assert.deepEqual(await p.locator('.tools button').evaluateAll(l => l.map(b => b.dataset.a.split(':')[0])), ['copy', 'epm', 'hear', 'msgpart', 'msgbranche', 'msgrep', 'skrep', 'autres', 'conso']);
  await toucher(p, 'autres'); assert.match(await p.locator('#dlg').innerText(), /Plus simple[\s\S]*Plus court/);
  await toucher(p, 'shut');
  await ai.locator('.cop').click(); await pause(200);
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), 'const a = 1 < 2;');
  assert.equal(await ai.evaluate(e => getComputedStyle(e).userSelect), 'text');
  assert.equal(await p.locator('nav').first().evaluate(e => getComputedStyle(e).userSelect), 'none');
  assert.match(await p.locator('#dit').textContent(), /^Bob a répondu\./, 'la fin de la réponse est annoncée');
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('page écrite par l’IA : aperçu isolé, sans accès à Internet, qui ne se recharge pas', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  await dire(p, 'Fais une page libre');
  const cadre = p.frameLocator('iframe.vue').first();
  await cadre.locator('#t').waitFor({ timeout: 8000 });
  assert.equal(await cadre.locator('#t').textContent(), 'Le script a tourné');
  await cadre.locator('button').click();
  assert.equal(await cadre.locator('#t').textContent(), 'Cliqué');
  await pause(600);
  assert.equal(faux.vus.espion, 0, 'l’aperçu n’a pas pu appeler Internet');
  assert.equal(faux.vus.pixel, 0, 'l’aperçu n’a pas pu charger une image extérieure');
  // Un changement d'écran sans rapport (panneau des détails) ne recharge pas l'aperçu.
  await toucher(p, 'pan'); await toucher(p, 'pan');
  assert.equal(await cadre.locator('#t').textContent(), 'Cliqué', 'l’aperçu est resté en place');
  // Une page arrêtée avant la fin ne devient pas une version : ce qui est arrivé reste lisible, la page d'avant aussi.
  await dire(p, 'Fichier coupé');
  assert.match(await p.locator('.ai').last().textContent(), /Début seulement/); assert.equal(await p.locator('.ai.err').count(), 0);
  assert.equal(await p.locator('iframe.vue').count(), 1);
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('rien n’est imposé à l’IA : des faits, toute la discussion, et la page qu’elle écrit d’elle-même est montrée', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  assert.equal(await p.locator('[data-a="web"]').count(), 1, 'le bouton Internet est proposé');
  // Working Bob n'impose rien à l'IA : ni personnage, ni style, ni format. Des faits, et toute la discussion.
  const ordres = /Tu es Bob|UN SEUL fichier HTML|mots simples|phrases courtes|Va droit au but|Vouvoie|Tutoie|Réponds en français|réponds normalement|n’invente rien/;
  await dire(p, 'Qui a gagné hier ?');
  let d = faux.vus.demandes.at(-1).messages;
  assert.doesNotMatch(d[0].content, ordres);
  assert.match(d[0].content, /^Nous sommes le .*\. La personne écrit en français\.\n\nCette discussion n’a pas d’accès à Internet\.$/);
  assert.equal(d.at(-1).content, 'Qui a gagné hier ?');
  assert.match(await p.locator('.ai').last().textContent(), /Réponse à : Qui a gagné hier/);
  assert.equal(await p.locator('iframe.vue').count(), 0); assert.equal(await p.locator('[data-a^="hear:"]').count(), 1);
  // Une page que l'IA écrit d'elle-même est montrée ; elle est ensuite jointe comme un fait, sans rien autour du message.
  await p.fill('#say', 'Fais une page libre, lentement'); await p.keyboard.press('Enter');
  await p.waitForSelector('#vif iframe', { timeout: 8000 });
  assert.match(await p.locator('#vif .av').textContent(), /Voici\./, 'le texte d’avant la page reste visible');
  assert.match(await p.locator('#etat').textContent(), /^Bob écrit le code… \d+ caractères$/);
  assert.doesNotMatch(await p.locator('#vif').textContent(), /DOCTYPE/, 'le code ne s’affiche pas en texte');
  await p.waitForSelector('#vif', { state: 'detached', timeout: 20000 }); await pause(400);
  d = faux.vus.demandes.at(-1).messages;
  assert.deepEqual(d.map(m => m.role), ['system', 'user', 'assistant', 'user']); assert.equal(d[1].content, 'Qui a gagné hier ?'); assert.equal(d[3].content, 'Fais une page libre, lentement');
  assert.match(await p.locator('.ai').last().textContent(), /Voici\..*Fin\./s);
  await p.frameLocator('iframe.vue').last().locator('#t').waitFor({ timeout: 8000 });
  assert.equal(await p.locator('iframe.vue').count(), 1); assert.equal(await p.locator('[data-a^="grand:"]').count(), 1);
  await dire(p, 'Et ensuite ?');
  d = faux.vus.demandes.at(-1).messages;
  assert.equal(d.length, 6); assert.equal(d.at(-1).content, 'Et ensuite ?');
  assert.doesNotMatch(d[0].content, ordres); assert.match(d[0].content, /Page HTML actuelle de cette discussion :\n```html\n<!DOCTYPE html>[\s\S]*<\/html>\n```$/);
  assert.doesNotMatch(JSON.stringify(d), /Voici le fichier actuel|Demande :/);
  assert.equal(await p.locator('iframe.vue').count(), 1, 'une réponse en mots ne fait pas de version'); assert.equal(await p.locator('.ai.err').count(), 0);
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('les données d’avant passent dans la base du navigateur, et y restent', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  await dire(p, 'Première question');
  await p.evaluate(() => new Promise(r => setTimeout(r, 600)));
  const resume = await p.evaluate(() => JSON.parse(localStorage.getItem('thanksbob1')));
  assert.equal(resume.ailleurs, 1, 'localStorage ne garde plus qu’un résumé');
  assert.equal(resume.chats, undefined);
  await p.reload(); await p.waitForSelector('#app main');
  assert.equal(await p.locator('.me').last().textContent(), 'Première question');
  assert.match(await p.locator('.ai').last().textContent(), /Réponse à : Première question/);
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('le bouton « + » : son menu, la feuille « Plus » et la traduction en direct', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  await toucher(p, 'plusmenu');
  assert.match(await p.locator('#dlg.menu').innerText(), /Photos[\s\S]*Fichiers[\s\S]*Créations[\s\S]*Applications[\s\S]*Plus/);
  const [photos] = await Promise.all([p.waitForEvent('filechooser'), toucher(p, 'photos')]);
  assert.equal(await photos.element().getAttribute('accept'), 'image/*');
  await toucher(p, 'plusmenu'); await toucher(p, 'feuille');
  const feuille = () => p.locator('#dlg.feuille').innerText();
  assert.match(await feuille(), /Recherche[\s\S]*Souvenirs[\s\S]*Traduction en direct[\s\S]*Autorisation[\s\S]*Appareils/);
  // La mémoire se coupe et se remet depuis la feuille.
  const memoire = p.locator('#dlg [data-a="memoire"]');
  assert.equal(await memoire.getAttribute('aria-checked'), 'true');
  await toucher(p, 'memoire'); assert.equal(await memoire.getAttribute('aria-checked'), 'false');
  await toucher(p, 'memoire'); assert.equal(await memoire.getAttribute('aria-checked'), 'true');
  // Sans compte, la recherche sur Internet propose de se connecter.
  await toucher(p, 'recherche'); assert.match(await p.locator('#dlg').innerText(), /Connectez-vous pour que Bob cherche/);
  await toucher(p, 'shut');
  // Traduction : un texte écrit est traduit par l’IA, d’une langue à l’autre.
  await toucher(p, 'plusmenu'); await toucher(p, 'feuille'); await toucher(p, 'traduction'); /*photo trad*/
  await p.locator('#tt').fill('Où est la gare ?'); await toucher(p, 'tradtexte');
  await p.waitForFunction(() => /Réponse à : Où est la gare/.test(document.querySelector('#trendu')?.textContent || ''));
  const [consigne, demande] = faux.vus.demandes.at(-1).messages;
  assert.match(consigne.content, /« Français » vers la langue « English »/); assert.equal(demande.content, 'Où est la gare ?');
  await toucher(p, 'tradinverse');
  assert.equal(await p.locator('#tde').inputValue(), 'en'); assert.equal(await p.locator('#tvers').inputValue(), 'fr');
  await p.locator('#tvers').selectOption('en');
  assert.equal(await p.locator('#tde').inputValue(), 'fr', 'choisir la langue de l’autre côté les échange');
  // Le menu déroulant est celui de l'application : au doigt, au clavier, et Échap ne ferme que lui.
  const menu = p.locator('.liste'), place = await p.locator('#tvers').boundingBox();
  const appuyer = () => p.mouse.click(place.x + place.width / 2, place.y + place.height / 2);
  await appuyer(); assert.equal(await menu.count(), 1);
  assert.equal(await menu.locator('[aria-selected=true]').innerText(), 'English');
  await menu.getByRole('option', { name: 'Español' }).click();
  assert.equal(await p.locator('#tvers').inputValue(), 'es'); assert.equal(await menu.count(), 0);
  // Un défilement annoncé en retard ne ferme pas la liste.
  await appuyer(); await p.evaluate(() => document.querySelector('#dlg').dispatchEvent(new Event('scroll'))); assert.equal(await menu.count(), 1); await p.keyboard.press('Escape'); assert.equal(await menu.count(), 0);
  await appuyer(); await p.keyboard.press('Escape');
  assert.equal(await menu.count(), 0); assert.equal(await p.locator('#dlg[open]').count(), 1);
  await p.locator('#tvers').focus(); await p.keyboard.press('Enter'); await p.keyboard.type('en'); await p.keyboard.press('Enter');
  assert.equal(await p.locator('#tvers').inputValue(), 'en');
  await toucher(p, 'shut'); assert.equal(await p.locator('#dlg[open]').count(), 0);
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('une photo jointe reste dans la discussion après rechargement', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  await toucher(p, 'plusmenu');
  const [choix] = await Promise.all([p.waitForEvent('filechooser'), toucher(p, 'joindre')]);
  // Un vrai PNG, uni, de 64 × 48 points.
  await choix.setFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAU0lEQVR4nO3PQQ3AIADAQEAQ0hCA+ongcVnSU9DOu8/4s6UDXjWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaB9OeIBdsI7E+sAAAAASUVORK5CYII=', 'base64') });
  await p.waitForSelector('.piece', { timeout: 15000 });
  await dire(p, 'Que vois-tu ?');
  const vue = () => p.locator('img.ph').evaluate(i => i.complete && i.naturalWidth);
  assert.ok(await vue() > 0, 'la photo s’affiche dans la discussion');
  assert.ok(faux.vus.demandes.at(-1).messages.at(-1).content.some?.(x => x.type === 'image_url'), 'la photo est partie avec la question');
  await p.evaluate(() => new Promise(r => setTimeout(r, 600)));
  await p.reload(); await p.waitForSelector('#app main'); await p.waitForSelector('img.ph');
  await p.waitForFunction(() => document.querySelector('img.ph').naturalWidth > 0, null, { timeout: 5000 });
  assert.ok(await vue() > 0, 'la photo est toujours là après rechargement');
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('deux onglets : ce qui est écrit dans l’un arrive dans l’autre', async () => {
  const a = await ouvrir({ avant }), b = await ouvrir({ ctx: a.ctx });
  await dire(a.p, 'Écrit dans le premier onglet');
  await pause(1200);
  assert.match(await b.p.locator('nav.side .thr').textContent(), /Écrit dans le premier onglet/, 'la discussion apparaît dans le second onglet');
  await b.p.locator('[data-a="go:home"]').first().click(); await pause(200);
  await dire(b.p, 'Écrit dans le second');
  await pause(1200);
  const fils = await a.p.locator('nav.side .thr').textContent();
  assert.match(fils, /Écrit dans le second/); assert.match(fils, /Écrit dans le premier onglet/, 'aucune discussion n’est écrasée');
  await a.p.reload(); await a.p.waitForSelector('#app main');
  assert.equal(await a.p.locator('nav.side .thr [data-a^="open:"]').count(), 2);
  assert.deepEqual([...a.soucis, ...b.soucis], []);
  await a.ctx.close();
});

await etape('télécharger puis restaurer ses données', async () => {
  const { p, ctx } = await ouvrir({ avant });
  await dire(p, 'retiens que j’aime le thé');
  await p.evaluate(() => { document.querySelector('[data-a="go:par"]').click(); });
  await pause(300); await toucher(p, 'rg:prive');
  const [d] = await Promise.all([p.waitForEvent('download'), toucher(p, 'export')]);
  const fichier = await d.path(), donnees = JSON.parse(await (await import('node:fs/promises')).readFile(fichier, 'utf8'));
  assert.equal(donnees.format, 2); assert.equal(donnees.discussions.length, 1); assert.deepEqual(donnees.discussions[0].souvenirs, ['J’aime le thé'], 'le souvenir suit sa discussion'); assert.equal(donnees.discussions[0].cle, 'code');
  await toucher(p, 'rgeff'); await toucher(p, 'rgeffok');
  await p.evaluate(() => { document.querySelector('[data-a="go:mem"]')?.click(); });
  const [choix] = await Promise.all([p.waitForEvent('filechooser'), p.evaluate(() => document.querySelector('[data-a="rg:prive"]') || 0).then(() => toucher(p, 'import'))]);
  await choix.setFiles(fichier); await pause(400);
  assert.match(await p.locator('#dlg').textContent(), /Discussions : 1\. Souvenirs : [01]\. Rien n’est effacé/);
  await toucher(p, 'importok'); await pause(300);
  assert.match(await p.locator('nav.side .thr').textContent(), /retiens que j’aime le thé/);
  await ctx.close();
});

// Faux Supabase, pour la synchronisation : une seule copie, chiffrée par l'appareil, avec son numéro de version.
function fausseCopie(copie) {
  return ctx => ctx.route(u => new URL(u).hostname.endsWith('.supabase.co'), async r => {
    const q = r.request(), u = new URL(q.url()), json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }, body: JSON.stringify(o) });
    if (q.method() === 'OPTIONS') return json({});
    if (u.pathname !== '/rest/v1/synchro') return json({});
    if (q.method() === 'GET') return json(copie.version ? [{ version: copie.version, ...u.searchParams.get('select').includes('donnees') ? { donnees: copie.donnees } : {} }] : []);
    const c = q.postDataJSON();
    if (q.method() === 'POST') { if (copie.version) return json({}, 409); Object.assign(copie, c); return json([], 201); }
    if (u.searchParams.get('version') !== 'eq.' + copie.version) return json([]);
    Object.assign(copie, c); return json([{ version: copie.version }]);
  });
}
const compte = `localStorage.getItem('thanksbob-compte') || localStorage.setItem('thanksbob-compte', JSON.stringify({ 1: { cle: 'x.' + btoa(JSON.stringify({ sub: 'u1' })) + '.x', suite: 'r', fin: Date.now() + 3e6, email: 'lea@exemple.fr' } }))`;

await etape('autorisation d’aller sur Internet : demander à chaque fois, puis automatique', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + ';' + compte, routes: fausseCopie({}) });
  const autorisation = async () => { await toucher(p, 'plusmenu'); await toucher(p, 'feuille'); return p.locator('#dlg [data-a="autorisation"] em').textContent(); };
  const chercher = async q => {
    await toucher(p, 'go:home'); await toucher(p, 'plusmenu'); await toucher(p, 'feuille'); await toucher(p, 'recherche'); await toucher(p, 'shut');
    await p.locator('#say').fill(q); await p.keyboard.press('Enter'); await pause(600);
  };
  assert.equal(await autorisation(), 'Demander'); await toucher(p, 'shut');
  // Une fois autorisé « cette fois », la question suivante redemande.
  await chercher('météo à Lyon'); assert.equal(await p.locator('#dlg h1').textContent(), 'Chercher sur Internet');
  await toucher(p, 'webok'); await pause(1500);
  assert.equal(await autorisation(), 'Demander'); await toucher(p, 'shut');
  await p.locator('#say').fill('et à Lille ?'); await p.keyboard.press('Enter'); await pause(600);
  assert.equal(await p.locator('#dlg[open] h1').textContent(), 'Chercher sur Internet'); await toucher(p, 'websans'); await pause(600);
  // Automatique : plus de question.
  await autorisation(); await toucher(p, 'autorisation'); await toucher(p, 'autor:oui');
  assert.equal(await p.locator('#dlg [data-a="autorisation"] em').textContent(), 'Auto'); await toucher(p, 'shut');
  await p.locator('#say').fill('et à Nice ?'); await p.keyboard.press('Enter'); await pause(1500);
  assert.equal(await p.locator('#dlg[open]').count(), 0);
  assert.deepEqual(soucis.filter(x => !/recherche|web|exa|parallel/i.test(x)), []);
  await ctx.close();
});

await etape('recherche sur Internet : proposée pour une question, pas pour une création', async () => {
  const { p, ctx } = await ouvrir({ avant: avant + ';' + compte, routes: fausseCopie({}) });

  const n = faux.vus.demandes.length;
  await p.fill('#say', 'Les derniers scores de Lyon ?'); await p.keyboard.press('Enter'); await pause(600);
  assert.equal(await p.locator('#dlg[open] h1').textContent(), 'Chercher sur Internet');
  assert.equal(faux.vus.demandes.length, n, 'rien ne part avant le choix');
  await toucher(p, 'websans'); await p.waitForSelector('#vif', { state: 'detached', timeout: 20000 }); await pause(400);
  assert.match(await p.locator('.ai').last().textContent(), /Réponse à : Les derniers scores de Lyon/);
  // « prix » ferait chercher une question ; une demande de création part telle quelle.
  await dire(p, 'Un site pour comparer les prix du marché');
  assert.equal(await p.locator('#dlg[open]').count(), 0);
  assert.match(await p.locator('.ai').last().textContent(), /Réponse à : Un site pour comparer/); assert.equal(faux.vus.demandes.length, n + 2);
  await ctx.close();
});

await etape('lien de connexion non demandé ici : l’adresse est montrée, et rien ne se connecte sans accord', async () => {
  const routes = ctx => ctx.route(u => new URL(u).hostname.endsWith('.supabase.co'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }, body: JSON.stringify(new URL(r.request().url()).pathname === '/auth/v1/user' ? { id: 'u2', email: 'inconnu@exemple.fr' } : {}) }));
  const lien = '#access_token=a.b.c&refresh_token=r&expires_in=3600&type=magiclink', session = p => p.evaluate(() => localStorage.getItem('thanksbob-compte'));
  const { p, ctx } = await ouvrir({ avant, routes });
  await p.goto(ICI + lien); await p.reload(); await p.waitForSelector('#dlg[open]');
  assert.equal(await p.locator('#dlg h1').textContent(), 'Se connecter à ce compte ?');
  assert.match(await p.locator('#dlg').innerText(), /inconnu@exemple\.fr/);
  assert.equal(new URL(p.url()).hash, '', 'le lien ne reste pas dans l’adresse');
  await toucher(p, 'shut');
  assert.doesNotMatch(await session(p) || '', /inconnu@exemple\.fr/, 'refusé : pas de session');
  // Le même lien, après un code demandé ici pour cette adresse : aucune question.
  await p.evaluate(() => localStorage.setItem('thanksbob-lien', JSON.stringify({ email: 'inconnu@exemple.fr', p: 1, le: Date.now() })));
  await p.goto(ICI + lien); await p.reload(); await p.waitForSelector('#app main'); await pause(500);
  assert.equal(await p.locator('#dlg h1').filter({ hasText: 'Se connecter à ce compte' }).count(), 0);
  assert.match(await session(p), /inconnu@exemple\.fr/);
  await ctx.close();
});

await etape('synchronisation : deux appareils, une copie chiffrée, et tout reste après rechargement', async () => {
  const copie = {}, routes = fausseCopie(copie), versCompte = async p => { await p.evaluate(() => document.querySelector('[data-a="go:par"]').click()); await pause(300); await toucher(p, 'rg:compte'); };
  const a = await ouvrir({ avant: avant + ';' + compte, routes });
  await dire(a.p, 'retiens que mon train part à 7 h 42');
  await versCompte(a.p); await toucher(a.p, 'sync'); await toucher(a.p, 'syncoui'); await pause(600);
  const code = (await a.p.locator('#dlg .cs').textContent()).trim();
  assert.match(code, /^([2-9A-Z]{5}-){3}[2-9A-Z]{5}$/);
  await a.p.locator('#dlg [data-a^="syncva:"]').click(); await pause(1500);
  assert.equal(copie.version, 1, 'la copie est en ligne');
  assert.ok(!/train|7 h 42/.test(copie.donnees), 'la copie en ligne est illisible sans le code');

  // Deuxième appareil : même compte, rien d'autre. Il demande le code.
  const b = await ouvrir({ avant: avant + ';' + compte, routes });
  await versCompte(b.p); await toucher(b.p, 'sync'); await toucher(b.p, 'syncoui'); await pause(600);
  await b.p.fill('#sc', code.toLowerCase().replace(/-/g, ' ')); await toucher(b.p, 'syncok'); await pause(1800);
  await b.p.evaluate(() => document.querySelector('[data-a="go:home"]').click()); await pause(300);
  assert.match(await b.p.locator('nav.side .thr').textContent(), /mon train part/, 'la discussion est arrivée sur le deuxième appareil');
  // Elle est gardée dans la base du navigateur : toujours là après rechargement.
  await pause(600); await b.p.reload(); await b.p.waitForSelector('#app main');
  assert.match(await b.p.locator('nav.side .thr').textContent(), /mon train part/);
  assert.equal(await b.p.evaluate(() => JSON.parse(localStorage.getItem('thanksbob1')).chats), undefined, 'rien ne retourne dans l’ancien stockage');

  // Ce que le deuxième appareil écrit revient sur le premier.
  await dire(b.p, 'Donne-moi un lien'); await pause(5500);
  assert.equal(copie.version, 2, 'le deuxième appareil a envoyé sa discussion');
  await a.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pause(1800);
  await a.p.evaluate(() => document.querySelector('[data-a="go:home"]').click()); await pause(300);
  assert.match(await a.p.locator('nav.side .thr').textContent(), /Donne-moi un lien/, 'elle est revenue sur le premier appareil');
  assert.deepEqual([...a.soucis, ...b.soucis], []);
  await a.ctx.close(); await b.ctx.close();
});

await etape('sur téléphone : en-tête d’une discussion, rangée de filtres', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant, tel: true });
  await dire(p, 'Bonjour');
  assert.match(await p.locator('.top .ia.tel').textContent(), /bob-essai/);
  await faire(p, 'go:mod');
  assert.equal(await titre(p), 'IA');
  assert.equal(await p.locator('.seg').count(), 0, 'la liste courte n’a pas de filtres');
  await toucher(p, 'toutes');
  assert.equal(await p.locator('.seg').first().evaluate(e => e.classList.contains('suite') === (e.scrollWidth > e.clientWidth + 4)), true);
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('langues à la demande : une autre langue se télécharge quand on la choisit, et un téléchargement raté le dit', async () => {
  const { p, ctx, soucis } = await ouvrir({ langue: 'en-US' }), lang = () => p.evaluate(() => document.documentElement.lang);
  assert.equal(await lang(), 'en');
  await faire(p, 'go:par'); await toucher(p, 'rg:apparence'); await toucher(p, 'langue');
  await p.waitForSelector('.langues .item[lang="de"] .soft'); assert.equal(await p.locator('.langues .item[lang="en"] .soft').count(), 0, 'la langue choisie est déjà là');
  await ctx.setOffline(true); await toucher(p, 'parler_:de'); await p.waitForFunction(() => /could not be downloaded|Could not download/i.test(document.querySelector('#toast').textContent)); assert.equal(await lang(), 'en');
  await ctx.setOffline(false); await toucher(p, 'parler_:de'); await p.waitForFunction(() => document.documentElement.lang === 'de' && document.querySelector('#app main'));
  assert.match(await p.locator('nav.side').innerText(), /Neues Gespräch[\s\S]*Agenten/); assert.deepEqual(soucis.filter(x => !/Failed to load|ERR_INTERNET/.test(x)), []); await ctx.close();
});

// Faux Supabase, pour le back office : comptes, codes par mail et validation en deux étapes.
function fauxComptes(etat) {
  const jwt = aal => 'x.' + Buffer.from(JSON.stringify({ aal })).toString('base64url') + '.x';
  const session = aal => ({ access_token: jwt(aal), refresh_token: 'r', expires_in: 3600, user: { email: 'admin@exemple.fr', ...etat.facteur ? { factors: [{ id: 'f1', factor_type: 'totp', status: etat.facteur }] } : {} } });
  return ctx => ctx.route(u => new URL(u).hostname.endsWith('.supabase.co'), async r => {
    const q = r.request(), c = new URL(q.url()).pathname, json = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }, body: JSON.stringify(o) });
    if (q.method() === 'OPTIONS') return json({});
    const aal = (() => { try { return JSON.parse(Buffer.from((q.headers().authorization || '').split('.')[1], 'base64url')).aal; } catch { return ''; } })();
    if (c === '/auth/v1/settings') return json({ external: {} });
    if (c === '/auth/v1/otp') return json({});
    if (c === '/auth/v1/verify') return json(session('aal1'));
    if (c === '/auth/v1/token' && q.postDataJSON().password) return etat.mdp && q.postDataJSON().password === etat.mdp ? json(session('aal1')) : json({ error_code: 'invalid_credentials' }, 400);
    if (c === '/auth/v1/reauthenticate') { etat.nonce = '246810'; return json({}); }
    if (c === '/auth/v1/user' && q.method() === 'PUT') { const b = q.postDataJSON(); if (etat.ancienne && (!etat.nonce || b.nonce !== etat.nonce)) return json({ error_code: 'reauthentication_needed' }, 400); etat.mdp = b.password; return json({}); }
    if (c === '/auth/v1/user') return json({ email: 'admin@exemple.fr', factors: etat.facteur ? [{ id: 'f1', factor_type: 'totp', status: etat.facteur }] : [] });
    if (c === '/auth/v1/factors' && q.method() === 'POST') { etat.facteur = 'unverified'; return json({ id: 'f1', type: 'totp', totp: { qr_code: 'data:image/svg+xml;utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'), secret: 'JBSWY3DPEHPK3PXP' } }); }
    if (c === '/auth/v1/factors/f1' && q.method() === 'DELETE') { etat.facteur = ''; return json({}); }
    if (c === '/auth/v1/factors/f1/challenge') return json({ id: 'd1' });
    if (c === '/auth/v1/factors/f1/verify') { if (q.postDataJSON().code !== '123456') return json({ message: 'code' }, 422); etat.facteur = 'verified'; return json(session('aal2')); }
    // Comme la base : une fois la validation activée, il faut une session « aal2 ».
    if (c === '/rest/v1/rpc/admin_comptes') return etat.facteur === 'verified' && aal !== 'aal2' ? json({ message: 'interdit' }, 403) : json({ total: 1, nouveaux: 0, actifs: 1, trouves: 1, lignes: [{ id: 'u1', email: 'lea@exemple.fr', created_at: '2026-12-01', last_sign_in_at: '2026-12-20', par: ['email'], confirme: true }] });
    return json({}, 404);
  });
}
async function entrerAdmin(p) {
  await p.fill('#cm', 'admin@exemple.fr'); await toucher(p, 'code');
  await p.fill('#cc', '000000'); await toucher(p, 'ok'); await pause(300);
}

await etape('compte : une adresse, un code, et le code part tout seul', async () => {
  const demandes = [], { p, ctx } = await ouvrir({ routes: async c => { await fauxComptes({ facteur: '' })(c); await c.route(/auth\/v1\/otp/, r => { if (r.request().method() === 'POST') demandes.push(r.request().postDataJSON()); return r.fallback(); }); } });
  await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'compte'; document.querySelector('#app').append(b); b.click(); b.remove(); });
  assert.equal(await p.locator('#dlg .btn:not(.alt)').count(), 1, 'un seul bouton, sans choisir entre se connecter et créer');
  if (process.env.PHOTO) await p.screenshot({ path: process.env.PHOTO });
  await p.fill('#cm', 'lea@exemple.fr'); await p.press('#cm', 'Enter'); await p.waitForSelector('#cc');
  assert.deepEqual(demandes, [{ email: 'lea@exemple.fr', create_user: true }]);
  await p.locator('#cc').pressSequentially('123456'); await p.waitForSelector('#dlg', { state: 'hidden' });
  assert.match(await p.locator('#toast').textContent(), /connecté/);
  await ctx.close();
});

await etape('compte : choisir un mot de passe, activer la double authentification, puis se reconnecter avec les deux', async () => {
  const etat = { facteur: '', ancienne: 1 }, un = await ouvrir({ routes: fauxComptes(etat) }), agir = (p, a) => p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.querySelector('#app').append(b); b.click(); b.remove(); }, a);
  let p = un.p; await agir(p, 'compte'); await p.fill('#cm', 'lea@exemple.fr'); await p.press('#cm', 'Enter'); await p.waitForSelector('#cc'); await p.locator('#cc').pressSequentially('123456'); await p.waitForSelector('#dlg', { state: 'hidden' });
  await agir(p, 'go:par'); await agir(p, 'rg:compte'); assert.match(await p.innerText('#app main'), /Mot de passe[\s\S]*Double authentification/);
  await toucher(p, 'mdp'); await p.fill('#md1', 'court'); await p.fill('#md2', 'court'); await toucher(p, 'mdpgarde'); assert.match(await p.innerText('#dlg .err'), /dix caractères/); assert.equal(etat.mdp, undefined);
  await p.fill('#md1', 'trois petits chats'); await p.fill('#md2', 'trois petits chat'); await toucher(p, 'mdpgarde'); assert.match(await p.innerText('#dlg .err'), /pas les mêmes/);
  await p.fill('#md1', 'trois petits chats'); await p.fill('#md2', 'trois petits chats'); await toucher(p, 'mdpgarde'); await p.waitForSelector('#mdc', { timeout: 5000 });   // connexion ancienne : un code par mail d'abord
  assert.equal(await p.inputValue('#md2'), 'trois petits chats', 'le mot de passe déjà tapé est gardé'); await p.fill('#mdc', '246810'); await toucher(p, 'mdpgarde'); await p.waitForSelector('#dlg', { state: 'hidden' }); assert.equal(etat.mdp, 'trois petits chats');
  await toucher(p, 'deux'); await p.waitForSelector('[data-a="deuxva"]'); await toucher(p, 'deuxva'); await p.waitForSelector('#c2'); assert.equal(await p.innerText('#dxk'), 'JBSWY3DPEHPK3PXP'); if (process.env.PHOTO) await p.screenshot({ path: process.env.PHOTO + '-deux.png' });
  await p.locator('#c2').pressSequentially('111111'); await p.waitForSelector('#dxe:not([hidden])'); await p.locator('#c2').pressSequentially('123456'); await p.waitForSelector('#dlg', { state: 'hidden' }); assert.equal(etat.facteur, 'verified');
  assert.ok(!(await p.evaluate(() => JSON.stringify({ ...localStorage }))).includes('trois petits chats'), 'le mot de passe n’est gardé nulle part'); await un.ctx.close();
  // Ailleurs : un mauvais mot de passe, puis le bon ; sans le code du téléphone, la personne n'est pas connectée.
  const deux = await ouvrir({ routes: fauxComptes(etat) }); p = deux.p; await agir(p, 'compte'); await p.fill('#cm', 'lea@exemple.fr'); await toucher(p, 'mdpform'); assert.equal(await p.inputValue('#cm'), 'lea@exemple.fr');
  await p.fill('#md', 'mauvais'); await p.press('#md', 'Enter'); await p.waitForSelector('#dlg .err'); await p.fill('#md', 'trois petits chats'); await toucher(p, 'mdpok'); await p.waitForSelector('#c2');
  await toucher(p, 'shut'); await agir(p, 'go:par'); await agir(p, 'rg:compte'); assert.match(await p.innerText('#app main'), /Mode limité/); await toucher(p, 'compte'); await p.waitForSelector('#c2');
  await p.locator('#c2').pressSequentially('123456'); await p.waitForSelector('#dlg', { state: 'hidden' }); await agir(p, 'rg:compte'); assert.match(await p.innerText('#app main'), /Activée/);
  await toucher(p, 'deux'); await p.waitForSelector('[data-a="deuxretire:f1"]'); await toucher(p, 'deuxretire:f1'); await toucher(p, 'deuxretireok:f1'); await p.waitForSelector('#dlg', { state: 'hidden' }); assert.equal(etat.facteur, ''); await deux.ctx.close();
});

await etape('back office : activer la validation en deux étapes, puis la demander à la connexion', async () => {
  const etat = { facteur: '' };
  const a = await ouvrir({ page: 'admin/', routes: fauxComptes(etat) });
  assert.equal(await a.p.locator('main h1').textContent(), 'Gérer les comptes');
  await entrerAdmin(a.p);
  assert.match(await a.p.locator('#l').textContent(), /lea@exemple\.fr/);
  await toucher(a.p, 'deux'); await pause(300);
  assert.equal(await a.p.locator('#dlg .cle').textContent(), 'JBSWY3DPEHPK3PXP');
  await a.p.fill('#c2', '111111'); await toucher(a.p, 'deuxok'); await pause(300);
  assert.match(await a.p.locator('#e2').textContent(), /n’est pas bon/);
  await a.p.fill('#c2', '123456'); await toucher(a.p, 'deuxok'); await pause(400);
  assert.equal(etat.facteur, 'verified');
  a.soucis.splice(0, a.soucis.length, ...a.soucis.filter(x => !/422/.test(x)));   // le mauvais code, voulu
  assert.equal(await a.p.locator('.deux').count(), 0, 'l’invitation à activer a disparu');
  assert.match(await a.p.locator('#l').textContent(), /lea@exemple\.fr/);
  assert.deepEqual(a.soucis, []);
  await a.ctx.close();
  // Nouvelle connexion : le code du mail ne suffit plus.
  const b = await ouvrir({ page: 'admin/', routes: fauxComptes(etat) });
  await entrerAdmin(b.p);
  assert.equal(await b.p.locator('main h1').textContent(), 'Validation en deux étapes');
  assert.equal(await b.p.locator('#l').count(), 0, 'aucun compte affiché avant le second code');
  await b.p.fill('#c2', '123456'); await toucher(b.p, 'ok2'); await pause(400);
  assert.match(await b.p.locator('#l').textContent(), /lea@exemple\.fr/);
  assert.deepEqual(b.soucis, []);
  await b.ctx.close();
});

// Un faux GitHub : un petit projet, et la trace de tout ce qui y est écrit.
const fauxGithub = vu => ctx => ctx.route('https://api.github.com/**', async r => {
  const q = r.request(), u = new URL(q.url()), c = u.pathname.replace('/repos/lea/boulangerie', ''), m = q.method();
  const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }, b64 = t => Buffer.from(t).toString('base64');
  if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
  if (q.headers().authorization !== 'Bearer github_pat_' + 'a'.repeat(30)) return r.fulfill({ status: 401, headers: h, body: '{}' });
  if (m !== 'GET') vu.ecrit.push([m, c, q.postDataJSON()]);
  const rep = { '/user': { login: 'lea' }, '/user/repos': [{ full_name: 'lea/boulangerie', private: true, default_branch: 'main' }], '/git/ref/heads/main': { object: { sha: 'tete' } }, '/git/commits/tete': { tree: { sha: 'base' } },
    '/git/trees/base': { tree: [{ path: 'index.html', type: 'blob', sha: vu.sha, size: 60, mode: '100644' }, { path: 'photo.png', type: 'blob', sha: 'p', size: 9, mode: '100644' }] },
    ['/git/blobs/' + vu.sha]: { content: b64('<!DOCTYPE html>\n<h1>Bienvenue</h1>\n<p>Ouvert</p>\n') }, '/git/trees': { sha: 'arbre' }, '/git/commits': { sha: 'nouveau', html_url: 'https://github.com/lea/boulangerie/commit/nouveau' }, '/git/refs': {}, '/pulls': { html_url: 'https://github.com/lea/boulangerie/pull/7' }, '/git/refs/heads/main': {}, '/pulls/7': vu.pr }[c];
  return r.fulfill(rep ? { status: 200, headers: h, json: rep } : { status: 404, headers: h, body: '{}' });
});
await etape('GitHub : relier, lire un projet, proposer une modification, rien sans accord', async () => {
  const vu = { ecrit: [], sha: 'v1' }, { p, ctx, soucis } = await ouvrir({ avant: avant + ';' + compte, routes: async c => { await fausseCopie({})(c); await fauxGithub(vu)(c); } });
  await faire(p, 'go:cx');
  await toucher(p, 'aprelier:github');
  assert.match(await p.locator('#dlg a.btn').getAttribute('href'), /^https:\/\/github\.com\/settings\/personal-access-tokens\/new\?.*contents=write/);
  await p.fill('#gk', 'nimporte'); await toucher(p, 'ghcleok'); assert.match(await p.locator('#dlg .err').textContent(), /bonne forme/);
  await p.fill('#gk', 'github_pat_' + 'b'.repeat(30)); await pause(500); assert.match(await p.locator('#dlg .err').textContent(), /n’accepte pas/);
  await p.fill('#gk', 'github_pat_' + 'a'.repeat(30)); await pause(700);   // une clé collée part toute seule
  await toucher(p, 'ghouvre:lea/boulangerie:main');
  assert.match(await titre(p), /boulangerie/);
  await dire(p, 'Explique ce projet');
  assert.match(await p.locator('#log').innerText(), /Fichiers lus : index\.html/);
  assert.equal(await p.locator('[data-a="ghenv"]').count(), 0, 'une question ne change rien');
  await dire(p, 'Change le titre');
  assert.match(await p.locator('.dif').innerText(), /index\.html\s+\+1 −1/);
  await p.locator('.dif summary').click(); assert.match(await p.locator('.dif .p').textContent(), /Boulangerie Martin/);
  assert.deepEqual(vu.ecrit, [], 'rien n’est écrit avant l’accord');
  // Après rechargement, la modification attend toujours.
  await pause(500); await p.reload(); await p.waitForSelector('[data-a="ghenv"]');
  await toucher(p, 'ghenv'); assert.equal(await p.inputValue('#ghm'), 'Change le titre'); assert.deepEqual(vu.ecrit, []);
  // Le fichier a changé sur GitHub entre-temps : rien n'est écrasé.
  vu.sha = 'v2'; await p.locator('[data-a="ghok:"]').click(); await pause(500);
  assert.match(await p.locator('#ghe').textContent(), /entre-temps/); assert.deepEqual(vu.ecrit, []);
  vu.sha = 'v1'; await p.locator('[data-a="ghok:"]').click(); await pause(700);
  assert.deepEqual(vu.ecrit.map(x => x[0] + ' ' + x[1]), ['POST /git/trees', 'POST /git/commits', 'POST /git/refs', 'POST /pulls'], 'une proposition ne touche pas la branche principale');
  assert.equal(vu.ecrit[0][2].tree[0].content, '<!DOCTYPE html>\n<h1>Boulangerie Martin</h1>\n<p>Ouvert</p>\n');
  assert.equal(await p.locator('#log a.ln').last().getAttribute('href'), 'https://github.com/lea/boulangerie/pull/7');
  assert.equal(await p.locator('[data-a="ghenv"]').count(), 0);
  // Directement, puis annuler et revenir.
  vu.ecrit.length = 0; await dire(p, 'Change encore le titre'); await toucher(p, 'ghannule'); assert.equal(await p.locator('[data-a="ghenv"]').count(), 0);
  await dire(p, 'Change le titre'); await toucher(p, 'ghenv'); await p.locator('[data-a="ghok:1"]').click(); await pause(700);
  assert.deepEqual(vu.ecrit.at(-1), ['PATCH', '/git/refs/heads/main', { sha: 'nouveau', force: false }]);
  assert.deepEqual(soucis.filter(x => !/40[14]|Error: (HTTP|change|reconnecter)/.test(x)), []);
  // En haut de la discussion, le logo suit la pull request ; dans le menu, il se lit au survol de la ligne.
  const suit = async (pr, k) => { vu.pr = pr; await pause(5100); await dire(p, 'Explique ce projet'); await p.waitForSelector(`.top .prh .sig[data-k="${k}"]`, { timeout: 8000 }); assert.equal(await p.locator(`nav.side .thr .sig[data-k="${k}"]`).count(), 0, 'une ligne, un titre'); await p.locator('nav.side .thr [data-a^="open:"][aria-current]').hover(); await p.waitForSelector(`#filc .sig[data-k="${k}"]`, { timeout: 3000 }); await p.mouse.move(900, 400); };
  await suit({ state: 'open', mergeable: false, mergeable_state: 'dirty' }, 'conflit'); await suit({ state: 'closed', merged: true }, 'fusion');
  assert.match(await p.locator('.top .prh .sig[data-k="fusion"]').getAttribute('aria-label'), /Fusionnée : lea\/boulangerie #7/);
  if (process.env.PHOTOS) for (const [n, w, h] of [['pc', 1366, 850], ['tel', 390, 844]]) { await p.setViewportSize({ width: w, height: h }); }
  await ctx.close();
});

await etape('l’application porte son nom et son logo, avant et après un rechargement, et colore le code sans le changer', async () => {
  for (const tel of [false, true]) {
    const { p, ctx, soucis } = await ouvrir({ avant, tel });
    const classe = () => p.evaluate(() => document.documentElement.classList.contains('terminal'));
    assert.equal(await classe(), true);
    await pause(500); await p.reload(); await p.waitForSelector('#app main'); await pause(300);
    assert.equal(await classe(), true);
    // La fenêtre porte le nom et le logo de l'application, et l'icône existe bien.
    assert.equal(await p.title(), 'Working Bob');
    const icones = () => p.evaluate(() => [...document.querySelectorAll('link[rel=icon]')].map(l => l.getAttribute('href')));
    assert.deepEqual(await icones(), ['img/working-bob-onglet.svg', 'img/working-bob-192.png']);
    for (const u of await icones()) assert.equal((await p.request.get(ICI + u)).status(), 200, u);
    if (!tel) assert.equal(await p.locator('nav.side .logo').getAttribute('aria-label'), 'Working Bob');
    // La coloration peint le texte sans rien ajouter à la page : le code copié est celui de l'IA.
    const vu = await p.evaluate(async () => {
      const e = document.createElement('div'); e.className = 'ai'; e.innerHTML = '<pre><code>const a = "1"; // fin</code></pre>'; document.querySelector('#app main').append(e);
      await new Promise(r => setTimeout(r, 300));
      const n = ['mot', 'texte', 'note'].map(g => CSS.highlights.get('code-' + g)?.size), h = e.innerHTML; e.remove(); return [n, h];
    });
    assert.deepEqual(vu, [[1, 1, 1], '<pre><code>const a = "1"; // fin</code></pre>']);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse');

    assert.deepEqual(soucis, []); await ctx.close();
  }
});

// Les pull requests et les tickets de deux comptes, comme GitHub les rend.
const fusions = [];
const demandesGithub = ctx => ctx.route(/^https:\/\/(api\.github\.com|avatars\.githubusercontent\.com)\//, async r => {
  const u = new URL(r.request().url()), h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }, il = j => new Date(Date.now() - j * 864e5).toISOString();
  if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
  if (r.request().method() === 'PUT') { fusions.push(u.pathname + ' ' + r.request().postData()); return r.fulfill({ status: 200, headers: h, json: { merged: true } }); }
  if (u.hostname.startsWith('avatars')) return r.fulfill({ status: 200, headers: h, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 5 5"><rect width="5" height="5" fill="#fff"/><path d="M1 1h1v3H1zM3 1h1v3H3zM2 2h1v1H2z" fill="#2bc7a4"/></svg>' });
  const x = (n, t, d, qui, j, plus = {}) => ({ number: n, title: t, repository_url: 'https://api.github.com/repos/' + d, html_url: `https://github.com/${d}/${plus.pull_request ? 'pull' : 'issues'}/${n}`, user: { login: qui, avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' }, labels: [], assignees: [], comments: 0, state: 'open', updated_at: il(j), created_at: il(j + 3), ...plus }), pr = { pull_request: {} };
  const q = u.searchParams.get('q') || '', lea = q.includes('user:lea'), ferme = q.includes('is:closed');
  const PR = lea ? [x(37, 'Horaires <b>des fêtes</b> sur l’accueil', 'lea/boulangerie', 'lea', 2, pr), x(41, 'Nouveau formulaire de commande', 'lea/boulangerie', 'lea', 5, { ...pr, draft: true })] : [x(6, 'Mise à jour de vite', 'atelier/site', 'dependabot', 1, { ...pr, labels: [{ name: 'dependencies' }] }), x(9, 'Ailleurs', 'atelier/autre', 'lea', 1, pr)];
  const TI = lea ? [x(12, 'Le bouton Payer est trop petit', 'lea/boulangerie', 'paul', 3, { comments: 2, labels: [{ name: 'bug' }], assignees: [{ login: 'lea' }] })] : [x(3, 'Traduire la page contact', 'atelier/site', 'lea', 46)];
  const rep = { '/user': { login: 'lea' }, '/user/repos': [['lea/boulangerie'], ['atelier/site']].map(([d]) => ({ full_name: d, private: true, default_branch: 'main' })), '/search/issues': ferme ? { total_count: 0, items: [] } : { total_count: 2, items: q.includes('is:pr') ? PR : TI },
    '/repos/lea/boulangerie/pulls/37': { additions: 3320, deletions: 407, mergeable: false, base: { ref: 'main' } }, '/repos/lea/boulangerie/pulls/41': { additions: 22, deletions: 0, mergeable: true, base: { ref: 'main' } }, '/repos/atelier/site/pulls/6': { additions: 1, deletions: 1, mergeable: true, base: { ref: 'main' } } }[u.pathname];
  return r.fulfill(rep ? { status: 200, headers: h, json: rep } : { status: 404, headers: h, body: '{}' });
});
await etape('la même demande à deux IA sur un dépôt GitHub, une suppression, côte à côte', async () => {
  const vu = { ecrit: [], sha: 'v1' }, tetes = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }; let n = 0;
  const { p, ctx, soucis } = await ouvrir({ avant: avant + ';' + compte, routes: async c => { await fausseCopie({})(c); await fauxGithub(vu)(c); await c.route(/api\.anthropic\.com/, async r => {
    const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: tetes }); if (q.url().includes('/models')) return r.fulfill({ headers: tetes, json: { data: [['claude-opus-5-6', 'Claude Opus 5.6'], ['claude-haiku-5-5', 'Claude Haiku 5.5']].map(([id, x]) => ({ type: 'model', id, display_name: x, max_input_tokens: 1000000 })), has_more: false } });
    const d = q.postDataJSON(), fait = JSON.stringify(d.messages.at(-1).content).includes('tool_result'), o = fait ? null : /opus/.test(d.model) ? ['supprimer', { chemin: 'index.html' }] : ['modifier', { chemin: 'index.html', avant: 'Ouvert', apres: 'Fermé' }];
    const ev = [{ type: 'message_start', message: { id: 'm' + ++n, type: 'message', role: 'assistant', model: d.model, content: [], stop_reason: null, usage: { input_tokens: 9, output_tokens: 1 } } }, { type: 'content_block_start', index: 0, content_block: o ? { type: 'tool_use', id: 'o' + n, name: o[0], input: {} } : { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: o ? { type: 'input_json_delta', partial_json: JSON.stringify(o[1]) } : { type: 'text_delta', text: 'Fait.' } }, { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: o ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 2 } }, { type: 'message_stop' }];
    return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: ev.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') }); }); } });
  const agir = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await pause(400); };
  await agir('procle:anthropic'); await p.fill('#pk', 'sk-ant-essai-' + 'a'.repeat(30)); await p.waitForSelector('#dlg', { state: 'hidden', timeout: 15000 });
  await agir('app:github'); await p.fill('#gk', 'github_pat_' + 'a'.repeat(30)); await pause(700); await agir('ghouvre:lea/boulangerie:main');
  await p.fill('#say', 'Range'); await agir('concours'); for (const b of await p.locator('#col .rang').all()) if (/Claude/.test(await b.innerText()) !== (await b.getAttribute('aria-pressed') === 'true')) await b.click(); assert.equal(await p.locator('#col .rang[aria-pressed=true]').count(), 2); await agir('concva');
  await p.waitForFunction(() => document.querySelectorAll('.lotl').length === 2 && [...document.querySelectorAll('.lotl small')].every(x => /Terminé.*1 fichier/.test(x.innerText)), null, { timeout: 15000 });
  await agir('conccomp'); await pause(400); if (process.env.PHOTO) await p.screenshot({ path: process.env.PHOTO + '-lot.png' }); assert.match(await p.locator('#dlg').innerText(), /index\.html\s+Retiré/); await p.locator('[data-a^="concgarde"]').click(); await pause(500);
  assert.deepEqual(vu.ecrit, [], 'rien n’est écrit avant l’accord'); await toucher(p, 'ghenv'); assert.match(await p.locator('#dlg').innerText(), /index\.html · Retiré/); await p.locator('[data-a="ghok:1"]').click(); await pause(700);
  assert.deepEqual(vu.ecrit[0][2].tree, [{ path: 'index.html', mode: '100644', type: 'blob', sha: null }], 'la suppression part avec l’accord');
  await agir('conccote'); assert.equal(await p.locator('.tuile').count(), 2); if (process.env.PHOTO) await p.screenshot({ path: process.env.PHOTO + '-cote.png' });
  assert.deepEqual(soucis.filter(x => !/40[14]/.test(x)), []); await ctx.close();
});
await etape('Working Bob : des mots en haut du menu et des logos en bas, pull requests et tickets de tous les projets', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + ';' + compte + `;(${() => { const x = JSON.parse(localStorage.getItem('thanksbob1')); if (x && !x.suiviEssai) { x.theme = 'terminal'; x.suiviEssai = 1; localStorage.setItem('thanksbob1', JSON.stringify(x)); } }})()`, routes: async c => { await fausseCopie({})(c); await demandesGithub(c); } });
  // En haut, des mots ; en bas, une seule ligne de petits logos, chacun avec son nom pour qui ne voit pas l'image (le choix du propriétaire).
  assert.deepEqual(await p.locator('nav.side .mnu button').evaluateAll(l => l.map(b => b.innerText.trim())), ['Nouvelle discussion', 'Agents']); assert.equal(await p.locator('nav.side .mnu input[placeholder="Rechercher"]').count(), 1);
  assert.deepEqual(await p.locator('nav.side .bas0 button').evaluateAll(l => l.map(b => [b.innerText.trim(), b.getAttribute('aria-label'), b.title === b.getAttribute('aria-label'), b.querySelectorAll('svg').length])), ['Applications', 'Pull requests', 'Tickets', 'Utilisation', 'Paramètres'].map(n => ['', n, true, 1]));
  assert.equal(new Set(await p.locator('nav.side .bas0 button').evaluateAll(l => l.map(b => b.getBoundingClientRect().top))).size, 1, 'les logos tiennent sur une ligne');
  assert.equal(await p.locator('nav.side [data-a="go:mod"]').count(), 0, 'le choix des IA n’est pas dans le menu');
  // Ni profil adulte, ni profil enfant, ni code parent dans Working Bob.
  await toucher(p, 'go:par'); assert.doesNotMatch(await p.locator('main').innerText(), /Principal/); await toucher(p, 'rg:compte'); assert.doesNotMatch(await p.locator('main').innerText(), /Profils|adulte|enfant/i); assert.equal(await p.locator('[data-a^="add:"], [data-a^="pers:"]').count(), 0); /*photo compte*/
  await p.keyboard.press('Escape'); await pause(250); await toucher(p, 'go:prs'); await toucher(p, 'github');
  await p.fill('#gk', 'github_pat_' + 'a'.repeat(30)); await pause(700); await p.keyboard.press('Escape'); await pause(200);
  // Sur ces pages, un seul bouton « Retour » remplace les logos du bas ; il les ramène.
  assert.equal(await p.locator('nav.side .bas0 button').count(), 1); assert.match(await p.locator('nav.side .bas0').innerText(), /Retour/); await p.locator('nav.side .basr').click(); await pause(250); assert.equal(await p.locator('nav.side .bas0 button').count(), 5);
  await toucher(p, 'go:prs'); await p.waitForSelector('.sui strong');
  const lignes = () => p.locator('.sui b').allInnerTexts();
  assert.deepEqual(await p.locator('.sug').allInnerTexts().then(l => l.map(x => x.replace(/\s+/g, ' '))), ['Créées par moi 2', 'Autres 1']);
  assert.deepEqual(await lignes(), ['Horaires <b>des fêtes</b> sur l’accueil', 'Nouveau formulaire de commande', 'Mise à jour de vite'], 'un titre reste du texte, et un projet qui n’est pas à la personne n’y est pas');
  assert.match((await p.locator('.sui').first().innerText()).replace(/\s+/g, ' '), /#37 lea lea\/boulangerie \+3.320 −407 En conflit avec main il y a 2 j/);
  assert.equal(await p.locator('.sui').first().getAttribute('href'), 'https://github.com/lea/boulangerie/pull/37');
  /*photo prs*/
  // Fusionner : ni un brouillon, ni une demande en conflit ; la méthode se choisit.
  assert.equal(await p.locator('[data-a^="fusion:"]').count(), 1); await p.locator('[data-a^="fusion:"]').click(); await p.waitForSelector('#fum'); assert.equal(await p.locator('#fum option').count(), 3);
  await p.selectOption('#fum', 'squash', { force: true }); await toucher(p, 'shut'); assert.deepEqual(fusions, [], 'rien sans le bouton Fusionner');
  await p.evaluate(() => document.querySelector('[data-a^="fusion:"]').click()); await p.selectOption('#fum', 'squash', { force: true }); await toucher(p, 'fusionok'); await pause(400); assert.deepEqual(fusions, ['/repos/atelier/site/pulls/6/merge {"merge_method":"squash"}']);
  await pause(1700); await p.waitForFunction(() => document.querySelectorAll('.sui').length === 3);
  await toucher(p, 'forges'); for (const n of ['GitLab', 'Bitbucket', 'Azure', 'Linear', 'Jira']) assert.match(await p.locator('#dlg').innerText(), new RegExp(n)); await p.keyboard.press('Escape'); await pause(200);
  await p.fill('#suq', 'label:dep'); assert.deepEqual(await lignes(), ['Mise à jour de vite']); await p.fill('#suq', '');
  await toucher(p, 'suifiltre'); /*photo filtre*/ await toucher(p, 'suimet:genre:conflit'); assert.deepEqual(await lignes(), ['Horaires <b>des fêtes</b> sur l’accueil']);
  // Une vue garde le filtre et revient d'un clic.
  await toucher(p, 'suivues'); await toucher(p, 'suivueneuve'); await p.fill('#suvn', 'À régler'); await toucher(p, 'suivueok');
  await toucher(p, 'suivues'); await toucher(p, 'suivue:-1'); assert.equal((await lignes()).length, 3);
  await toucher(p, 'suivues'); await toucher(p, 'suivue:0'); assert.equal((await lignes()).length, 1);
  await pause(400); await p.reload(); await p.waitForSelector('.sui'); assert.equal((await lignes()).length, 1, 'le filtre reste après rechargement');
  await toucher(p, 'go:tickets'); assert.equal(await p.locator('.suideux [aria-pressed="true"]').innerText(), 'Tickets', 'une seule entrée au menu, « GitHub » : on passe des pull requests aux tickets dans la page'); await p.waitForSelector('.sui'); assert.deepEqual(await lignes(), ['Le bouton Payer est trop petit', 'Traduire la page contact']);
  /*photo tickets*/
  await toucher(p, 'suifiltre'); await toucher(p, 'suimet:genre:moi'); assert.deepEqual(await lignes(), ['Le bouton Payer est trop petit']);
  await toucher(p, 'suifiltre'); await toucher(p, 'suimet:etat:ferme'); await pause(400); assert.match(await p.locator('#suil').innerText(), /Aucun ticket/);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse');
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('menu de gauche : une discussion ouverte par une autre est sous elle ; archiver ou supprimer la première dit ce que deviennent les siennes', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + `;(${() => { const x = JSON.parse(localStorage.getItem('thanksbob1')); if (!x || x.fillesEssai) return; x.fillesEssai = 1; const t = Date.now(), f = (id, t0, y = {}) => ({ id, who: x.cur, a: 'code', t: t0, ts: t - (999 - id) * 6e4, ms: [{ me: 1, t: t0 }, { t: 'Voilà.', m: 'Bob' }], ...y });
    x.chats = [f(901, 'Prépare la version 2'), f(902, 'Corrige les essais', { par: 901 }), f(903, 'Traduis en anglais', { par: 901, nv: 1 }), f(904, 'Recette de tarte'), f(905, 'Sans sa mère', { par: 77 }), f(906, 'Essai du matin', { tache: 5, nv: 1 }), f(907, 'Question du matin', { tache: 5, nv: 1, ms: [{ me: 1, t: 'Regarde' }, { t: 'Je continue ?', m: 'Bob2' }] })]; x.nid = 1000; localStorage.setItem('thanksbob1', JSON.stringify(x)); }})()` });
  const lignes = () => p.$$eval('nav.side .thr>*', l => l.map(x => (x.matches('.clfille') ? '> ' : '') + (x.querySelector('.sig.pt') ? `(${x.querySelector('.sig.pt').dataset.k}) ` : '') + x.innerText.trim())), va = async a => { await faire(p, a); };
  assert.deepEqual(await lignes(), ['À vous', '(quest) Question du matin', '(ok) Traduis en anglais', 'Discussions', 'Sans sa mère', 'Recette de tarte', 'Prépare la version 2', '> Corrige les essais'], 'un agent qui a fini n’est pas dans le menu, celui qui a une question y est');
  // Vue, elle revient sous celle qui l'a ouverte.
  await p.locator('nav.side [data-a="open:903"]').click(); await pause(300); assert.deepEqual((await lignes()).slice(-3), ['Prépare la version 2', '> Corrige les essais', '> Traduis en anglais'], 'dans l’ordre où elles ont été ouvertes');
  const g = id => p.$eval(`nav.side [data-a="open:${id}"] b`, b => b.getBoundingClientRect().left); assert.ok(await g(902) > await g(901) + 10, 'en retrait');
  // Au survol et au clavier : l'heure et « … », et le reste à côté.
  const l = p.locator('nav.side [data-a="open:904"]'); assert.equal(await l.locator('.filp').isVisible(), false); await l.hover(); assert.equal(await l.locator('.filp').isVisible(), true); assert.equal(await l.locator('.hr').isVisible(), true); await p.waitForSelector('#filc:not([hidden])'); assert.match(await p.locator('#filc').innerText(), /Recette de tarte/);
  await p.mouse.move(900, 400); await pause(100); assert.equal(await p.locator('#filc').isHidden(), true); await p.locator('nav.side .clou').focus(); for (let i = 0; i < 6 && !await p.evaluate(() => document.activeElement.dataset.a === 'open:904'); i++) await p.keyboard.press('Tab'); assert.equal(await l.locator('.filp').isVisible(), true, 'au clavier aussi'); await p.waitForSelector('#filc:not([hidden])'); assert.equal(await l.getAttribute('aria-describedby'), 'filc'); await p.keyboard.press('Shift+F10'); await pause(200); assert.match(await p.locator('#dlg').innerText(), /Archiver[\s\S]*Supprimer/, 'ses options au clavier'); await p.keyboard.press('Escape'); await pause(200);
  // Archiver : elles partent ensemble, et reviennent ensemble.
  await va('archive:901'); assert.match(await p.locator('#toast').innerText(), /3 discussions archivées/); assert.doesNotMatch((await lignes()).join(), /Prépare|Corrige|Traduis/); await va('clsplie:ar:1'); await va('desarchive:901'); assert.equal((await lignes()).filter(x => /^> /.test(x)).length, 2);
  // Supprimer : garder les siennes, ou non ; « Annuler » remet tout en place.
  await va('del:901'); assert.match(await p.locator('#dlg').innerText(), /Elle en a ouvert 2 autres[\s\S]*Garder ses 2 discussions\s+Supprimer aussi ses 2 discussions/); await p.click('#dlg [data-a="del:901:1"]'); await pause(300); let t = await lignes(); assert.ok(t.includes('Corrige les essais') && t.includes('Traduis en anglais') && !t.includes('Prépare la version 2'), t.join()); await p.click('#toast button'); await pause(300); assert.equal((await lignes()).filter(x => /^> /.test(x)).length, 2);
  await va('del:901'); await p.click('#dlg [data-a="del:901:2"]'); await pause(300); assert.doesNotMatch((await lignes()).join(), /Prépare|Corrige|Traduis/); assert.match(await p.locator('#toast').innerText(), /3 discussions supprimées/); await p.click('#toast button'); await pause(300); assert.deepEqual((await lignes()).filter(x => /^> /.test(x)).length, 2);
  // Ctrl + K trouve aussi les discussions.
  await p.keyboard.press('Control+k'); await p.keyboard.type('tarte'); await pause(200); await p.keyboard.press('Enter'); await pause(300); assert.equal(await p.locator('nav.side [aria-current][data-a^="open:"] b').innerText(), 'Recette de tarte');
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('chaque page a un bouton « Retour », chaque fenêtre se ferme', async () => {
  for (const tel of [false, true]) {
    const { p, ctx, soucis } = await ouvrir({ avant, tel });
    const va = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await pause(200); }, retour = p.locator('[data-a="rgretour"]:visible, .top [aria-label="Retour"]:visible');
    assert.equal(await retour.count(), 0, 'rien avant l’accueil');
    for (const e of ['go:mod', 'go:cx', 'go:mem', 'go:par', 'rg:voix', 'rg:usage', ...tel ? [] : ['go:usage', 'go:prs', 'go:tickets']]) { await va('go:home'); await va(e); assert.equal(await retour.count(), 1, e + (tel ? ', téléphone' : '')); await retour.click(); await pause(350); if (tel && /^(rg:|go:(mod|mem)$)/.test(e)) { assert.equal(await titre(p), 'Paramètres', 'sur un petit écran, on revient d’abord à la liste des rubriques, après ' + e); await retour.click(); await pause(350); } assert.equal(await retour.count(), 0, 'après ' + e); assert.equal(await p.locator('.wbd').count(), 1, 'de retour à l’accueil après ' + e); }
    // « Applications » est une page à part, plus une rubrique des paramètres : « Retour » ramène à la page d'avant.
    await va('go:home'); await va('go:prs'); await va('go:cx'); assert.notEqual(await titre(p), 'Pull requests'); await retour.click(); await pause(350); assert.equal(await titre(p), 'Pull requests', 'retour d’Applications');
    // Sur un petit écran, « Utilisation », « Pull requests » et « Tickets » sont des onglets de la barre du bas.
    // Page après page, puis l'accueil.
    await va('go:home'); await va('go:prs'); await va('go:par'); await retour.click(); await pause(350); assert.equal(await titre(p), 'Pull requests');
    // Le choix de l'IA : un bouton, Échap, un clic à côté.
    await va('go:home'); await dire(p, 'Bonjour'); const ouvert = () => p.locator('#dlg[open]').count(), cia = async () => { await va('ia'); assert.equal(await ouvert(), 1); };
    await cia(); await p.locator('#dlg .cix').click(); await pause(150); assert.equal(await ouvert(), 0, 'le bouton'); await cia(); await p.keyboard.press('Escape'); await pause(150); assert.equal(await ouvert(), 0, 'Échap'); await cia(); await p.mouse.click(5, 5); await pause(150); assert.equal(await ouvert(), 0, 'un clic à côté');
    // Une fenêtre qui en remplace une autre permet d'y revenir ; ce qui était écrit reste.
    await cia(); await p.fill('#ciq', 'bob'); await toucher(p, 'cigr:openai'); await p.locator('#dlg [data-a="pro:openai"]').click(); await pause(200); assert.match(await p.locator('#dt').innerText(), /Relier/); await p.locator('#dlg [data-a="dret"]').click(); await pause(150); assert.equal(await p.locator('dialog.cia[open]').count(), 1); assert.equal(await p.getAttribute('#dlg [data-a="cigr:openai"]', 'aria-pressed'), 'true');
    assert.deepEqual(soucis, []); await ctx.close();
  }
});
// ---------- Interface : « Retour » du navigateur, clavier, barre du bas, messages, recherche ----------
const sansIa = () => { if (origin !== 'null' && !localStorage.getItem('essai')) { localStorage.setItem('essai', 1); localStorage.setItem('thanksbob1', JSON.stringify({ v: 'home', step: 1, cur: 1, memOn: true, mem: [], perso: [], conv: null, nid: 10, code: '', gpu: true, people: [{ id: 1, n: 'Moi', r: 'parent', sans: 1 }], chats: [] })); } };
// Une action lancée sans toucher l'écran : le curseur du clavier ne bouge pas.
const agir = async (p, a) => { await p.evaluate(a => { const b = document.querySelector(`[data-a="${a}"]`) || Object.assign(document.querySelector('#app').appendChild(document.createElement('button')), { hidden: true }); b.dataset.a = a; b.click(); }, a); await pause(300); };
const foyer = p => p.evaluate(() => { const a = document.activeElement; return a.id || a.dataset?.a || a.tagName; });

await etape('« Retour » du navigateur : il ferme ce qui est ouvert, étage par étage, sans quitter l’application', async () => {
  for (const tel of [true, false]) {
    const { p, ctx, soucis } = await ouvrir({ tel, avant, page: '?langue=fr' }), u0 = p.url(), ou = (tel ? 'téléphone' : 'ordinateur') + ' : ';
    const vu = () => p.evaluate(() => (document.querySelector('#dlg').open ? 'fenêtre sur ' : '') + (document.querySelector('.rwf') ? document.querySelector('#app h1')?.textContent : document.querySelector('#log .wrap') ? 'discussion' : document.querySelector('.wbd') ? 'accueil' : document.querySelector('#app h1')?.textContent));
    const retour = async () => { await p.goBack(); await pause(350); return vu(); };
    assert.match(u0, /\?langue=fr$/);
    await dire(p, 'Bonjour');
    await agir(p, 'go:prs'); await agir(p, 'go:par'); await agir(p, 'rg:apparence'); await agir(p, 'langue');
    const apparence = tel ? 'Apparence' : 'Paramètres / Apparence';
    assert.equal(await vu(), 'fenêtre sur ' + apparence);
    assert.equal(await retour(), apparence, ou + 'la fenêtre se ferme');
    // « Suivant » ne rouvre rien et ne casse rien.
    await p.goForward(); await pause(350); assert.equal(await vu(), apparence);
    assert.equal(await retour(), 'Pull requests', ou + 'les paramètres, d’un coup');
    assert.equal(await retour(), 'discussion', ou + 'l’écran d’avant');
    // Un rechargement en chemin ne perd pas le fil.
    await p.reload(); await p.waitForSelector('#app main'); await pause(500); assert.equal(await vu(), 'discussion');
    assert.equal(await retour(), 'accueil', ou + 'la discussion');
    assert.equal(p.url(), u0, 'l’adresse n’a pas changé');
    // Un menu compte aussi, et les boutons « Retour » de l'application gardent le compte.
    await toucher(p, 'plusmenu'); assert.equal(await p.locator('#dlg[open]').count(), 1);
    await p.goBack(); await pause(350); assert.equal(await p.locator('#dlg[open]').count(), 0); assert.equal(await vu(), 'accueil');
    await agir(p, 'go:prs'); await agir(p, 'go:par'); await agir(p, 'rg:apparence'); await agir(p, 'rgferme'); await pause(350); assert.equal(await vu(), 'Pull requests');
    assert.equal(await retour(), 'accueil', ou + 'après un « Retour » de l’application');
    assert.equal(await p.evaluate(() => history.state.n), 0); assert.equal(p.url(), u0);
    assert.deepEqual(soucis, []);
    await ctx.close();
  }
});

await etape('clavier : on écrit sans cliquer, le curseur revient d’où il vient, « Annuler » d’abord', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  assert.equal(await foyer(p), 'say', 'à l’ouverture');
  await p.keyboard.type('Bonjour'); assert.equal(await p.inputValue('#say'), 'Bonjour');
  await p.keyboard.press('Enter'); await p.waitForSelector('#vif', { state: 'detached', timeout: 20000 }); await pause(500);
  assert.equal(await foyer(p), 'say', 'après la réponse');
  // Une lettre tapée hors de toute zone va dans le message.
  await p.evaluate(() => document.activeElement.blur()); assert.equal(await foyer(p), 'BODY');
  await p.keyboard.type('abc'); assert.equal(await p.inputValue('#say'), 'abc'); await p.fill('#say', '');
  // Un texte sélectionné le reste : le curseur n'est pas repris pendant qu'on lit.
  await p.evaluate(() => { document.activeElement.blur(); const r = document.createRange(); r.selectNodeContents(document.querySelector('.ai')); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await agir(p, 'big'); await agir(p, 'big');
  assert.match(await p.evaluate(() => getSelection().toString()), /Réponse à : Bonjour/); assert.notEqual(await foyer(p), 'say');
  await p.evaluate(() => getSelection().removeAllRanges());
  // Le menu « Ajouter », fermé par Échap, rend le curseur à son bouton.
  await p.focus('[data-a="plusmenu"]'); await p.keyboard.press('Enter'); await pause(300); assert.equal(await p.locator('#dlg[open]').count(), 1);
  await p.keyboard.press('Escape'); await pause(300); assert.equal(await foyer(p), 'plusmenu');
  // Les poignées de taille se voient quand le clavier les prend.
  for (const k of ['menu', 'message']) {
    await p.keyboard.press('Tab'); await p.focus(`.bord[data-bord="${k}"]`); await pause(350);
    const s = await p.evaluate(k => { const e = document.querySelector(`.bord[data-bord="${k}"]`), a = getComputedStyle(e, '::after'); return { vise: e.matches(':focus-visible'), o: a.opacity, ombre: a.boxShadow, l: e.getAttribute('aria-label') }; }, k);
    assert.ok(s.vise && s.o === '1' && s.ombre !== 'none', `la poignée « ${s.l} » se voit : ${JSON.stringify(s)}`);
  }
  // Une confirmation : le curseur est sur « Annuler », Entrée n'efface rien.
  await agir(p, 'reset'); assert.equal(await p.locator('#dlg h1').textContent(), 'Effacer mes données ?');
  assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Annuler');
  await p.keyboard.press('Enter'); await pause(300);
  assert.equal(await p.locator('#dlg[open]').count(), 0); assert.match(await p.locator('#log').innerText(), /Réponse à : Bonjour/);
  await agir(p, 'go:par'); await agir(p, 'rg:profils').catch(() => {});
  assert.deepEqual(soucis, []);
  await ctx.close();
  // Sur un téléphone, rien ne prend le curseur : le clavier de l'écran ne sort pas tout seul.
  const t = await ouvrir({ tel: true, avant });
  assert.notEqual(await foyer(t.p), 'say'); await dire(t.p, 'Bonjour'); await t.p.evaluate(() => document.activeElement.blur());
  await toucher(t.p, 'plusmenu'); await t.p.goBack(); await pause(350); assert.notEqual(await foyer(t.p), 'say');
  await t.ctx.close();
});

await etape('barre d’écriture : rien ne passe dessous, à trois tailles de téléphone, et la page finit au-dessus', async () => {
  // Ce que la page montre en bas : la fin du fondu (plus rien n'est visible au-delà), le haut de la barre, le bas du dernier élément une fois tout en bas.
  const mesure = p => p.evaluate(() => {
    const sc = document.querySelector('main .sc'), say = document.querySelector('.say'), r = sc.getBoundingClientRect();
    const m = /rgba\(0, 0, 0, 0\) calc\(100% - ([\d.]+)px\)\)$/.exec(getComputedStyle(sc).maskImage || getComputedStyle(sc).webkitMaskImage);
    sc.scrollTop = sc.scrollHeight;
    const bas = Math.max(...[...sc.querySelectorAll('*')].filter(e => !e.children.length && e.getBoundingClientRect().height).map(e => e.getBoundingClientRect().bottom));
    return { fondu: m ? r.bottom - m[1] : null, barre: say.getBoundingClientRect().top, bas, defile: sc.scrollHeight > sc.clientHeight };
  });
  const bon = (m, ou) => { assert.ok(m.fondu !== null && m.fondu <= m.barre + .5, `${ou} : le contenu disparaît avant la barre ${JSON.stringify(m)}`); assert.ok(m.bas <= m.barre + .5, `${ou} : le dernier élément finit au-dessus de la barre ${JSON.stringify(m)}`); };
  for (const [l, h] of [[320, 568], [390, 844], [844, 390]]) for (const sombre of [false, true]) {
    const neuf = () => nav.newContext({ viewport: { width: l, height: h }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'fr-FR', colorScheme: sombre ? 'dark' : 'light' }), ou = `${l}×${h}${sombre ? ' sombre' : ''}`;
    let { p, ctx } = await ouvrir({ ctx: await neuf(), avant: sansIa }); await pause(300);
    const a = await mesure(p); bon(a, ou + ', accueil sans IA'); if (h < 600) assert.ok(a.defile, ou + ' : l’accueil défile');
    await ctx.close();
    ({ p, ctx } = await ouvrir({ ctx: await neuf(), avant }));
    for (const t of ['Un', 'Deux', 'Trois']) await dire(p, t);
    bon(await mesure(p), ou + ', discussion');
    // La barre grandit avec le message : la page suit.
    await p.fill('#say', 'un\ndeux\ntrois\nquatre\ncinq'); await pause(200);
    bon(await mesure(p), ou + ', message de cinq lignes');
    await ctx.close();
  }
});

await etape('fenêtre étroite : pas de « ? » seul sur une ligne', async () => {
  for (const l of [320, 360]) {
    const { p, ctx } = await ouvrir({ ctx: await nav.newContext({ viewport: { width: l, height: 640 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'fr-FR' }), avant });
    for (const a of ['go:home', 'go:par', 'rg:prive', 'rg:propos']) {
      await agir(p, a);
      if (a === 'rg:prive' && l === 320) assert.ok(await p.evaluate(() => [...document.querySelectorAll('#app main p')].some(e => e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight) * 1.5)), 'à 320, un texte tient sur plusieurs lignes : l’essai regarde bien un texte coupé');
      // Dernière ligne de chaque texte qui finit par un signe : combien de lettres avec lui ?
      const seuls = await p.evaluate(() => [...document.querySelectorAll('#app :is(b,em,h1,h2,p,span)')].filter(e => !e.children.length && /\S\s[?!:;»]$/.test(e.textContent) && e.getBoundingClientRect().width).map(e => {
        const n = e.firstChild, t = n.data, r = document.createRange(), haut = i => { r.setStart(n, i); r.setEnd(n, i + 1); return Math.round(r.getBoundingClientRect().top); }, d = haut(t.length - 1);
        let k = 0; for (let i = t.length - 1; i >= 0 && haut(i) === d; i--) k++;
        return k < 4 && k < t.length ? t : '';
      }).filter(Boolean));
      assert.deepEqual(seuls, [], `largeur ${l}, ${a}`);
    }
    await ctx.close();
  }
});

await etape('discussion supprimée : pas de corbeille sous le pouce, « Annuler » dix secondes, au clavier aussi, sans rien couvrir', async () => {
  // Fenêtre étroite : la corbeille est dans le menu de la discussion, et le message ne couvre ni la barre ni un bouton.
  let { p, ctx, soucis } = await ouvrir({ tel: true, avant });
  await dire(p, 'Bonjour');
  assert.equal(await p.locator('.top [data-a^="del:"]').count(), 0, 'plus de corbeille à côté du nom de l’IA');
  await toucher(p, 'filmenu'); assert.match(await p.locator('#dlg').innerText(), /Supprimer/);
  await p.locator('#dlg [data-a^="dufil:del"]').click(); await pause(400);
  const libre = () => p.evaluate(() => {
    const t = document.querySelector('#toast').getBoundingClientRect(), sc = document.querySelector('main .sc'), r = sc.getBoundingClientRect(), say = document.querySelector('.say')?.getBoundingClientRect();
    const m = /rgba\(0, 0, 0, 0\) calc\(100% - ([\d.]+)px\)\)$/.exec(getComputedStyle(sc).maskImage);
    // Les boutons encore visibles (au-dessus du fondu) que le message toucherait.
    const dessous = [...document.querySelectorAll('#app :is(button,a,input,textarea,[role=switch])')].filter(e => { const b = e.getBoundingClientRect(); return b.width && !e.closest('.sc') && b.bottom > t.top + 1 && b.top < t.bottom - 1 && b.right > t.left && b.left < t.right; }).map(e => e.dataset.a || e.id || e.tagName);
    return { texte: document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').innerText, haut: t.top, bas: t.bottom, fondu: m ? r.bottom - m[1] : null, barre: say ? say.top : null, dessous, couvre: !!say && say.bottom > t.top + 1 && say.top < t.bottom - 1 };
  });
  let m = await libre(); assert.match(m.texte, /Discussion supprimée\s*Annuler/);
  assert.ok(m.bas <= m.barre + .5 && !m.couvre && !m.dessous.length, 'accueil : ' + JSON.stringify(m));
  await agir(p, 'go:par'); await agir(p, 'rg:apparence'); await p.evaluate(() => { const s = document.querySelector('main .sc'); s.scrollTop = s.scrollHeight / 3; });
  m = await libre(); assert.ok(m.texte && !m.dessous.length, 'paramètres : ' + JSON.stringify(m));
  await pause(6500); assert.match((await libre()).texte, /Annuler/, 'encore là après sept secondes');
  await p.locator('#toast button').click(); await pause(300); await agir(p, 'go:home'); await toucher(p, 'menu');
  assert.match(await p.locator('#dlg .thr').innerText(), /Bonjour/, 'la discussion est revenue');
  assert.deepEqual(soucis, []); await ctx.close();
  // Ordinateur : Tab va d'abord sur « Annuler », et Ctrl + Z annule.
  ({ p, ctx, soucis } = await ouvrir({ avant }));
  await dire(p, 'Bonjour'); const liste = () => p.locator('nav.side .thr').innerText();
  await p.locator('#app main [data-a^="del:"]').first().click(); await pause(400); assert.doesNotMatch(await liste(), /Bonjour/);
  assert.equal(await p.locator('#toast').getAttribute('role'), 'status');
  await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.textContent), 'Annuler');
  await p.keyboard.press('Enter'); await pause(300); assert.match(await liste(), /Bonjour/, 'Tab puis Entrée');
  await p.locator('nav.side .thr [data-a^="open:"]').first().click(); await pause(300); await p.locator('#app main [data-a^="del:"]').first().click(); await pause(400); assert.doesNotMatch(await liste(), /Bonjour/);
  m = await libre(); assert.ok(!m.couvre && !m.dessous.length, 'ordinateur : ' + JSON.stringify(m));
  await p.keyboard.press('Control+z'); await pause(300); assert.match(await liste(), /Bonjour/, 'Ctrl + Z');
  assert.equal(await p.locator('#toast').isHidden(), true);
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('recherche des discussions : dans le texte des messages aussi, sans accent ni majuscule, avec le passage trouvé', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  await dire(p, 'Bonjour'); await agir(p, 'go:home'); await dire(p, 'Quel été à Orléans');
  const liste = p.locator('nav.side .thr'), chercher = async t => { await p.fill('nav.side #q', t); await pause(200); };
  await chercher('REPONSE'); assert.equal(await liste.locator('[data-a^="open:"]').count(), 2, 'le mot des réponses');
  assert.deepEqual(await liste.locator('small mark').allTextContents(), ['Réponse', 'Réponse']);
  assert.match(await liste.locator('small').first().innerText(), /^Réponse à : /);
  await chercher('ete a orleans'); assert.equal(await liste.locator('[data-a^="open:"]').count(), 1); assert.match(await liste.innerText(), /Quel été à Orléans/);
  await chercher('introuvable'); assert.match(await liste.innerText(), /Aucun résultat\./);
  await chercher(''); assert.equal(await liste.locator('[data-a^="open:"]').count(), 2); assert.equal(await liste.locator('small').count(), 0);
  // Sur téléphone, la recherche du menu trouve pareil.
  await p.setViewportSize({ width: 390, height: 844 }); await pause(400); await agir(p, 'go:home'); await toucher(p, 'menu'); await toucher(p, 'chercher');
  await p.fill('#dlg #q', 'reponse a : bonjour'); await pause(200);
  assert.equal(await p.locator('#dlg .thr [data-a^="open:"]').count(), 1); assert.equal(await p.locator('#dlg .thr small mark').textContent(), 'Réponse à : Bonjour');
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('Working Bob : groupes, lien invité, fenêtre à part, pages des outils', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + `;(${() => { const x = JSON.parse(localStorage.getItem('thanksbob1')); if (x && !x.outilsEssai) { x.theme = 'terminal'; x.outilsEssai = 1; x.chats = [{ id: 901, who: x.cur, a: 'code', t: 'Panier du site', ms: [{ me: 1, t: 'Écris à lea@exemple.fr' }, { t: 'Voici **le panier** : [ici](https://exemple.fr/x)', m: 'Bob' }] }, { id: 902, who: x.cur, a: 'code', t: 'Autre sujet', ms: [{ me: 1, t: 'Bonjour' }, { t: 'Salut', m: 'Bob' }] }]; localStorage.setItem('thanksbob1', JSON.stringify(x)); } }})()` });
  const agir = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await pause(250); };
  // Groupes.
  await agir('grouper:901'); await p.fill('#grn', 'Boutique'); await p.click('[data-a="grpneuf:901"]'); await pause(250);
  assert.match(await p.locator('nav.side').innerText(), /Boutique[\s\S]*Panier du site[\s\S]*Autre sujet/i); await agir('grouper:902'); await p.click('[data-a="grpmet:902:Boutique"]'); await pause(250); if (process.env.VUES) await p.screenshot({ path: process.env.VUES + '/groupes.png' });
  await p.hover('.gpr:has([data-a^="grpgere:Boutique"])'); await p.click('[data-a^="grpgere:Boutique"]'); await p.fill('#grn', 'Vitrine'); await p.click('[data-a^="grpnom:Boutique"]'); await pause(250); assert.match(await p.locator('.gpr').first().innerText(), /Vitrine/i);
  await agir('grpdefait:Vitrine'); assert.doesNotMatch(await p.locator('nav.side').innerText(), /Vitrine/i); assert.match(await p.locator('nav.side').innerText(), /Panier du site/);
  // Lien invité : rien ne part, les adresses e-mail sont masquées, le lien se lit sans compte et se continue ici.
  await agir('inviter:901'); assert.match(await p.locator('#dlg').innerText(), /seront masquées/); await p.click('[data-a="inviter:901:1"]'); await p.waitForSelector('#invu'); const lien = await p.inputValue('#invu'); assert.match(lien, /\/invite\.html#[\w-]+$/); await p.keyboard.press('Escape');
  const i = await ctx.newPage(), appels = []; i.on('pageerror', e => soucis.push(e.message)); i.on('request', r => appels.push(r.url())); await i.goto(lien); await i.waitForSelector('.invm'); const lu = await i.innerText('body');
  assert.match(lu, /Panier du site/); assert.match(lu, /•••@•••/); assert.doesNotMatch(lu, /lea@/); assert.match(lu, /le panier/); assert.equal(await i.locator('main a').count(), 0, 'les adresses restent du texte'); assert.ok(appels.every(u => new URL(u).origin === new URL(lien).origin && !u.includes('#'))); if (process.env.VUES) await i.screenshot({ path: process.env.VUES + '/invite.png' });
  await i.goto('about:blank'); await i.goto(lien.slice(0, lien.indexOf('#') + 20)); assert.match(await i.innerText('body'), /incomplet/);
  await i.goto('about:blank'); await i.goto(lien); await i.click('#inc'); await i.waitForFunction(() => /le panier/.test(document.querySelector('#log')?.innerText || ''), null, { timeout: 15000 }); await i.close();
  // Fenêtre à part : une seule discussion, sans menu, et la fenêtre principale garde sa vue.
  const f = await ctx.newPage(); f.on('pageerror', e => soucis.push(e.message)); await f.goto(lien.replace(/invite\.html.*/, '?fil=902')); await f.waitForFunction(() => /Salut/.test(document.querySelector('#log')?.innerText || '')); assert.equal(await f.locator('nav.side:visible').count(), 0); if (process.env.VUES) await f.screenshot({ path: process.env.VUES + '/part.png' }); await f.close();
  // Le menu d'une discussion les propose, dans un navigateur aussi.
  await agir('open:902'); await toucher(p, 'filmenu'); for (const m of ['Ranger dans un groupe', 'Fenêtre à part', 'Lien invité']) assert.match(await p.locator('#dlg').innerText(), new RegExp(m)); await p.keyboard.press('Escape');
  assert.deepEqual(soucis, []); await ctx.close();
});
await etape('clé Mistral et limite de dépense : la fenêtre s’ouvre, un champ vide est expliqué', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + ';' + compte });
  const agir = a => p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.querySelector('#app').append(b); b.click(); b.remove(); }, a);
  await p.evaluate(async () => { const m = await import('./js/connexions.js'); await m.poserCle('hf', ''); globalThis.hf0 = m.relie('hf'); await m.poserCle('hf', 'jeton'); globalThis.hf1 = m.relie('hf'); m.delier('hf'); });
  assert.deepEqual(await p.evaluate(() => [hf0, hf1]), [false, true], 'Hugging Face n’est relié qu’avec un compte');
  await agir('mistral'); await p.waitForSelector('#mk'); await toucher(p, 'shut');
  await agir('budget'); await p.waitForSelector('#bu');
  await p.click('[data-a="budok"]'); assert.match(await p.locator('#dlg .err').innerText(), /Écrivez d’abord un montant/);
  await p.fill('#bu', 'vingt'); await p.click('[data-a="budok"]'); assert.match(await p.locator('#dlg .err').innerText(), /plus grand que zéro/);
  await p.fill('#bu', '12,5 $'); await p.click('[data-a="budok"]'); await pause(200); assert.equal(await p.evaluate(() => document.querySelector('#dlg').open), false);
  assert.deepEqual(soucis, []); await ctx.close();
});
await etape('Google : l’accès d’une heure se prolonge au message suivant, sans rien demander', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant }); const vues = [];
  await ctx.route('https://accounts.google.com/**', r => { const u = new URL(r.request().url()); vues.push(u); r.fulfill({ status: 302, headers: { location: u.searchParams.get('redirect_uri') + '#' + new URLSearchParams({ state: u.searchParams.get('state'), access_token: 'neuf', expires_in: '3600' }) } }); });
  await p.evaluate(() => { const a = { cle: 'vieux', fin: Date.now() - 1000, mail: 'lea@exemple.fr' }; localStorage.setItem('thanksbob-acces', JSON.stringify({ 1: { gmail: a, gagenda: a } })); });
  await p.evaluate(async () => { const m = await import('./js/connexions.js'); const b = document.createElement('button'); b.id = 'ess'; b.textContent = 'x'; b.style.cssText = 'position:fixed;inset:0 auto auto 0;z-index:99'; b.onclick = () => m.prolonger(m.service('gmail')); document.body.append(b); });
  await p.click('#ess'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('thanksbob-acces'))[1].gagenda.cle === 'neuf', null, { timeout: 10000 });
  assert.equal(vues.length, 1); assert.equal(vues[0].searchParams.get('prompt'), 'none'); assert.equal(vues[0].searchParams.get('login_hint'), 'lea@exemple.fr');
  await pause(500); assert.equal(ctx.pages().length, 1, 'la petite fenêtre se ferme'); assert.equal(await p.evaluate(() => localStorage.getItem('thanksbob-bis')), null);
  await p.click('#ess'); await pause(300); assert.equal(vues.length, 1, 'un accès encore bon n’est pas redemandé');
  assert.deepEqual(soucis, []); await ctx.close();
});
await etape('interrupteurs : petits, le rond reste dedans, la ligne se touche partout', async () => {
  for (const tel of [false, true]) {
    const { p, ctx, soucis } = await ouvrir({ avant, tel });
    await faire(p, 'rg:general');
    const l = p.locator('[role=switch][data-a="rgatb:nappli"]'), mesure = () => l.evaluate(e => { const s = e.querySelector('.sw'), c = getComputedStyle(s), r = getComputedStyle(s, '::after'), n = x => parseFloat(x); return { w: s.offsetWidth, h: s.offsetHeight, fin: n(c.paddingLeft) + n(r.marginLeft) + n(r.width), rond: r.width === r.height, ligne: e.offsetHeight }; });
    const a = await mesure(); assert.deepEqual([a.w, a.h, a.fin, a.rond], [42, 24, 21, true]); assert.ok(a.ligne >= 44, 'assez haut pour un doigt');
    await l.click({ position: { x: 20, y: 20 } }); await pause(400); const b = await mesure(); assert.deepEqual([b.w, b.h, b.fin], [42, 24, 39], 'allumé');
    assert.deepEqual(soucis, []); await ctx.close();
  }
});
await etape('Working Bob s’ouvre sur la saisie : une phrase de Bob, le dernier projet, et le travail part dedans', async () => {
  const pose = `(${() => { const x = JSON.parse(localStorage.getItem('thanksbob1')); if (x && !x.ouvEssai) { x.theme = 'terminal'; x.ouvEssai = 1; x.v = 'mod'; x.dic = 'non'; x.chats = [{ id: 501, who: x.cur, a: 'code', t: 'Vieux', ts: 1000, gh: { d: 'lea/vieux', b: 'main', ch: {} }, ms: [{ me: 1, t: 'Vieux' }] }, { id: 502, who: x.cur, a: 'code', t: 'Les horaires', ts: 2000, gh: { d: 'lea/boulangerie', b: 'main', ch: {} }, ms: [{ me: 1, t: 'Les horaires' }] }]; x.nid = 600; localStorage.setItem('thanksbob1', JSON.stringify(x)); } }})()`;
  for (const tel of [false, true]) {
    const { p, ctx, soucis } = await ouvrir({ avant: avant + ';' + pose, tel });
    const ou = () => p.locator('[data-a="lieux"]').innerText(), titre = () => p.locator('.ouv h1').innerText();
    assert.match(await titre(), /Bob/); assert.match(await ou(), /boulangerie/, 'le dernier projet utilisé'); if (!tel) assert.match(await p.getAttribute('#say', 'placeholder'), /boulangerie/);
    assert.match(await p.locator('main').innerText(), /bob-essai/, 'l’IA de l’application est montrée'); if (tel) { /*photo ouvtel*/ } else { /*photo ouv*/ }
    await toucher(p, 'lieux'); if (!tel) { /*photo lieux*/ } assert.equal(await p.locator('#dlg [data-a^="lieu"][aria-pressed="true"]').innerText().then(t => /boulangerie/.test(t)), true);
    await toucher(p, 'lieu::lea%2Fvieux:main'); assert.match(await ou(), /vieux/);
    await p.fill('#say', 'Changez le titre'); await toucher(p, 'send');
    await p.waitForFunction(() => document.querySelector('main .me')); assert.match(await p.locator('main').innerText(), /Changez le titre/);
    await pause(500); await p.reload(); await p.waitForSelector('main .me'); assert.equal(await p.locator('.ouv').count(), 0, 'une page rechargée reste où elle était');
    if (!tel) assert.match(await p.locator('nav.side .thr').innerText(), /vieux\s+Changez le titre/, 'le travail est dans le projet choisi');
    await p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'go:home'; document.body.append(b); b.click(); b.remove(); }); await toucher(p, 'lieux'); await toucher(p, 'lieu'); assert.match(await ou(), /Sans dépôt/);
    const n = await ctx.newPage(); await n.goto(p.url()); await n.waitForSelector('.ouv h1'); assert.match(await n.locator('.ouv h1').innerText(), /Bob/); assert.notEqual(await n.locator('.ouv h1').innerText(), await titre(), 'une autre phrase à l’ouverture suivante'); await n.close();
    assert.deepEqual(soucis.filter(x => !/api\.github|Error: projet/.test(x)), [], 'sans clé GitHub, seul le projet ne se lit pas'); await ctx.close();
  }
});

await etape('taille des sections : on tire leur bord, la taille tient, deux clics la remettent', async () => {
  for (const tel of [true, false]) {
    const { p, soucis } = await ouvrir({ tel, avant }), w = 1440, h = 900;
    if (tel) { assert.equal(await p.locator('.bord:visible').count(), 0, 'pas de bord à tirer sur téléphone'); await p.context().close(); continue; }
    const large = () => p.locator('nav.side').evaluate(e => e.offsetWidth), haut = () => p.locator('#say').evaluate(e => e.offsetHeight);
    const tirer = async (k, dx, dy) => { const r = await p.locator(`[data-bord="${k}"]`).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2); await p.mouse.move(x + dx, y + dy); await p.mouse.up(); await pause(100); };
    const l0 = await large(), h0 = await haut();
    await tirer('menu', 90, 0); assert.equal(await large(), l0 + 90); assert.equal(await p.locator('main').evaluate(e => parseFloat(getComputedStyle(e).paddingLeft)), l0 + 90, 'la page suit le menu');
    await tirer('message', 0, -120); assert.equal(await haut(), h0 + 120);
    await p.fill('#say', 'Bonjour'); assert.equal(await haut(), h0 + 120, 'écrire ne rétrécit pas la zone'); await p.fill('#say', '');
    await tirer('menu', 2000, 0); const max = await large(); assert.ok(max <= 520 && max > l0, 'il reste de la place pour écrire'); await tirer('menu', l0 + 90 - max, 0); /*photo tailles*/
    await p.reload(); await p.waitForSelector('nav.side'); assert.equal(await large(), l0 + 90, 'la taille est retenue'); assert.equal(await haut(), h0 + 120);
    await p.setViewportSize({ width: 940, height: 700 }); await pause(200); assert.ok(await p.locator('main').evaluate(e => e.clientWidth - parseFloat(getComputedStyle(e).paddingLeft)) >= 379); await p.setViewportSize({ width: w, height: h }); await pause(200); assert.equal(await large(), l0 + 90, 'une fenêtre réduite n’oublie rien');
    const b = p.locator('[data-bord="menu"]'); await b.focus(); await p.keyboard.press('ArrowLeft'); assert.equal(await large(), l0 + 74); assert.equal(await b.getAttribute('aria-valuenow'), String(l0 + 74));
    await b.dblclick(); assert.equal(await large(), l0); await p.locator('[data-bord="message"]').focus(); await p.keyboard.press('Home'); assert.equal(await haut(), h0); assert.equal(await p.evaluate(() => localStorage.getItem('thanksbob-tailles')), null);
    assert.deepEqual(soucis, []); await p.context().close();
  }
});

await etape('dictée : le choix du moteur en cartes, une clé gardée ici, Parakeet à télécharger', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  await toucher(p, 'go:par'); await toucher(p, 'rg:voix');
  const noms = await p.locator('[data-a^="rgdic:"] b').allInnerTexts(); assert.deepEqual(noms, ['Désactivée', 'Navigateur', 'Whisper', 'Parakeet', 'OpenAI', 'Grok', 'OpenRouter', 'ElevenLabs']);
  assert.equal(await p.locator('[data-a^="rgdic:"] svg').count(), 8, 'un dessin par choix');
  const choisi = () => p.locator('[data-a^="rgdic:"][aria-pressed="true"]').getAttribute('data-a');
  assert.equal(await choisi(), 'rgdic:'); /*photo dictee*/
  await toucher(p, 'rgdic:elevenlabs'); assert.match(await p.locator('#dlg').innerText(), /ElevenLabs reçoit votre voix/); assert.equal(await choisi(), 'rgdic:', 'rien ne change sans clé');
  await p.fill('#dck', 'court'); await toucher(p, 'dicleok:elevenlabs'); assert.match(await p.locator('#dlg .err').innerText(), /bonne forme/);
  await p.fill('#dck', 'sk_' + 'e'.repeat(40)); await toucher(p, 'dicleok:elevenlabs'); assert.equal(await choisi(), 'rgdic:elevenlabs');
  assert.ok(!(await p.evaluate(() => localStorage.getItem('thanksbob1') || '')).includes('eeeee'), 'la clé reste hors des données qui se synchronisent');
  await toucher(p, 'dicoter:elevenlabs'); assert.equal(await choisi(), 'rgdic:');
  // Sans réseau, le téléchargement s'arrête et le dit ; le choix ne change pas.
  await toucher(p, 'rgdic:parakeet'); assert.match(await p.locator('#dlg').innerText(), /660 Mo/); await toucher(p, 'perrook'); await p.waitForFunction(() => /s’est arrêté/.test(document.querySelector('#toast').textContent), null, { timeout: 15000 }); assert.equal(await choisi(), 'rgdic:');
  await toucher(p, 'rgdic:non'); await faire(p, 'go:home'); assert.equal(await p.locator('[data-a^="mic:"]').count(), 0, 'plus de bouton micro');
  assert.deepEqual(soucis.filter(x => !/parakeet|Error/.test(x)), []); await ctx.close();
});

await etape('aucun bouton ovale, sur aucun écran', async () => {
  for (const tel of [false, true]) {
    const { p, ctx, soucis } = await ouvrir({ avant, tel });
    const aller = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await pause(250); };

    // Demande du propriétaire : des carrés aux coins arrondis. Ovale : le coin prend presque la moitié du plus petit côté. En courbe continue (squircle), le même rayon arrondit moins.
    const ovales = () => p.evaluate(() => [...document.querySelectorAll('#app :is(button,select,.btn)')].filter(e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(), m = Math.min(r.width, r.height), v = parseFloat(c.borderTopLeftRadius) * (c.borderTopLeftRadius.includes('%') ? m / 100 : 1); return m > 16 && v > m * (/squircle|superellipse/.test(c.cornerShape) ? .5 : .4); }).map(e => e.className + ' ' + (e.dataset.a || e.id) + ' ' + getComputedStyle(e).borderRadius));
    for (const ecran of [['go:home'], ['go:mod'], ['go:par'], ['go:par', 'rg:apparence'], ['go:par', 'rg:voix'], ['go:usage'], ['go:prs']]) {
      for (const a of ecran) await aller(a); await p.mouse.move(0, 0);
      assert.ok(await p.locator('#app :is(button,select,.btn)').count() > 3, ecran.join() + ' : l’essai regarde bien des boutons');
      assert.deepEqual(await ovales(), [], ecran.join());
    }
    assert.deepEqual(soucis, []); await ctx.close();
  }
});

await etape('sans activité : Bob guerrier dégaine et combat, la souris ou un appui le ramène à sa place', async () => {
  for (const [tel, calme] of [[false, false], [true, false], [false, true]]) {
    const { p, ctx, soucis } = await ouvrir({ avant, tel });
    if (calme) await p.emulateMedia({ reducedMotion: 'reduce' });
    const scene = () => p.evaluate(() => { const c = document.querySelector('canvas.combat'); if (!c) return null; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 200; return { a: +c.style.opacity, plein: n / (d.length / 4), prend: getComputedStyle(c).pointerEvents }; });
    await p.mouse.move(300, 300); await pause(300); await p.evaluate(async () => (await import('./js/bob.js')).dormirApres(400));

    await p.waitForFunction(() => document.querySelector('canvas.combat')?.style.opacity === '1', null, { timeout: 15000 }); await pause(1500);
    const s = await scene(); assert.ok(s.plein > .1, 'Bob se voit : ' + s.plein); assert.equal(s.prend, 'none', 'la scène ne prend aucun clic');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse');
    if (process.env.PHOTOS) await p.screenshot({ path: `${process.env.PHOTOS}/combat-${tel ? 'tel' : 'pc'}${calme ? '-calme' : ''}.png` });
    await p.evaluate(async () => (await import('./js/bob.js')).dormirApres(60000));
    // À la souris, un simple mouvement suffit ; au doigt, un appui. Il est revenu en un court instant.
    await p.evaluate(() => { for (const n of ['pointermove', 'pointerdown']) document.addEventListener(n, () => { window.t0 ??= performance.now(); }, true); (function voir() { if (window.t0 && !document.querySelector('canvas.combat')) window.duree = performance.now() - window.t0; else requestAnimationFrame(voir); })(); });
    if (tel) await p.touchscreen.tap(5, 5); else await p.mouse.move(320, 340);
    await p.waitForFunction(() => window.duree, null, { timeout: 5000 }); const duree = await p.evaluate(() => window.duree); console.log(`     retour en ${Math.round(duree)} ms`); assert.ok(duree < 1500, 'retour trop long : ' + duree); await pause(300);
    assert.ok(await p.evaluate(() => { const c = document.querySelector('canvas.bob'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return d.some((v, i) => i % 4 === 3 && v > 200); }), 'il a repris sa place');
    assert.deepEqual(soucis, []); await ctx.close();
  }
});

await etape('données d’avant : chaque discussion se retrouve, même archivée ; la fenêtre à part et le lien invité s’ouvrent dans Working Bob', async () => {
  // Des données gardées du temps où l'écran se choisissait (thème, logo, page d'avant) : l'application s'ouvre quand même, avec tout.
  const ancien = `(${() => { const x = JSON.parse(localStorage.getItem('thanksbob1')); if (x && !x.finEssai) { Object.assign(x, { finEssai: 1, theme: 'light', avant: 'light', logo: 'thanks', v: 'plus', nid: 20, at: { reste: 1 }, chats: [{ id: 11, who: x.cur, a: 'code', t: 'Panier du site', ts: 2000, ms: [{ me: 1, t: 'Où est le panier ?' }, { t: 'Dans panier.js', m: 'Bob' }] }, { id: 12, who: x.cur, a: 'code', t: 'Rangée avant', ts: 1000, ar: 1, grp: 'Boutique', ms: [{ me: 1, t: 'Bonjour' }, { t: 'Salut', m: 'Bob' }] }] }); localStorage.setItem('thanksbob1', JSON.stringify(x)); } }})()`;
  for (const tel of [false, true]) {
    const { p, ctx, soucis } = await ouvrir({ avant: avant + ';' + ancien, tel });
    const aller = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await pause(250); };
    const ici = async ou => assert.deepEqual(await p.evaluate(() => [document.title, document.documentElement.classList.contains('terminal'), document.documentElement.classList.contains('wb'), document.querySelectorAll('link[rel=manifest]').length]), ['Working Bob', true, true, 0], ou);
    await ici('à l’ouverture'); assert.equal(await p.locator('.wbd').count(), 1, 'une page qui n’existe plus mène à l’accueil');
    for (const id of [11, 12]) { await aller('open:' + id); await ici('discussion'); assert.match(await p.locator('#log').innerText(), id === 11 ? /Dans panier\.js/ : /Salut/); }
    if (!tel) assert.match(await p.locator('nav.side .thr').innerText(), /Panier du site/);
    await aller('go:par'); await aller('rg:archives'); assert.match(await p.locator('#app main').innerText(), /Rangée avant/, 'une discussion archivée se retrouve');
    await aller('open:11'); await dire(p, 'Et ensuite ?'); assert.match(await p.locator('.ai').last().innerText(), /\S/);
    for (const a of ['go:par', 'rg:apparence', 'rg:propos', 'rg:usage', 'go:home']) { await aller(a); await ici(a); assert.doesNotMatch(await p.locator('#app').innerText(), /Thanks Bob/, a); assert.equal(await p.locator('#app :is(.bascule,[data-a="bascule"],[data-a^="theme:"],[data-a^="logo:"])').count(), 0, a); }
    await pause(500); await p.reload(); await p.waitForSelector('#app main'); await pause(300); await ici('après un rechargement');
    // Une fenêtre à part s'ouvre sur sa discussion.
    await p.goto(ICI + '?fil=11'); await p.waitForFunction(() => /panier\.js/.test(document.querySelector('#log')?.innerText || '')); await ici('fenêtre à part');
    // Une discussion partagée par un lien invité se lit, puis se continue dans l'application.
    const lien = ICI + 'invite.html#' + await p.evaluate(async () => (await (await import('./js/partage.js')).plier({ v: 1, t: 'Le menu', m: [[1, 'Quel plat ?'], [0, 'Voici **la soupe**']] })).s);
    await p.goto(lien); await p.waitForSelector('.invm'); assert.match(await p.title(), /Working Bob$/); assert.doesNotMatch(await p.innerText('body'), /Thanks Bob/);
    await p.click('#inc'); await p.waitForFunction(() => /la soupe/.test(document.querySelector('#log')?.innerText || ''), null, { timeout: 15000 }); await ici('lien invité');
    assert.deepEqual(soucis, []); await ctx.close();
  }
  for (const f of ['manifest.webmanifest', 'sw.js', 'CNAME']) assert.equal((await fetch(ICI + f)).status, 404, f);
});

await etape('graduation d’une discussion, message en haut, page Utilisation', async () => {
  const deux = `(${port => { if (origin !== 'null' && !localStorage.getItem('essai')) { localStorage.setItem('essai', 1); localStorage.setItem('thanksbob1', JSON.stringify({ v: 'chat', step: 1, cur: 1, memOn: true, mem: [], perso: [], srv: { url: 'http://127.0.0.1:' + port, cle: '', l: ['bob-essai'] }, conv: 5, nid: 10, code: '', gpu: true, people: [{ id: 1, n: 'Moi', r: 'parent', sans: 1, model: 's-bob-essai' }], chats: [{ id: 5, who: 1, a: 'code', t: 'Panier', ms: [{ me: 1, t: 'Où est le panier ?' }, { t: 'Dans src.' }, { me: 1, t: 'Montre le code' }, { t: 'Voici :\n\n```js\nconst total = 1;\n```' }] }] })); } }})(${IA})`;
  for (const tel of [false, true]) {
    const { p, ctx, soucis } = await ouvrir({ avant: deux, tel });
    const aller = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await pause(300); };
    await aller('open:5'); await pause(400);
    if (tel) assert.equal(await p.locator('#rep').isVisible(), false, 'pas de graduation sur un téléphone');
    else {
      assert.equal(await p.locator('#rep i').count(), 2); await p.locator('#rep').hover({ position: { x: 12, y: 18 } }); await pause(250);
      assert.match(await p.locator('#repc').innerText(), /Montre le code[^]*const total = 1/); await p.mouse.move(700, 200);
      const haut = () => p.locator('.say').evaluate(e => e.getBoundingClientRect().top), avantLui = await haut(); await aller('copy:1'); await p.waitForSelector('#toast:not([hidden])'); await pause(500); assert.equal(await haut(), avantLui, 'la zone d’écriture ne bouge pas'); assert.ok(await p.locator('#toast').evaluate(e => e.getBoundingClientRect().bottom < innerHeight / 3), 'le message est en haut');
    }
    await aller('go:usage'); assert.equal(await p.locator('.rwf').count(), 0, 'hors des paramètres'); assert.match(await p.locator('main').innerText(), /Utilisation|Coût/);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rien ne dépasse'); assert.deepEqual(soucis, []); await ctx.close();
  }
});
await etape('visite guidée : chaque étape éclaire son endroit, sur un grand écran comme dans une fenêtre étroite', async () => {
  for (const tel of [0, 1]) {
    const { p, ctx, soucis } = await ouvrir({ avant, tel }), poses = [], vus = []; let n = 0;
    for (const a of ['visite:0']) { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await pause(200); }
    while (await p.locator('.vis[open]').count() && n < 30) {
      await pause(120); const titre = await p.locator('.vis h1').innerText(), cible = { 'Choisissez votre dépôt': '.lieu [data-a="lieux"]', 'Dites ce que vous voulez': '.say' }[titre]; vus.push(titre);
      poses.push(await p.locator('.visc').getAttribute('data-pose')); if (n && !await p.locator('.vis .btn:not(.alt)', { hasText: 'Commencer' }).count()) assert.notEqual(await p.evaluate(() => document.querySelector('.vis').style.getPropertyValue('--trou')), 'none', 'un endroit est éclairé : ' + await p.locator('.vis h1').innerText());
      if (cible) assert.ok(await p.evaluate(s => { const [, x, y] = document.querySelector('.vis').style.getPropertyValue('--trou').match(/ZM([\d.]+) ([\d.]+)h/).map(Number), r = document.querySelector(s).getBoundingClientRect(); return Math.abs(r.top - 6 - y) < 2; }, cible), 'le cadre est sur son endroit');
      assert.ok(await p.evaluate(() => { const r = document.querySelector('.vis').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), 'la carte tient dans l’écran');
      if (process.env.PHOTO) await p.screenshot({ path: `${process.env.PHOTO}/vis-${tel}-${n}.png` });
      n++; await p.click('.vis .btn:not(.alt)');
    }
    // Laissée sans activité, la visite garde son Bob : pas de combat à sa place.
    { await p.evaluate(async () => { const b = document.createElement('button'); b.dataset.a = 'visite:0'; document.body.append(b); b.click(); b.remove(); (await import('./js/bob.js')).dormirApres(300); }); await p.waitForFunction(() => document.querySelector('canvas.combat')?.style.opacity === '1', null, { timeout: 15000 });
      assert.equal(await p.locator('canvas.combat').count(), 1, 'seul le Bob de l’accueil combat'); assert.ok(await p.evaluate(() => { const c = document.querySelector('.vis canvas.bob'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 200); }), 'Bob reste sur la carte'); await p.keyboard.press('Escape'); }
    assert.ok(n >= 13, n + ' étapes'); assert.ok(['Choisissez votre dépôt', 'Dites ce que vous voulez'].every(x => vus.includes(x)), vus.join()); assert.ok(new Set(poses).size >= 8 && poses.filter(x => !x).length >= 4, poses.join()); assert.equal(await p.locator('.ouv').count(), 1, 'retour à l’accueil'); assert.deepEqual(soucis, []); await ctx.close();
  }
});

await etape('le menu et chaque rubrique des paramètres : rien de vide, rien qui dépasse', async () => {
  for (const tel of [false, true]) {
    const { p, ctx, soucis } = await ouvrir({ avant, tel });
    const aller = async a => { await p.evaluate(a => { const b = document.createElement('button'); b.dataset.a = a; document.body.append(b); b.click(); b.remove(); }, a); await pause(200); };
    await aller('go:home'); if (!tel) { assert.equal(await p.locator('nav.side .mnu [data-a="go:home"]').innerText(), 'Nouvelle discussion'); await p.click('nav.side [data-a="clsou"]'); await pause(200); const x = await p.locator('#dlg').innerText(); assert.match(x, /Nouveau classeur\s+Nouvelle collection\s+Dépôt GitHub/); assert.doesNotMatch(x, /Ouvrir un dossier/); await p.keyboard.press('Escape'); await pause(200); }
    await aller('go:par'); const l = await p.locator('.rwn [data-a^="rg:"]').evaluateAll(l => l.map(b => b.dataset.a)); assert.ok(l.length >= 25 && l.includes('rg:copies') && l.includes('rg:mcp'), l.join());
    assert.equal(await p.locator('.rwf :is(.bascule,[data-a="bascule"])').count(), 0, 'aucun passage vers une autre application');
    for (const a of l) { await aller(a); const t = await p.locator('.rwf .sc').innerText(); assert.ok(t.length > 15 && !/undefined|\[object|NaN/.test(t), a + ' ' + t.slice(0, 80)); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.rwf .sc').scrollWidth <= document.querySelector('.rwf .sc').clientWidth + 1), 'rien ne dépasse : ' + a); }
    // Sur un téléphone : une page à la fois, et le retour ramène aux rubriques.
    if (tel) { await aller('go:par'); await toucher(p, 'rg:versions'); assert.equal(await p.locator('.rwn').isVisible(), false); await toucher(p, 'rgretour'); assert.equal(await p.locator('.rwn').isVisible(), true); await toucher(p, 'rg:general'); await toucher(p, 'rgretour'); assert.equal(await p.locator('.rwn').isVisible(), true); }
    await p.click('.rwt [data-a="rgferme"]'); await pause(250); assert.equal(await p.locator('.rwf').count(), 0);
    if (!tel) { await p.keyboard.press('Control+,'); await pause(300); assert.equal(await p.locator('.rwf').count(), 1, 'raccourci'); await aller('rg:clavier'); assert.doesNotMatch(await p.locator('.rwf .sc').innerText(), /terminal|Ouvrir un dossier/i); }
    assert.deepEqual(soucis, []); await ctx.close();
  }
});

await etape('IA installée : « Arrêter » marche pendant l’ouverture', async () => {
  // Le fichier de l'IA vient d'ici, et le moteur ne reçoit jamais le sien : l'ouverture ne finit pas, comme sur un appareil débordé.
  const routes = async ctx => {
    await ctx.route(u => new URL(u).hostname === 'huggingface.co', r => r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'Access-Control-Allow-Origin': '*', ETag: '"essai"' }, body: Buffer.alloc(4096, 1) }));
    await ctx.route(u => /\/moteur\/(wllama|compat)\.wasm$/.test(new URL(u).pathname), () => {});
  };
  const seul = () => { if (origin !== 'null' && !localStorage.getItem('essai')) { localStorage.setItem('essai', 1); localStorage.setItem('thanksbob1', JSON.stringify({ v: 'home', step: 1, cur: 1, memOn: true, mem: [], perso: [], conv: null, nid: 10, code: '', gpu: false, people: [{ id: 1, n: 'Moi', r: 'parent', sans: 1 }], chats: [] })); } };
  const { p, ctx } = await ouvrir({ avant: seul, routes });
  // Une petite IA s'installe sans question.
  await faire(p, 'go:mod'); await toucher(p, 'toutes');
  await p.evaluate(() => document.querySelector('[data-a="use:q08"]').click()); await pause(300);
  await toucher(p, 'dl:q08');
  await p.waitForSelector('[data-a="use:q08"][aria-pressed="true"]', { timeout: 20000 });
  await faire(p, 'go:home');
  await p.fill('#say', 'Bonjour'); await p.keyboard.press('Enter');
  await p.waitForSelector('#etat'); await pause(1500);
  assert.equal(await p.locator('#etat').textContent(), 'Bob ouvre l’IA');
  await toucher(p, 'stop');
  await p.waitForSelector('#vif', { state: 'detached', timeout: 5000 });
  assert.match(await p.locator('#log').innerText(), /Réponse arrêtée\./);
  assert.equal(await p.locator('[data-a="stop"]').count(), 0, 'le bouton Arrêter a disparu');
  await ctx.close();
});

// ---------- Fiabilité des réponses et du démarrage ----------
const gardes = p => p.evaluate(() => new Promise(ok => { const r = indexedDB.open('thanksbob', 1); r.onsuccess = () => { const d = r.result, t = d.transaction(['etat', 'chats']), o = {}; t.objectStore('etat').get('etat').onsuccess = e => o.etat = e.target.result; t.objectStore('chats').getAll().onsuccess = e => o.chats = e.target.result; t.oncomplete = () => { d.close(); ok(o); }; }; }));
/** Les boutons sous la dernière réponse, par leur action : la plupart sont des logos sans texte. */
const boutonsFil = p => p.locator('#log .tools').last().locator('button').evaluateAll(l => l.map(b => b.dataset.a.split(':')[0]));
/** Ce qui permet de reprendre la dernière réponse : « Continuer », « Réessayer », ou « Plus… » quand elle est entière. */
const reprise = async p => (await boutonsFil(p)).filter(a => ['continuer', 'refaire', 'autres'].includes(a));
const corsIa = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-expose-headers': '*' };
/** Remplace les réponses du serveur d'IA de la personne : `rep()` rend { status, headers, body }. */
const iaJouee = rep => c => c.route(`http://127.0.0.1:${IA}/v1/chat/completions`, r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: corsIa }) : (x => x.coupe ? r.abort('connectionreset') : r.fulfill({ status: x.status || 200, headers: { ...corsIa, 'content-type': 'text/event-stream', ...x.headers }, body: x.body ?? '' }))(rep()));

await etape('réponse coupée : après un rechargement ou « Arrêter », le début reste, marqué, avec « Continuer » et « Réessayer »', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  const ecrit = mot => p.waitForFunction(m => (document.querySelector('#vif')?.innerText || '').includes(m), mot);
  // La page est rechargée en pleine réponse.
  await p.fill('#say', 'Racontez panne-longue une longue histoire de marin breton parti pêcher au large'); await p.keyboard.press('Enter'); await ecrit('Réponse à : Racontez'); await pause(1500);
  await p.reload(); await p.waitForSelector('#app main'); await pause(600);
  let t = await p.locator('#log').innerText();
  assert.match(t, /Réponse à : Racontez/, 'le début reçu est gardé'); assert.match(t, /Réponse interrompue\./); assert.equal(await p.locator('#vif').count(), 0);
  assert.deepEqual(await reprise(p), ['continuer', 'refaire'], 'pas de « Plus… » sur une réponse coupée');
  assert.equal((await gardes(p)).chats[0].ms.at(-1).nf, 1, 'la marque est gardée avec le message');
  // « Continuer » : le début reste dans la discussion, l'IA le reçoit et reprend.
  await toucher(p, 'continuer'); await p.waitForSelector('#vif', { state: 'detached', timeout: 20000 }); await pause(400);
  const m = faux.vus.demandes.at(-1).messages; assert.deepEqual(m.map(x => x.role), ['system', 'user', 'assistant', 'user']); assert.match(m[2].content, /^Réponse à : Racontez/); assert.match(m[3].content, /^Continuer la réponse/);
  assert.match(await derniere(p).innerText(), /Réponse à : Continuer la réponse/); assert.deepEqual(await reprise(p), ['autres']);
  assert.equal((await p.locator('#log').innerText()).match(/Réponse interrompue\./g).length, 1, 'l’ancien début garde sa marque, sans boutons');
  // « Arrêter » au milieu du texte.
  await p.fill('#say', 'Décrivez panne-longue la mer du Nord'); await p.keyboard.press('Enter'); await ecrit('Réponse à : Décrivez'); await toucher(p, 'stop');
  await p.waitForSelector('#vif', { state: 'detached' }); await pause(300);
  assert.match(await derniere(p).innerText(), /^Réponse à : Décrivez/); assert.deepEqual(await reprise(p), ['continuer', 'refaire']); assert.equal((await p.locator('#log').innerText()).match(/Réponse interrompue\./g).length, 2);
  await toucher(p, 'refaire'); await p.waitForSelector('#vif', { state: 'detached', timeout: 20000 }); await pause(400);
  assert.equal((await derniere(p).innerText()).trim(), 'Réponse à : Décrivez panne-longue la mer du Nord'); assert.equal((await p.locator('#log').innerText()).match(/Réponse interrompue\./g).length, 1, '« Réessayer » remplace le début par une réponse entière');
  // Un second message pendant une réponse : il attend son tour, la première réponse arrive entière, puis il part.
  const n = faux.vus.demandes.length;
  await p.fill('#say', 'Expliquez panne-longue le vent'); await p.keyboard.press('Enter'); await ecrit('Réponse à : Expliquez');
  await p.fill('#say', 'Deuxième question'); await p.keyboard.press('Enter'); await pause(300);
  assert.match(await p.locator('#toast').innerText(), /Message en attente : il partira quand Bob aura fini\./); assert.equal(await p.inputValue('#say'), '', 'la zone d’écriture est libre');
  assert.equal(await p.locator('#log .me').count(), 4, 'il n’est pas encore dans la discussion');
  await p.waitForFunction(() => /Réponse à : Deuxième question/.test([...document.querySelectorAll('#log .ai')].at(-1)?.innerText || '') && !document.querySelector('#vif'), null, { timeout: 30000 }); await pause(400);
  assert.match(await p.locator('#log').innerText(), /Réponse à : Expliquez panne-longue le vent[\s\S]*Deuxième question/, 'la première réponse est arrivée entière, avant');
  assert.ok(faux.vus.demandes.filter(d => JSON.stringify(d.messages.at(-1).content).includes('Deuxième question')).length >= 1 && faux.vus.demandes.length > n + 1);
  // Rechargée avant le premier mot : la question reste, avec « Réessayer ».
  await p.fill('#say', 'Question panne-silence restée sans réponse'); await p.keyboard.press('Enter'); await p.waitForSelector('#vif', { state: 'attached' }); await pause(700);
  await p.reload(); await p.waitForSelector('#app main'); await pause(600);
  assert.match(await p.locator('#log .me').last().innerText(), /restée sans réponse/); assert.deepEqual(await reprise(p), ['refaire']); assert.ok(!(await boutonsFil(p)).includes('copy'), 'une erreur n’a pas les logos d’une réponse');
  await toucher(p, 'refaire'); await p.waitForSelector('#vif', { state: 'attached' }); assert.equal(await p.locator('#log .me').count(), 6, 'la question n’est ni perdue ni doublée'); await toucher(p, 'stop');
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('flux abîmé ou coupé : un morceau illisible est passé, et le début d’une réponse coupée n’est jamais jeté', async () => {
  const ev = t => 'data: ' + JSON.stringify({ choices: [{ delta: { content: t } }] }) + '\n\n';
  // Serveur de la personne : des événements illisibles au milieu du flux.
  let { p, ctx } = await ouvrir({ avant, routes: iaJouee(() => ({ body: ev('Avant. ') + 'data: {"choices":[{"delta":{"content":"cass\n\n' + 'data: null\n\ndata: 42\n\ndata: {"choices":[]}\n\n' + 'data: {"choices":[{"delta":{"content":{"x":1}}}]}\n\n' + ev('Après.') + 'data: [DONE]\n\n' })) });
  await dire(p, 'Bonjour'); assert.equal((await derniere(p).innerText()).trim(), 'Avant. Après.'); assert.equal(await p.locator('.ai.err').count(), 0); assert.doesNotMatch(await p.locator('#log').innerText(), /interrompue/);
  await ctx.close();
  // La connexion lâche en route : le début reste, la raison est dite.
  ({ p, ctx } = await ouvrir({ avant }));
  await dire(p, 'Parlez panne-coupure de la pluie et du beau temps'); assert.match(await derniere(p).innerText(), /^Réponse à : Parlez/); assert.equal(await p.locator('.ai.err').count(), 0);
  assert.match(await p.locator('#log').innerText(), /Réponse interrompue\. Le serveur ne répond pas\. Vérifiez votre connexion/); assert.deepEqual(await reprise(p), ['continuer', 'refaire']);
  await ctx.close();
  // Une IA reliée par une clé s'arrête parce que la réponse est trop longue, une autre sans dire qu'elle a fini.
  const sse = l => l.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join(''); let corps = sse([{ type: 'response.output_text.delta', delta: 'Un long début de réponse' }, { type: 'response.incomplete', response: { status: 'incomplete', model: 'gpt-6-luna', output: [], usage: { input_tokens: 5, output_tokens: 9 } } }]);
  ({ p, ctx } = await ouvrir({ avant: avecCles({ openai: GPT }, { model: 'p-gpt-6-luna' }), routes: c => c.route('https://api.openai.com/**', r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: corsIa }) : r.fulfill({ status: 200, headers: { ...corsIa, 'content-type': 'text/event-stream' }, body: corps })) }));
  await dire(p, 'Bonjour'); assert.equal((await derniere(p).innerText()).trim(), 'Un long début de réponse');
  assert.match(await p.locator('#log').innerText(), /Réponse interrompue\. La réponse était trop longue/); assert.deepEqual(await reprise(p), ['continuer', 'refaire']);
  corps = sse([{ type: 'response.output_text.delta', delta: 'Début utile, puis plus rien' }]); await toucher(p, 'refaire'); await p.waitForSelector('#vif', { state: 'detached' }); await pause(400);
  assert.equal((await derniere(p).innerText()).trim(), 'Début utile, puis plus rien'); assert.match(await p.locator('#log').innerText(), /Réponse interrompue\. La réponse de OpenAI s’est interrompue avant la fin\./);
  await ctx.close();
});

await etape('deux onglets sur la même discussion : chacun envoie pendant la réponse de l’autre, rien n’est perdu', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant });
  await dire(p, 'Message un de A'); await pause(900);
  const b = await ctx.newPage(); b.on('pageerror', e => soucis.push('B : ' + e.message)); await b.goto(ICI); await b.waitForSelector('#app main'); await pause(500);
  await agis(b, 'open:' + (await gardes(p)).chats[0].id); assert.match(await b.locator('#log').innerText(), /Réponse à : Message un de A/);
  await p.fill('#say', 'Ensemble A panne-longue'); await b.fill('#say', 'Ensemble B panne-longue');
  await p.keyboard.press('Enter'); await pause(800); await b.keyboard.press('Enter'); await pause(900);
  assert.doesNotMatch(await p.locator('#log').innerText() + await b.locator('#log').innerText(), /interrompue/, 'la réponse qui s’écrit dans l’autre onglet n’est pas dite interrompue');
  await p.waitForSelector('#vif', { state: 'detached', timeout: 20000 }); await b.waitForSelector('#vif', { state: 'detached', timeout: 20000 }); await pause(2000);
  const tout = /Message un de A[\s\S]*Réponse à : Message un de A[\s\S]*Réponse à : Ensemble A panne-longue[\s\S]*Réponse à : Ensemble B panne-longue/;
  for (const x of [p, b]) { const t = await x.locator('#log').innerText(); assert.match(t, tout); assert.doesNotMatch(t, /interrompue/); assert.equal(await x.locator('#log .me').count(), 3); }
  const ms = (await gardes(p)).chats[0].ms; assert.deepEqual(ms.map(g => g.t), ['Message un de A', 'Réponse à : Message un de A', 'Ensemble A panne-longue', 'Réponse à : Ensemble A panne-longue', 'Ensemble B panne-longue', 'Réponse à : Ensemble B panne-longue']); assert.ok(ms.every(g => !g.nf));
  await p.reload(); await p.waitForSelector('#app main'); await pause(500); assert.match(await p.locator('#log').innerText(), tout);
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('appareil plein : l’application s’ouvre quand même, et le dit une fois', async () => {
  const plein = () => { Storage.prototype.setItem = function () { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); }; };
  const { p, ctx, soucis } = await ouvrir({ avant: avant + `;(${plein})()` });
  assert.equal(await p.locator('.wbd').count(), 1); await pause(600);
  assert.match(await p.locator('#toast').innerText(), /Cet appareil n’a plus de place : vos derniers réglages ne sont pas gardés/);
  await dire(p, 'Bonjour'); assert.match(await derniere(p).innerText(), /Réponse à : Bonjour/);
  await agis(p, 'go:par'); assert.equal(await titre(p), 'Paramètres / Général');
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('données abîmées : l’application s’ouvre, garde ce qui est sain ; sinon un écran simple propose de réessayer ou de repartir de zéro', async () => {
  const abime = port => { if (origin === 'null' || localStorage.getItem('essai')) return; localStorage.setItem('essai', 1);
    localStorage.setItem('thanksbob-cles', '{"1":{"openai":{"cle":"sk-aaaaaaaaaaaaaaaaaaaaaaaaaaaa","l":[null,5,{}]},"mistral":null},"2":7}');
    localStorage.setItem('thanksbob1', JSON.stringify({ v: 'chat', conv: 6, cur: 9, step: 'x', mem: [null, 5, { t: 7 }], perso: [null, 5, { id: 1 }], theme: 5, at: 'non', nid: 'abc', srv: { url: 'http://127.0.0.1:' + port, l: ['bob-essai', null] },
      people: [null, { id: 1, n: '', r: 'parent', sans: 1, model: 12345, niv: 'abc', fav: 'x', lent: 'y', allow: 7, conso: 'x', heures: [1] }],
      chats: [null, 'texte', { id: 'x' }, { id: 5, ms: null }, { id: 6, who: 1, a: 'code', t: 'Vieille discussion', ts: 'hier', ms: [null, { me: 1, t: 'Ancienne question' }, { t: 7 }, {}] }, { id: 7, who: 1, a: 'inconnu', t: 'Venue d’ailleurs', ms: [{ me: 1, t: 'Pas pour ici' }, { t: 'Non' }] }] })); };
  let { p, ctx, soucis } = await ouvrir({ avant: `(${abime})(${IA})` });
  await agis(p, 'open:6'); assert.match(await p.locator('#log').innerText(), /Ancienne question/, 'la discussion saine est gardée');
  await dire(p, 'Bonjour'); assert.match(await derniere(p).innerText(), /Réponse à : Bonjour/, 'on peut envoyer, et les tokens se comptent sans erreur');
  await agis(p, 'go:par'); assert.equal(await titre(p), 'Paramètres / Général', 'un prénom vide n’empêche pas d’ouvrir les paramètres'); await pause(600);
  // Les données reprises de l'ancien dossier contiennent les discussions de l'application d'à côté : une discussion qui n'est pas d'ici n'est ni montrée, ni touchée.
  assert.doesNotMatch(await p.locator('nav.side').innerText(), /Venue d’ailleurs/); assert.deepEqual((await gardes(p)).chats.find(c => c?.id === 7)?.a, 'inconnu');
  // Une entrée abîmée parmi les discussions gardées dans la base du navigateur : les autres restent.
  await p.goto(ICI + 'style.css');
  await p.evaluate(() => new Promise(ok => { const r = indexedDB.open('thanksbob', 1); r.onsuccess = () => { const t = r.result.transaction(['chats', 'images'], 'readwrite'); t.objectStore('chats').put(null, 2); t.objectStore('chats').put('texte', 3); t.objectStore('images').put('pas une image', 'i1'); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
  await p.goto(ICI); await p.waitForSelector('#app main'); await pause(400);
  await agis(p, 'open:6'); assert.match(await p.locator('#log').innerText(), /Ancienne question[\s\S]*Réponse à : Bonjour/);
  assert.deepEqual(soucis, []);
  await ctx.close();
  // Dernier recours : l'application tombe avant son premier écran (ici, un fichier qui lève une erreur).
  const casse = c => c.route('**/js/phrases.js', r => r.fulfill({ contentType: 'text/javascript', body: 'export const PHRASES_BOB = [], phrase = () => "", autre = () => 0; throw new Error("essai du dernier recours");' }));
  ({ p, ctx, soucis } = await ouvrir({ avant, routes: casse }));
  assert.equal(await titre(p), 'L’application n’a pas pu s’ouvrir'); assert.match(await p.locator('#app').innerText(), /Rien n’a été effacé/);
  assert.deepEqual(await p.locator('#app button').allInnerTexts(), ['Réessayer', 'Repartir de zéro']); assert.ok(soucis.some(x => /essai du dernier recours/.test(x)), 'l’erreur reste visible dans la console');
  await p.getByText('Repartir de zéro').click(); assert.equal(await titre(p), 'Repartir de zéro ?');
  const [copie] = await Promise.all([p.waitForEvent('download'), p.getByText('Télécharger une sauvegarde').click()]);
  const lu = JSON.parse(await (await import('node:fs/promises')).readFile(await copie.path(), 'utf8')); assert.match(copie.suggestedFilename(), /^workingbob-donnees-.*\.json$/); assert.match(lu.thanksbob1, /bob-essai/); assert.ok(!/thanksbob-cles|sk-/.test(JSON.stringify(lu)), 'la copie ne contient aucune clé');
  await p.getByText('Annuler').click(); assert.equal(await titre(p), 'L’application n’a pas pu s’ouvrir'); assert.equal(await p.evaluate(() => !!localStorage.getItem('thanksbob1')), true, 'rien n’est effacé sans le demander');
  await p.getByText('Repartir de zéro').click(); await Promise.all([p.waitForEvent('load'), p.getByText('Tout effacer et repartir').click()]);   // la page rechargée, pas celle qui part
  await p.waitForSelector('#app main');
  assert.equal(await p.evaluate(() => localStorage.getItem('thanksbob1')), null);
  await ctx.close();
  // Un fichier de l'application ne se charge pas : ce n'est pas une donnée abîmée, on ne propose pas d'effacer.
  ({ p, ctx } = await ouvrir({ avant, routes: c => c.route('**/js/phrases.js', r => r.abort()) }));
  assert.equal(await titre(p), 'L’application n’a pas pu s’ouvrir'); assert.match(await p.locator('#app').innerText(), /n’a pas pu être chargé/); assert.deepEqual(await p.locator('#app button').allInnerTexts(), ['Réessayer']);
  await ctx.close();
});

await etape('erreurs du serveur d’IA : chaque cas a son message, avec ce que le serveur en dit', async () => {
  let rep = {};
  const { p, ctx } = await ouvrir({ avant, routes: iaJouee(() => rep) }), json = { 'content-type': 'application/json' };
  const cas = async (r, attendu) => { rep = r; await dire(p, 'Bonjour'); assert.match(await derniere(p).innerText(), attendu); assert.equal(await derniere(p).evaluate(e => e.classList.contains('err')), true); assert.deepEqual(await reprise(p), ['refaire']); assert.ok(!(await boutonsFil(p)).includes('copy'), 'une erreur n’a pas les logos d’une réponse'); };
  await cas({ status: 500, headers: json, body: JSON.stringify({ error: { message: 'Le modèle est en panne' } }) }, /^Le serveur a répondu par une erreur \(500\) : Le modèle est en panne$/);
  await cas({ status: 404, headers: { 'content-type': 'text/plain' }, body: '<html>Not Found</html>' }, /^Le serveur a répondu par une erreur \(404\)\. Réessayez, ou choisissez une autre IA\.$/);
  await cas({ status: 400, headers: json, body: JSON.stringify({ error: 'modèle inconnu' }) }, /erreur \(400\) : modèle inconnu/);
  await cas({ status: 503, headers: json, body: '{}' }, /^Le serveur est surchargé\. Réessayez dans un instant\.$/);
  await cas({ status: 429, headers: json, body: '{}' }, /^Le serveur reçoit trop de demandes\. Réessayez dans un instant\.$/);
  await cas({ status: 429, headers: { ...json, 'retry-after': '3600' }, body: '{}' }, /^La limite est atteinte jusqu’à \d\d:\d\d\. Réessayez ensuite\.$/);
  await cas({ status: 401, headers: json, body: '{}' }, /Le serveur a refusé la clé/);
  await cas({ status: 200, headers: { 'content-type': 'text/html' }, body: '<html><body>Portail captif : connectez-vous</body></html>' }, /^Cette adresse ne répond pas comme un serveur d’IA\. Sur un Wi-Fi public/);
  await cas({ coupe: 1 }, /^Le serveur ne répond pas\. Vérifiez votre connexion/);
  // Un serveur qui répond d'un bloc, sans flux, est compris aussi.
  rep = { status: 200, headers: json, body: JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'Réponse d’un seul bloc.' }, finish_reason: 'stop' }] }) }; await dire(p, 'Bonjour'); assert.equal((await derniere(p).innerText()).trim(), 'Réponse d’un seul bloc.');
  await ctx.close();
});

await etape('une IA qui ne répond pas : après un silence, c’est dit et « Arrêter » est mis en avant, sans couper une réponse qui avance', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + ';window.thanksbobSilence = 1200' });   // le délai réel : 30 secondes, 1 à 2 minutes pour les IA qui réfléchissent longtemps
  await p.fill('#say', 'Dites panne-silence quelque chose'); await p.keyboard.press('Enter'); await p.waitForSelector('#vif', { state: 'attached' }); await pause(500);
  assert.equal(await p.locator('#long').count(), 0, 'rien n’est dit avant le délai');
  await p.waitForSelector('#long', { timeout: 5000 }); assert.match(await p.locator('#long').innerText(), /C’est long\. Vous pouvez attendre encore, ou arrêter et réessayer\./);
  assert.equal(await p.locator('[data-a="stop"].insiste').count(), 1); assert.equal(await p.locator('#vif').count(), 1, 'la réponse n’est pas coupée d’office');
  await toucher(p, 'stop'); await p.waitForSelector('#vif', { state: 'detached' }); assert.match(await p.locator('#log').innerText(), /Réponse arrêtée\./); assert.equal(await p.locator('#long').count(), 0);
  // Une réponse lente mais qui avance : jamais d'alerte.
  let vu = 0; await p.fill('#say', 'Racontez panne-longue une histoire'); await p.keyboard.press('Enter');
  for (let i = 0; i < 40 && (i < 3 || await p.locator('#vif').count()); i++) { vu += await p.locator('#long').count(); await pause(150); }
  assert.equal(vu, 0); assert.equal((await derniere(p).innerText()).trim(), 'Réponse à : Racontez panne-longue une histoire');
  assert.deepEqual(soucis, []);
  await ctx.close();
});

await etape('un message écrit mais pas envoyé revient après un rechargement, dans sa discussion', async () => {
  const { p, ctx } = await ouvrir({ avant });
  await p.fill('#say', 'Écrit à l’accueil, pas envoyé'); await pause(700);
  await p.reload(); await p.waitForSelector('#app main'); assert.equal(await p.inputValue('#say'), 'Écrit à l’accueil, pas envoyé');
  await p.fill('#say', ''); await dire(p, 'Bonjour');
  await p.fill('#say', 'Une suite pas encore envoyée'); await pause(700);
  await p.reload(); await p.waitForSelector('#app main'); assert.match(await p.locator('#log').innerText(), /Réponse à : Bonjour/); assert.equal(await p.inputValue('#say'), 'Une suite pas encore envoyée');
  await p.locator('#say').focus(); await p.keyboard.press('Enter'); await p.waitForSelector('#vif', { state: 'detached', timeout: 20000 }); await pause(700);
  await p.reload(); await p.waitForSelector('#app main'); assert.equal(await p.inputValue('#say'), '', 'une fois envoyé, il ne revient plus'); assert.match(await p.locator('#log').innerText(), /Réponse à : Une suite pas encore envoyée/);
  await ctx.close();
});

// ---------- Images et documents joints ----------
/** Faux fournisseurs qui gardent tout ce qu'ils reçoivent. `regle(hote, corps)` rend une réponse d'erreur. */
const guetteurs = (vus, regle = () => null) => async ctx => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, sse = l => l.map(e => (e.type ? `event: ${e.type}\n` : '') + 'data: ' + JSON.stringify(e) + '\n\n').join('');
  for (const h of ['api.anthropic.com', 'api.openai.com', 'generativelanguage.googleapis.com', 'api.mistral.ai', 'api.x.ai', 'api.deepseek.com', 'api.groq.com', 'openrouter.ai', 'moi.exemple']) await ctx.route(`https://${h}/**`, async r => {
    const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors }); const b = q.postDataJSON(), x = regle(h, b); vus.push({ h, b }); await pause(60);
    if (x) return r.fulfill({ status: x.status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ error: { message: x.dit } }) });
    r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: h === 'api.anthropic.com'
      ? sse([{ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, usage: { input_tokens: 9, output_tokens: 1 } } }, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Je vois.' } }, { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 3 } }, { type: 'message_stop' }])
      : h === 'api.openai.com' ? sse([{ type: 'response.output_text.delta', delta: 'Je vois.' }, { type: 'response.completed', response: { status: 'completed', model: b.model, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Je vois.' }] }], usage: { input_tokens: 9, output_tokens: 3 } } }])
      : sse([{ choices: [{ delta: { content: 'Je vois.' } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 9, completion_tokens: 3, total_tokens: 12 } }]) + 'data: [DONE]\n\n' });
  });
};
/** Les images de chaque message de la personne : [[type, base64]…] par message. La forme de chaque fournisseur est vérifiée ici. */
const recues = ({ h, b }) => (b.messages || b.input).filter(m => m.role === 'user').map(m => (Array.isArray(m.content) ? m.content : []).filter(x => !/text$/.test(x.type)).map(x => {
  if (h === 'api.anthropic.com') { assert.equal(x.type, 'image'); assert.equal(x.source.type, 'base64'); return [x.source.media_type, x.source.data]; }
  const u = h === 'api.openai.com' ? (assert.equal(x.type, 'input_image'), x.image_url) : (assert.equal(x.type, 'image_url'), x.image_url.url), m = /^data:([^;]+);base64,(.+)$/.exec(u); assert.ok(m, 'une adresse data: ' + String(u).slice(0, 40)); return [m[1], m[2]];
}));
const ecritDe = m => typeof m.content === 'string' ? m.content : m.content.find(x => /text$/.test(x.type)).text;
/** Largeur et hauteur d'une image reçue, lue par un vrai navigateur, avec la couleur d'un point (x, y entre 0 et 1). */
const decoder = (p, [type, b64], x = .5, y = .5) => p.evaluate(async ([type, b64, x, y]) => { const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type })), c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); return [i.width, i.height, ...g.getImageData(x * i.width | 0, y * i.height | 0, 1, 1).data].slice(0, 5); }, [type, b64, x, y]);
/** Une image faite dans la page : une couleur, et du texte lisible si `t`. */
const peinte = async (p, { l = 600, h = 400, c = 'red', t = '', type = 'image/png' } = {}) => Buffer.from(await p.evaluate(async ([l, h, c, t, type]) => { const o = new OffscreenCanvas(l, h), g = o.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, l, h); if (t) { g.fillStyle = '#fff'; g.fillRect(0, 0, l, h * .7); g.fillStyle = '#000'; g.font = '30px sans-serif'; t.split('\n').forEach((x, i) => g.fillText(x, 20, 50 + i * 45)); } const b = new Uint8Array(await (await o.convertToBlob({ type })).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 9999) s += String.fromCharCode(...b.subarray(i, i + 9999)); return btoa(s); }, [l, h, c, t, type]), 'base64');
/** Joint des fichiers [[nom, octets, type]] en les déposant sur la page, ou en les collant. */
const joindre = async (p, l, voie = 'drop', plus = {}) => { await p.evaluate(([l, voie, plus]) => { const d = new DataTransfer(); for (const [n, b, t] of l) d.items.add(new File([Uint8Array.from(atob(b), c => c.charCodeAt(0))], n, { type: t || '' })); for (const [k, v] of Object.entries(plus)) d.setData(k, v); dispatchEvent(voie === 'paste' ? new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }) : new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })); }, [l.map(([n, b, t]) => [n, b.toString('base64'), t]), voie, plus]); };
const jointe = p => p.waitForSelector('.piece', { timeout: 20000 });
const IAS = { openai: ['gpt-6.2-sol', 'GPT-6.2 Sol'], anthropic: ['claude-opus-5-6', 'Claude Opus 5.6'], google: ['google~gemini-4-neon', 'Gemini 4 Neon'], mistral: ['mistral~mistral-5-flash', 'Mistral 5 Flash'], xai: ['xai~grok-4.7', 'Grok 4.7'], groq: ['groq~meta-llama/llama-4-scout-17b-16e-instruct', 'Llama 4 Scout'], openrouter: ['openrouter~qwen/qwen3-vl-235b', 'Qwen3 VL'], deepseek: ['deepseek~deepseek-v4-pro', 'DeepSeek V4 Pro'] };
const cle = (...f) => Object.fromEntries(f.map(f => [f, [{ id: IAS[f][0], n: IAS[f][1], c: 200000 }]])), idDe = f => 'p-' + encodeURIComponent(IAS[f][0]);
const PAROLES = 'Le bouton Enregistrer ne marche pas\nErreur 404 sur la page des tarifs\nTotal de la facture : 128 euros';

await etape('images : une capture en .png, avec du texte dessus, arrive entière chez chaque IA qui voit, dans la forme qu’elle attend', async () => {
  for (const f of ['openai', 'anthropic', 'google', 'mistral', 'xai', 'groq', 'openrouter', 'serveur']) {
    const vus = [], q = f, sien = q === 'serveur'; const { p, ctx, soucis } = await ouvrir({ avant: sien ? avant.replace(/http:\/\/127\.0\.0\.1:' \+ port/, "https://moi.exemple'") : avecCles(cle(q), { model: idDe(q) }), routes: guetteurs(vus) });

    const png = await peinte(p, { l: 900, h: 600, c: 'red', t: PAROLES }); await joindre(p, [['capture.png', png, 'image/png']]); await jointe(p); await dire(p, 'Que vois-tu ?');
    assert.equal(vus.length, 1, f); const [im] = recues(vus[0]).at(-1); assert.ok(im, f + ' : l’image est partie, pas seulement son texte'); assert.equal(im[0], 'image/jpeg', f);
    const [l, h, r, v] = await decoder(p, im, .5, .9); assert.deepEqual([l, h], [900, 600], f); assert.ok(r > 240 && v < 20, f + ' : les bonnes couleurs ' + r + ' ' + v);
    // La question suivante parle encore de l'image : elle repart, avec son premier message.
    await dire(p, 'Et en bas à gauche ?'); const s = recues(vus[1]); assert.deepEqual(s.map(x => x.length), [1, 0], f + ' : l’image d’avant est encore là'); assert.equal(s[0][0][1], im[1]);
    assert.deepEqual(soucis, [], f); await ctx.close();
  }
});

await etape('images : plusieurs à la fois, envoyées pendant la lecture, collées l’une après l’autre, dans une discussion passée d’une IA à l’autre', async () => {
  const vus = [], { p, ctx, soucis } = await ouvrir({ avant: avecCles(cle('openai', 'anthropic', 'deepseek'), { model: idDe('anthropic') }), routes: guetteurs(vus) });
  const im = async c => ['i-' + c + '.png', await peinte(p, { c }), 'image/png'];
  await joindre(p, [await im('red'), await im('blue')]); await jointe(p); assert.equal(await p.locator('.piece b').innerText(), '2 fichiers');
  await dire(p, 'Compare'); assert.deepEqual(recues(vus[0]).map(x => x.length), [2]); assert.ok((await decoder(p, recues(vus[0])[0][1]))[4] > 200, 'dans l’ordre'); assert.equal(await p.locator('img.ph').count(), 2);
  // Deux captures collées à la suite : la seconde s'ajoute à la première. Un message vide suffit.
  await joindre(p, [await im('lime')], 'paste'); await jointe(p); await joindre(p, [await im('yellow')], 'paste'); await p.waitForFunction(() => /2 fichiers/.test(document.querySelector('.piece')?.innerText || ''));
  await dire(p, ''); assert.deepEqual(recues(vus[1]).map(x => x.length), [2, 2]);
  // La discussion passe à ChatGPT : les images déjà envoyées suivent toutes.
  await agis(p, 'ciok:' + idDe('openai')); await joindre(p, [await im('black'), await im('white'), await im('gray')], 'drop'); await jointe(p); await dire(p, 'Et celles-ci ?');
  assert.equal(vus[2].h, 'api.openai.com'); assert.deepEqual(recues(vus[2]).map(x => x.length), [2, 2, 3]);
  // Envoyé pendant la lecture d'un grand fichier : le message attend l'image.
  const grande = await peinte(p, { l: 5000, h: 4000, c: 'green' }); await joindre(p, [['grande.png', grande, 'image/png']]); await p.fill('#say', 'Envoyé tout de suite'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => /Envoyé tout de suite/.test(document.querySelector('#log')?.innerText || ''), null, { timeout: 20000 }); await p.waitForSelector('#vif', { state: 'detached' }); await pause(300);
  const g = recues(vus[3]).at(-1); assert.equal(g.length, 1, 'le message est parti avec son image'); assert.deepEqual((await decoder(p, g[0])).slice(0, 2), [1568, 1254]);
  // Des cellules copiées d'un tableur arrivent avec leur dessin : c'est le texte qui se colle.
  await joindre(p, [['image.png', await peinte(p), 'image/png']], 'paste', { 'text/plain': 'a\tb', 'text/html': '<table><tr><td>a</td><td>b</td></tr></table>' }); await pause(400); assert.equal(await p.locator('.piece').count(), 0);
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('images : une IA qui ne lit que du texte n’en reçoit jamais ; une autre est proposée d’un bouton, ou prise en mode Auto', async () => {
  let vus = [], { p, ctx, soucis } = await ouvrir({ avant: avecCles(cle('deepseek', 'openai'), { model: idDe('deepseek') }), routes: guetteurs(vus) });
  const png = ['photo.png', await peinte(p, { t: PAROLES, l: 900, h: 600 }), 'image/png'];
  await joindre(p, [png]); await jointe(p); await p.fill('#say', 'Que vois-tu ?'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlg[open]');
  assert.match(await p.locator('#dlg').innerText(), /DeepSeek V4 Pro ne lit que du texte\. GPT-6\.2 Sol lit aussi les images\./); assert.equal(vus.length, 0, 'rien n’est parti');
  await p.locator('#dlg [data-a^="voiravec:"]').click(); await p.waitForFunction(() => /Je vois/.test(document.querySelector('#log')?.innerText || '')); await pause(300);
  assert.equal(vus[0].h, 'api.openai.com'); assert.equal(recues(vus[0])[0].length, 1); assert.equal(ecritDe(vus[0].b.input[0]), 'Que vois-tu ?', 'le message est gardé');
  // De retour chez DeepSeek, l'image d'avant ne part pas, et l'IA le sait.
  await agis(p, 'ciok:' + idDe('deepseek')); await dire(p, 'Et la suite ?'); assert.equal(vus[1].h, 'api.deepseek.com'); assert.doesNotMatch(JSON.stringify(vus[1].b), /image_url|base64/); assert.match(ecritDe(vus[1].b.messages[1]), /non transmises : 1\. Cette IA ne lit que du texte/);
  // Seulement le texte de l'image, lu ici.
  await joindre(p, [png]); await jointe(p); await p.fill('#say', 'Et ici ?'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlg[open]'); await toucher(p, 'voirtexte');
  await p.waitForFunction(() => document.querySelectorAll('.ai').length === 3 && !document.querySelector('#vif'), null, { timeout: 30000 }); assert.match(ecritDe(vus[2].b.messages.at(-1)), /Erreur 404 sur la page des tarifs/); assert.doesNotMatch(JSON.stringify(vus[2].b), /image_url/);
  assert.deepEqual(soucis, []); await ctx.close();
  // Mode Auto : l'IA qui voit est prise, pour la question suivante aussi.
  vus = []; ({ p, ctx } = await ouvrir({ avant: avecCles(cle('deepseek', 'openai')), routes: guetteurs(vus) }));
  await dire(p, 'Bonjour'); assert.equal(vus[0].h, 'api.deepseek.com'); await joindre(p, [png]); await jointe(p); await dire(p, 'Que vois-tu ?'); await dire(p, 'Et en bas ?');
  assert.deepEqual(vus.slice(1).map(v => v.h), ['api.openai.com', 'api.openai.com']); assert.deepEqual(vus.slice(1).map(v => recues(v).map(x => x.length)), [[0, 1], [0, 1, 0]]); await ctx.close();
});

await etape('images : trente par message, trente en tout dans la discussion, et la suite est dite', async () => {
  const vus = [], { p, ctx } = await ouvrir({ avant: avecCles(cle('openai', 'groq'), { model: idDe('openai') }), routes: guetteurs(vus) }), r = await peinte(p);
  await joindre(p, Array.from({ length: 31 }, (_, i) => [i + '.png', r, 'image/png'])); await jointe(p); await pause(200); assert.match(await p.locator('#toast').innerText(), /^30 fichiers au plus/); await dire(p, 'Compare'); assert.equal(recues(vus[0]).at(-1).length, 30);
  await joindre(p, [['de-plus.png', r, 'image/png']]); await jointe(p); await dire(p, 'Et elle ?'); assert.deepEqual(recues(vus[1]).map(x => x.length), [29, 1]); assert.match(ecritDe(vus[1].b.input.filter(m => m.role === 'user')[0]), /non renvoyées : 1\. Seules les plus récentes repartent/); await ctx.close();
});

await etape('images : une IA inconnue qui refuse l’image rend le message et l’image, et ce refus est retenu', async () => {
  const vus = [], { p, ctx } = await ouvrir({ avant: avecCles({ ...cle('openai'), groq: [{ id: 'groq~nouvelle-ia', n: 'Nouvelle IA', c: 128000 }] }, { model: 'p-groq~nouvelle-ia' }), routes: guetteurs(vus, (h, b) => h === 'api.groq.com' && /image_url/.test(JSON.stringify(b)) ? { status: 400, dit: 'messages[1].content must be a string: this model does not support image input' } : null) });
  await joindre(p, [['photo.png', await peinte(p), 'image/png']]); await jointe(p); await p.fill('#say', 'Que vois-tu ?'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlg[open]', { timeout: 10000 });
  assert.match(await p.locator('#dlg').innerText(), /Nouvelle IA ne lit que du texte\. GPT-6\.2 Sol lit aussi les images/); assert.equal(await p.locator('.ai').count(), 0, 'aucune réponse en erreur'); assert.equal(await p.locator('.piece').count(), 1);
  await p.locator('#dlg [data-a^="voiravec:"]').click(); await p.waitForFunction(() => /Je vois/.test(document.querySelector('#log')?.innerText || '')); assert.deepEqual(vus.map(v => v.h), ['api.groq.com', 'api.openai.com']); assert.equal(recues(vus[1]).at(-1).length, 1);
  await agis(p, 'ciok:p-groq~nouvelle-ia'); await dire(p, 'Merci'); assert.equal(vus.length, 3); assert.doesNotMatch(JSON.stringify(vus[2].b), /image_url/); await ctx.close();
  // Plus d'images que ce fournisseur n'en accepte : rien ne part, le message et les images restent.
  const v2 = [], { p: q, ctx: c2 } = await ouvrir({ avant: avecCles(cle('groq'), { model: idDe('groq') }), routes: guetteurs(v2) }), r = await peinte(q);
  await joindre(q, [1, 2, 3, 4, 5, 6].map(i => [i + '.png', r, 'image/png'])); await jointe(q); await q.fill('#say', 'Compare'); await q.keyboard.press('Enter'); await pause(500); assert.match(await q.locator('#toast').innerText(), /Llama 4 Scout accepte 5 images au plus par message/); assert.equal(v2.length, 0); assert.equal(await q.locator('.piece').count(), 1); assert.equal(await q.locator('#say').inputValue(), 'Compare'); await c2.close();
});

await etape('images : une IA de l’appareil reçoit une petite image, une seule, et le texte lu ici quand il y en a', async () => {
  // Le moteur est remplacé par un faux, qui garde ce qu'il reçoit : aucun modèle n'est téléchargé.
  const faux = `export class LoggerWithoutDebug {} export class Wllama { setCompat() {} exit() { return Promise.resolve(); } cacheManager = { getMetadata: async () => ({ originalSize: 5 }), getNameFromURL: async u => u, getSize: async () => 5, download: async () => {}, delete: async () => {} };
    async loadModelFromUrl(s) { (window.recu ||= []).push({ vue: !!s.mmprojUrl }); } async createChatCompletion({ messages }) { window.recu.push(messages); return (async function* () { yield { choices: [{ delta: { content: 'Je vois.' } }] }; })(); } }`;
  const { p, ctx, soucis } = await ouvrir({ avant: avecCles({}, { model: 'm3' }), routes: ctx => ctx.route(u => new URL(u).pathname.endsWith('/moteur/wllama.js'), r => r.fulfill({ contentType: 'text/javascript', body: faux })) });
  await joindre(p, [['a.png', await peinte(p, { l: 900, h: 600 }), 'image/png'], ['b.png', await peinte(p, { c: 'blue' }), 'image/png']]); await jointe(p); await dire(p, 'Que vois-tu ?');
  const vu = () => p.evaluate(async () => { const l = window.recu.filter(Array.isArray).at(-1); return Promise.all(l.map(async m => typeof m.content === 'string' ? m.content : await Promise.all(m.content.map(async x => x.type === 'image' ? await createImageBitmap(new Blob([x.data])).then(i => [i.width, i.height]) : x.text)))); });
  assert.equal(await p.evaluate(() => window.recu[0].vue), true, 'ouverte avec de quoi voir'); assert.deepEqual((await vu()).at(-1), [[320, 213], 'Que vois-tu ?']); assert.match(await p.locator('#toast').innerText(), /ne lit qu’une image à la fois/);
  await dire(p, 'Et en bas ?'); const s = await vu(); assert.deepEqual(s.at(-3)[0], [320, 213], 'la question suivante la voit encore'); assert.equal(s.at(-1), 'Et en bas ?');
  await joindre(p, [['capture.png', await peinte(p, { l: 900, h: 600, t: PAROLES }), 'image/png']]); await jointe(p); await dire(p, 'Lis'); const t = (await vu()).at(-1); assert.equal(typeof t, 'string'); assert.match(t, /Erreur 404 sur la page des tarifs/, 'le texte de la capture est lu ici');
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('documents : le contenu compte, pas le nom ; un fichier vide, abîmé ou protégé le dit ; les pages scannées partent en images', async () => {
  const vus = [], { p, ctx } = await ouvrir({ avant: avecCles(cle('openai'), { model: idDe('openai') }), routes: guetteurs(vus) }), lire = n => readFile(new URL('fichiers/' + n, import.meta.url));
  const refuse = async (n, o, motif, t) => { await joindre(p, [[n, o, t]]); await p.waitForFunction(() => { const t = document.querySelector('#toast'); return t && !t.hidden && !/^Lecture/.test(t.innerText); }); assert.match(await p.locator('#toast').innerText(), motif); assert.equal(await p.locator('.piece').count(), 0, n); await pause(100); };
  const png = await peinte(p);
  await refuse('vide.png', Buffer.alloc(0), /^vide\.png est vide/); await refuse('abime.png', png.subarray(0, 60), /abîmé ou incomplet/, 'image/png'); await refuse('texte.png', Buffer.from('pas une image'), /abîmé ou incomplet/);
  await refuse('abime.pdf', Buffer.from('%PDF-1.4\nrien'), /abîmé ou incomplet/); await refuse('protege.pdf', await lire('protege.pdf'), /protégé par un mot de passe/); await refuse('photo.tif', Buffer.from('II*\0rienrienrien'), /TIFF/);
  const envoie = async (n, o, t) => { await joindre(p, [[n, o, t]]); await jointe(p); await dire(p, 'Lis'); return recues(vus.at(-1)).at(-1); };
  assert.equal((await envoie('sans-extension', png)).length, 1, 'un PNG sans extension ni type'); assert.equal((await envoie('photo.PNG', await peinte(p, { type: 'image/jpeg' }), 'application/octet-stream')).length, 1, 'un JPEG nommé .PNG');
  const [h] = await envoie('IMG_0001.HEIC', await lire('iphone.heic')); assert.deepEqual((await decoder(p, h)).slice(0, 2), [96, 64], 'une photo d’iPhone');
  const [mini] = await envoie('point.png', await peinte(p, { l: 1, h: 1 }), 'image/png'); assert.deepEqual((await decoder(p, mini)).slice(0, 2), [32, 32], 'une image minuscule est agrandie : plusieurs IA la refuseraient');
  await joindre(p, [['scan.pdf', await lire('scan.pdf'), 'application/pdf']]); await jointe(p); await dire(p, 'Lis'); assert.equal(recues(vus.at(-1)).at(-1).length, 12, 'toutes les pages scannées');
  await joindre(p, [['long.txt', Buffer.from('Une ligne assez longue.\n'.repeat(4000))], ['court.md', Buffer.from('# La fin')]]); await jointe(p); await dire(p, 'Lis'); const t = ecritDe(vus.at(-1).b.input.at(-1)); assert.match(t, /Seul le début est joint : \d+ caractères sur 95999/); assert.match(t, /# La fin$/, 'le petit fichier n’est pas mangé par le grand');
  await ctx.close();
});

// ---------- La dictée de l'appareil ----------
// Un faux micro (du son fabriqué : une voix imitée, un souffle, ou les deux) et une fausse écoute, qui « entend » ce que l'essai lui dit,
// même dans un bruit : comme le vrai moteur, qui invente une phrase quand personne ne parle. `scene` règle le tout depuis l'essai.
const fauxMicro = () => {
  if (origin === 'null') return;
  const o = JSON.parse(localStorage.getItem('thanksbob1') || 'null'); if (o && !sessionStorage.getItem('dic')) { sessionStorage.setItem('dic', 1); o.dic = 'ici'; localStorage.setItem('thanksbob1', JSON.stringify(o)); }
  const sc = globalThis.scene = { son: 'voix', dit: 'Bonjour Bob.', doute: false, panne: '', installe: false, recu: 0, delai: 150, micro: '', flux: [], demandes: [], ouverts: 0 };
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} });
  navigator.mediaDevices.getUserMedia = async () => {
    sc.ouverts++; if (sc.micro) throw Object.assign(new Error(sc.micro), { name: sc.micro });
    const c = new AudioContext({ sampleRate: 16000 }), n = 16000 * 4, b = c.createBuffer(1, n, 16000), d = b.getChannelData(0); let g = 7, r = 0;
    for (let i = 0; i < n; i++) { const t = i / 16000, syl = t % .25, env = syl < .18 ? Math.sin(Math.PI * syl / .18) ** 2 : 0; g = (g * 1664525 + 1013904223) >>> 0; r = .96 * r + (g / 2 ** 32 * 2 - 1) * .1; d[i] = (sc.son !== 'bruit' && t > .4 && t < 2.6 ? .25 * env * (Math.sin(880 * t) + .5 * Math.sin(1760 * t)) : 0) + (sc.son === 'bruit' ? r * .15 : sc.son === 'longue' ? r * .04 : 0); }
    // La voix se tait après 2,6 s, et recommence toutes les quatre secondes si `sc.son` est « longue ».
    const s = c.createBufferSource(), dest = c.createMediaStreamDestination(); s.buffer = b; s.loop = sc.son !== 'voix'; s.connect(dest); s.start(); sc.flux.push(dest.stream); return dest.stream;
  };
  const W = globalThis.Worker;
  globalThis.Worker = class extends W {
    constructor(u, x) {
      if (!String(u).includes('ecoute.js')) return super(u, x);
      super(URL.createObjectURL(new Blob([''], { type: 'text/javascript' })));
      this.postMessage = m => { sc.demandes.push(m.son ? Math.round(m.son.length / 1600) / 10 : 'prêt'); const dire = d => setTimeout(() => this.onmessage?.({ data: d }), 0);
        if (!sc.installe) { dire({ prepare: 1 }); if (sc.recu) dire({ recu: sc.recu }); }
        setTimeout(() => { if (sc.panne) return dire({ erreur: 'essai', cause: sc.panne }); sc.installe = true; if (m.son) dire({ part: 1 }); dire(m.son ? { texte: sc.dit, doute: sc.doute, langue: 'fr' } : { texte: '', pret: 1 }); }, sc.delai); };
    }
  };
};
const micro = `;(${fauxMicro})()`, installee = `;if (origin !== 'null') localStorage.setItem('thanksbob-voix-base', 1)`;
const vifs = p => p.evaluate(() => scene.flux.flatMap(f => f.getTracks().map(t => t.readyState)).filter(x => x === 'live').length);
const bulle = p => p.evaluate(() => { const t = document.querySelector('#toast'); return t.hidden ? '' : t.textContent; });
const jusqua = (p, re, ms = 15000) => p.waitForFunction(r => { const t = document.querySelector('#toast'); return !t.hidden && new RegExp(r).test(t.textContent); }, re.source, { timeout: ms });

await etape('dictée : un bruit sans voix n’envoie rien, une phrase part, deux appuis n’ouvrent qu’un micro', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + micro + installee }), n = faux.vus.demandes.length, mic = p.locator('[data-a^="mic:"]').first();
  // Le souffle d'une pièce, sans personne qui parle : la fausse écoute inventerait une phrase, comme la vraie.
  await p.evaluate(() => { scene.son = 'bruit'; scene.dit = 'Je vous invite à vous faire une autre vidéo.'; });
  await mic.dispatchEvent('click'); await mic.dispatchEvent('click'); await p.waitForSelector('#dlg[open] #ouï'); await pause(2500);
  assert.equal(await p.evaluate(() => scene.ouverts), 1, 'un seul micro, même en appuyant deux fois'); assert.equal(await vifs(p), 1);
  assert.match(await p.locator('#dur').innerText(), /^0:0[1-3]$/, 'le temps passe à l’écran'); assert.notEqual(await p.locator('#dlg .niv i').evaluate(e => e.style.width), '0%', 'le niveau du micro se voit');
  await toucher(p, 'dit:code'); await jusqua(p, /rien entendu/); assert.equal(faux.vus.demandes.length, n, 'rien n’est parti à l’IA'); assert.equal(await vifs(p), 0, 'le micro est rendu');
  assert.deepEqual(await p.evaluate(() => scene.demandes.filter(x => x !== 'prêt')), [], 'un bruit n’est même pas donné à l’écoute');
  // Une vraie phrase : elle s'écrit pendant qu'on écoute encore, et part à « Terminé ».
  await p.evaluate(() => { scene.son = 'voix'; scene.dit = 'Écris un poème court.'; });
  await toucher(p, 'mic:code'); await p.waitForFunction(() => document.querySelector('#ouï')?.textContent === 'Écris un poème court.', null, { timeout: 12000 });
  await toucher(p, 'dit:code'); await p.waitForSelector('.me', { timeout: 8000 }).catch(async () => { throw new Error('rien n’est parti : ' + await bulle(p) + ' / ' + await p.inputValue('#say').catch(() => '?') + ' / ' + soucis.join()); }); assert.equal(await p.locator('.me').first().innerText(), 'Écris un poème court.'); assert.equal(await vifs(p), 0);
  assert.equal(await p.evaluate(() => scene.demandes.filter(x => x !== 'prêt').length), 1, 'écrit une seule fois, pendant qu’on parlait');
  await p.waitForSelector('#vif', { state: 'detached', timeout: 20000 });
  // Annuler, ou Échap : le micro est rendu, et le bouton marche encore.
  for (const sortie of ['muet', 'Escape']) { await toucher(p, 'mic:code'); await p.waitForSelector('#dlg[open] #ouï'); await pause(400); assert.equal(await vifs(p), 1); sortie === 'muet' ? await toucher(p, 'muet') : await p.keyboard.press('Escape'); await pause(300); assert.equal(await vifs(p), 0, sortie); }
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('dictée : un texte douteux, ou long, attend dans la zone d’écriture au lieu de partir', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + micro + installee }), n = faux.vus.demandes.length;
  await p.evaluate(() => { scene.doute = true; scene.dit = 'Peut-être autre chose.'; });
  await toucher(p, 'mic:code'); await pause(3800); await toucher(p, 'dit:code'); await jusqua(p, /Relisez avant d’envoyer/);
  assert.equal(await p.inputValue('#say'), 'Peut-être autre chose.'); assert.equal(faux.vus.demandes.length, n, 'rien n’est parti');
  // Plus de vingt secondes : même sûr, le texte se relit. Le souffle continue, la voix revient toutes les quatre secondes.
  await p.fill('#say', ''); await p.evaluate(() => { scene.doute = false; scene.son = 'longue'; scene.dit = 'Une phrase.'; });
  await toucher(p, 'mic:code'); await pause(21500); assert.match(await p.locator('#ouï').innerText(), /Une phrase\./, 'le texte s’écrit pendant qu’on parle');
  await toucher(p, 'dit:code'); await jusqua(p, /Relisez avant d’envoyer/); assert.match(await p.inputValue('#say'), /^Une phrase\.( Une phrase\.)+$/); assert.equal(faux.vus.demandes.length, n);
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('dictée : elle s’installe avant d’écouter, dit pourquoi elle échoue, et garde l’enregistrement', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + micro }), n = faux.vus.demandes.length;
  // Première fois, sans connexion : la raison est dite, et le micro ne s'est pas ouvert pour rien.
  await p.evaluate(() => { scene.panne = 'reseau'; });
  await toucher(p, 'mic:code'); assert.match(await p.locator('#dlg').innerText(), /77 Mo/); await toucher(p, 'accorder'); await jusqua(p, /Pas de connexion Internet/);
  assert.equal(await p.evaluate(() => scene.ouverts), 0, 'on ne fait pas parler pour rien');
  for (const [c, re] of [['occupe', /occupé\. Réessayez dans une minute/], ['empreinte', /n’a pas pu être vérifié/], ['abime', /abîmée/]]) { await p.evaluate(c => { scene.panne = c; }, c); await toucher(p, 'mic:code'); await toucher(p, 'accorder'); await jusqua(p, re); }
  // Les octets arrivent d'Internet : l'installation s'annonce, puis l'écoute s'ouvre toute seule.
  await p.evaluate(() => { scene.panne = ''; scene.recu = 40e6; scene.delai = 900; }); const vus = [];
  await toucher(p, 'mic:code'); await toucher(p, 'accorder'); for (let i = 0; i < 30 && !await p.locator('#dlg[open] #ouï').count(); i++) { vus.push(await bulle(p)); await pause(100); }
  assert.ok(vus.some(t => /Installation du complément : 40 Mo sur 77 Mo/.test(t)), vus.join('|')); await p.waitForSelector('#dlg[open] #ouï'); await toucher(p, 'muet');
  // Déjà installée, la page rouverte : plus un mot d'installation, puisque rien ne se télécharge.
  await p.reload(); await p.waitForSelector('#app main'); await p.evaluate(() => { scene.delai = 700; scene.dit = 'Bonjour Bob.'; }); vus.length = 0;
  await toucher(p, 'mic:code'); for (let i = 0; i < 12; i++) { vus.push(await bulle(p)); await pause(100); }
  assert.ok(!vus.some(t => /Installation/.test(t)), vus.join('|'));
  // Une panne pendant qu'on dicte : l'enregistrement est gardé, « Réessayer » l'écrit sans reparler.
  await p.evaluate(() => { scene.panne = 'occupe'; }); await pause(3200); await toucher(p, 'dit:code'); await jusqua(p, /occupé.*Votre enregistrement est gardé/); assert.equal(faux.vus.demandes.length, n);
  const ouverts = await p.evaluate(() => { scene.panne = ''; return scene.ouverts; });
  await p.locator('#toast button').click(); await p.waitForSelector('.me'); assert.equal(await p.locator('.me').first().innerText(), 'Bonjour Bob.'); assert.equal(await p.evaluate(() => scene.ouverts), ouverts, 'sans rouvrir le micro');
  assert.deepEqual(soucis.filter(x => !/essai/.test(x)), []); await ctx.close();
});

await etape('dictée : pas de micro, micro refusé ou pris, chacun a son message ; l’exemple de voix dit quand il ne peut pas parler', async () => {
  const { p, ctx, soucis } = await ouvrir({ avant: avant + micro + installee });
  for (const [nom, re] of [['NotFoundError', /Aucun micro n’est branché/], ['NotAllowedError', /Autorisez le micro pour dicter/], ['NotReadableError', /utilisé par une autre application/]]) {
    await p.evaluate(n => { scene.micro = n; }, nom); await toucher(p, 'mic:code'); await jusqua(p, re); assert.equal(await p.locator('#dlg[open]').count(), 0, 'la fenêtre se referme');
  }
  // Paramètres, « Écouter un exemple », dans un navigateur sans voix : le même message que sous une réponse.
  await p.evaluate(() => { Object.defineProperty(globalThis, 'speechSynthesis', { configurable: true, value: { getVoices: () => [], cancel() {}, speak() {} } }); });
  await toucher(p, 'go:par'); await toucher(p, 'rg:voix'); await toucher(p, 'essai'); await jusqua(p, /La lecture à voix haute n’est pas disponible ici/);
  // La langue de la dictée et sa précision se règlent ici, tailles comprises.
  assert.deepEqual(await p.locator('[data-a^="rgdl:"]').allInnerTexts(), ['Automatique', 'Français', 'English', 'Español', 'Deutsch', '日本語', '한국어']);
  assert.deepEqual(await p.locator('[data-a^="rgdm:"]').allInnerTexts(), ['Éclair · 41 Mo', 'Rapide · 77 Mo', 'Précise · 249 Mo']); assert.equal(await p.locator('[data-a="rgdm:base"]').getAttribute('aria-pressed'), 'true', '« Rapide » d’abord');
  await toucher(p, 'rgdl:en'); assert.equal(await p.locator('[data-a="rgdl:en"]').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(soucis, []); await ctx.close();
});

await etape('dictée du navigateur : quand elle ne marche pas, celle de l’appareil se propose d’un bouton et le choix est retenu', async () => {
  const faussePanne = () => { if (origin === 'null') return; globalThis.panneReco = 'network'; const R = class { start() { setTimeout(() => globalThis.panneReco && this.onerror?.({ error: globalThis.panneReco }), 50); } stop() {} abort() {} }; globalThis.SpeechRecognition = globalThis.webkitSpeechRecognition = R; };
  const { p, ctx, soucis } = await ouvrir({ avant: avant + micro + installee + `;(${faussePanne})();if (origin !== 'null') { const o = JSON.parse(localStorage.getItem('thanksbob1')); delete o.dic; localStorage.setItem('thanksbob1', JSON.stringify(o)); }` });
  await toucher(p, 'mic:code'); await jusqua(p, /La dictée du navigateur ne marche pas ici/); assert.equal(await p.locator('#toast button').innerText(), 'Dicter sur cet appareil');
  await p.locator('#toast button').click(); await p.waitForSelector('#dlg[open] .niv'); assert.match(await p.locator('#dlg').innerText(), /Votre voix reste sur cet appareil/); await toucher(p, 'muet');
  await toucher(p, 'go:par'); await toucher(p, 'rg:voix'); assert.equal(await p.locator('[data-a^="rgdic:"][aria-pressed="true"]').getAttribute('data-a'), 'rgdic:ici', 'le choix est retenu');
  // Le navigateur écoute mais ne rend rien : même proposition.
  await toucher(p, 'rgdic:'); await faire(p, 'go:home'); await p.evaluate(() => { globalThis.panneReco = ''; }); await toucher(p, 'mic:code'); await pause(300); await toucher(p, 'dit:code'); await jusqua(p, /Je n’ai rien entendu/); assert.equal(await p.locator('#toast button').innerText(), 'Dicter sur cet appareil');
  assert.deepEqual(soucis, []); await ctx.close();
});

await nav.close(); serveur.close(); faux.s.close();
console.log(rates ? `\n${rates} essai(s) raté(s)` : `\n${PARTS > 1 ? `Partie ${PART} sur ${PARTS} : ses ${faites} essais passent.` : 'Tous les essais passent.'}`);
process.exit(rates ? 1 : 0);
