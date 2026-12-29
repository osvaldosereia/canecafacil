// Meus pedidos: os deste aparelho e, entrando com o e-mail, a conta toda.

import { el, lembrar, pedir, recado } from "./base.js";
import { emReais } from "./carrinho.js";
import { meusPedidos } from "./compra.js";
import { SITUACOES, UFS } from "./pedido.js";

const sessao = () => { try { return JSON.parse(lembrar("caneca-conta")) || null; } catch { return null; } };
const guardarSessao = (s) => lembrar("caneca-conta", JSON.stringify(s));
const dia = (iso) => new Date(iso).toLocaleDateString("pt-BR");
const campo = (nome, rotulo, value = "", props = {}) => el("label", {}, rotulo, el("input", { name: nome, value, maxlength: 120, ...props }));

/** Formulário que manda `acao` e mostra o erro no próprio lugar. */
function formulario(botao, campos, enviar) {
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const form = el("form", { class: "form-conta", onsubmit: async (e) => {
    e.preventDefault();
    erro.hidden = true;
    e.submitter.disabled = true;
    try { await enviar(Object.fromEntries(new FormData(form))); }
    catch (falha) { erro.hidden = false; erro.textContent = falha.message; }
    finally { e.submitter.disabled = false; }
  } }, campos, erro, el("button", { type: "submit", class: "forte" }, botao));
  return form;
}

/** Na finalização, completa os campos vazios com o que está salvo na conta. */
export async function preencherComAConta(form, cotar) {
  if (!sessao()) return;
  const r = await pedir({ acao: "conta", sessao: sessao() }).catch(() => null);
  if (!r?.dados) return;
  for (const [nome, valor] of Object.entries(r.dados)) if (form[nome] && !form[nome].value) form[nome].value = valor;
  if (r.dados.cep) cotar(r.dados.cep);
}

const cartaoDoPedido = (p, ...mais) => el("li", { class: "cartao-pedido" },
  el("div", { class: "cabeca" }, el("strong", {}, `Pedido ${p.numero}`), el("span", {}, dia(p.criado_em ?? p.em)), p.situacao && el("span", { class: `selo ${p.situacao}` }, p.situacao === "novo" ? "Aguardando pagamento" : SITUACOES[p.situacao].cliente)), ...mais);

function doAparelho() {
  const lista = meusPedidos();
  return lista.length ? el("section", { class: "bloco" }, el("h2", {}, "Pedidos feitos neste aparelho"),
    el("ul", { class: "cartoes" }, lista.map((p) => cartaoDoPedido(p, el("div", { class: "botoes" }, el("a", { class: "bt", href: `#pedido/${p.id}` }, "Ver pedido")))))) : null;
}

function entrada(tela) {
  const caixa = el("div", {});
  let email = "";
  const pedirCodigo = () => formulario("Receber o código", campo("email", "Seu e-mail da compra", email, { type: "email", required: true, autocomplete: "email" }), async (d) => {
    await pedir({ acao: "conta_codigo", email: d.email });
    email = d.email;
    caixa.replaceChildren(el("p", { role: "status" }, "Se há pedidos com esse e-mail, enviamos um código de 6 números. Ele vale por 15 minutos."),
      formulario("Entrar", campo("codigo", "Código", "", { inputmode: "numeric", autocomplete: "one-time-code", maxlength: 6, required: true }), async (c) => {
        guardarSessao((await pedir({ acao: "conta_entrar", email, codigo: c.codigo })).sessao);
        telaConta(tela);
      }),
      el("button", { type: "button", class: "simples", onclick: () => caixa.replaceChildren(pedirCodigo()) }, "Pedir outro código"));
  });
  caixa.append(pedirCodigo());
  return el("section", { class: "bloco" }, el("h2", {}, "Entrar"), el("p", {}, "Use o e-mail da compra. Sem senha: você recebe um código."), caixa);
}

function corrigir(p) {
  const e = p.endereco;
  return el("details", {}, el("summary", {}, "Corrigir o endereço de entrega"),
    formulario("Salvar endereço", [campo("rua", "Rua", e.rua), campo("numero", "Número", e.numero), campo("complemento", "Complemento", e.complemento), campo("bairro", "Bairro", e.bairro)], async (d) => {
      await pedir({ acao: "conta_endereco", sessao: sessao(), id: p.id, endereco: d });
      recado("Endereço do pedido atualizado.");
    }),
    el("p", { class: "tent" }, `CEP ${e.cep}, ${e.cidade}. Para mudar o CEP ou a cidade, fale com a gente: o frete muda.`));
}

