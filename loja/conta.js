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
  const form = el("form", { class: "nova-data", onsubmit: async (e) => {
    e.preventDefault();
    erro.hidden = true;
    e.submitter.disabled = true;
    try { await enviar(Object.fromEntries(new FormData(form))); }
    catch (falha) { erro.hidden = false; erro.textContent = falha.message; }
    finally { e.submitter.disabled = false; }
  } }, campos, el("button", { type: "submit", class: "forte" }, botao), erro);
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

function doAparelho() {
  const lista = meusPedidos();
  return lista.length ? el("section", { class: "depois" }, el("h2", {}, "Feitos neste aparelho"),
    el("ul", { class: "lista-pedidos" }, lista.map((p) => el("li", {}, el("a", { href: `#pedido/${p.id}` }, `Pedido ${p.numero}`), ` de ${dia(p.em)}`)))) : null;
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
  return el("section", { class: "depois" }, el("h2", {}, "Entrar na minha conta"), el("p", {}, "Sem senha: você recebe um código no e-mail."), caixa);
}

function corrigir(p) {
  const e = p.endereco;
  return el("details", {}, el("summary", {}, "Corrigir o endereço"),
    formulario("Salvar endereço", [campo("rua", "Rua", e.rua), campo("numero", "Número", e.numero), campo("complemento", "Complemento", e.complemento), campo("bairro", "Bairro", e.bairro)], async (d) => {
      await pedir({ acao: "conta_endereco", sessao: sessao(), id: p.id, endereco: d });
      recado("Endereço do pedido atualizado.");
    }),
    el("p", { class: "tent" }, `CEP ${e.cep}, ${e.cidade}. Para mudar o CEP ou a cidade, fale com a gente: o frete muda.`));
}

function meusDados(d = {}) {
  return el("details", {}, el("summary", {}, "Meus dados e endereço"),
    formulario("Salvar meus dados", [
      campo("nome", "Nome completo", d.nome, { autocomplete: "name" }), campo("cpf", "CPF", d.cpf, { inputmode: "numeric" }), campo("whatsapp", "WhatsApp com DDD", d.whatsapp, { type: "tel" }),
      campo("cep", "CEP", d.cep, { inputmode: "numeric" }), campo("rua", "Rua", d.rua), campo("numero", "Número", d.numero), campo("complemento", "Complemento", d.complemento),
      campo("bairro", "Bairro", d.bairro), campo("cidade", "Cidade", d.cidade),
      el("label", {}, "Estado", el("select", { name: "uf" }, el("option", { value: "" }, "Escolha"), UFS.map((u) => el("option", { selected: u === d.uf }, u)))),
    ], async (dados) => {
      await pedir({ acao: "conta_salvar", sessao: sessao(), dados });
      recado("Dados salvos. Eles já vêm preenchidos na próxima compra.");
    }),
    el("p", { class: "tent" }, "Não guardamos cartão: o pagamento é feito na página do Mercado Pago."));
}

export async function telaConta(tela) {
  const quadro = (...filhos) => tela.replaceChildren(el("div", { class: "sec pedido" }, el("h1", { tabindex: "-1" }, "Meus pedidos"), ...filhos.filter(Boolean)));
  if (!sessao()) return quadro(entrada(tela), doAparelho());
  quadro(el("p", {}, "Abrindo a sua conta…"));
  let r;
  try { r = await pedir({ acao: "conta", sessao: sessao() }); }
  catch (e) {
    if (e.status === 401) { guardarSessao(null); return telaConta(tela); }
    return quadro(el("p", {}, e.message), doAparelho());
  }
  if (location.hash !== "#pedidos") return;
  quadro(el("p", {}, r.email, " ", el("button", { type: "button", class: "simples", onclick: async () => {
    await pedir({ acao: "conta_sair", sessao: sessao() }).catch(() => {});
    guardarSessao(null);
    telaConta(tela);
  } }, "Sair")),
  el("ul", { class: "lista-pedidos" }, r.pedidos.map((p) => el("li", {},
    el("a", { href: `#pedido/${p.id}` }, `Pedido ${p.numero}`), ` de ${dia(p.criado_em)}: ${SITUACOES[p.situacao].cliente}, ${emReais(p.total + (p.frete ?? 0))}`,
    p.rastreio && el("p", {}, `Rastreio ${p.rastreio}: `, el("a", { href: `https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(p.rastreio)}`, target: "_blank", rel: "noopener" }, "rastrear")),
    p.podeCorrigir && corrigir(p)))),
  meusDados(r.dados ?? {}));
}
