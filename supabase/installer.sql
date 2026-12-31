-- Tout ce que Thanks Bob demande à Supabase : synchronisation, « Supprimer mon compte » et back office.
-- À coller en une fois dans « SQL Editor », puis « Run ». Peut être lancé plusieurs fois sans risque.
-- Fichier fabriqué par outils/supabase.mjs à partir de supabase/migrations/ : ne le changez pas à la main.

-- Copie chiffrée d'un compte, pour retrouver sa mémoire sur un autre appareil.
-- Le chiffrement se fait sur l'appareil : le code n'arrive jamais ici, et personne ne peut lire « donnees ».
-- Peut être lancé plusieurs fois sans risque.
-- « donnees » vide : la personne a supprimé sa copie, ses autres appareils s'arrêtent.
create table if not exists public.synchro (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  version bigint not null default 1 check (version > 0),
  donnees text not null check (length(donnees) <= 8000000)
);

alter table public.synchro enable row level security;
revoke all on public.synchro from anon, authenticated;
grant select on public.synchro to authenticated;
grant insert (version, donnees), update (version, donnees) on public.synchro to authenticated;
grant all on public.synchro to service_role;
drop policy if exists "voir sa copie" on public.synchro;
create policy "voir sa copie" on public.synchro for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "créer sa copie" on public.synchro;
create policy "créer sa copie" on public.synchro for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "changer sa copie" on public.synchro;
create policy "changer sa copie" on public.synchro for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Back office : voir et gérer les comptes. Marche à suivre : BACKOFFICE.md.
-- Peut être lancé plusieurs fois sans risque.

-- Qui a le droit d'administrer. Personne ne lit ni n'écrit cette table depuis l'application :
-- on s'y ajoute seulement depuis Supabase, « SQL Editor ».
create table if not exists public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  depuis timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from public, anon, authenticated;

create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a join auth.users u on u.id = a.user_id
    where a.user_id = (select auth.uid()) and (u.banned_until is null or u.banned_until < now()));
$$;

-- Liste des comptes, par pages de 50, et chiffres du haut de page.
create or replace function public.admin_comptes(p_cherche text default '', p_filtre text default 'tous', p_page int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb; abo jsonb := '{}'; q text := lower(trim(coalesce(p_cherche, '')));
begin
  if not public.est_admin() then raise exception 'interdit' using errcode = '42501'; end if;
  -- L'abonnement est facultatif : sa table n'existe peut-être pas.
  if to_regclass('public.abonnements') is not null then
    execute 'select coalesce(jsonb_object_agg(user_id, statut), ''{}'') from public.abonnements' into abo;
  end if;
  with c as (
    select u.id, u.email::text as email, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null as confirme,
      coalesce(u.banned_until > now(), false) as bloque, a.user_id is not null as admin,
      coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb) as par
    from auth.users u left join public.admins a on a.user_id = u.id
  ), f as (
    select * from c where (q = '' or position(q in lower(coalesce(email, ''))) > 0) and case p_filtre
      when 'nouveaux' then created_at > now() - interval '7 days'
      when 'attente' then not confirme
      when 'bloques' then bloque
      else true end
  )
  select jsonb_build_object(
    'total', (select count(*) from c),
    'nouveaux', (select count(*) from c where created_at > now() - interval '7 days'),
    'actifs', (select count(*) from c where last_sign_in_at > now() - interval '30 days'),
    'trouves', (select count(*) from f),
    'lignes', coalesce((select jsonb_agg(to_jsonb(x) || jsonb_build_object('abonnement', abo -> x.id::text) order by x.created_at desc, x.id)
      from (select * from f order by created_at desc, id limit 50 offset greatest(0, p_page) * 50) x), '[]'::jsonb)
  ) into r;
  return r;
end $$;

