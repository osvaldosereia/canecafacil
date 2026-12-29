-- Artes que a IA desenha para um lado da caneca de empresas. As de cidade, área e enfeite servem a todos os clientes:
-- quem chega depois já encontra as prontas. As de tipo "livre" são de quem pediu e não aparecem na lista.
create table if not exists public.caneca_facil_empresas_artes (
  id uuid primary key,
  tipo text not null check (tipo in ('cidade', 'area', 'enfeite', 'livre')),
  chave text,
  traco text not null,
  criada_em timestamptz not null default now(),
  escondida_em timestamptz
);
create index if not exists caneca_facil_empresas_artes_lista on public.caneca_facil_empresas_artes (tipo, chave, criada_em desc) where escondida_em is null;
alter table public.caneca_facil_empresas_artes enable row level security;
revoke all on public.caneca_facil_empresas_artes from anon, authenticated;

-- O que existe de verdade em cada cidade, perguntado uma vez à IA de texto.
create table if not exists public.caneca_facil_cidades (
  chave text primary key,
  dados jsonb not null,
  criada_em timestamptz not null default now()
);
alter table public.caneca_facil_cidades enable row level security;
revoke all on public.caneca_facil_cidades from anon, authenticated;
