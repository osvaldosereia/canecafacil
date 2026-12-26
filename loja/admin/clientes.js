// Clientes: saem dos pedidos, um por CPF.

import { el } from "./ui.js";
import { semAcento } from "../lib/texto.js";
import { emReais } from "../carrinho.js";
import { digitos, emPlanilha, juntarClientes } from "../pedido.js";
import { lerPedidos, linhaDoPedido } from "./pedidos.js";
import { aosPoucos, baixarTexto, botao, cabeca, campoDeBusca, cep, comResultado, cpf, dia, endereco, link, mostrar, plural, telefone, vazio } from "./base.js";

let busca = "";

export async function telaClientes() {
  const clientes = juntarClientes(await lerPedidos());
  const achados = () => clientes.filter((c) => {
    const alvo = semAcento([c.nome, c.email, c.cpf, c.whatsapp, c.endereco.cidade, c.endereco.uf].join(" "));
    const numeros = digitos(busca);
    return semAcento(busca).split(/\s+/).filter(Boolean).every((t) => alvo.includes(t)) || (numeros.length > 3 && /^[\d\s().-]+$/.test(busca) && alvo.includes(numeros));
  });
  const linha = (c) => el("a", { class: "linha-pedido", href: `#cliente=${c.pedidos[0].id}` },
    el("span", { class: "inicial", "aria-hidden": "true" }, c.nome[0].toUpperCase()),
    el("span", { class: "quem" }, el("strong", {}, c.nome), el("span", { class: "mini" }, `${telefone(c.whatsapp)}, ${c.endereco.cidade}/${c.endereco.uf}`)),
    el("span", { class: "valor" }, emReais(c.gasto)), el("span", { class: "mini" }, `${plural(c.pedidos.length, "pedido", "pedidos")}, último em ${dia(c.pedidos[0].criado_em)}`));
  const { lugar, atualizar } = comResultado(() => {
    const lista = achados();
    if (lista.length) return el("div", { class: "cartao lista" }, aosPoucos(lista, linha));
    return clientes.length ? el("p", { class: "mini" }, "Nenhum cliente encontrado.") : vazio("Nenhum cliente ainda", "Quem fizer um pedido na loja aparece aqui, com os dados e as compras.");
  });
  mostrar("clientes", "Clientes",
    cabeca("Clientes", clientes.length > 0 && botao("Baixar planilha", () => baixarTexto("clientes-caneca-facil.csv", emPlanilha([
      ["Nome", "CPF", "WhatsApp", "E-mail", "Endereço", "Cidade", "UF", "CEP", "Pedidos", "Compras pagas", "Último pedido"],
      ...achados().map((c) => [c.nome, cpf(c.cpf), telefone(c.whatsapp), c.email, endereco(c.endereco).split("\nCEP")[0].replace("\n", ", "), c.endereco.cidade, c.endereco.uf, cep(c.endereco.cep), c.pedidos.length, emReais(c.gasto), dia(c.pedidos[0].criado_em)]),
    ])), { desenho: "baixar" })),
    clientes.length > 0 && el("div", { class: "filtros-lista" }, campoDeBusca("Buscar nome, CPF, telefone ou cidade", busca, (v) => { busca = v; atualizar(); })), lugar);
}

/** `id`: um pedido do cliente. O CPF não vai para o endereço da página. */
export async function telaCliente(id) {
  const c = juntarClientes(await lerPedidos()).find((x) => x.pedidos.some((p) => p.id === id));
  if (!c) { mostrar("clientes", "Cliente", link("Todos os clientes", "#clientes", { classe: "volta" }), vazio("Cliente não encontrado", "O pedido pode ter sido excluído.")); return; }
  mostrar("clientes", c.nome, link("Todos os clientes", "#clientes", { classe: "volta" }), cabeca(c.nome),
    el("div", { class: "duas-colunas" },
      el("section", { class: "cartao lista" }, el("h2", {}, plural(c.pedidos.length, "pedido", "pedidos")), c.pedidos.map(linhaDoPedido)),
      el("div", {},
        el("section", { class: "cartao" }, el("h2", {}, "Contato"), el("p", {}, telefone(c.whatsapp)), el("p", {}, c.email), el("p", { class: "mini" }, `CPF ${cpf(c.cpf)}`),
          el("div", { class: "botoes" }, link("Chamar no WhatsApp", `https://wa.me/55${c.whatsapp}`, { desenho: "conversa", fora: true }))),
        el("section", { class: "cartao" }, el("h2", {}, "Último endereço"), el("p", { class: "linhas" }, endereco(c.endereco))),
        el("section", { class: "cartao" }, el("h2", {}, "Compras pagas"), el("p", {}, emReais(c.gasto)), c.pedidos.some((p) => p.teste) && el("p", { class: "mini" }, "Pedidos de teste não entram na soma.")))));
}
