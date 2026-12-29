// Abertura da página de empresas (#empresas): os modelos que o robô cria, com marcas inventadas. Escolher um abre a tela de montar (marca.js) já preenchida.

import { $, el, lembrar, pedir } from "./base.js";
import { emReais } from "./carrinho.js";
import { loja } from "./sacola.js";
import { normalizarMarca } from "./arte-empresa.js";
import { FORMATOS, usarModelo } from "./modelos-empresas.js";
import { AREAS } from "./temas-empresas.js";
import { urlArquivo } from "./lib/nuvem.js";

const POR_VEZ = 12;
const lerJson = (chave) => { try { return JSON.parse(lembrar(chave)); } catch { return null; } };
let emMaos = null; // o rascunho desta visita, para quem navega sem guardar nada no aparelho
/** O que a pessoa está montando: { ler(), guardar(d) }. */
export const rascunho = {
  ler: () => normalizarMarca(emMaos ?? lerJson("caneca-marca")),
  comecou: () => Boolean(emMaos ?? lerJson("caneca-marca")),
  guardar: (d) => { emMaos = d; lembrar("caneca-marca", JSON.stringify(d)); },
};

let carregando = null; // a lista vale para a visita inteira
const buscar = () => (carregando ??= pedir({ acao: "modelos_de_empresas" }).then((r) => r.modelos).catch((e) => { carregando = null; throw e; }));
let area = "", mostrados = POR_VEZ; // continuam iguais para quem volta

function escolher(modelo) {
  const { rascunho: novo, meus } = usarModelo(rascunho.ler(), modelo, lerJson("caneca-marca-meus") ?? {});
  lembrar("caneca-marca-meus", JSON.stringify(meus));
  rascunho.guardar(novo);
  location.hash = "empresas/montar";
}

export function telaGaleria({ vale, preco }) {
  const grade = el("div", { class: "modelos-empresa" }), situacao = el("p", { class: "tent", role: "status" }, "Buscando os modelos…");
  const mais = el("button", { type: "button", class: "largo", hidden: true, onclick: () => { mostrados += POR_VEZ; mostrar(); } }, "Mostrar mais modelos");
  const filtro = el("label", { class: "filtro-area", hidden: true }, "Qual é a sua área?");
  let modelos = [];
  const cartao = (m, i) => {
    const nomeDaArea = AREAS.find((x) => x.id === m.area)?.nome ?? "", formato = FORMATOS[m.formato]?.nome ?? "";
    return el("button", { type: "button", class: "modelo-empresa", "aria-label": `Usar o modelo ${m.titulo}: ${formato}. ${nomeDaArea}`, onclick: () => escolher(m) },
      el("span", { class: "dois-lados" }, m.fotos.map((f) => el("img", { src: urlArquivo(f), alt: "", width: 400, height: 400, loading: i < 4 ? "eager" : "lazy", decoding: "async" }))),
      el("b", {}, formato), el("small", {}, nomeDaArea), el("span", { class: "usar" }, "Usar este modelo"));
  };
  function mostrar() {
    const lista = area ? modelos.filter((m) => m.area === area) : modelos;
    grade.replaceChildren(...lista.slice(0, mostrados).map(cartao));
    mais.hidden = lista.length <= mostrados;
  }
  const doZero = (forte) => el("a", { class: forte ? "bt forte" : "bt", href: "#empresas/montar" }, rascunho.comecou() ? "Continuar a minha caneca" : "Criar do zero");
  $("#personalizar").replaceChildren(
    el("a", { class: "volta", href: "#modelos" }, "Voltar às canecas"),
    el("div", { class: "galeria-empresas" },
      el("h1", { tabindex: "-1" }, "Canecas para a sua empresa"),
      el("p", { class: "chamada" }, "Escolha um modelo e troque pela sua logo e os seus dados. Ou crie do zero: no outro lado, escreva o que você imagina, e a arte é criada na hora."),
      el("div", { class: "lin acoes-galeria" }, el("p", { class: "preco" }, emReais(preco), " ", el("small", {}, "cada, a partir de 1 caneca")), doZero(false)),
      filtro, situacao, grade, mais,
      el("p", { class: "tent" }, "As marcas e os contatos dos modelos são inventados. Só os seus dados são impressos."),
      loja.vendas.empresas !== null && el("p", { class: "tent" }, "Precisa de muitas canecas? ", el("a", { href: "#orcamento" }, "Peça um orçamento"))));
  buscar().then((lista) => {
    if (!vale()) return;
    modelos = lista;
    situacao.hidden = modelos.length > 0;
    situacao.textContent = "Os modelos estão a caminho. Enquanto isso, você já pode criar a sua do zero.";
    const areas = AREAS.filter((x) => modelos.some((m) => m.area === x.id));
    if (modelos.length > 8 && areas.length > 2) {
      filtro.append(el("select", { name: "area", onchange: (e) => { area = e.target.value; mostrados = POR_VEZ; mostrar(); } }, el("option", { value: "" }, "Todas as áreas"), areas.map((x) => el("option", { value: x.id, selected: x.id === area }, x.nome))));
      filtro.hidden = false;
    } else area = "";
    mostrar();
  }).catch(() => { if (vale()) situacao.textContent = "Não consegui buscar os modelos. Confira a internet, ou monte a sua do zero."; });
}
