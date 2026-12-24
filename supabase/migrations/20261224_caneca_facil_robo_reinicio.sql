-- Reiniciar a contagem do dia: só contam as artes criadas depois de `reiniciado_em`.
alter table public.caneca_facil_robo_ajustes add column if not exists reiniciado_em timestamptz;
create or replace function public.caneca_facil_robo_vez(p_limite integer)
 returns text language plpgsql security definer set search_path to ''
as $function$
declare v_id text;
begin
  perform pg_advisory_xact_lock(hashtext('caneca_facil_robo'));
  if (select count(*) from public.caneca_facil_robo
      where (criado_em at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date
        and criado_em >= coalesce((select reiniciado_em from public.caneca_facil_robo_ajustes where id = 1), '-infinity')) >= p_limite then
    return null;
  end if;
  insert into public.caneca_facil_robo default values returning id into v_id;
  return v_id;
end;
$function$;
