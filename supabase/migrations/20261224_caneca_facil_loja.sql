-- Loja pública: quantas personalizações cada aparelho, conexão e a loja inteira fizeram no dia.
create table if not exists public.caneca_facil_loja_uso (
  dia date not null,
  chave text not null,
  total int not null default 0,
  primary key (dia, chave)
);
alter table public.caneca_facil_loja_uso enable row level security;
revoke all on public.caneca_facil_loja_uso from anon, authenticated;

-- Conta (ou, com p_passo = -1, devolve) uma tentativa em todas as chaves de uma vez.
-- Devolve a primeira chave que já chegou ao limite, ou null se contou.
create or replace function public.caneca_facil_loja_contar(p_chaves text[], p_limites int[], p_passo int default 1)
returns text language plpgsql security definer set search_path to '' as $$
declare
  v_dia date := (now() at time zone 'America/Sao_Paulo')::date;
  v_cheia text;
begin
  perform pg_advisory_xact_lock(hashtext('caneca_facil_loja_uso'));
  if p_passo > 0 then
    select c.chave into v_cheia
    from unnest(p_chaves, p_limites) with ordinality as c(chave, limite, ordem)
    join public.caneca_facil_loja_uso u on u.dia = v_dia and u.chave = c.chave
    where u.total >= c.limite order by c.ordem limit 1;
    if v_cheia is not null then return v_cheia; end if;
  end if;
  delete from public.caneca_facil_loja_uso where dia < v_dia - 1;
  insert into public.caneca_facil_loja_uso as u (dia, chave, total)
  select v_dia, c, greatest(p_passo, 0) from unnest(p_chaves) c
  on conflict (dia, chave) do update set total = greatest(u.total + p_passo, 0);
  return null;
end;
$$;
revoke all on function public.caneca_facil_loja_contar(text[], int[], int) from public, anon, authenticated;
grant execute on function public.caneca_facil_loja_contar(text[], int[], int) to service_role;
