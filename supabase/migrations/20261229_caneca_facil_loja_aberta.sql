-- A loja abriu: pedido novo já não é de teste. Os anteriores continuam marcados.
alter table caneca_facil_pedidos alter column teste set default false;
