-- A faixa de propaganda no rodapé dos e-mails, editada no admin. Vazio: vale o texto padrão.
alter table public.caneca_facil_vitrine add column if not exists propaganda jsonb;
