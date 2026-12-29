// Relatórios: as vendas pagas no tempo e o que mais sai. Tudo vem dos pedidos; os de teste não entram.

import { el } from "./ui.js";
import { SUA_MARCA, emReais } from "../carrinho.js";
import { emPlanilha, pedacosDoPeriodo, relatorioDeVendas } from "../pedido.js";
import { lerPedidos } from "./pedidos.js";
import { baixarTexto, botao, cabeca, comResultado, dia, mostrar, pedir, plural } from "./base.js";

const PERIODOS = [[7, "7 dias"], [30, "30 dias"], [90, "90 dias"], [365, "12 meses"], [0, "Tudo"]];
let periodo = 30;

const numero = (rotulo, valor, nota) => el("div", { class: "numero" }, el("span", {}, rotulo), el("strong", {}, valor), nota && el("span", { class: "mini" }, nota));

function grafico(pedacos) {
  const maior = Math.max(...pedacos.map((f) => f.total), 0);
  if (!maior) return el("p", { class: "mini" }, "Nenhuma venda paga neste período.");
  const base = 10 ** Math.floor(Math.log10(maior)), teto = [1, 2, 4, 5, 10].map((k) => k * base).find((v) => v >= maior);
  const dica = el("p", { class: "mini dica-grafico", "aria-live": "polite" }, "Toque numa barra para ver o valor.");
  const escrito = (f) => `${f.nome}: ${emReais(f.total)}, ${plural(f.pedidos, "pedido", "pedidos")}`;
  const contar = (f) => () => { dica.textContent = escrito(f); };
  return el("div", {},
    el("div", { class: "grafico" }, el("div", { class: "eixo-y", "aria-hidden": "true" }, el("span", {}, emReais(teto)), el("span", {}, emReais(Math.round(teto / 2))), el("span", {}, "0")),
      el("div", { class: "barras-tempo" }, pedacos.map((f) => el("button", { type: "button", "aria-label": escrito(f), onclick: contar(f), onpointerenter: contar(f), onfocus: contar(f) }, el("i", { style: `height:${(f.total / teto) * 100}%` }))))),
    el("div", { class: "eixo-x", "aria-hidden": "true" }, el("span", {}, pedacos[0].nome), el("span", {}, pedacos.length > 2 && pedacos[Math.floor(pedacos.length / 2)].nome), el("span", {}, pedacos.at(-1).nome)), dica);
}

function barras(titulo, lista, { quantas = 10, link } = {}) {
  const maior = Math.max(...lista.map((g) => g.qtd), 1);
  return el("section", { class: "cartao" }, el("h2", {}, titulo), lista.length ? el("ul", { class: "barras" }, lista.slice(0, quantas).map((g) => el("li", {},
    link ? el("a", { href: link(g), target: "_blank", rel: "noopener" }, g.nome) : el("span", {}, g.nome), el("span", { class: "trilho", "aria-hidden": "true" }, el("i", { style: `width:${Math.max(3, (g.qtd / maior) * 100)}%` })), el("b", {}, String(g.qtd)), el("span", { class: "mini" }, emReais(g.valor)))))
    : el("p", { class: "mini" }, "Nada neste período."));
}

export async function telaRelatorios() {
  const [pedidos, { produtos }] = await Promise.all([lerPedidos(), pedir({ acao: "produtos" })]);
  const categorias = new Map([...produtos.map((p) => [p.id, p.categoria]), [SUA_MARCA.modelo, "Empresas e profissionais"]]);
  const inicioDe = (atras) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - atras); return d; };
  const calcular = (vezes = 0) => (periodo ? relatorioDeVendas(pedidos, inicioDe(periodo * (vezes + 1) - 1), inicioDe(periodo * vezes - 1), (m) => categorias.get(m)) : relatorioDeVendas(pedidos, new Date(0), inicioDe(-1), (m) => categorias.get(m)));
  const { lugar, atualizar } = comResultado(() => {
    const r = calcular(), antes = periodo ? calcular(1) : null;
    const nota = !antes ? "" : antes.total ? `${r.total >= antes.total ? "+" : "−"}${Math.abs(Math.round((r.total / antes.total - 1) * 100))}% do período anterior` : "nada no período anterior";
    return [
      el("div", { class: "numeros" }, numero("Vendas pagas", emReais(r.total), nota), numero("Pedidos", String(r.vendas.length), r.vendas.length > 0 && `média de ${emReais(Math.round(r.total / r.vendas.length))}`), numero("Canecas", String(r.canecas)),
        numero("Frete cobrado", emReais(r.frete), "já dentro das vendas"), numero("Descontos dados", emReais(r.desconto))),
      el("section", { class: "cartao" }, el("h2", {}, "Vendas no período"), grafico(pedacosDoPeriodo(periodo, r.vendas))),
      el("div", { class: "pares" }, barras("Canecas mais vendidas", r.caneca, { link: (g) => `../#modelo/${g.chave}` }), barras("Por categoria", r.categoria), barras("Personalizada ou como na foto", r.personalizacao), barras("Por estado", r.estado, { quantas: 27 })),
    ];
  });
  const periodos = el("div", { class: "periodos", role: "group", "aria-label": "Período" }, PERIODOS.map(([d, nome]) => el("button", { type: "button", "aria-pressed": String(d === periodo), onclick: (e) => {
    periodo = d;
    for (const b of periodos.children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
    atualizar();
  } }, nome)));
  mostrar("relatorios", "Relatórios", cabeca("Relatórios", botao("Baixar planilha", () => baixarTexto("vendas-caneca-facil.csv", emPlanilha([
    ["Pedido", "Data", "Cliente", "Cidade", "UF", "Caneca", "Categoria", "Personalização", "Quantidade", "Preço", "Total"],
    ...calcular().vendas.flatMap((p) => p.itens.map((i) => [p.numero, dia(p.criado_em), p.cliente.nome, p.endereco.cidade, p.endereco.uf, i.titulo, categorias.get(i.modelo) ?? "", (i.resumo ?? []).join(" / "), i.qtd, emReais(i.preco ?? 0), emReais((i.preco ?? 0) * i.qtd)])),
  ])), { desenho: "baixar" })), periodos, lugar);
}
