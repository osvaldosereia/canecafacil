-- Os campos que a equipe preenche em cada tema (site/lib/robo.js, DETALHES). `orientacoes` é o texto montado com eles, que a IA lê.
alter table public.caneca_facil_robo_ideias add column if not exists detalhes jsonb not null default '{}';
