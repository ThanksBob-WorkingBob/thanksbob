// Le fichier à coller dans Supabase suit les migrations.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installer } from '../outils/supabase.mjs';

test('supabase/installer.sql est à jour (node outils/supabase.mjs)', () => {
  const t = readFileSync(new URL('../supabase/installer.sql', import.meta.url), 'utf8');
  assert.equal(t, installer());
  for (const x of ['public.synchro', 'supprimer_mon_compte', 'admin_comptes', 'admin_agir']) assert.ok(t.includes(x), x);
});
