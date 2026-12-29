// Nota fiscal (Bling) e etiqueta de envio (Melhor Envio): o cartão dentro do pedido e as escolhas em Dados da loja.

import { aviso, el, perguntar } from "./ui.js";
import { emReais } from "../carrinho.js";
import { PAGOS, autorizada } from "../nota.js";
import { imprimirEtiquetas } from "./etiquetas.js";
import { abrirJanela, botao, comBotao, data, dia, escolha, link, pedir } from "./base.js";

const passo = (titulo, ...partes) => el("div", { class: "passo" }, el("h3", {}, titulo), partes.flat());
const mini = (t) => el("p", { class: "mini" }, t);

/** Os três passos para despachar. `trocar(pedido, texto)` redesenha a página do pedido. */
export function cartaoDeEnvio(p, trocar) {
  if (!PAGOS.includes(p.situacao) || p.teste) return null;
  const agir = async (corpo, texto) => { const { pedido } = await pedir({ id: p.id, ...corpo }); trocar(pedido, texto(pedido)); };
  const valor = emReais(p.total + (p.frete || 0));
  const n = p.nota;
  const contarNota = (x) => (autorizada(x.nota) ? `Nota ${x.nota.numero} autorizada.` : x.nota?.estado === "enviada" ? "A Sefaz ainda não respondeu. Confira daqui a pouco." : x.nota ? "" : "Nenhuma nota foi criada. Pode emitir de novo.");
  const emitir = (rotulo) => botao(rotulo, async () => {
    if (!await perguntar({ titulo: `Emitir a nota do pedido ${p.numero}?`, texto: `Nota de ${valor} para ${p.cliente.nome}, CPF e endereço como estão no pedido. Ela vai para a Sefaz e vale de verdade. O cliente recebe o PDF por e-mail.`, ok: "Emitir nota" })) return;
    await agir({ acao: "nota_emitir" }, contarNota);
  }, { classe: "primario" });
  const conferir = (acao, contar) => botao("Conferir", () => agir({ acao }, contar));

  const nota = !n || n.estado === "cancelada" ? [mini(n ? `A nota ${n.numero ?? ""} foi cancelada no Bling.` : `Sai pelo Bling, no valor de ${valor}.`), el("div", { class: "botoes" }, emitir("Emitir nota"))]
    : n.estado === "recusada" ? [el("p", { class: "falha" }, n.recado), el("div", { class: "botoes" }, emitir("Tentar de novo"), link("Abrir o Bling", "https://www.bling.com.br/notas.fiscais.php", { fora: true }))]
    : !autorizada(n) ? [mini(n.estado === "enviada" ? "Esperando a resposta da Sefaz." : "A emissão começou e ainda não terminou."), el("div", { class: "botoes" }, conferir("nota_conferir", contarNota))]
    : [mini(`Nota ${n.numero}, série ${n.serie}, autorizada em ${dia(n.autorizada_em ?? n.em)}.`), el("div", { class: "botoes" }, n.arquivos
      ? [["pdf", "Baixar PDF"], ["xml", "Baixar XML"]].map(([tipo, rotulo]) => botao(rotulo, async () => { location.href = (await pedir({ acao: "nota_baixar", id: p.id }))[tipo]; }, { desenho: tipo === "pdf" ? "baixar" : undefined }))
        .concat(botao("Mandar de novo por e-mail", async () => { const { email } = await pedir({ acao: "nota_email", id: p.id }); aviso(email === "enviado" ? "Nota enviada ao cliente." : "O e-mail não saiu.", email !== "enviado"); }))
      : conferir("nota_conferir", contarNota))];

  const propria = p.extras?.frete?.id === 9001;
  const e = p.envio;
  const contarEnvio = (x) => (x.envio?.estado === "pronta" ? "Etiqueta pronta para imprimir." : x.envio ? "O Melhor Envio ainda está gerando a etiqueta. Confira daqui a pouco." : "Nenhuma etiqueta foi comprada. Pode comprar de novo.");
  const envio = propria ? [mini("Entrega própria: não precisa comprar etiqueta. Sai uma com o endereço.")]
    : !e ? [mini(autorizada(n) ? "Paga com o saldo da carteira do Melhor Envio." : "Primeiro a nota: a etiqueta leva a chave dela."), autorizada(n) && el("div", { class: "botoes" }, botao("Comprar etiqueta", () => comprar(p, (r) => trocar(r, contarEnvio(r))), { classe: "primario" }))]
    : [mini(`${e.servico}, ${emReais(e.preco)}. ${e.estado === "pronta" ? `Comprada em ${data(e.em)}${e.por ? ` por ${e.por}` : ""}.` : "A etiqueta ainda não está pronta."}`),
      e.etiquetas.some((x) => x.rastreio) && mini(`Rastreio: ${e.etiquetas.map((x) => x.rastreio).filter(Boolean).join(", ")}`),
      el("div", { class: "botoes" }, conferir("envio_conferir", contarEnvio), link("Abrir o Melhor Envio", "https://melhorenvio.com.br/painel", { fora: true }))];
  const pronto = autorizada(n) && (propria || e?.estado === "pronta");
  return el("section", { class: "cartao" }, el("h2", {}, "Nota e envio"), passo("1. Nota fiscal", nota), passo("2. Etiqueta de envio", envio),
    passo("3. Imprimir e colar na caixa", mini(pronto ? "Saem duas etiquetas de 10 × 15 cm: a de envio e a da nota." : "Sai o que já estiver pronto. Sem etiqueta comprada, sai só o endereço."),
      el("div", { class: "botoes" }, botao("Imprimir etiquetas", () => imprimirEtiquetas([p]), { classe: pronto ? "primario" : "", desenho: "imprimir" }))));
}

