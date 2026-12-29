import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publier } from '../outils/vitrine.mjs';

test('site publié à la racine : chaque lien, image, style et script y est', () => {
  const d = mkdtempSync(join(tmpdir(), 'vitrine-')), manque = [];
  try {
    publier(d);
    const voir = (f, l) => { const u = new URL(l, 'https://thanksbob.app/' + f); if (u.origin !== 'https://thanksbob.app') return; const la = join(d, decodeURIComponent(u.pathname), u.pathname.endsWith('/') ? 'index.html' : ''); if (!existsSync(la) && !existsSync(la + '.html')) manque.push(f + ' : ' + l); };   // /a-propos sert a-propos.html
    for (const f of readdirSync(d, { recursive: true }).filter(f => /\.(html|css|js)$/.test(f))) {
      const t = readFileSync(join(d, f), 'utf8');
      if (f.endsWith('.html')) for (const m of t.matchAll(/(?:href|src)="([^"#]+)"/g)) voir(f, m[1]);
      if (f.endsWith('.css')) for (const m of t.matchAll(/url\(["']?([^"')]+)["']?\)/g)) if (!/^(data:|#)/.test(m[1])) voir(f, m[1]);
      if (f.endsWith('.js')) for (const m of t.matchAll(/(?:from |import\()'(\.[^']+)'/g)) voir(f, m[1]);
    }
    assert.deepEqual(manque, []);
    assert.doesNotMatch(readFileSync(join(d, 'index.html'), 'utf8'), /href="\.\.\/"/, 'l’application a sa propre adresse : https://app.thanksbob.app/');
  } finally { rmSync(d, { recursive: true, force: true }); }
});