-- Bloquer, débloquer, déconnecter partout ou supprimer un compte.
create or replace function public.admin_agir(p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if not public.est_admin() then raise exception 'interdit' using errcode = '42501'; end if;
  if p_id = (select auth.uid()) or exists (select 1 from public.admins where user_id = p_id) then raise exception 'admin'; end if;
  if not exists (select 1 from auth.users where id = p_id) then raise exception 'absent'; end if;
  if p_action = 'bloquer' then
    update auth.users set banned_until = now() + interval '100 years' where id = p_id;
    delete from auth.sessions where user_id = p_id;
  elsif p_action = 'debloquer' then
    update auth.users set banned_until = null where id = p_id;
  elsif p_action = 'deconnecter' then
    delete from auth.sessions where user_id = p_id;
  elsif p_action = 'supprimer' then
    -- Jamais de compte effacé encore débité : l'abonnement s'arrête d'abord chez Stripe.
    if to_regclass('public.abonnements') is not null then
      execute 'select statut from public.abonnements where user_id = $1' into s using p_id;
      if s is not null and s not in ('aucun', 'canceled', 'incomplete_expired') then raise exception 'abonne'; end if;
    end if;
    delete from auth.users where id = p_id;
  else raise exception 'demande'; end if;
end $$;

-- « Supprimer mon compte », dans l'application, tant que l'abonnement n'est pas en vente.
create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := (select auth.uid()); s text;
begin
  if moi is null then raise exception 'interdit' using errcode = '42501'; end if;
  if to_regclass('public.abonnements') is not null then
    execute 'select statut from public.abonnements where user_id = $1' into s using moi;
    if s is not null and s not in ('aucun', 'canceled', 'incomplete_expired') then raise exception 'abonne'; end if;
  end if;
  delete from auth.users where id = moi;
end $$;

revoke execute on function public.est_admin(), public.admin_comptes(text, text, int), public.admin_agir(uuid, text), public.supprimer_mon_compte() from public, anon;
grant execute on function public.est_admin(), public.admin_comptes(text, text, int), public.admin_agir(uuid, text), public.supprimer_mon_compte() to authenticated;

-- Back office : validation en deux étapes. Marche à suivre : BACKOFFICE.md.
-- Peut être lancé plusieurs fois sans risque.

-- Dès qu'un administrateur a activé la validation en deux étapes (une application d'authentification),
-- sa session ne donne accès au back office qu'après le code de cette application.
-- Tant qu'il ne l'a pas activée, rien ne change : personne ne se retrouve enfermé dehors.
create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a join auth.users u on u.id = a.user_id
      where a.user_id = (select auth.uid()) and (u.banned_until is null or u.banned_until < now()))
    and (coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified'));
$$;

-- Comptes : validation en deux étapes pour tout le monde. Marche à suivre : COMPTES.md, partie 9.
-- Peut être lancé plusieurs fois sans risque.

-- Vrai si la session a donné tout ce que son compte demande : une personne qui a activé la double
-- authentification doit aussi avoir donné le code de son application. Pour les autres, rien ne change.
create or replace function public.session_complete() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified');
$$;
revoke execute on function public.session_complete() from public, anon;
grant execute on function public.session_complete() to authenticated;

-- La copie chiffrée ne se lit et ne se change qu'avec une session complète.
drop policy if exists "session complète" on public.synchro;
create policy "session complète" on public.synchro as restrictive for all to authenticated
  using ((select public.session_complete())) with check ((select public.session_complete()));

-- « Supprimer mon compte » aussi : la même fonction qu'avant, avec cette vérification.
create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := (select auth.uid()); s text;
begin
  if moi is null or not public.session_complete() then raise exception 'interdit' using errcode = '42501'; end if;
  if to_regclass('public.abonnements') is not null then
    execute 'select statut from public.abonnements where user_id = $1' into s using moi;
    if s is not null and s not in ('aucun', 'canceled', 'incomplete_expired') then raise exception 'abonne'; end if;
  end if;
  delete from auth.users where id = moi;
end $$;
