-- Canecas de empresas: mais uma opção no lado direito, só um nome com decoração (loja/artes-prontas.js).
alter table public.caneca_facil_empresas_artes drop constraint caneca_facil_empresas_artes_tipo_check;
alter table public.caneca_facil_empresas_artes add constraint caneca_facil_empresas_artes_tipo_check
  check (tipo in ('marca', 'soNome', 'pessoa', 'cidade', 'frase', 'imagem', 'area', 'enfeite', 'livre'));
