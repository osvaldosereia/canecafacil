-- Pedidos da loja e equipe do admin. Só as funções (service_role) leem e gravam.
create table if not exists public.caneca_facil_pedidos (
  id text primary key, -- sorteado; quem tem o link acompanha o pedido
  numero bigint generated always as identity (start with 1001) unique,
  criado_em timestamptz not null default now(),
  situacao text not null default 'novo'
    check (situacao in ('novo', 'pago', 'produzido', 'enviado', 'entregue', 'cancelado')),
  historico jsonb not null default '[]',
  cliente jsonb not null,
  endereco jsonb not null,
  itens jsonb not null,
  total int not null,  -- centavos, sem o frete
  frete int,           -- centavos; null = a calcular
  rastreio text not null default '',
  observacao text not null default '',
  teste boolean not null default true -- até a loja abrir
);
create index if not exists caneca_facil_pedidos_recentes on public.caneca_facil_pedidos (criado_em desc);

create table if not exists public.caneca_facil_equipe (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  nome text not null,
  email text not null unique check (email = lower(email)),
  dono boolean not null default false,
  senha text,          -- PBKDF2; null até a pessoa criar a dela
  convite text unique, -- resumo do convite, nunca o próprio
  convite_vence timestamptz
);
create table if not exists public.caneca_facil_sessoes (
  chave text primary key, -- resumo da sessão, nunca a própria
  pessoa uuid not null references public.caneca_facil_equipe (id) on delete cascade,
  vence timestamptz not null
);
create index if not exists caneca_facil_sessoes_pessoa on public.caneca_facil_sessoes (pessoa);

alter table public.caneca_facil_pedidos enable row level security;
alter table public.caneca_facil_equipe enable row level security;
alter table public.caneca_facil_sessoes enable row level security;
revoke all on public.caneca_facil_pedidos, public.caneca_facil_equipe, public.caneca_facil_sessoes from anon, authenticated;

-- Artes dos pedidos: privadas, porque podem ter o rosto de clientes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('caneca-pedidos', 'caneca-pedidos', false, 5242880, array['image/webp'])
on conflict (id) do nothing;
