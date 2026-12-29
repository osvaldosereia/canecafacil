// As artes prontas que empresas e profissionais escolhem no lado 2 da caneca. Nascem quando um cliente pede uma nova; daqui a equipe tira as que não ficaram boas.

import { CIDADES } from "../cidades.js";
import { ENFEITES, TIPOS_DE_ARTE, TRACOS, arquivoDaArte } from "../artes-prontas.js";
import { AREAS } from "../temas-empresas.js";
import { SUPABASE, urlArquivo } from "../lib/nuvem.js";
import { aviso, el, perguntar } from "./ui.js";
import { botao, cabeca, dia, link, mostrar, pedir, plural, vazio } from "./base.js";

const nomeDaChave = {
  cidade: (c) => { const x = CIDADES.get(c); return x ? `${x.nome}, ${x.uf}` : c; },
  area: (c) => AREAS.find((a) => a.id === c)?.nome ?? c,
  enfeite: (c) => ENFEITES[c] ?? c,
};

export async function telaArtesDeEmpresas() { render((await pedir({ acao: "empresas_artes" })).artes); }

function render(artes) {
  const cartao = (a) => {
    const nome = nomeDaChave[a.tipo](a.chave), url = urlArquivo(arquivoDaArte(a.id));
    return el("figure", { class: "arte-empresa" }, el("a", { href: url, target: "_blank", rel: "noopener" }, el("img", { src: `${SUPABASE}/storage/v1/render/image/public/caneca-facil/${arquivoDaArte(a.id)}?width=400&quality=70`, alt: `Arte: ${nome}`, loading: "lazy", width: 208, height: 157 })),
      el("figcaption", {}, el("strong", {}, nome), el("span", { class: "mini" }, `${TRACOS[a.traco] ?? a.traco}, ${dia(a.criada_em)}`),
        botao("Tirar da lista", async () => {
          if (!await perguntar({ titulo: "Tirar esta arte?", texto: "Os clientes deixam de ver. Quem já comprou com ela não perde nada.", ok: "Tirar", perigo: true })) return;
          render((await pedir({ acao: "empresas_arte_esconder", id: a.id })).artes);
          aviso("Arte fora da lista.");
        }, { classe: "texto-perigo", desenho: "lixo" })));
  };
  const grupos = ["enfeite", "cidade", "area"].map((tipo) => [tipo, artes.filter((a) => a.tipo === tipo)]).filter(([, l]) => l.length);
  mostrar("empresas", "Artes de empresas", cabeca("Artes de empresas", link("Criar na loja", "../#empresas", { fora: true })),
    el("p", { class: "mini" }, "São as artes do lado 2 em “Para a sua empresa”. Quando um cliente cria uma arte de cidade, profissão ou enfeite, ela fica pronta para os próximos. As ideias livres são só de quem pediu e não aparecem aqui."),
    grupos.length ? grupos.map(([tipo, lista]) => el("section", {}, el("h2", {}, `${TIPOS_DE_ARTE[tipo]} (${plural(lista.length, "arte", "artes")})`), el("div", { class: "grade-artes-empresa" }, lista.map(cartao))))
      : vazio("Nenhuma arte ainda", "A primeira aparece aqui quando alguém criar uma arte na página de empresas."));
}
