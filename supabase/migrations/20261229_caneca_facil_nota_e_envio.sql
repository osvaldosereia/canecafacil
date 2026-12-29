-- Nota fiscal (Bling) e etiqueta de envio (Melhor Envio) de cada pedido, e as escolhas do dono para emitir.
alter table public.caneca_facil_pedidos add column if not exists nota jsonb, add column if not exists envio jsonb;
alter table public.caneca_facil_vitrine add column if not exists fiscal jsonb not null default '{}';
-- o PDF e o XML da nota ficam no mesmo lugar privado das artes dos pedidos
update storage.buckets set allowed_mime_types = array['image/webp', 'image/jpeg', 'application/pdf', 'application/xml'] where id = 'caneca-pedidos';
