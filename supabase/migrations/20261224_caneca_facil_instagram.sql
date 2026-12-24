-- Onde a arte foi publicada no Instagram, e JPG no bucket (o formato das páginas do carrossel).
alter table public.caneca_facil_artes add column if not exists instagram text;
alter table public.caneca_facil_artes add column if not exists instagram_em timestamptz;
update storage.buckets set allowed_mime_types = array['image/webp', 'video/mp4', 'image/jpeg'] where id = 'caneca-facil';
