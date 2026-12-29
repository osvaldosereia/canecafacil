-- Canecas de empresas: a IA cria a arte de cada lado. Os tipos novos são as opções da tela (loja/artes-prontas.js); os antigos continuam por causa das artes já feitas.
alter table public.caneca_facil_empresas_artes drop constraint caneca_facil_empresas_artes_tipo_check;
alter table public.caneca_facil_empresas_artes add constraint caneca_facil_empresas_artes_tipo_check
  check (tipo in ('marca', 'pessoa', 'cidade', 'frase', 'imagem', 'area', 'enfeite', 'livre'));
