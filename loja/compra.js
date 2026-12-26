// Finalizar a compra e acompanhar o pedido.

import { $, aparelho, el, lembrar, pedir, recado } from "./base.js";
import { emReais, guardar, itensDoCarrinho, resumir } from "./carrinho.js";
import { blobParaBase64 } from "./lib/imagem.js";
import { ETAPAS, MAX_ARTES, SITUACOES, UFS, conferirDados, digitos } from "./pedido.js";

const linha = (nome, valor, total) => el("div", { class: total ? "l tot" : "l" }, el("span", {}, nome), el("span", {}, valor));
const frete = (centavos) => (centavos === null ? "a calcular" : centavos ? emReais(centavos) : "Grátis");

/** Pedidos feitos neste aparelho: [{ id, numero, em }]. */
function meusPedidos(novo) {
  let lista = [];
  try { lista = JSON.parse(lembrar("caneca-pedidos")) || []; } catch { /* registro estragado */ }
  if (novo) { lista = [novo, ...lista].slice(0, 30); lembrar("caneca-pedidos", JSON.stringify(lista)); }
  return lista;
}

// ---------- finalizar ----------
const campo = (nome, rotulo, props = {}) => el("label", { class: props.largo ? "largo-campo" : null }, rotulo, el("input", { name: nome, autocomplete: "on", ...props, largo: null }));

async function buscarCep(form) {
  const cep = digitos(form.cep.value);
  if (cep.length !== 8 || form.dataset.cep === cep) return;
  form.dataset.cep = cep;
  try {
    const r = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
    if (r.erro || form.dataset.cep !== cep) return;
    for (const [nome, valor] of [["rua", r.logradouro], ["bairro", r.bairro], ["cidade", r.localidade], ["uf", r.uf]]) if (valor) form[nome].value = valor;
    if (!form.numero.value && r.logradouro) form.numero.focus();
  } catch { /* sem a busca, a pessoa digita */ }
}

export function telaFinalizar(tela) {
  const itens = itensDoCarrinho();
  if (!itens.length) { location.replace("#carrinho"); return; }
  const { quantas, total, falta } = resumir(itens);
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const botao = el("button", { class: "forte largo", type: "submit" }, "Fazer pedido de teste");
  const form = el("form", { class: "duas", novalidate: true, oninput: (e) => { if (e.target.hasAttribute("aria-invalid")) { e.target.removeAttribute("aria-invalid"); erro.hidden = true; } }, onsubmit: (e) => { e.preventDefault(); enviar(form, itens, erro, botao); } },
    el("div", {},
      el("h1", { tabindex: "-1" }, "Finalizar compra"),
      el("p", { class: "alerta" }, "A loja está em teste: nada é cobrado e nenhuma caneca é enviada. Use dados inventados."),
      el("fieldset", {}, el("legend", {}, "Seus dados"), el("div", { class: "g2" },
        campo("nome", "Nome completo", { autocomplete: "name", maxlength: 100 }), campo("cpf", "CPF", { inputmode: "numeric", placeholder: "000.000.000-00", maxlength: 14 }),
        campo("whatsapp", "WhatsApp", { type: "tel", autocomplete: "tel-national", placeholder: "(00) 00000-0000", maxlength: 20 }),
        campo("email", "E-mail", { type: "email", autocomplete: "email", maxlength: 120 }))),
      el("fieldset", {}, el("legend", {}, "Entrega"), el("div", { class: "g2" },
        campo("cep", "CEP", { inputmode: "numeric", autocomplete: "postal-code", placeholder: "00000-000", maxlength: 10, oninput: () => buscarCep(form) }),
        campo("rua", "Rua", { autocomplete: "address-line1", maxlength: 120 }), campo("numero", "Número", { maxlength: 20 }),
        campo("complemento", "Complemento (opcional)", { maxlength: 80 }), campo("bairro", "Bairro", { maxlength: 80 }),
        campo("cidade", "Cidade", { autocomplete: "address-level2", maxlength: 80 }),
        el("label", {}, "Estado", el("select", { name: "uf", autocomplete: "address-level1" }, el("option", { value: "" }, "Escolha"), UFS.map((u) => el("option", {}, u)))))),
      el("fieldset", {}, el("legend", {}, "Pagamento"), el("p", {}, "Entra quando a loja abrir."))),
    el("aside", { class: "resumo" }, el("h2", {}, "Resumo"),
      itens.map((i) => linha(`${i.qtd} × ${i.titulo}`, emReais(resumir([i]).total))),
      linha("Frete", frete(falta ? null : 0)), linha(falta ? "Total sem o frete" : "Total", emReais(total), true),
      erro, botao, el("p", { class: "tent" }, `Seus dados são usados só para produzir e entregar ${quantas === 1 ? "a caneca" : "as canecas"}.`)));
  if (itens.length > MAX_ARTES) {
    botao.disabled = true;
    erro.hidden = false;
    erro.textContent = `São no máximo ${MAX_ARTES} artes diferentes por pedido. Tire algumas do carrinho e faça outro pedido depois.`;
  }
  tela.replaceChildren(form);
}

