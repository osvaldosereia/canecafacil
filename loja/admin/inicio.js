// Início: o que precisa de atenção e como estão as vendas.

import { el } from "./ui.js";
import { contarNoMenu } from "./menu.js";
import { emReais } from "../carrinho.js";
import { somarVendas } from "../pedido.js";
import { atrasados, lerPedidos, linhaDoPedido } from "./pedidos.js";
import { cabeca, link, mostrar, pedir, plural, uso } from "./base.js";

export async function telaInicio() {
  const [pedidos, visitas] = await Promise.all([lerPedidos(), pedir({ acao: "visitas" })]);
  for (const [nome, n] of Object.entries(visitas.esperando)) contarNoMenu(nome, n);
  const dia = (atras) => new Date(Date.now() - atras * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const visita = (rotulo, desde) => el("div", { class: "numero" }, el("span", {}, rotulo), el("strong", {}, String(visitas.dias.filter((v) => v.dia >= desde).reduce((s, v) => s + v.total, 0))));
  const conta = (s) => pedidos.filter((p) => p.situacao === s).length;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const antes = (dias) => new Date(hoje.getTime() - dias * 864e5);
  const tarefas = [["novo", "aguardando pagamento"], ["pago", "para produzir"], ["producao", "em produção"], ["produzido", "para embalar"], ["embalado", "para despachar"], ["enviado", "a caminho"]];
  const venda = (rotulo, desde) => {
    const v = somarVendas(pedidos, desde);
    return el("div", { class: "numero" }, el("span", {}, rotulo), el("strong", {}, emReais(v.total)), el("span", { class: "mini" }, `${plural(v.pedidos, "pedido", "pedidos")}, ${plural(v.canecas, "caneca", "canecas")}`));
  };
  const testes = pedidos.filter((p) => p.teste).length;
  mostrar("inicio", "Início", cabeca(`Olá, ${uso.pessoa.nome.split(" ")[0]}`, link("Ver produtos", "#produtos"), link("Criar arte", "artes/#criar", { desenho: "criar" })),
    el("section", { class: "cartao" }, el("h2", {}, "Pedidos em andamento"),
      el("div", { class: "numeros" }, tarefas.map(([s, rotulo]) => el("a", { class: "numero", href: `#pedidos=${s}` }, el("strong", {}, String(conta(s))), el("span", {}, rotulo)))),
      atrasados(pedidos) > 0 && el("p", { class: "falha" }, `${plural(atrasados(pedidos), "pedido passou", "pedidos passaram")} do prazo de produção.`)),
    el("section", { class: "cartao" }, el("h2", {}, "Vendas pagas"),
      el("div", { class: "numeros" }, venda("Hoje", hoje), venda("Últimos 7 dias", antes(6)), venda("Últimos 30 dias", antes(29))),
      testes > 0 && el("p", { class: "mini" }, `${plural(testes, "pedido de teste não entra", "pedidos de teste não entram")} na soma.`)),
    el("section", { class: "cartao" }, el("h2", {}, "Visitas à loja"),
      el("div", { class: "numeros" }, visita("Hoje", dia(0)), visita("Últimos 7 dias", dia(6)), visita("Últimos 30 dias", dia(29))),
      visitas.vistas.length > 0 && el("p", { class: "mini" }, `Mais vistas em 30 dias: ${visitas.vistas.map((v) => `${v.titulo} (${v.total})`).join(", ")}.`)),
    el("section", { class: "cartao lista" }, el("h2", {}, "Últimos pedidos"),
      pedidos.length ? pedidos.slice(0, 5).map(linhaDoPedido) : el("p", { class: "mini" }, "Os pedidos da loja aparecem aqui."),
      pedidos.length > 5 && el("div", { class: "botoes" }, link("Ver todos", "#pedidos"))));
}
