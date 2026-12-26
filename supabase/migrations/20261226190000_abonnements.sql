-- Comptes : gérés par Supabase Auth. Ici, seulement l'abonnement et la dépense du mois.
-- Aucune discussion n'est enregistrée.

create table public.abonnements (
  user_id uuid primary key references auth.users on delete cascade,
  client text unique,          -- identifiant Stripe
  abonnement text,             -- identifiant Stripe
  statut text not null default 'aucun',
  fin timestamptz,             -- fin de la période payée
  arret boolean not null default false,
  maj timestamptz not null default now()
);

create table public.consommation (
  user_id uuid not null references auth.users on delete cascade,
  mois date not null,
  cout bigint not null default 0,  -- en millionièmes d'euro
  primary key (user_id, mois)
);

-- Chaque compte ne lit que ses lignes. Personne n'écrit depuis l'application.
alter table public.abonnements enable row level security;
alter table public.consommation enable row level security;
revoke all on public.abonnements, public.consommation from anon, authenticated;
grant select on public.abonnements, public.consommation to authenticated;
grant all on public.abonnements, public.consommation to service_role;
create policy "voir le sien" on public.abonnements for select to authenticated using ((select auth.uid()) = user_id);
create policy "voir la sienne" on public.consommation for select to authenticated using ((select auth.uid()) = user_id);

-- Met de côté le coût maximal d'une réponse, d'un seul geste : deux demandes
-- simultanées ne peuvent pas dépasser le plafond. Renvoie le mois, ou null si refusé.
create function public.reserver(p_user uuid, p_cout bigint, p_plafond bigint) returns date
language plpgsql set search_path = '' as $$
declare m date := date_trunc('month', now() at time zone 'utc')::date; r date;
begin
  if p_cout < 0 or p_cout > p_plafond then return null; end if;
  insert into public.consommation as c (user_id, mois, cout) values (p_user, m, p_cout)
  on conflict (user_id, mois) do update set cout = c.cout + p_cout where c.cout + p_cout <= p_plafond
  returning mois into r;
  return r;
end $$;

-- Remplace la réserve par le coût réel.
create function public.ajuster(p_user uuid, p_mois date, p_ecart bigint) returns void
language sql set search_path = '' as $$
  update public.consommation set cout = greatest(0, cout + p_ecart) where user_id = p_user and mois = p_mois;
$$;

revoke execute on function public.reserver(uuid, bigint, bigint), public.ajuster(uuid, date, bigint) from public, anon, authenticated;
grant execute on function public.reserver(uuid, bigint, bigint), public.ajuster(uuid, date, bigint) to service_role;
