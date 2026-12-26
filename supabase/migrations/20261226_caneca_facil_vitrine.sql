-- Preços e filtros da loja, que a equipe muda no admin (site/lib/vitrine.js). Uma linha só.
create table if not exists public.caneca_facil_vitrine (
  id int primary key default 1 check (id = 1),
  dados jsonb not null
);
alter table public.caneca_facil_vitrine enable row level security;
revoke all on public.caneca_facil_vitrine from anon, authenticated;
