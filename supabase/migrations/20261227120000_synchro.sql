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
