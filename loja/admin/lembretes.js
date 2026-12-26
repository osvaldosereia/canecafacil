// Com quem vale a pena falar hoje: pedidos sem pagamento, compras no meio do caminho e datas chegando.

import { aviso, el } from "./ui.js";
import { emReais } from "../carrinho.js";
import { COMEMORATIVAS, comprouNaData, quandoCai } from "../datas.js";
import { juntarClientes } from "../pedido.js";
import { lerPedidos } from "./pedidos.js";
import { botao, cabeca, data, link, mostrar, pedir, plural, telefone } from "./base.js";

const HORA = 36e5;
const LOJA = "https://www.canecafacil.com.br";
const primeiro = (nome) => nome.trim().split(/\s+/)[0];
const conversa = (fone, texto) => `https://wa.me/55${fone}?text=${encodeURIComponent(texto)}`;
const faz = (iso) => { const h = Math.floor((Date.now() - new Date(iso)) / HORA); return h < 24 ? `há ${plural(h, "hora", "horas")}` : `há ${plural(Math.floor(h / 24), "dia", "dias")}`; };
const jaFalou = (iso) => iso && el("span", { class: "st pago" }, `Lembrado em ${data(iso).split(",")[0]}`);

export async function telaLembretes() {
  const [pedidos, lembretes] = await Promise.all([lerPedidos(), pedir({ acao: "lembretes" })]);
  render(pedidos, lembretes);
}

function render(pedidos, { carrinhos, datas }) {
  const semPagar = pedidos.filter((p) => p.situacao === "novo" && Date.now() - new Date(p.criado_em) > HORA);
  const parados = carrinhos.filter((c) => Date.now() - new Date(c.mudou_em) > HORA);
  const agir = async (corpo, texto) => { const r = await pedir(corpo); render(corpo.acao === "mudar" ? await lerPedidos() : pedidos, corpo.acao === "mudar" ? { carrinhos, datas } : r); aviso(texto); };
  const linha = (nome, detalhe, falou, ...acoes) => el("div", { class: "linha-oferta" }, el("div", { class: "quem" }, el("strong", {}, nome), el("span", { class: "mini" }, detalhe)), jaFalou(falou), el("div", { class: "botoes" }, acoes));
  const whats = (fone, texto) => fone && link("WhatsApp", conversa(fone, texto), { desenho: "conversa", fora: true });

  const doPedido = (p) => linha(`${p.numero}: ${p.cliente.nome}`, `${emReais(p.total + (p.frete || 0))}, ${faz(p.criado_em)}${p.teste ? ", teste" : ""}`, p.extras?.lembrado_em,
    whats(p.cliente.whatsapp, `Olá, ${primeiro(p.cliente.nome)}! Aqui é da Caneca Fácil. O seu pedido ${p.numero} está esperando o pagamento para entrar em produção. Precisa de ajuda? ${LOJA}/#pedido/${p.id}`),
    botao("Já falei", () => agir({ acao: "mudar", id: p.id, lembrado: true }, "Anotado.")), link("Ver pedido", `#pedido=${p.id}`));
  const doCarrinho = (c) => linha(c.nome, `${c.itens.map((i) => `${i.qtd} × ${i.titulo}`).join(", ")}. ${emReais(c.total)}, ${faz(c.mudou_em)}${c.whatsapp ? `, ${telefone(c.whatsapp)}` : ""}${c.email ? `, ${c.email}` : ""}`, c.lembrado_em,
    whats(c.whatsapp, `Olá, ${primeiro(c.nome)}! Aqui é da Caneca Fácil. A sua caneca ficou guardada no carrinho. Ficou alguma dúvida? Para terminar, abra no mesmo aparelho: ${LOJA}/#carrinho`),
    !c.whatsapp && c.email && link("E-mail", `mailto:${c.email}?subject=${encodeURIComponent("Sua caneca ficou no carrinho")}&body=${encodeURIComponent(`Olá, ${primeiro(c.nome)}! A sua caneca ficou guardada no carrinho da Caneca Fácil. Para terminar, abra no mesmo aparelho: ${LOJA}/#carrinho`)}`, { fora: true }),
    botao("Já falei", () => agir({ acao: "lembrete_mudar", tipo: "carrinho", id: c.id }, "Anotado.")), botao("Tirar", () => agir({ acao: "lembrete_mudar", tipo: "carrinho", id: c.id, tirar: true }, "Tirado da lista.")));

  const doCliente = datas.map((d) => ({ ...d, ...quandoCai(d), p: pedidos.find((p) => p.id === d.pedido) })).filter((d) => d.p && d.dias <= 30).sort((a, b) => a.dias - b.dias);
  const daData = (d) => linha(`${d.p.cliente.nome}: ${d.nome}`, `${String(d.dia).padStart(2, "0")}/${String(d.mes).padStart(2, "0")}, ${d.dias ? `em ${plural(d.dias, "dia", "dias")}` : "é hoje"}`, d.lembrado_em && Date.now() - new Date(d.lembrado_em) < 300 * 864e5 && d.lembrado_em,
    whats(d.p.cliente.whatsapp, `Olá, ${primeiro(d.p.cliente.nome)}! Aqui é da Caneca Fácil. Você pediu para lembrar: ${d.nome}, dia ${d.dia}/${d.mes}. Que tal uma caneca? ${LOJA}`),
    botao("Já falei", () => agir({ acao: "lembrete_mudar", tipo: "data", id: d.id }, "Anotado.")));

  const clientes = juntarClientes(pedidos);
  const proximas = COMEMORATIVAS.map((d) => ({ ...d, ...quandoCai(d) })).filter((d) => d.dias <= 60).sort((a, b) => a.dias - b.dias);
  const daComemorativa = (d) => {
    const quem = comprouNaData(clientes, d);
    return [el("h3", {}, `${d.nome}: ${d.em.toLocaleDateString("pt-BR")}, ${d.dias ? `em ${plural(d.dias, "dia", "dias")}` : "é hoje"}`),
      quem.length ? quem.map((c) => linha(c.nome, "Comprou nesta época em outro ano", null, whats(c.whatsapp, `Olá, ${primeiro(c.nome)}! Aqui é da Caneca Fácil. ${d.nome} está chegando, e você já comprou com a gente nesta época. Veja as novidades: ${LOJA} Se não quiser receber lembretes, é só avisar.`)))
        : el("p", { class: "mini" }, "Ninguém comprou nesta época em outros anos ainda.")];
  };
  const parte = (titulo, texto, linhas, nada) => el("section", { class: "cartao" }, el("h2", {}, titulo), el("p", { class: "mini" }, texto), linhas.length ? linhas : el("p", { class: "mini nada" }, nada));
  mostrar("lembretes", "Lembretes", cabeca("Lembretes"),
    parte("Pedidos sem pagamento", "Feitos há mais de 1 hora e ainda não pagos.", semPagar.map(doPedido), "Nenhum pedido esperando pagamento."),
    parte("Carrinhos abandonados", "Quem preencheu o contato, não terminou a compra e não recusou o lembrete. Somem sozinhos em 30 dias.", parados.map(doCarrinho), "Nenhuma compra parada no meio."),
    parte("Datas que os clientes cadastraram", "Aniversários e outras datas dos próximos 30 dias, cadastrados na página do pedido.", doCliente.map(daData), "Nenhuma data nos próximos 30 dias."),
    parte("Datas comemorativas", "As dos próximos 60 dias, e quem já comprou nessa época.", proximas.flatMap(daComemorativa).flat(), "Nenhuma data nos próximos 60 dias."));
}
