-- Modelos de caneca que o robô cria para a página de empresas: uma marca inventada em cada um, para o cliente trocar pela dele.
create table if not exists public.caneca_facil_empresas_modelos (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  extra boolean not null default false, -- pedido no botão do admin: fora da conta do dia
  situacao text not null default 'criando' check (situacao in ('criando', 'gerada', 'falhou', 'pronta')),
  titulo text not null default '',
  pauta jsonb not null default '{}', -- área, formato, fundo, letra e traço
  dados jsonb not null default '{}', -- o rascunho que a tela de empresas abre
  fotos text[] not null default '{}',
  motivo text not null default '',
  tentativas int not null default 0, -- de fazer as fotos
  uso jsonb not null default '[]',
  escondido_em timestamptz
);
create index if not exists caneca_facil_empresas_modelos_recentes on public.caneca_facil_empresas_modelos (criado_em desc);
alter table public.caneca_facil_empresas_modelos enable row level security;
revoke all on public.caneca_facil_empresas_modelos from anon, authenticated;

-- Abre a vez de um modelo novo. `p_devidos`: quantos já deveriam ter dado certo hoje; `p_limite`: quantas tentativas cabem no dia.
-- No botão do admin (p_devidos 1000) o modelo é extra. Devolve o id, ou null se não é hora.
create or replace function public.caneca_facil_empresas_vez(p_devidos int, p_limite int)
returns uuid language plpgsql security definer set search_path to '' as $$
declare
  v_id uuid;
  v_extra boolean := p_devidos >= 1000;
  v_boas int;
  v_todas int;
begin
  perform pg_advisory_xact_lock(hashtext('caneca_facil_empresas_modelos'));
  select count(*) filter (where situacao <> 'falhou'), count(*) into v_boas, v_todas
    from public.caneca_facil_empresas_modelos
    where extra = v_extra and (criado_em at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date;
  if v_boas >= p_devidos or v_todas >= p_limite then return null; end if;
  insert into public.caneca_facil_empresas_modelos (extra) values (v_extra) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.caneca_facil_empresas_vez(int, int) from public, anon, authenticated;
grant execute on function public.caneca_facil_empresas_vez(int, int) to service_role;
