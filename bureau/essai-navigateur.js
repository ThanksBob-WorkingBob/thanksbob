// Le navigateur comme atelier de dessin : choisir un élément, le régler à la main, dessiner sur la page, l'image prise par Bob.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { attends, dossier, jusqua, note, ouvrir } from './banc.js';

const D = dossier('vitrine', { 'index.html': '<!doctype html><meta charset="utf-8"><title>Vitrine</title><style>body{font:18px system-ui;margin:40px;background:#fff;color:#111}.carte{padding:20px;background:#eef}button{padding:8px 16px;color:#fff;background:#333;border:0;font-size:16px}</style><h1 id="titre">Bonjour</h1><div class="carte"><button class="envoi">Envoyer</button><input type="password" value="secret-xyz"></div>' });
const { a, p, action, vus, R, calme, recu, photo, projet, envoie, fin } = await ouvrir(D), invite = f => a.evaluate(({ webContents }, f) => webContents.getAllWebContents().find(x => x.getType() === 'webview')?.executeJavaScript(f), f);
const clic = async (x, y) => { const z = await p.$eval('#atweb webview', e => { const r = e.getBoundingClientRect(); return [r.x, r.y]; }); await p.mouse.move(z[0] + x - 5, z[1] + y); await p.mouse.move(z[0] + x, z[1] + y); await attends(150); await p.mouse.click(z[0] + x, z[1] + y); };
await projet(); const { createServer } = await import('node:http'), http = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(readFileSync(join(D, 'index.html'))); }); await new Promise(ok => http.listen(0, '127.0.0.1', ok)); const U = `http://localhost:${http.address().port}/`;
await p.keyboard.press('Control+k'); await p.click('[data-a="raccfait:nav"]'); await p.fill('#atadr', U); await p.press('#atadr', 'Enter'); await jusqua(async () => (await invite('document.title')) === 'Vitrine');

// ---------- Choisir ----------
await p.click('[data-a="deschoisir"]'); await attends(300); note('choisir : la consigne est dite', /Cliquez sur un élément/.test(await p.innerText('#atdes')));
const b = JSON.parse(await invite('JSON.stringify((r=>[r.x+r.width/2,r.y+r.height/2])(document.querySelector("button").getBoundingClientRect()))')); await invite('document.querySelector("button").onclick=()=>{window.parti=1};0'); await clic(...b);
await jusqua(() => p.$('[data-des="padding"]')); note('choisir : le bouton est pris, la page ne réagit pas', await p.inputValue('[data-des="texte"]') === 'Envoyer' && await invite('window.parti') !== 1); note('choisir : ses réglages', await p.inputValue('[data-des="padding"]') === '8px 16px' && await p.inputValue('[data-des="background-color"]') === '#333333');
const css = k => invite(`getComputedStyle(document.querySelector("button")).${k}`);
await p.fill('[data-des="padding"]', '14px 30px'); await p.fill('[data-des="texte"]', 'Partir'); await p.fill('[data-des="background-color"]', '#1d2bff'); await attends(300);
note('régler : la page suit', await css('padding') === '14px 30px' && await css('backgroundColor') === 'rgb(29, 43, 255)' && await invite('document.querySelector("button").textContent') === 'Partir'); await photo('nav-element');
await p.fill('[data-des="padding"]', 'n’importe quoi'); await attends(150); note('régler : une valeur impossible est ignorée', await css('padding') === '14px 30px'); await p.fill('[data-des="padding"]', '14px 30px'); await attends(150);
await p.click('[data-a="desannuler"]'); await attends(300); note('régler : annuler remet la page', await css('padding') === '8px 16px' && await invite('document.querySelector("button").textContent') === 'Envoyer');
await p.click('[data-a="desdemander"]'); await jusqua(() => p.$('.piece')); note('demander : l’élément est joint', /button/.test(await p.innerText('.piece'))); R.push(['Vu.']); await envoie('Rends ce bouton plus joli'); await attends(700); await calme();
note('demander : Bob reçoit la description et l’image', /Selector: .*envoi/.test(recu()) && /"type":"image"/.test(recu()) && !/secret-xyz/.test(recu()));

// ---------- Écrire dans le code ----------
await p.click('[data-a="deschoisir"]'); await attends(300); await clic(...b); await jusqua(() => p.$('[data-des="font-size"]')); await p.fill('[data-des="font-size"]', '22px'); await attends(250); R.push(['Écrit.']); await p.click('[data-a="desecrire"]'); await attends(800); await calme(); note('écrire : la demande part avec les réglages', /font-size: 16px → 22px/.test(recu()) && /code source/.test(recu()));

// ---------- Dessiner ----------
await p.click('[data-a="desannoter"]'); await p.waitForSelector('#anc'); const z = await p.$eval('#anc', e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), t = async (x, y, x2, y2) => { await p.mouse.move(z[0] + x, z[1] + y); await p.mouse.down(); await p.mouse.move(z[0] + (x + x2) / 2, z[1] + y2); await p.mouse.move(z[0] + x2, z[1] + y2); await p.mouse.up(); };
await p.click('[data-a="anoutil:cadre"]'); await t(20, 90, 160, 160); await p.click('[data-a="anoutil:fleche"]'); await p.click('[data-a="ancoul:2"]'); await t(220, 40, 170, 100); await p.click('[data-a="anoutil:mot"]'); await p.mouse.click(z[0] + 230, z[1] + 40); await p.keyboard.type('Plus grand'); await p.keyboard.press('Enter'); await attends(200); await photo('nav-dessin');
await p.click('[data-a="anjoindre"]'); await jusqua(() => p.$('.piece')); note('dessiner : l’image est jointe', /Page annotée/.test(await p.innerText('.piece'))); await p.click('.piece button');

// ---------- L'image prise par Bob ----------
await p.evaluate(() => 0); await p.keyboard.press('Control+,').catch(() => {}); await p.keyboard.press('Escape'); await action('rgatb:navia'); await attends(300); if (!await p.$('#say')) await p.locator('nav.side .thr [data-a^="open:"]').first().click();
R.push([['page_photo', { legende: 'Le bouton bleu' }]], ['Voilà le résultat.']); await envoie('Montre le résultat'); await attends(900); await calme(); await jusqua(() => p.$('.phs img')); note('image : la personne la voit', /Le bouton bleu/.test(await p.innerText('.phs')) && await p.$eval('.phs img', i => i.naturalWidth > 100));
note('image : Bob la voit aussi', JSON.stringify(vus.at(-1).messages.at(-1)).includes('"tool_result"') && /"type":"image"/.test(JSON.stringify(vus.at(-1).messages.at(-1)))); await photo('nav-image'); await p.click('[data-a^="voirim"]'); note('image : elle s’agrandit', !!await p.$('.phg'));
http.close(); await fin();
