-- O que o pesquisador do robô achou na internet: assuntos e visuais para as próximas canecas.
create table if not exists public.caneca_facil_robo_pesquisas (
  id bigint generated always as identity primary key,
  criada_em timestamptz not null default now(),
  foco text not null,
  achados jsonb not null default '[]', -- [{ assunto, publico, grupo, por_que, visual, fonte }]
  uso jsonb not null default '{}'
);
alter table public.caneca_facil_robo_pesquisas enable row level security;
revoke all on public.caneca_facil_robo_pesquisas from anon, authenticated;
