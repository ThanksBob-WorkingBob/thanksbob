// Met les photos d'écran (1440 × 900 points) dans un MacBook : node cadre.cjs <photos> <sortie> [largeur]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [, , de, vers, L = 2000] = process.argv;
const cadre = src => `<!doctype html><style>*{box-sizing:border-box;margin:0}body{width:1700px;background:transparent}
.m{position:relative;width:1700px;height:972px}
.c{position:absolute;left:114px;top:0;width:1472px;height:938px;border-radius:34px 34px 0 0;background:#0b0c0f;border:3px solid #a9adb5;border-bottom:0;padding:14px 13px}
.c img{display:block;width:1440px;height:900px;border-radius:14px 14px 0 0}
.n{position:absolute;left:50%;top:13px;width:176px;height:24px;margin-left:-88px;background:#0b0c0f;border-radius:0 0 9px 9px}
.b{position:absolute;left:0;top:936px;width:1700px;height:34px;background:#c9ccd2;border-radius:5px 5px 26px 26px;border-top:3px solid #dfe1e5}
.b i{position:absolute;left:50%;top:-3px;width:230px;height:15px;margin-left:-115px;background:#a9adb5;border-radius:0 0 12px 12px}</style>
<div class="m"><div class="c"><img src="${src}"><div class="n"></div></div><div class="b"><i></i></div></div>`;
(async () => {
  fs.mkdirSync(vers, { recursive: true }); const b = await chromium.launch();
  const noms = fs.readdirSync(de).filter(f => /^[a-z]+-[a-z]{2}\.png$/.test(f));
  for (const f of noms) {
    const p = await b.newPage({ viewport: { width: 1700, height: 972 }, deviceScaleFactor: L / 1700 });
    await p.setContent(cadre('data:image/png;base64,' + fs.readFileSync(path.join(de, f)).toString('base64'))); await p.waitForFunction(() => document.images[0].complete);
    const png = (await p.screenshot({ omitBackground: true })).toString('base64');
    const w = await p.evaluate(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return [c.width, c.height, c.toDataURL('image/webp', .86).split(',')[1]]; }, png);
    const [n, l] = f.slice(0, -4).split('-'), s = (['atelier', 'choix', 'cote', 'couts', 'classeur'].includes(n) ? 'workingbob-' : 'mac-') + n + (l === 'fr' ? '' : '-' + l) + '.webp';
    fs.writeFileSync(path.join(vers, s), Buffer.from(w[2], 'base64')); console.log(s, w[0] + ' × ' + w[1], Math.round(fs.statSync(path.join(vers, s)).size / 1000) + ' ko'); await p.close();
  }
  await b.close();
})();
