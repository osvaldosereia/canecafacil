// Etiquetas de endereço para colar no pacote.

import { aviso, el } from "./ui.js";
import { lojaCompleta } from "../pedido.js";
import { lerPedidos } from "./pedidos.js";
import { botao, cabeca, cep, data, endereco, escolha, link, mostrar, pedir, plural, telefone, vazio } from "./base.js";

const FORMATOS = { a4: "Folha A4, 4 por folha", rolo: "Etiqueta 10 × 15 cm, 1 por folha" };
const CHAVE = "caneca-etiqueta";
const formatoAtual = () => (FORMATOS[localStorage.getItem(CHAVE)] ? localStorage.getItem(CHAVE) : "a4");

function etiqueta(p, loja) {
  const quem = (titulo, nome, e, fone) => [el("small", {}, titulo), el("strong", {}, nome),
    el("span", {}, `${e.rua}, ${e.numero}${e.complemento ? `, ${e.complemento}` : ""}`), el("span", {}, `${e.bairro ? `${e.bairro}, ` : ""}${e.cidade}/${e.uf}`), el("b", {}, `CEP ${cep(e.cep)}`), fone && el("span", {}, telefone(fone))];
  return el("div", { class: "etiqueta" }, el("div", { class: "para" }, quem("Destinatário", p.cliente.nome, p.endereco, p.cliente.whatsapp)),
    el("div", { class: "pedido-n" }, `Pedido ${p.numero}`, el("span", {}, "FRÁGIL: caneca de cerâmica")),
    el("div", { class: "de" }, quem("Remetente", loja.nome, loja, loja.telefone)));
}

export async function imprimirEtiquetas(pedidos) {
  if (!pedidos.length) throw new Error("Marque pelo menos um pedido.");
  const { loja } = await pedir({ acao: "loja" });
  if (!lojaCompleta(loja)) throw new Error("Falta o endereço de quem envia. Preencha em Dados da loja, no menu.");
  const formato = formatoAtual();
  const pagina = el("style", {}, formato === "rolo" ? "@page { size: 100mm 150mm; margin: 0; }" : "@page { size: A4; margin: 0; }");
  document.querySelector("#folha-impressao").replaceChildren(pagina, el("div", { class: `etiquetas ${formato}` }, pedidos.map((p) => etiqueta(p, loja))));
  window.print();
}

export async function telaEtiquetas() {
  const [pedidos, { loja }] = await Promise.all([lerPedidos(), pedir({ acao: "loja" })]);
  const lista = pedidos.filter((p) => ["pago", "produzido"].includes(p.situacao));
  const marcados = new Set(lista.filter((p) => p.situacao === "produzido").map((p) => p.id));
  const imprimir = botao("", () => imprimirEtiquetas(lista.filter((p) => marcados.has(p.id))), { classe: "primario", desenho: "imprimir" });
  const contar = () => { imprimir.lastChild.textContent = marcados.size ? `Imprimir ${plural(marcados.size, "etiqueta", "etiquetas")}` : "Imprimir"; imprimir.disabled = !marcados.size; };
  imprimir.append("");
  contar();
  mostrar("etiquetas", "Etiquetas", cabeca("Etiquetas"),
    !lojaCompleta(loja) && el("div", { class: "aviso alerta" }, el("p", {}, "Para imprimir, falta o endereço de quem envia."), link("Preencher dados da loja", "#loja")),
    lista.length ? el("div", { class: "cartao" },
      el("p", { class: "mini" }, "Pedidos pagos que ainda não foram enviados. Os prontos já vêm marcados."),
      el("div", { class: "lista" }, lista.map((p) => el("label", { class: "linha-pedido" },
        el("input", { type: "checkbox", checked: marcados.has(p.id), onchange: (e) => { if (e.target.checked) marcados.add(p.id); else marcados.delete(p.id); contar(); } }),
        el("span", { class: "quem" }, el("strong", {}, `${p.numero}: ${p.cliente.nome}`), el("span", { class: "mini" }, `${data(p.criado_em)}. ${endereco(p.endereco).replaceAll("\n", ", ")}`)),
        el("span", { class: `st ${p.situacao}` }, p.situacao === "pago" ? "Falta produzir" : "Pronto")))),
      el("div", { class: "filtros-lista pe-etiquetas" }, escolha("Papel", Object.entries(FORMATOS), formatoAtual(), { onchange: (e) => localStorage.setItem(CHAVE, e.target.value) }), imprimir))
      : vazio("Nenhuma etiqueta para imprimir", "Quando um pedido for marcado como pago, ele aparece aqui.", link("Ver pedidos", "#pedidos")),
    el("p", { class: "mini nota" }, "Estas são etiquetas de endereço. O frete ainda é pago nos Correios ou na transportadora; quando o Melhor Envio for ligado, a etiqueta já paga sai por aqui também."));
}
