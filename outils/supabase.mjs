// Réunit en un seul fichier ce qu'il faut coller dans Supabase : node outils/supabase.mjs
// L'abonnement n'y est pas : il reste fermé (ABONNEMENT.md).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('../supabase/', import.meta.url)), L = ['20261227120000_synchro', '20261227200000_administration', '20261228100000_deux_etapes', '20261229100000_compte_deux_etapes', '20261231120000_partages'];
export const installer = () => `-- Tout ce que l'application demande à Supabase : synchronisation, « Supprimer mon compte » et back office.
-- À coller en une fois dans « SQL Editor », puis « Run ». Peut être lancé plusieurs fois sans risque.
-- Fichier fabriqué par outils/supabase.mjs à partir de supabase/migrations/ : ne le changez pas à la main.

` + L.map(f => readFileSync(`${D}migrations/${f}.sql`, 'utf8').trim()).join('\n\n') + '\n';
if (process.argv[1]?.endsWith('supabase.mjs')) writeFileSync(D + 'installer.sql', installer());
