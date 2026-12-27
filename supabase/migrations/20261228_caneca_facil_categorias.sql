-- Uma caneca em várias categorias; e "Frases Inspiradoras" passa a ser "Frases".
alter table public.caneca_facil_artes add column if not exists outras_categorias text[] not null default '{}';
update public.caneca_facil_artes set categoria = 'Frases' where categoria = 'Frases Inspiradoras';
update public.caneca_facil_robo_ideias set estrategias = replace(estrategias::text, '"Frases Inspiradoras"', '"Frases"')::jsonb where estrategias::text like '%"Frases Inspiradoras"%';
update public.caneca_facil_robo set ideia = replace(ideia::text, '"Frases Inspiradoras"', '"Frases"')::jsonb where ideia::text like '%"Frases Inspiradoras"%';
update public.caneca_facil_ajustes set dados = jsonb_set(dados, '{categorias}', (select coalesce(jsonb_agg(c order by n), '[]'::jsonb) from jsonb_array_elements(dados->'categorias') with ordinality as x(c, n) where c <> '"Frases Inspiradoras"'::jsonb))
  where id = 1 and dados->'categorias' ? 'Frases Inspiradoras';
