// Les installeurs par langue, pour les boutons du site : node variantes.js dossier. Même application, le nom dit la langue : ThanksBob-Windows-en.exe.
// Windows : l'installeur lit son propre nom (installeur.nsh). Linux : le paquet note la langue en s'installant. L'application la télécharge à l'ouverture.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { CODES } from './langues.js';

const BETA = /BETA = '(\w*)'/.exec(readFileSync(new URL('../docs/js/config.js', import.meta.url), 'utf8'))[1];

const TOUTES = ['fr', ...CODES], D = resolve(process.argv[2] || 'sortie');
for (const [app, dossier] of [['ThanksBob', '/opt/Thanks Bob'], ['WorkingBob', '/opt/Working Bob']]) {
  const exe = join(D, app + '-Windows.exe'), deb = join(D, app + '-Linux.deb');
  if (existsSync(exe)) for (const l of TOUTES) copyFileSync(exe, join(D, `${app}-Windows-${l}.exe`));
  if (existsSync(deb)) for (const l of TOUTES) {
    const t = mkdtempSync(join(tmpdir(), 'deb-')), c = join(t, 'c'), sortie = join(D, `${app}-Linux-${l}.deb`), va = (p, ...a) => execFileSync(p, a, { cwd: t });
    va('ar', 'x', deb, ...va('ar', 't', deb).toString().split('\n').filter(x => x.startsWith('control.tar')));
    const tar = readdirSync(t).find(x => x.startsWith('control.tar')); va('mkdir', 'c'); va('tar', '-xf', tar, '-C', c);
    const ajoute = (f, ligne) => { const x = join(c, f), avant = existsSync(x) ? readFileSync(x, 'utf8') : '#!/bin/sh\n'; writeFileSync(x, avant.replace(/^#!.*\n/, m => m + ligne + '\n'), { mode: 0o755 }); };
    ajoute('postinst', `printf ${l} > '${dossier}/langue' || true`); ajoute('postrm', `[ "$1" = upgrade ] || rm -f '${dossier}/langue'`);
    rmSync(join(t, tar)); va('tar', '--owner=0', '--group=0', '--numeric-owner', '--mtime=@0', '--sort=name', '-caf', tar, '-C', c, '.');
    copyFileSync(deb, sortie); va('ar', 'rD', sortie, tar); rmSync(t, { recursive: true });
  }
  // En bêta, les fichiers à télécharger portent aussi ce mot : WorkingBob-Beta-Windows-fr.exe. Les noms sans lui restent : le site et les mises à jour les demandent.
  if (BETA) for (const f of readdirSync(D)) if (f.startsWith(app + '-Windows') || f.startsWith(app + '-Linux')) if (/\.(exe|deb)$/.test(f)) copyFileSync(join(D, f), join(D, f.replace(app, app + '-' + BETA)));
}
