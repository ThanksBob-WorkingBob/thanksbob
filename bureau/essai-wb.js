// Le téléchargement « WorkingBob », une fois installé (THANKSBOB_APP), s'ouvre en WorkingBob. On peut revenir à l'application classique pour de bon.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const env = { ...process.env, THANKSBOB_DONNEES: mkdtempSync(join(tmpdir(), 'bob-')) }, attends = ms => new Promise(r => setTimeout(r, ms));
async function ouvre(attendu) {
  const p = spawn(process.env.THANKSBOB_APP, [...process.platform === 'linux' ? ['--no-sandbox'] : [], '--remote-debugging-port=9334'], { env, stdio: 'ignore' }), fini = new Promise(r => p.once('exit', r));
  let b; for (let i = 0; !b; i++) { await attends(1000); b = await chromium.connectOverCDP('http://127.0.0.1:9334').catch(e => { if (i > 40) throw e; }); }
  let page; while (!(page = b.contexts()[0].pages()[0])) await attends(300);
  await page.waitForSelector('[data-a]', { timeout: 60000 }); await attends(2500);
  const wb = await page.evaluate(() => document.documentElement.classList.contains('wb')), ok = wb === attendu;
  console.log(`${process.env.GITHUB_ACTIONS ? `::${ok ? 'notice' : 'error'}::` : ''}${process.platform} : ${ok ? 'ok' : 'RATÉ'} ${attendu ? 'ouvert en WorkingBob' : 'le retour à Thanks Bob est gardé'}`);
  if (attendu && ok) { await page.click('[data-a="wb:"]'); await attends(1000); }
  await (await b.newBrowserCDPSession()).send('Browser.close').catch(() => {}); await fini;
  return ok;
}
const a = await ouvre(true), b = await ouvre(false);
process.exit(a && b ? 0 : 1);
