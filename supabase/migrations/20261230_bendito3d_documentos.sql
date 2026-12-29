-- Nota fiscal e etiqueta de envio dos pedidos da loja irmã, o Bendito3D. O pedido em si mora lá (Cloudflare):
-- aqui fica só o que a emissão precisa, com as mesmas travas das canecas. Só as funções do servidor leem e gravam.
create table if not exists public.bendito3d_documentos (
  id text primary key check (id ~ '^[0-9a-f]{48}$'),
  numero text not null unique,
  criado_em timestamptz not null default now(),
  situacao text not null, total integer not null check (total >= 0), frete integer check (frete >= 0),
  rastreio text not null default '', teste boolean not null default false,
  cliente jsonb not null, endereco jsonb not null, itens jsonb not null, extras jsonb not null default '{}',
  nota jsonb, envio jsonb
);
alter table public.bendito3d_documentos enable row level security;
revoke all on public.bendito3d_documentos from anon, authenticated;
