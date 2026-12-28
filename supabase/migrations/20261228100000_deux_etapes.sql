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
