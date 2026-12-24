-- O que a equipe muda no robô pelo admin: intervalo, temas, proporção de personalizáveis e pedidos (site/lib/robo.js).
alter table public.caneca_facil_robo_ajustes add column if not exists opcoes jsonb not null default '{}';
