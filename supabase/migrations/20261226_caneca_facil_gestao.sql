-- Gestão da loja: preço próprio de uma caneca (centavos; null = pelo número de personalizações) e dados da loja.
alter table public.caneca_facil_artes add column if not exists preco int check (preco between 100 and 100000);
alter table public.caneca_facil_vitrine add column if not exists loja jsonb not null default '{}';
alter table public.caneca_facil_vitrine alter column dados set default '{}';