/** Mostra os preços de agora e compra o escolhido. */
async function comprar(p, feito) {
  const { opcoes, saldo, escolhida, permissoes } = await pedir({ acao: "envio_opcoes", id: p.id });
  const lista = el("div", { class: "opcoes-envio", role: "radiogroup", "aria-label": "Serviço de envio" }, opcoes.map((o) => el("label", {},
    el("input", { type: "radio", name: "servico", value: o.id, checked: o.id === escolhida, onchange: () => mudar() }),
    el("span", {}, el("strong", {}, o.nome), el("span", { class: "mini" }, `${o.prazo ? ` até ${o.prazo} dias úteis` : ""}${o.id === escolhida ? ", escolhido pelo cliente" : ""}`)), el("span", { class: "valor" }, emReais(o.preco)))));
  const atual = () => opcoes.find((o) => String(o.id) === lista.querySelector(":checked")?.value);
  const recado = el("p", { class: "mini", role: "status" });
  const pagar = el("button", { type: "button", class: "primario", onclick: (ev) => comBotao(ev.currentTarget, async () => {
    const o = atual();
    const { pedido } = await pedir({ acao: "envio_comprar", id: p.id, servico: o.id, preco: o.preco });
    fechar();
    feito(pedido);
  }) });
  const mudar = () => {
    const o = atual();
    const falta = o && saldo !== null && saldo < o.preco;
    pagar.textContent = o ? `Comprar por ${emReais(o.preco)}` : "Escolha o serviço";
    pagar.disabled = !o || falta;
    recado.textContent = `${saldo === null ? "Não consegui ver o saldo da carteira." : `Saldo na carteira: ${emReais(saldo)}.`}${falta ? " Falta saldo para esta etiqueta." : ""} O cliente pagou ${emReais(p.frete || 0)} de frete.`;
  };
  if (!atual()) lista.querySelector("input").checked = true;
  mudar();
  const fechar = abrirJanela(`Etiqueta do pedido ${p.numero}`,
    permissoes?.faltam.length > 0 && el("p", { class: "falha" }, `O token do Melhor Envio não tem permissão para ${permissoes.faltam.join(", ")}. A compra vai falhar até trocar o token.`),
    lista, recado, el("div", { class: "botoes" }, pagar, link("Colocar saldo", "https://melhorenvio.com.br/painel/carteira", { fora: true })));
}

/** Em Dados da loja: o que vai em toda nota, e a chave que liga a emissão. */
export function cartaoFiscal() {
  const lugar = el("div", {}, mini("Consultando o Bling…"));
  const abrir = async () => {
    try { desenhar(await pedir({ acao: "fiscal" })); }
    catch (erro) { lugar.replaceChildren(el("p", { class: "mini" }, erro.message), el("div", { class: "botoes" }, botao("Tentar de novo", abrir))); }
  };
  const desenhar = ({ fiscal, listas, recado, envio }) => {
    const p = envio.permissoes;
    const carteira = [el("h3", {}, "Melhor Envio"),
      mini(`${envio.saldo === null ? "Não consegui ver o saldo da carteira." : `Saldo na carteira: ${emReais(envio.saldo)}.`}${p?.vence ? ` O token vale até ${dia(p.vence)}.` : ""}`),
      p?.faltam.length > 0 && el("p", { class: "falha" }, `O token não tem permissão para ${p.faltam.join(", ")}. Gere outro no Melhor Envio com essas permissões.`)];
    if (!listas) { lugar.replaceChildren(el("p", { class: "falha" }, recado), el("div", { class: "botoes" }, botao("Tentar de novo", abrir)), ...carteira.filter(Boolean)); return; }
    const s = (nome, rotulo, lista) => escolha(rotulo, [["", "Escolha"], ...lista.map((c) => [c.id, c.nome])], fiscal[nome], { name: nome });
    const ligado = el("input", { type: "checkbox", checked: fiscal.ligado });
    const form = el("form", { onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
      const r = await pedir({ acao: "fiscal_salvar", fiscal: { ...Object.fromEntries(new FormData(form)), ligado: ligado.checked } });
      aviso(r.fiscal.ligado ? "Salvo. A emissão está ligada." : "Salvo. A emissão continua desligada.");
    }); } },
    el("div", { class: "grade-campos" }, s("produto", "Produto de todas as canecas", listas.produtos), s("natureza", "Natureza da operação", listas.naturezas), s("pix", "Forma de pagamento: Pix", listas.formas), s("cartao", "Forma de pagamento: cartão", listas.formas)),
    el("label", { class: "marcar" }, ligado, "O contador já confirmou: pode emitir notas de verdade"),
    mini("NCM, impostos e CFOP vêm do produto e da natureza da operação cadastrados no Bling."),
    el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar nota fiscal")));
    lugar.replaceChildren(form, ...carteira.filter(Boolean));
  };
  abrir();
  return el("section", { class: "cartao estreito" }, el("h2", {}, "Nota fiscal e envio"), mini("Vale para todas as vendas. A nota sai pelo Bling, no CNPJ que está lá."), lugar);
}
