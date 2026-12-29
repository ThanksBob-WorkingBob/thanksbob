// N'est plus utilisé pour le site, qui montre l'application Xcode sur un Mac (voir CLAUDE.md) : ce script remplacerait ces images.
// Refait les images de la page Working Bob du site, avec la vraie application, un petit projet et de fausses réponses (aucune clé, aucun envoi).
// (cd bureau && xvfb-run -a node photos-site.js [langues])    demande ffmpeg. Sans langue : les six.
import { _electron } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ICI = import.meta.dirname, SITE = join(ICI, '..', 'docs', 'site', 'img'), attends = ms => new Promise(r => setTimeout(r, ms));
// Demande, réflexion, réponse.
const TEXTES = {
  fr: ['Rends le taux de TVA réglable dans @src/prix.js', 'Je regarde où le prix est calculé', 'Le taux de TVA peut maintenant être choisi. Sans rien préciser, il reste à 20 %.'],
  en: ['Make the tax rate adjustable in @src/price.js', 'Looking at where the price is calculated', 'The tax rate can now be set. If you leave it out, it stays at 20%.'],
  es: ['Haz que el IVA se pueda cambiar en @src/price.js', 'Miro dónde se calcula el precio', 'Ahora se puede elegir el IVA. Si no se indica, sigue siendo del 20 %.'],
  de: ['Mach den Steuersatz einstellbar in @src/price.js', 'Ich sehe nach, wo der Preis berechnet wird', 'Der Steuersatz lässt sich jetzt wählen. Ohne Angabe bleibt er bei 20 %.'],
  ja: ['@src/price.js の税率を変更できるようにして', '価格の計算場所を確認しています', '税率を指定できるようになりました。指定しない場合は20%のままです。'],
  ko: ['@src/price.js 의 세율을 바꿀 수 있게 해줘', '가격을 계산하는 곳을 확인합니다', '이제 세율을 지정할 수 있습니다. 지정하지 않으면 20%로 유지됩니다.'],
};
const sse = l => l.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), tetes = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' };
const reponse = (blocs, stop) => [{ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 1200, cache_read_input_tokens: 3000, cache_creation_input_tokens: 500, output_tokens: 1 } } },
  ...blocs.flatMap((x, index) => [
    { type: 'content_block_start', index, content_block: x.type === 'text' ? { type: 'text', text: '' } : x.type === 'thinking' ? { type: 'thinking', thinking: '', signature: '' } : { ...x, input: {} } },
    ...x.type === 'text' ? [{ type: 'text_delta', text: x.text }] : x.type === 'thinking' ? [{ type: 'thinking_delta', thinking: x.thinking }, { type: 'signature_delta', signature: 's' }] : [{ type: 'input_json_delta', partial_json: JSON.stringify(x.input) }],
    { type: 'content_block_stop', index }].map(e => e.content_block || e.index !== undefined ? e : { type: 'content_block_delta', index, delta: e })),
  { type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 200 } }, { type: 'message_stop' }];
const outil = (id, name, input) => ({ type: 'tool_use', id, name, input });

