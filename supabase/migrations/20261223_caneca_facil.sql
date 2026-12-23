-- Caneca Fácil: acervo, ajustes e contagem diária de imagens.
-- Só a função caneca-studio (service_role) acessa; os arquivos do bucket são públicos para leitura.

create table if not exists public.caneca_facil_artes (
  id text primary key,
  titulo text not null,
  categoria text not null default '',
  criado_em timestamptz not null default now(),
  medidas jsonb,
  comandos jsonb not null default '[]',
  extra text not null default '',
  excluida_em timestamptz -- excluir só esconde: dá para recuperar
);

create table if not exists public.caneca_facil_ajustes (
  id int primary key check (id = 1),
  dados jsonb not null
);

create table if not exists public.caneca_facil_uso (
  dia date primary key,
  total int not null
);

alter table public.caneca_facil_artes enable row level security;
alter table public.caneca_facil_ajustes enable row level security;
alter table public.caneca_facil_uso enable row level security;

-- Conta uma imagem no dia; devolve false quando o limite já foi atingido.
create or replace function public.caneca_facil_contar_imagem(p_limite int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
begin
  insert into public.caneca_facil_uso as u (dia, total)
  values ((now() at time zone 'America/Sao_Paulo')::date, 1)
  on conflict (dia) do update set total = u.total + 1 where u.total < p_limite
  returning u.total into v_total;
  return v_total is not null;
end;
$$;

revoke all on function public.caneca_facil_contar_imagem(int) from public, anon, authenticated;
grant execute on function public.caneca_facil_contar_imagem(int) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('caneca-facil', 'caneca-facil', true, 8388608, array['image/webp'])
on conflict (id) do nothing;
