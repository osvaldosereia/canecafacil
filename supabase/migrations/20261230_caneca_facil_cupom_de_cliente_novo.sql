-- Cupom que só vale na primeira compra (nenhum pedido com o mesmo CPF, e-mail ou WhatsApp).
alter table public.caneca_facil_cupons add column if not exists novo boolean not null default false;
