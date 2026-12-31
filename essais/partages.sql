-- Vérifie les droits des classeurs partagés dans une vraie base PostgreSQL, vide et à jeter :
--   psql -v ON_ERROR_STOP=1 -f essais/partages.sql
-- Jamais dans la base de Thanks Bob : ce fichier crée de faux comptes.
create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth; create table auth.users (id uuid primary key); create table auth.mfa_factors (user_id uuid, status text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.moi', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('aal', coalesce(current_setting('t.aal', true), 'aal1')) $$;
create function public.session_complete() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified') $$;
grant usage on schema auth, public to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated; grant execute on function public.session_complete() to authenticated;
\ir ../supabase/migrations/20261231120000_partages.sql
\ir ../supabase/migrations/20261231120000_partages.sql
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');
create function public.refuse(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return true; end $$;
grant execute on function public.refuse(text) to anon, authenticated;
create table public.t (p uuid); grant all on public.t to authenticated;

set role anon;
do $$ begin assert public.refuse('select public.partage_lire()'), 'sans compte : rien'; end $$;
reset role; set role authenticated;
do $$
declare a constant text := '00000000-0000-0000-0000-00000000000a'; b constant text := '00000000-0000-0000-0000-00000000000b'; c constant text := '00000000-0000-0000-0000-00000000000c'; j1 text := repeat('1', 64); j2 text := repeat('2', 64); p uuid;
begin
  perform set_config('t.moi', a, false);
  assert public.partage_lire() is null, 'installé';
  p := public.partage_creer('v1', 'A'); insert into public.t values (p);
  assert public.partage_lire(p) ->> 'droit' = 'proprio' and public.partage_lire(p) ->> 'donnees' = 'v1';
  assert public.partage_lire(p, 1) ->> 'donnees' is null, 'déjà à jour : rien à renvoyer';
  foreach j1 in array array['select * from public.partages', 'select * from public.partages_membres', 'select * from public.partages_invitations', 'delete from public.partages'] loop assert public.refuse(j1), j1; end loop;
  assert public.refuse(format('select public.partage_mon_droit(%L)', p)), 'fonction interne';
  perform public.partage_inviter(p, repeat('1', 64), 'lire'); perform public.partage_inviter(p, j2, 'modifier');
  assert public.refuse(format('select public.partage_inviter(%L, %L, %L)', p, repeat('3', 64), 'proprio')), 'jamais deux propriétaires';
  perform set_config('t.moi', b, false);
  assert public.partage_lire(p) is null, 'pas invité : rien';
  assert public.refuse(format('select public.partage_ecrire(%L, 1, %L)', p, 'x')) and public.refuse(format('select public.partage_supprimer(%L)', p));
  assert public.partage_entrer(repeat('9', 64), 'B') is null, 'fausse invitation';
  assert public.partage_entrer(repeat('1', 64), 'B') = p; assert public.partage_lire(p) ->> 'droit' = 'lire';
  assert public.refuse(format('select public.partage_ecrire(%L, 1, %L)', p, 'x')), 'lire n’est pas écrire';
  assert public.refuse(format('select public.partage_inviter(%L, %L, %L)', p, repeat('4', 64), 'lire')) and public.refuse(format('select public.partage_droit(%L, %L, %L)', p, b, 'modifier')), 'personne ne se donne un droit';
  perform public.partage_nom(p, 'B2'); assert public.partage_lire(p)::text like '%B2%';
  perform set_config('t.moi', c, false);
  assert public.refuse(format('select public.partage_nom(%L, %L)', p, 'x'));
  assert public.partage_entrer(repeat('1', 64), 'C') is null, 'une invitation sert une fois';
  assert public.partage_entrer(j2, 'C') = p; assert public.partage_ecrire(p, 1, 'v2'); assert not public.partage_ecrire(p, 1, 'v2 bis'), 'version dépassée';
  assert public.refuse(format('select public.partage_droit(%L, %L)', p, b)), 'elle ne retire pas les autres';
  assert jsonb_array_length(public.partage_lire(p) -> 'membres') = 3 and public.partage_lire(p) -> 'membres' -> 0 ->> 'droit' = 'proprio';
  perform public.partage_droit(p, c::uuid); assert public.partage_lire(p) is null, 'partie d’elle-même';
  perform set_config('t.moi', a, false);
  perform public.partage_droit(p, b::uuid, 'modifier'); perform public.partage_droit(p, a::uuid); assert public.partage_lire(p) ->> 'droit' = 'proprio', 'le propriétaire reste';
  perform set_config('t.moi', b, false); assert public.partage_ecrire(p, 2, 'v3'); perform set_config('t.moi', a, false); perform public.partage_droit(p, b::uuid); perform set_config('t.moi', b, false); assert public.partage_lire(p) is null, 'retirée';
end $$;
reset role;
insert into auth.mfa_factors values ('00000000-0000-0000-0000-00000000000a', 'verified');
set role authenticated;
do $$ declare q uuid := (select p from public.t); begin
  perform set_config('t.moi', '00000000-0000-0000-0000-00000000000a', false); assert public.partage_lire(q) is null, 'deux étapes : le second code d’abord';
  perform set_config('t.aal', 'aal2', false); assert public.partage_lire(q) is not null; perform public.partage_supprimer(q); assert public.partage_lire(q) is null;
end $$;
reset role;
do $$ begin assert (select count(*) from public.partages_membres) = 0; end $$;
\echo tout passe
