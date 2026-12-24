-- Ideias da equipe para o robô: cada uma com quantas artes criar.
create table if not exists public.caneca_facil_robo_ideias (
  id uuid primary key default gen_random_uuid(),
  criada_em timestamptz not null default now(),
  texto text not null check (length(texto) between 3 and 500),
  quantas int not null default 1 check (quantas between 1 and 20),
  ativa boolean not null default true
);
alter table public.caneca_facil_robo_ideias enable row level security;
revoke all on public.caneca_facil_robo_ideias from anon, authenticated;
alter table public.caneca_facil_robo add column if not exists pedida uuid references public.caneca_facil_robo_ideias (id) on delete set null;
create index if not exists caneca_facil_robo_pedida on public.caneca_facil_robo (pedida) where pedida is not null;
