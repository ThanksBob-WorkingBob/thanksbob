-- Deux formules : « simple » (4,99 €) et « intensif » (49,99 €). Seul le plafond du mois et la longueur des réponses changent.
alter table public.abonnements add column formule text not null default 'simple' check (formule in ('simple', 'intensif'));
