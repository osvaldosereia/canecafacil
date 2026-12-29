-- Etapas da produção: entre o pagamento e o envio entram "producao" e "embalado".
-- refazer: canecas que saíram com defeito, [{ item, qtd, motivo, em, por, feita_em }].
alter table public.caneca_facil_pedidos drop constraint if exists caneca_facil_pedidos_situacao_check;
alter table public.caneca_facil_pedidos add constraint caneca_facil_pedidos_situacao_check
  check (situacao in ('novo', 'pago', 'producao', 'produzido', 'embalado', 'enviado', 'entregue', 'cancelado'));
alter table public.caneca_facil_pedidos add column if not exists refazer jsonb not null default '[]';
