-- O mockup passou a ser uma foto por lado: mockup.webp (esquerdo) e mockup-dir.webp (direito, quando existe).
alter table public.caneca_facil_artes add column if not exists mockup_dir boolean not null default false;
