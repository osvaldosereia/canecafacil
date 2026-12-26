-- Cupons, ofertas, presente, avaliações, orçamentos, lembretes e visitas. Só as funções (service_role) leem e gravam.
alter table public.caneca_facil_vitrine add column if not exists vendas jsonb not null default '{}'; -- ofertas, medição e páginas da loja
alter table public.caneca_facil_pedidos add column if not exists extras jsonb not null default '{}'; -- subtotal, desconto, cupom, presente
-- caneca_facil_pedidos.total passa a ser o valor final sem o frete: canecas - desconto + presente

create table if not exists public.caneca_facil_cupons (
  codigo text primary key check (codigo ~ '^[A-Z0-9]{3,20}$'),
  criado_em timestamptz not null default now(),
  tipo text not null check (tipo in ('porcento', 'valor', 'frete')),
  valor int not null default 0,      -- por cento, ou centavos
  minimo int not null default 0,     -- centavos em canecas
  limite int,                        -- pedidos no total; null = sem limite
  por_cliente int,                   -- pedidos por CPF; null = sem limite
  vence date,                        -- vale até o fim deste dia, em Brasília
  ativo boolean not null default true
);

create table if not exists public.caneca_facil_avaliacoes (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  pedido text references public.caneca_facil_pedidos (id) on delete set null,
  modelo text not null,
  titulo text not null default '',
  nome text not null,
  nota int not null check (nota between 1 and 5),
  texto text not null default '',
  foto text,                         -- no balde privado; a cópia pública só existe depois de publicada
  publica boolean not null default false,
  foto_publica text,
  teste boolean not null default false,
  unique (pedido, modelo)
);
create index if not exists caneca_facil_avaliacoes_publicas on public.caneca_facil_avaliacoes (criado_em desc) where publica;

create table if not exists public.caneca_facil_carrinhos (
  id uuid primary key,               -- o aparelho
  mudou_em timestamptz not null default now(),
  nome text not null,
  whatsapp text not null default '',
  email text not null default '',
  itens jsonb not null,
  total int not null,
  lembrado_em timestamptz
);

create table if not exists public.caneca_facil_orcamentos (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  nome text not null,
  empresa text not null default '',
  whatsapp text not null,
  email text not null default '',
  quantidade int not null,
  para_quando date,
  mensagem text not null default '',
  situacao text not null default 'novo' check (situacao in ('novo', 'respondido', 'fechado', 'perdido')),
  anotacao text not null default ''
);

create table if not exists public.caneca_facil_datas (
  id uuid primary key default gen_random_uuid(),
  pedido text not null references public.caneca_facil_pedidos (id) on delete cascade,
  nome text not null,                -- de quem ou do quê: "aniversário da mãe"
  dia int not null check (dia between 1 and 31),
  mes int not null check (mes between 1 and 12),
  lembrado_em timestamptz
);
create index if not exists caneca_facil_datas_pedido on public.caneca_facil_datas (pedido);

create table if not exists public.caneca_facil_visitas (
  dia date not null,
  modelo text not null default '',   -- vazio: visita à loja
  total int not null default 0,
  primary key (dia, modelo)
);
create or replace function public.caneca_facil_visita(p_modelo text)
returns void language sql security definer set search_path to '' as $$
  insert into public.caneca_facil_visitas as v (dia, modelo, total)
  values ((now() at time zone 'America/Sao_Paulo')::date, p_modelo, 1)
  on conflict (dia, modelo) do update set total = v.total + 1;
$$;
revoke all on function public.caneca_facil_visita(text) from public, anon, authenticated;
grant execute on function public.caneca_facil_visita(text) to service_role;

alter table public.caneca_facil_cupons enable row level security;
alter table public.caneca_facil_avaliacoes enable row level security;
alter table public.caneca_facil_carrinhos enable row level security;
alter table public.caneca_facil_orcamentos enable row level security;
alter table public.caneca_facil_datas enable row level security;
alter table public.caneca_facil_visitas enable row level security;
revoke all on public.caneca_facil_cupons, public.caneca_facil_avaliacoes, public.caneca_facil_carrinhos,
  public.caneca_facil_orcamentos, public.caneca_facil_datas, public.caneca_facil_visitas from anon, authenticated;

-- fotos das avaliações publicadas
update storage.buckets set allowed_mime_types = array['image/webp', 'image/jpeg', 'video/mp4'] where id = 'caneca-facil';
