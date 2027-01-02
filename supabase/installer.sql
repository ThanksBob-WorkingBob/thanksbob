-- Tout ce que l'application demande à Supabase : synchronisation, « Supprimer mon compte » et back office.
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

-- Classeurs partagés entre plusieurs personnes (Working Bob). Marche à suivre : COMPTES.md, partie 10.
-- Le chiffrement se fait sur l'appareil. La clé voyage dans l'invitation, de personne à personne : elle n'arrive jamais ici.
-- Personne ne lit ni n'écrit ces tables directement : tout passe par les fonctions, qui vérifient les droits.
-- Peut être lancé plusieurs fois sans risque.
create table if not exists public.partages (
  id uuid primary key default gen_random_uuid(),
  proprio uuid not null references auth.users on delete cascade,
  version bigint not null default 1,
  donnees text not null check (length(donnees) <= 4000000)
);
create table if not exists public.partages_membres (
  partage uuid not null references public.partages on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  droit text not null check (droit in ('proprio', 'modifier', 'lire')),
  nom text not null check (length(nom) <= 600),
  primary key (partage, user_id)
);
create table if not exists public.partages_invitations (
  jeton text primary key check (jeton ~ '^[0-9a-f]{64}$'),
  partage uuid not null references public.partages on delete cascade,
  droit text not null check (droit in ('modifier', 'lire')),
  fin timestamptz not null
);
create index if not exists partages_proprio on public.partages (proprio);
create index if not exists partages_membres_user on public.partages_membres (user_id);
create index if not exists partages_invitations_partage on public.partages_invitations (partage);
alter table public.partages enable row level security;
alter table public.partages_membres enable row level security;
alter table public.partages_invitations enable row level security;
revoke all on public.partages, public.partages_membres, public.partages_invitations from anon, authenticated;
grant all on public.partages, public.partages_membres, public.partages_invitations to service_role;

-- Le droit de la personne sur un classeur. Vide : elle n'en est pas.
create or replace function public.partage_mon_droit(p uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.droit from public.partages_membres m where m.partage = p and m.user_id = (select auth.uid()) and public.session_complete();
$$;

create or replace function public.partage_creer(p_donnees text, p_nom text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := (select auth.uid()); r uuid;
begin
  if moi is null or not public.session_complete() then raise exception 'interdit' using errcode = '42501'; end if;
  if (select count(*) from public.partages where proprio = moi) >= 50 then raise exception 'trop'; end if;
  insert into public.partages (proprio, donnees) values (moi, p_donnees) returning id into r;
  insert into public.partages_membres values (r, moi, 'proprio', p_nom);
  return r;
end $$;

-- « donnees » est vide quand l'appareil a déjà cette version. Sans numéro : sert à savoir si le partage est installé.
create or replace function public.partage_lire(p uuid default null, p_version bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d text := public.partage_mon_droit(p);
begin
  if d is null then return null; end if;
  return (select jsonb_build_object('version', x.version, 'donnees', case when x.version = p_version then null else x.donnees end, 'droit', d,
    'membres', (select jsonb_agg(jsonb_build_object('u', m.user_id, 'nom', m.nom, 'droit', m.droit, 'moi', m.user_id = (select auth.uid())) order by m.droit <> 'proprio', m.user_id) from public.partages_membres m where m.partage = p))
    from public.partages x where x.id = p);
end $$;

-- Rend faux si quelqu'un d'autre a écrit entre-temps.
create or replace function public.partage_ecrire(p uuid, p_version bigint, p_donnees text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.partage_mon_droit(p), '') not in ('proprio', 'modifier') then raise exception 'interdit' using errcode = '42501'; end if;
  update public.partages set version = version + 1, donnees = p_donnees where id = p and version = p_version;
  return found;
end $$;

-- « p_jeton » : l'empreinte SHA-256 du mot de passe de l'invitation. Elle sert une fois, pendant 7 jours.
create or replace function public.partage_inviter(p uuid, p_jeton text, p_droit text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.partage_mon_droit(p), '') <> 'proprio' then raise exception 'interdit' using errcode = '42501'; end if;
  delete from public.partages_invitations where fin < now();
  if (select count(*) from public.partages_invitations where partage = p) >= 20 then raise exception 'trop'; end if;
  insert into public.partages_invitations values (p_jeton, p, p_droit, now() + interval '7 days');
end $$;

create or replace function public.partage_entrer(p_jeton text, p_nom text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := (select auth.uid()); i public.partages_invitations;
begin
  if moi is null or not public.session_complete() then raise exception 'interdit' using errcode = '42501'; end if;
  delete from public.partages_invitations where jeton = p_jeton and fin > now() returning * into i;
  if i.partage is null then return null; end if;
  if (select count(*) from public.partages_membres where partage = i.partage) >= 30 then raise exception 'trop'; end if;
  insert into public.partages_membres values (i.partage, moi, i.droit, p_nom) on conflict do nothing;
  return i.partage;
end $$;

-- Le nom de la personne, chiffré avec la clé du classeur : la base ne sait pas le lire.
create or replace function public.partage_nom(p uuid, p_nom text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.partage_mon_droit(p) is null then raise exception 'interdit' using errcode = '42501'; end if;
  update public.partages_membres set nom = p_nom where partage = p and user_id = (select auth.uid());
end $$;

-- Changer le droit d'une personne, ou la retirer (droit vide). Chacun peut se retirer soi-même ; le propriétaire arrête le partage.
create or replace function public.partage_droit(p uuid, p_qui uuid, p_droit text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare d text := public.partage_mon_droit(p);
begin
  if d is null or d <> 'proprio' and (p_droit is not null or p_qui <> (select auth.uid())) then raise exception 'interdit' using errcode = '42501'; end if;
  if p_droit is null then delete from public.partages_membres where partage = p and user_id = p_qui and droit <> 'proprio';
  elsif p_droit in ('modifier', 'lire') then update public.partages_membres set droit = p_droit where partage = p and user_id = p_qui and droit <> 'proprio';
  else raise exception 'droit'; end if;
end $$;

create or replace function public.partage_supprimer(p uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.partage_mon_droit(p), '') <> 'proprio' then raise exception 'interdit' using errcode = '42501'; end if;
  delete from public.partages where id = p;
end $$;

revoke execute on function public.partage_mon_droit(uuid), public.partage_creer(text, text), public.partage_lire(uuid, bigint), public.partage_ecrire(uuid, bigint, text), public.partage_inviter(uuid, text, text),
  public.partage_entrer(text, text), public.partage_nom(uuid, text), public.partage_droit(uuid, uuid, text), public.partage_supprimer(uuid) from public, anon;
grant execute on function public.partage_creer(text, text), public.partage_lire(uuid, bigint), public.partage_ecrire(uuid, bigint, text), public.partage_inviter(uuid, text, text),
  public.partage_entrer(text, text), public.partage_nom(uuid, text), public.partage_droit(uuid, uuid, text), public.partage_supprimer(uuid) to authenticated;