async function photos(langue) {
  const [demande, pense, dit] = TEXTES[langue], fr = langue === 'fr', T = mkdtempSync(join(tmpdir(), 'photos-')), N = fr ? 'boutique' : 'shop', D = join(T, N);
  const [f, prix, ht, taux, panier] = fr ? ['prix.js', 'prix', 'ht', 'taux', 'panier'] : ['price.js', 'price', 'net', 'rate', 'cart'];
  mkdirSync(join(D, 'src'), { recursive: true });
  const ecrit = (p, t) => writeFileSync(join(D, p), t);
  ecrit('README.md', `# ${fr ? 'Boutique' : 'Shop'}\n`); ecrit('index.html', '<!doctype html>\n'); ecrit('test.js', "console.log('  \\x1b[32m✓\\x1b[0m 12 tests, 0.8 s');\n");
  ecrit('package.json', JSON.stringify({ scripts: { test: 'node test.js' } }) + '\n'); ecrit(`src/${panier}.js`, `export const ${panier} = [];\n`); ecrit('src/style.css', 'body { margin: 0 }\n');
  ecrit('src/' + f, `// ${fr ? 'Prix de la boutique' : 'Shop prices'}\n\nexport function ${prix}(${ht}) {\n  return ${ht} * 1.2;\n}\n\nexport function total(${panier}) {\n  let t = 0;\n  for (const a of ${panier}) {\n    t += ${prix}(a.${prix}) * a.n;\n  }\n  return t;\n}\n`);
  const git = (...a) => execFileSync('git', ['-C', D, '-c', 'user.name=Bob', '-c', 'user.email=bob@exemple.fr', ...a]); git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', '1');

  const a = await _electron.launch({ args: [ICI, '--no-sandbox', '--force-device-scale-factor=2', 'thanksbob://workingbob'], env: { ...process.env, THANKSBOB_DONNEES: join(T, 'donnees'), SHELL: '/bin/bash', NO_UPDATE_NOTIFIER: '1' }, timeout: 60000 }), p = await a.firstWindow();
  try {
    p.setDefaultTimeout(20000);
    await a.evaluate(({ BrowserWindow, dialog }, D) => { BrowserWindow.getAllWindows()[0].setContentSize(1520, 908); dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [D] }); dialog.showMessageBox = async () => ({ response: 0 }); }, D);
    const suite = [reponse([{ type: 'thinking', thinking: pense }, outil('a', 'chercher', { texte: prix }), outil('b', 'lire', { chemin: 'src/' + f })], 'tool_use'),
      reponse([outil('c', 'modifier', { chemin: 'src/' + f, avant: `function ${prix}(${ht}) {\n  return ${ht} * 1.2;`, apres: `function ${prix}(${ht}, ${taux} = 0.2) {\n  return ${ht} * (1 + ${taux});` })], 'tool_use'), reponse([{ type: 'text', text: dit }], 'end_turn')];
    await a.context().route(/api\.(anthropic|openai)\.com/, r => {
      const u = r.request().url(); if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...tetes, 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      if (u.includes('/models')) return r.fulfill({ headers: tetes, json: u.includes('anthropic') ? { data: [['claude-opus-5-6', 'Claude Opus 5.6'], ['claude-haiku-5-5', 'Claude Haiku 5.5']].map(([id, display_name]) => ({ type: 'model', id, display_name, max_input_tokens: 1e6 })), has_more: false } : { data: [{ id: 'gpt-6.2-sol' }] } });
      return r.fulfill({ headers: { ...tetes, 'content-type': 'text/event-stream' }, body: sse(suite.shift()) });
    });
    const agir = async x => { await p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.body.append(b); b.click(); b.remove(); }, x); await attends(400); };
    const relier = async (qui, cle) => { await agir('procle:' + qui); await p.fill('#pk', cle); await p.waitForSelector('#dlg', { state: 'hidden' }); };
    await p.waitForSelector('.wbd'); await attends(600); await p.evaluate(l => { localStorage['thanksbob-langue'] = l; location.reload(); }, langue); await attends(1200); await p.waitForSelector('.wbd');
    await p.click('.wbd [data-a="atdossier"]'); await p.waitForSelector('#ated .cm-content');
    await relier('anthropic', 'sk-ant-essai-' + 'a'.repeat(30));
    await p.keyboard.press('Control+j'); await p.waitForSelector('.attty.on .xterm-rows'); await attends(800);
    await p.keyboard.type(`PS1='\\[\\e[94m\\]${N}\\[\\e[0m\\] $ '; clear`); await p.keyboard.press('Enter'); await attends(500);
    await p.keyboard.type('npm test'); await p.keyboard.press('Enter'); await p.waitForFunction(() => /0\.8 s/.test(document.querySelector('.attty.on .xterm-rows').innerText)); await attends(400);
    await p.fill('#say', demande); await p.click('[data-a="send"]'); await p.waitForSelector('[data-a="atecrit"]'); await attends(900);
    if (await p.$('.etps:not([open]) summary')) await p.click('.etps summary');
    await agir('atdos:src'); await agir('atouvre:' + encodeURIComponent('src/' + f)); await p.waitForSelector('#ated .cm-changedLine');
    await p.evaluate(() => { document.activeElement?.blur(); document.querySelector('.sc').scrollTop = 0; document.querySelector('#toast').hidden = true; }); await p.mouse.move(1200, 600); await attends(500);
    await p.screenshot({ path: join(T, 'atelier.png') });
    await relier('openai', 'sk-proj-' + 'b'.repeat(30)); await agir('ciok:auto'); await p.click('.say [data-a="ia"]'); await attends(500);
    await p.evaluate(() => { document.activeElement?.blur(); document.querySelector('#app').style.visibility = document.querySelector('#atelier').style.visibility = 'hidden'; }); await p.mouse.move(1500, 900); await attends(200); await p.locator('dialog.cia').screenshot({ path: join(T, 'choix.png') });
    for (const [n, l] of [['atelier', 2160], ['choix', 1434]]) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(T, n + '.png'), '-vf', `scale=${l}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', '88', join(SITE, `workingbob-${n}${fr ? '' : '-' + langue}.webp`)]);
    console.log('ok', langue);
  } catch (e) { await p.screenshot({ path: join(tmpdir(), `photos-rate-${langue}.png`) }).catch(() => {}); throw e; } finally { await a.close(); }
}
// Deux à la fois : chaque application a son dossier de données.
const l = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(TEXTES); let rates = 0;
await Promise.all([0, 1].map(async () => { for (let x; (x = l.shift());) await photos(x).catch(e => { rates++; console.log('RATÉ', x, e.message.slice(0, 500)); }); }));
process.exit(rates ? 1 : 0);
