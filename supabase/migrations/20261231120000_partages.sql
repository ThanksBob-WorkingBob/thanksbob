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
