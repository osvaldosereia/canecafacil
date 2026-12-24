-- Vídeo da caneca girando, guardado junto da arte (caminho do arquivo no bucket; nulo = sem vídeo).
alter table public.caneca_facil_artes add column if not exists video text;
alter table public.caneca_facil_geradas add column if not exists video text;
update storage.buckets set allowed_mime_types = array['image/webp', 'video/mp4'] where id = 'caneca-facil';