async function enviar(form, itens, erro, botao) {
  const dados = Object.fromEntries(new FormData(form));
  const problema = conferirDados(dados);
  for (const c of form.querySelectorAll("[name]")) if (c.name === problema.campo) c.setAttribute("aria-invalid", "true"); else c.removeAttribute("aria-invalid");
  erro.hidden = !problema.erro;
  erro.textContent = problema.erro;
  if (problema.erro) { form[problema.campo].focus(); recado(problema.erro); return; }
  botao.disabled = true;
  botao.textContent = "Enviando as artes…";
  try {
    const { id, numero, email } = await pedir({
      acao: "pedir", aparelho, dados, total: resumir(itens).total,
      itens: await Promise.all(itens.map(async (i) => ({
        modelo: i.modelo, titulo: i.titulo, resumo: i.resumo, qtd: i.qtd, medidas: i.medidas, arte: await blobParaBase64(i.arte),
        foto: i.foto?.type === "image/webp" ? await blobParaBase64(i.foto) : null, // o Safari não cria WebP
      }))),
    });
    meusPedidos({ id, numero, em: Date.now() });
    for (const i of itens) { i.qtd = 0; await guardar(i); }
    location.replace(`#pedido/${id}`);
    if (email) setTimeout(recado, 300, "Enviamos a confirmação para o seu e-mail."); // depois da troca de tela, que limpa o recado
  } catch (e) {
    erro.hidden = false;
    erro.textContent = e.message;
    botao.disabled = false;
    botao.textContent = "Fazer pedido de teste";
  }
}

// ---------- acompanhar ----------
const quando = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function etapas(p) {
  const datas = Object.fromEntries(p.historico.map((h) => [h.situacao, h.em]));
  const lista = p.situacao === "cancelado" ? ["novo", "cancelado"] : ETAPAS;
  const atual = lista.indexOf(p.situacao);
  return el("ol", { class: "etapas" }, lista.map((s, i) => el("li", { class: i <= atual ? "feito" : null, "aria-current": i === atual ? "step" : null },
    SITUACOES[s].cliente, el("small", {}, i <= atual && datas[s] ? quando(datas[s]) : s === "enviado" && i > atual ? "com código de rastreio" : ""))));
}

export async function telaPedido(tela, id) {
  tela.replaceChildren(el("p", { class: "sec" }, "Abrindo o pedido…"));
  let p;
  try { p = await pedir({ acao: "acompanhar", id }); }
  catch (e) {
    if (location.hash === `#pedido/${id}`) tela.replaceChildren(el("div", { class: "sec vazio" }, el("h1", { tabindex: "-1" }, "Não consegui abrir o pedido"), el("p", {}, e.message), el("button", { type: "button", onclick: () => telaPedido(tela, id) }, "Tentar de novo")));
    return;
  }
  if (location.hash !== `#pedido/${id}`) return;
  tela.replaceChildren(el("div", { class: "sec pedido" },
    el("h1", { tabindex: "-1" }, `Pedido ${p.numero}`),
    el("p", {}, `${p.nome}, guarde o link desta página para acompanhar. Entrega em ${p.destino}.`),
    el("button", { type: "button", onclick: async () => {
      try { await navigator.clipboard.writeText(location.href); recado("Link copiado."); } catch { recado("Copie o endereço lá em cima, na barra do navegador."); }
    } }, "Copiar link do pedido"),
    etapas(p),
    p.rastreio && el("p", { class: "alerta" }, "Código de rastreio: ", el("strong", {}, p.rastreio)),
    el("div", { class: "duas" },
      el("ul", { class: "itens" }, p.itens.map((i) => el("li", { class: "item" }, el("img", { src: i.imagem, alt: "" }),
        el("div", {}, el("h2", {}, `${i.qtd} × ${i.titulo}`), i.resumo.map((r) => el("p", {}, r)))))),
      el("aside", { class: "resumo" }, el("h2", {}, "Valores"), linha("Canecas", emReais(p.total)), linha("Frete", frete(p.frete)),
        linha(p.frete === null ? "Total sem o frete" : "Total", emReais(p.total + (p.frete || 0)), true)))));
  $("h1", tela).focus({ preventScroll: true });
}

export function telaMeusPedidos(tela) {
  const lista = meusPedidos();
  tela.replaceChildren(el("div", { class: "sec vazio" }, el("h1", { tabindex: "-1" }, "Meus pedidos"),
    lista.length ? el("ul", { class: "lista-pedidos" }, lista.map((p) => el("li", {}, el("a", { href: `#pedido/${p.id}` }, `Pedido ${p.numero}`), ` de ${new Date(p.em).toLocaleDateString("pt-BR")}`)))
      : el("p", {}, "Nenhum pedido foi feito neste aparelho. Se comprou em outro, abra o link do pedido.")));
}
