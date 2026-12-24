-- Fotos prontas da caneca (sem fundo) para a vitrine da loja: a página não precisa mais montar o 3D de cada modelo.
alter table public.caneca_facil_artes add column if not exists fotos_loja jsonb not null default '[]';
