-- Conexão das duas lojas com o Instagram, por um aplicativo só na Meta. O segredo do aplicativo e os acessos
-- das contas ficam aqui, e só as funções do servidor leem. Comentário e mensagem não são guardados.
create table if not exists public.caneca_facil_meta_app (
  id integer primary key default 1 check (id = 1),
  aplicativo text not null default '', segredo text not null default '', segredo_meta text not null default '',
  verificacao text not null default replace(gen_random_uuid()::text, '-', ''),
  aviso_em timestamptz
);
insert into public.caneca_facil_meta_app (id) values (1) on conflict do nothing;
create table if not exists public.caneca_facil_meta_contas (
  loja text primary key check (loja in ('canecafacil', 'bendito3d')),
  conta text unique, conta_app text, usuario text not null default '', nome text not null default '', seguidores integer,
  acesso text, vence_em timestamptz, renovado_em timestamptz, ligada_em timestamptz,
  permissoes text[] not null default '{}', avisos boolean not null default false,
  aviso jsonb, erro text not null default '',
  pedido text unique, pedido_vence timestamptz
);
insert into public.caneca_facil_meta_contas (loja) values ('canecafacil'), ('bendito3d') on conflict do nothing;
alter table public.caneca_facil_meta_app enable row level security;
alter table public.caneca_facil_meta_contas enable row level security;
revoke all on public.caneca_facil_meta_app, public.caneca_facil_meta_contas from anon, authenticated;

-- o acesso ao Instagram vale 60 dias: todo dia a função renova os que já têm uma semana
select cron.schedule('caneca-facil-meta-v1', '37 9 * * *', $$
  select net.http_post(
    url := 'https://ssbesxgaijknwsjbsbcz.supabase.co/functions/v1/caneca-meta',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"acao":"renovar"}'::jsonb,
    timeout_milliseconds := 60000
  );
$$);
