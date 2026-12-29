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
