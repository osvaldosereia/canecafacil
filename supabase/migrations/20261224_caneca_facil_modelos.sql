-- Tags, modelos do site público e o que o cliente pode trocar em cada um; nome nas artes geradas.
alter table public.caneca_facil_artes add column if not exists tags jsonb not null default '[]';
alter table public.caneca_facil_artes add column if not exists modelo boolean not null default false;
alter table public.caneca_facil_artes add column if not exists personalizar jsonb not null default '[]';
alter table public.caneca_facil_geradas add column if not exists titulo text not null default '';
