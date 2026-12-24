-- Robô que cria uma arte por hora: o que está ligado e o que ele já fez.
create table if not exists public.caneca_facil_robo_ajustes (
  id int primary key default 1 check (id = 1),
  ligado boolean not null default false,
  publicar boolean not null default false, -- desligado, a caneca fica pronta mas escondida do site
  chave text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') -- só o relógio conhece
);
insert into public.caneca_facil_robo_ajustes default values on conflict do nothing;

create table if not exists public.caneca_facil_robo (
  id text primary key default gen_random_uuid()::text, -- o mesmo id da arte, quando ela fica pronta
  criado_em timestamptz not null default now(),
  situacao text not null default 'criando' check (situacao in ('criando', 'gerada', 'reprovada', 'falhou', 'pronta')),
  sorteio jsonb not null default '{}',
  ideia jsonb not null default '{}',
  motivo text not null default '',
  tentativas int not null default 0,
  uso jsonb not null default '[]' -- tokens gastos em cada etapa
);
create index if not exists caneca_facil_robo_recentes on public.caneca_facil_robo (criado_em desc);
alter table public.caneca_facil_robo_ajustes enable row level security;
alter table public.caneca_facil_robo enable row level security;
revoke all on public.caneca_facil_robo_ajustes, public.caneca_facil_robo from anon, authenticated;

-- Abre a vez de uma arte nova. Devolve o id, ou null se o limite do dia acabou.
create or replace function public.caneca_facil_robo_vez(p_limite int)
returns text language plpgsql security definer set search_path to '' as $$
declare v_id text;
begin
  perform pg_advisory_xact_lock(hashtext('caneca_facil_robo'));
  if (select count(*) from public.caneca_facil_robo
      where (criado_em at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date) >= p_limite then
    return null;
  end if;
  insert into public.caneca_facil_robo default values returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.caneca_facil_robo_vez(int) from public, anon, authenticated;
grant execute on function public.caneca_facil_robo_vez(int) to service_role;

-- De hora em hora. Desligado, não chama ninguém.
select cron.schedule('caneca-facil-robo-v1', '11 * * * *', $$
  select net.http_post(
    url := 'https://ssbesxgaijknwsjbsbcz.supabase.co/functions/v1/caneca-robo',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Origin', 'https://www.canecafacil.com.br', 'x-robo', a.chave),
    body := '{"acao":"criar"}'::jsonb)
  from public.caneca_facil_robo_ajustes a where a.ligado
$$);
