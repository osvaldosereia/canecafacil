-- Cada tema da equipe ganha orientações, o que o robô entendeu e uma estratégia por arte: [{ id, nome, para_quem, caminho, frase, visual, estilo, jeito, troca }].
alter table public.caneca_facil_robo_ideias
  add column if not exists orientacoes text not null default '' check (length(orientacoes) <= 2000),
  add column if not exists analise text not null default '',
  add column if not exists estrategias jsonb not null default '[]';
