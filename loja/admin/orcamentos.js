// Pedidos de orçamento de empresas e festas.

import { aviso, el, perguntar } from "./ui.js";
import { contarNoMenu } from "./menu.js";
import { botao, cabeca, comBotao, data, escolha, link, mostrar, pedir, telefone, uso, vazio } from "./base.js";

const SITUACOES = { novo: "Novo", respondido: "Respondido", fechado: "Fechou", perdido: "Não fechou" };
const CORES = { novo: "novo", respondido: "pago", fechado: "entregue", perdido: "cancelado" };

export async function telaOrcamentos() { render((await pedir({ acao: "orcamentos" })).orcamentos); }

function render(lista) {
  contarNoMenu("orcamentos", lista.filter((o) => o.situacao === "novo").length);
  const agir = async (corpo, texto) => { render((await pedir(corpo)).orcamentos); aviso(texto); };
  mostrar("orcamentos", "Orçamentos", cabeca("Orçamentos"), lista.length ? lista.map((o) => {
    const anotacao = el("textarea", { rows: 2, maxlength: 1000, placeholder: "Só a equipe vê: preço combinado, prazo…", "aria-label": "Anotação" }, o.anotacao);
    const recado = `Olá, ${o.nome.split(" ")[0]}! Aqui é da Caneca Fácil. Recebemos o seu pedido de orçamento de ${o.quantidade} canecas. `;
    return el("article", { class: "cartao" }, el("div", { class: "cabeca" }, el("div", {}, el("h2", {}, `${o.quantidade} canecas para ${o.empresa || o.nome}`), el("p", { class: "mini" }, [data(o.criado_em), o.nome, telefone(o.whatsapp), o.email, o.para_quando && `para ${o.para_quando.split("-").reverse().join("/")}`].filter(Boolean).join(", "))),
      el("span", { class: `st ${CORES[o.situacao]}` }, SITUACOES[o.situacao])),
    o.mensagem && el("p", { class: "linhas" }, o.mensagem), el("div", { class: "campo" }, anotacao),
    el("div", { class: "filtros-lista" }, escolha("Situação", Object.entries(SITUACOES), o.situacao, { onchange: (e) => comBotao(e.target, () => agir({ acao: "orcamento_mudar", id: o.id, situacao: e.target.value }, "Situação salva.")) })),
    el("div", { class: "botoes" }, link("Responder no WhatsApp", `https://wa.me/55${o.whatsapp}?text=${encodeURIComponent(recado)}`, { classe: "primario", desenho: "conversa", fora: true }),
      botao("Salvar anotação", () => agir({ acao: "orcamento_mudar", id: o.id, anotacao: anotacao.value }, "Anotação salva.")),
      uso.pessoa.dono && botao("Excluir", async () => { if (await perguntar({ titulo: "Excluir este orçamento?", texto: "O contato e a mensagem são apagados de vez.", ok: "Excluir", perigo: true })) await agir({ acao: "orcamento_excluir", id: o.id }, "Orçamento excluído."); }, { classe: "texto-perigo", desenho: "lixo" })));
  }) : vazio("Nenhum orçamento ainda", "Ligue os pedidos de orçamento em Cupons e ofertas. O formulário aparece na loja como Empresas e festas.", uso.pessoa.dono && link("Cupons e ofertas", "#ofertas")));
}