function meusDados(d) {
  const parte = (titulo, ...campos) => el("fieldset", {}, el("legend", {}, titulo), el("div", { class: "g2" }, campos));
  return [formulario("Salvar", [
    parte("Dados pessoais", campo("nome", "Nome completo", d.nome, { autocomplete: "name" }), campo("cpf", "CPF", d.cpf, { inputmode: "numeric" }), campo("whatsapp", "WhatsApp com DDD", d.whatsapp, { type: "tel" })),
    parte("Endereço de entrega", campo("cep", "CEP", d.cep, { inputmode: "numeric" }), campo("rua", "Rua", d.rua), campo("numero", "Número", d.numero), campo("complemento", "Complemento (opcional)", d.complemento),
      campo("bairro", "Bairro", d.bairro), campo("cidade", "Cidade", d.cidade),
      el("label", {}, "Estado", el("select", { name: "uf" }, el("option", { value: "" }, "Escolha"), UFS.map((u) => el("option", { selected: u === d.uf }, u))))),
  ], async (dados) => {
    await pedir({ acao: "conta_salvar", sessao: sessao(), dados });
    recado("Dados salvos. Eles já vêm preenchidos na próxima compra.");
  }),
  el("div", { class: "bloco" }, el("h2", {}, "Pagamento"), el("p", {}, "Você escolhe Pix, cartão ou boleto a cada compra. Por segurança, não guardamos cartão."))];
}

function meusPedidosDaConta(pedidos) {
  if (!pedidos.length) return [el("p", {}, "Você ainda não fez pedidos com este e-mail."), el("a", { class: "bt forte", href: "#modelos" }, "Ver modelos")];
  return [el("ul", { class: "cartoes" }, pedidos.map((p) => cartaoDoPedido(p,
    el("p", {}, p.itens.join(", ")), el("p", {}, `Total: ${emReais(p.total + (p.frete ?? 0))}${p.frete === null ? " sem o frete" : ""}`),
    el("div", { class: "botoes" }, el("a", { class: p.situacao === "novo" ? "bt forte" : "bt", href: `#pedido/${p.id}` }, p.situacao === "novo" && p.frete !== null ? "Pagar" : "Ver pedido"),
      p.rastreio && el("a", { class: "bt", href: `https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(p.rastreio)}`, target: "_blank", rel: "noopener" }, "Rastrear")),
    p.podeCorrigir && corrigir(p))))];
}

export async function telaConta(tela) {
  const quadro = (...filhos) => tela.replaceChildren(el("div", { class: "sec pedido conta" }, el("h1", { tabindex: "-1" }, "Minha conta"), ...filhos.filter(Boolean)));
  if (!sessao()) return quadro(entrada(tela), doAparelho());
  quadro(el("p", {}, "Abrindo a sua conta…"));
  let r;
  try { r = await pedir({ acao: "conta", sessao: sessao() }); }
  catch (e) {
    if (e.status === 401) { guardarSessao(null); return telaConta(tela); }
    return quadro(el("p", {}, e.message), doAparelho());
  }
  if (location.hash !== "#pedidos") return;
  const partes = [["Meus pedidos", el("div", {}, meusPedidosDaConta(r.pedidos))], ["Meus dados", el("div", {}, meusDados(r.dados ?? {}))]];
  const botoes = partes.map(([nome], n) => el("button", { type: "button", onclick: () => abrir(n) }, nome));
  const abrir = (n) => partes.forEach(([, no], i) => { no.hidden = i !== n; botoes[i].setAttribute("aria-pressed", String(i === n)); });
  abrir(0);
  quadro(el("div", { class: "menu-conta" }, botoes, el("button", { type: "button", class: "simples", onclick: async () => {
    await pedir({ acao: "conta_sair", sessao: sessao() }).catch(() => {});
    guardarSessao(null);
    telaConta(tela);
  } }, "Sair")), el("p", { class: "tent" }, r.email), partes.map(([, no]) => no));
}
