-- Deux formules : « simple » (2,99 €) et « intensif » (49,99 €). Changent : les IA proposées, le plafond du mois et la longueur des réponses.
alter table public.abonnements add column formule text not null default 'simple' check (formule in ('simple', 'intensif'));
