-- Área do cliente: entra por um código enviado ao e-mail, sem senha. Só as funções (service_role) leem e gravam.
create table if not exists public.caneca_facil_clientes (
  email text primary key check (email = lower(email)),
  codigo text,                        -- resumo do código, nunca o próprio
  codigo_vence timestamptz,
  tentativas int not null default 0,
  sessoes jsonb not null default '[]', -- [{ chave: resumo, vence }]
  dados jsonb                          -- dados e endereço para a próxima compra
);
alter table public.caneca_facil_clientes enable row level security;
revoke all on public.caneca_facil_clientes from anon, authenticated;
