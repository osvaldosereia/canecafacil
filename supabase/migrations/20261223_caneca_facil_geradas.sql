-- Toda imagem gerada pela IA fica guardada, com ou sem mockup.
create table if not exists public.caneca_facil_geradas (
  id text primary key,
  criado_em timestamptz not null default now(),
  lado text not null default 'unica',
  tamanho text not null default '',
  comandos jsonb not null default '[]',
  extra text not null default '',
  ajuste text not null default '',
  miniatura boolean not null default false,
  excluida_em timestamptz -- excluir só esconde
);
create index if not exists caneca_facil_geradas_recentes
  on public.caneca_facil_geradas (criado_em desc) where excluida_em is null;
alter table public.caneca_facil_geradas enable row level security;
