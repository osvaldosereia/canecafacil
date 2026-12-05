-- Acervo permanente de canecas: cada item liga o mockup à arte aberta para impressão.
-- Os arquivos ficam em bucket próprio e NÃO entram na limpeza de 15 dias do estúdio.

create table if not exists public.caneca_acervo (
  id uuid primary key default gen_random_uuid(),
  job_id uuid,
  job_version integer,
  title text not null check (char_length(title) between 1 and 120),
  theme text not null default '' check (char_length(theme) <= 60),
  tags text[] not null default '{}'::text[],
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovada', 'arquivada')),
  favorite boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 1000),
  art_path text not null,
  mockup_path text,
  print_count integer not null default 0 check (print_count >= 0),
  last_printed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists caneca_acervo_job_version_idx
  on public.caneca_acervo (job_id, job_version)
  where job_id is not null;
create index if not exists caneca_acervo_created_idx on public.caneca_acervo (created_at desc);
create index if not exists caneca_acervo_theme_status_idx on public.caneca_acervo (theme, status);
create index if not exists caneca_acervo_tags_idx on public.caneca_acervo using gin (tags);

create table if not exists public.caneca_acervo_prints (
  id uuid primary key default gen_random_uuid(),
  acervo_id uuid not null references public.caneca_acervo(id) on delete cascade,
  printed_at timestamptz not null default now(),
  reprint boolean not null default false,
  reason text not null default '' check (char_length(reason) <= 300)
);
create index if not exists caneca_acervo_prints_item_idx
  on public.caneca_acervo_prints (acervo_id, printed_at desc);

alter table public.caneca_acervo enable row level security;
alter table public.caneca_acervo_prints enable row level security;
revoke all on table public.caneca_acervo from public, anon, authenticated;
revoke all on table public.caneca_acervo_prints from public, anon, authenticated;
grant select, insert, update, delete on table public.caneca_acervo to service_role;
grant select, insert, update, delete on table public.caneca_acervo_prints to service_role;

-- Registra uma impressão e atualiza o contador na mesma transação.
create or replace function public.caneca_acervo_record_print(
  p_id uuid,
  p_reprint boolean default false,
  p_reason text default ''
) returns public.caneca_acervo
language plpgsql
set search_path = public
as $$
declare
  item public.caneca_acervo;
begin
  insert into public.caneca_acervo_prints (acervo_id, reprint, reason)
  values (p_id, coalesce(p_reprint, false), left(coalesce(p_reason, ''), 300));
  update public.caneca_acervo
     set print_count = print_count + 1,
         last_printed_at = now(),
         updated_at = now()
   where id = p_id
   returning * into item;
  return item;
end;
$$;
revoke all on function public.caneca_acervo_record_print(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.caneca_acervo_record_print(uuid, boolean, text) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'caneca-acervo',
  'caneca-acervo',
  false,
  16777216,
  array['image/webp', 'image/png', 'image/jpeg']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
