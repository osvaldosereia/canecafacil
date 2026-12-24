-- Avisos por e-mail já tentados em cada pedido: [{ situacao, rastreio, em, ok }].
alter table public.caneca_facil_pedidos add column if not exists emails jsonb not null default '[]';
