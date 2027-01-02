// Essai de la mise à jour : l'application installée, marquée comme ancienne, doit télécharger le paquet neuf, le poser et se rouvrir. WORKINGBOB_APP : l'exécutable installé.
import { execSync, spawn } from 'node:child_process';
import { appendFileSync, createReadStream, existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const APP = process.env.WORKINGBOB_APP, SORTIE = join(import.meta.dirname, 'sortie'), linux = process.platform === 'linux', NOM = basename(APP).replace(/\.exe$/, ''), MARQUE = '// ancienne';
const temoin = join(dirname(APP), 'resources', 'docs', 'js', 'config.js'), attends = ms => new Promise(r => setTimeout(r, ms));
const dire = (t, c = true) => console.log(`::${c ? 'notice' : 'error'}::${process.platform} : ${c ? 'ok' : 'RATÉ'} ${t}`);
const demandes = [];
const srv = createServer((q, r) => {
  const n = basename(new URL(q.url, 'http://x').pathname), f = join(SORTIE, n); demandes.push(n);
  if (!existsSync(f)) return r.writeHead(404).end();
  if (n.endsWith('.yml')) return r.end(readFileSync(f, 'utf8').replace(/^version: .*/m, 'version: 99.0.0'));
  createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
appendFileSync(temoin, MARQUE);
const ancienne = () => { try { return readFileSync(temoin, 'utf8').includes(MARQUE); } catch { return true; } };
let sortie = '';
const p = spawn(APP, linux ? ['--no-sandbox'] : [], { env: { ...process.env, WORKINGBOB_DONNEES: mkdtempSync(join(tmpdir(), 'bob-')), WORKINGBOB_FLUX: `http://127.0.0.1:${srv.address().port}/` } });
p.stdout.on('data', d => { sortie += d; }); p.stderr.on('data', d => { sortie += d; });
let ferme = false; p.once('exit', () => { ferme = true; });
for (let i = 0; i < 150 && (ancienne() || !ferme); i++) await attends(1000);
await attends(5000);
const vivante = linux ? +execSync(`pgrep -xc ${NOM} || true`).toString() > 0 : execSync(`tasklist /FI "IMAGENAME eq ${NOM}.exe"`).toString().includes(NOM + '.exe');
const bon = !ancienne() && ferme && vivante;
dire(`mise à jour posée : ${!ancienne()}, ancienne fermée : ${ferme}, rouverte : ${vivante} (${demandes.join(', ')})`, bon);
if (!bon) console.log(sortie.slice(-4000));
try { execSync(linux ? `pkill -x ${NOM}` : `taskkill /F /IM "${NOM}.exe"`); } catch {}
process.exit(bon ? 0 : 1);
