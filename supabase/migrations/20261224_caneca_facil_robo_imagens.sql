-- Fila por imagem: a equipe envia uma imagem de inspiração (guardada no bucket privado) e o robô escreve o que viu nela.
alter table public.caneca_facil_robo_ideias
  add column if not exists imagem text not null default '',
  add column if not exists leitura text not null default '';
update storage.buckets set allowed_mime_types = array['image/webp', 'image/jpeg'] where id = 'caneca-pedidos';
