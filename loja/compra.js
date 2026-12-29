// Finalizar a compra e acompanhar o pedido.

import { $, aparelho, el, lembrar, pedir, recado } from "./base.js";
import { estrelas } from "./ajuda.js";
import { emReais, guardar, itensDoCarrinho, resumir } from "./carrinho.js";
import { buscarCep } from "./cep.js";
import { preencherComAConta } from "./conta.js";
import { prazoEscrito } from "./frete.js";
import { blobParaBase64, prepararInspiracao } from "./lib/imagem.js";
import { medir } from "./medir.js";
import { conta, cupomAtual, guardarCupom, guardarPresente, loja, presenteAtual } from "./sacola.js";
import { ETAPAS, MAX_ARTES, SITUACOES, UFS, conferirDados } from "./pedido.js";

const linha = (nome, valor, total) => el("div", { class: total ? "l tot" : "l" }, el("span", {}, nome), el("span", {}, valor));
const frete = (centavos) => (centavos === null ? "a calcular" : centavos ? emReais(centavos) : "Grátis");

/** Pedidos feitos neste aparelho: [{ id, numero, em }]. */
export function meusPedidos(novo) {
  let lista = [];
  try { lista = JSON.parse(lembrar("caneca-pedidos")) || []; } catch { /* registro estragado */ }
  if (novo) { lista = [novo, ...lista].slice(0, 30); lembrar("caneca-pedidos", JSON.stringify(lista)); }
  return lista;
}

// ---------- finalizar ----------
const campo = (nome, rotulo, props = {}) => el("label", { class: props.largo ? "largo-campo" : null }, rotulo, el("input", { name: nome, autocomplete: "on", ...props, largo: null }));

export function telaFinalizar(tela) {
  const itens = itensDoCarrinho();
  if (!itens.length) { location.replace("#carrinho"); return; }
  const c = conta(itens);
  const { quantas, total } = c;
  medir("finalizar", itens, { total });
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const botao = el("button", { class: "forte largo", type: "submit" }, "Fazer pedido");
  // frete: enquanto a loja não tiver o Melhor Envio ligado, fica "a calcular"
  const fretes = el("div", { class: "fretes", role: "radiogroup", "aria-label": "Forma de envio", "aria-live": "polite" });
  const valorFrete = el("span", {}), rotuloTotal = [el("span", {}), el("small", {})], valorTotal = [el("span", {}), el("strong", {})];
  let escolha = null, cotado = "";
  const comoPagar = el("p", {}, "Depois do pedido, combinamos o pagamento com você pelo WhatsApp.");
  const mostrarTotal = () => {
    const valor = escolha ? escolha.valor : null;
    valorFrete.textContent = frete(valor);
    for (const r of rotuloTotal) r.textContent = valor === null ? "Total sem o frete" : "Total";
    for (const v of valorTotal) v.textContent = emReais(total + (valor ?? 0));
  };
  const cotar = async (cep, deNovo) => {
    const numeros = cep.replace(/\D/g, "");
    if (numeros === cotado && !deNovo) return;
    cotado = numeros;
    escolha = null;
    fretes.replaceChildren(...(numeros.length === 8 ? [el("p", { class: "tent" }, "Calculando o frete…")] : []));
    mostrarTotal();
    if (numeros.length !== 8) return;
    const r = await pedir({ acao: "frete", cep: numeros, quantas }).catch(() => ({ opcoes: [] }));
    if (numeros !== cotado) return;
    if (r.pagamento) comoPagar.textContent = "No próximo passo você paga com Pix, cartão ou boleto, aqui mesmo no site. O pagamento é processado pelo Mercado Pago.";
    const opcoes = (r.opcoes ?? []).map((o) => ({ ...o, valor: o.preco }));
    escolha = opcoes[0] ?? null;
    fretes.replaceChildren(...opcoes.map((o, i) => el("label", { class: "check opcao-frete" },
      el("input", { type: "radio", name: "envio", value: o.id, checked: i === 0, onchange: () => { escolha = o; mostrarTotal(); } }),
      el("span", {}, el("strong", {}, `${o.nome}: ${frete(o.valor)}`), el("small", {}, o.detalhe ?? prazoEscrito(o.prazo))))),
    ...(r.opcoes && !opcoes.length ? [el("p", { class: "tent" }, "Não consegui calcular o frete agora. Ele fica a combinar.")] : []));
    mostrarTotal();
  };
  const form = el("form", { class: "duas", novalidate: true, oninput: (e) => { if (e.target.hasAttribute("aria-invalid")) { e.target.removeAttribute("aria-invalid"); erro.hidden = true; } }, onsubmit: (e) => { e.preventDefault(); enviar(form, itens, erro, botao, () => escolha, () => cotar(form.cep.value, true)); }, onchange: () => lembrarCarrinho(form, itens, total) },
    el("div", {},
      el("h1", { tabindex: "-1" }, "Finalizar compra"),
      el("fieldset", {}, el("legend", {}, "Seus dados"), el("div", { class: "g2" },
        campo("nome", "Nome completo", { autocomplete: "name", maxlength: 100 }), campo("cpf", "CPF", { inputmode: "numeric", placeholder: "000.000.000-00", maxlength: 14 }),
        campo("whatsapp", "WhatsApp", { type: "tel", autocomplete: "tel-national", placeholder: "(00) 00000-0000", maxlength: 20 }),
        campo("email", "E-mail", { type: "email", autocomplete: "email", maxlength: 120 })),
        el("label", { class: "check aviso-lembrete" }, el("input", { type: "checkbox", name: "sem_lembrete" }), "Se você parar no meio, guardamos o seu contato por até 30 dias para mandar um lembrete. Marque aqui se não quiser.")),
      el("fieldset", {}, el("legend", {}, "Entrega"), el("div", { class: "g2" },
        campo("cep", "CEP", { inputmode: "numeric", autocomplete: "postal-code", placeholder: "00000-000", maxlength: 10, oninput: () => { buscarCep(form); cotar(form.cep.value); } }),
        campo("rua", "Rua", { autocomplete: "address-line1", maxlength: 120 }), campo("numero", "Número", { maxlength: 20 }),
        campo("complemento", "Complemento (opcional)", { maxlength: 80 }), campo("bairro", "Bairro", { maxlength: 80 }),
        campo("cidade", "Cidade", { autocomplete: "address-level2", maxlength: 80 }),
        el("label", {}, "Estado", el("select", { name: "uf", autocomplete: "address-level1" }, el("option", { value: "" }, "Escolha"), UFS.map((u) => el("option", {}, u))))), fretes),
      el("fieldset", {}, el("legend", {}, "Pagamento"), comoPagar)),
    el("aside", { class: "resumo" }, el("h2", {}, "Resumo"),
      itens.map((i) => linha(`${i.qtd} × ${i.titulo}`, emReais(resumir([i]).total))),
      c.desconto > 0 && linha(c.motivo, `− ${emReais(c.desconto)}`), presenteAtual() && linha("Embalagem de presente", c.embalagem ? emReais(c.embalagem) : "Grátis"),
      el("div", { class: "l" }, el("span", {}, "Frete"), valorFrete), el("div", { class: "l tot" }, rotuloTotal[0], valorTotal[0]),
      erro, el("div", { class: "barra-fim" }, el("p", {}, rotuloTotal[1], valorTotal[1]), botao), el("p", { class: "tent" }, `Seus dados são usados só para produzir e entregar ${quantas === 1 ? "a caneca" : "as canecas"}.`)));
  if (itens.length > MAX_ARTES) {
    botao.disabled = true;
    erro.hidden = false;
    erro.textContent = `São no máximo ${MAX_ARTES} artes diferentes por pedido. Tire algumas do carrinho e faça outro pedido depois.`;
  }
  mostrarTotal();
  tela.replaceChildren(form);
  preencherComAConta(form, cotar);
}

let lembrado = "";
/** Compra começada: a equipe pode lembrar o cliente, se ele não recusar. */
function lembrarCarrinho(form, itens, total) {
  const d = Object.fromEntries(new FormData(form));
  if (d.sem_lembrete) { if (lembrado) { lembrado = ""; pedir({ acao: "carrinho", aparelho, desistir: true }).catch(() => {}); } return; }
  if (!d.nome.trim() || !(d.whatsapp.replace(/\D/g, "").length >= 10 || /^\S+@\S+\.\S{2,}$/.test(d.email.trim()))) return;
  const corpo = { nome: d.nome, whatsapp: d.whatsapp, email: d.email, total, itens: itens.map((i) => ({ modelo: i.modelo, qtd: i.qtd })) };
  if (lembrado === JSON.stringify(corpo)) return;
  lembrado = JSON.stringify(corpo);
  pedir({ acao: "carrinho", aparelho, ...corpo }).catch(() => {});
}

async function enviar(form, itens, erro, botao, freteEscolhido, cotarDeNovo) {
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
      acao: "pedir", aparelho, dados, total: conta(itens).total, frete: freteEscolhido() && { id: freteEscolhido().id, valor: freteEscolhido().valor }, cupom: cupomAtual()?.codigo, presente: presenteAtual(),
      itens: await Promise.all(itens.map(async (i) => ({
        modelo: i.modelo, titulo: i.titulo, resumo: i.resumo, qtd: i.qtd, medidas: i.medidas, arte: await blobParaBase64(i.arte),
        foto: i.foto?.type === "image/webp" ? await blobParaBase64(i.foto) : null, // o Safari não cria WebP
      }))),
    });
    meusPedidos({ id, numero, em: Date.now() });
    medir("comprar", itens, { total: conta(itens).total, numero });
    guardarCupom(null);
    guardarPresente(null);
    for (const i of itens) { i.qtd = 0; await guardar(i); }
    location.replace(`#pedido/${id}`);
    if (email) setTimeout(recado, 300, "Enviamos a confirmação para o seu e-mail."); // depois da troca de tela, que limpa o recado
  } catch (e) {
    if (e.status === 409) cotarDeNovo();
    erro.hidden = false;
    erro.textContent = e.message + ([404, 410].includes(e.status) && cupomAtual() ? " Tire o cupom no carrinho e finalize de novo." : "");
    botao.disabled = false;
    botao.textContent = "Fazer pedido";
    erro.scrollIntoView({ block: "center" });
    recado(erro.textContent);
  }
}

// ---------- acompanhar ----------
const quando = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function etapas(p, propria) {
  const datas = Object.fromEntries(p.historico.map((h) => [h.situacao, h.em]));
  const lista = p.situacao === "cancelado" ? ["novo", "cancelado"] : ETAPAS;
  const atual = lista.indexOf(p.situacao);
  return el("ol", { class: "etapas" }, lista.map((s, i) => el("li", { class: i <= atual ? "feito" : null, "aria-current": i === atual ? "step" : null },
    SITUACOES[s].cliente, el("small", {}, i <= atual && datas[s] ? quando(datas[s]) : s === "enviado" && i > atual ? (propria ? "entrega nossa" : "com código de rastreio") : ""))));
}

const ICONES = {
  pix: "M12 3l9 9-9 9-9-9zM8 8l4 4 4-4M8 16l4-4 4 4",
  cartao: "M3 6h18v12H3zM3 10h18M6 15h4",
  boleto: "M4 6v12M7 6v12M11 6v12M14 6v12M16 6v12M20 6v12",
};
const icone = (nome) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const traco = document.createElementNS("http://www.w3.org/2000/svg", "path");
  traco.setAttribute("d", ICONES[nome]);
  svg.append(traco);
  return svg;
};
const copiar = async (texto, aviso) => {
  try { await navigator.clipboard.writeText(texto); recado(aviso); } catch { recado("Selecione o código e copie."); }
};

/** Escolhe a forma e paga aqui mesmo: Pix, cartão ou boleto. */
function pagamentoDoPedido(tela, id, p) {
  const caixa = el("div", { class: "pagar" });
  const formas = [
    p.pix && ["pix", "Pix", "Aprovação na hora", () => painelPix(tela, id)],
    p.cartao ? ["cartao", "Cartão de crédito ou débito", "À vista", () => cartaoAqui(tela, id, p)]
      : p.pagar && ["cartao", "Cartão de crédito", "No ambiente do Mercado Pago", () => el("a", { class: "bt forte", href: p.pagar }, "Continuar para o Mercado Pago")],
    p.boleto && ["boleto", "Boleto bancário", "Confirmação em até 3 dias úteis", () => painelBoleto(id, p.boleto === true ? null : p.boleto)],
  ].filter(Boolean);
  const paineis = new Map(); // montado só quando escolhido, e guardado: trocar de forma não perde o código
  const area = el("div", { class: "painel-pagar" });
  const escolher = (nome, montar) => {
    if (!paineis.has(nome)) paineis.set(nome, montar());
    area.replaceChildren(paineis.get(nome));
  };
  const inicial = p.boleto?.url ? formas.findIndex((f) => f[0] === "boleto") : 0;
  caixa.append(el("fieldset", { class: "formas" }, el("legend", {}, "Como você quer pagar?"), formas.map(([nome, titulo, detalhe, montar], i) =>
    el("label", { class: "forma" }, el("input", { type: "radio", name: "forma", value: nome, checked: i === inicial, onchange: () => escolher(nome, montar) }),
      icone(nome), el("span", {}, el("strong", {}, titulo), el("small", {}, detalhe))))), area);
  if (formas[inicial]) escolher(formas[inicial][0], formas[inicial][3]);
  if (p.pagar && p.cartao) caixa.append(el("a", { class: "outra", href: p.pagar }, "Pagar com saldo do Mercado Pago"));
  return caixa;
}

function painelPix(tela, id) {
  const painel = el("div", {});
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const botao = el("button", { type: "button", class: "forte largo", onclick: async () => {
    botao.disabled = true;
    erro.hidden = true;
    try {
      const pix = await pedir({ acao: "pix", id });
      painel.replaceChildren(el("div", { class: "pix" },
        el("img", { src: `data:image/png;base64,${pix.imagem}`, alt: "QR code do Pix", width: 220, height: 220 }),
        el("ol", {}, el("li", {}, "Abra o app do seu banco e escolha Pix."), el("li", {}, "Leia o QR code ou use o copia e cola."), el("li", {}, "Pronto: esta página se atualiza sozinha.")),
        el("button", { type: "button", class: "forte largo", onclick: () => copiar(pix.copia, "Código Pix copiado.") }, "Copiar código Pix"),
        el("textarea", { readonly: true, rows: 3, "aria-label": "Código Pix copia e cola" }, pix.copia)));
      esperarPagamento(tela, id, 120);
    } catch (e) { erro.hidden = false; erro.textContent = e.message; botao.disabled = false; }
  } }, "Gerar código Pix");
  painel.append(botao, erro);
  return painel;
}

function painelBoleto(id, pronto) {
  const painel = el("div", { class: "boleto" });
  const mostrar = (b) => painel.replaceChildren(...[
    el("p", { role: "status" }, `Boleto gerado. Pague até ${new Date(b.vence).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}, no app do banco ou na lotérica.`),
    el("a", { class: "bt forte", href: b.url, target: "_blank", rel: "noopener" }, "Abrir o boleto"),
    b.linha && el("button", { type: "button", onclick: () => copiar(b.linha, "Código do boleto copiado.") }, "Copiar código de barras"),
    b.linha && el("textarea", { readonly: true, rows: 2, "aria-label": "Código de barras do boleto" }, b.linha),
    el("p", { class: "tent" }, "A produção começa quando o banco confirmar o pagamento.")].filter(Boolean));
  if (pronto) { mostrar(pronto); return painel; }
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const botao = el("button", { type: "button", class: "forte largo", onclick: async () => {
    botao.disabled = true;
    erro.hidden = true;
    try { mostrar(await pedir({ acao: "boleto", id })); }
    catch (e) { erro.hidden = false; erro.textContent = e.message; botao.disabled = false; }
  } }, "Gerar boleto");
  painel.append(botao, erro);
  return painel;
}

let sdk; // o código do Mercado Pago só é baixado quando alguém escolhe cartão
const carregarSdk = () => (sdk ??= new Promise((ok, falha) => {
  const s = el("script", { src: "https://sdk.mercadopago.com/js/v2" });
  s.onload = ok;
  s.onerror = () => { sdk = null; s.remove(); falha(new Error("sem o formulário")); };
  document.head.append(s);
}));

/** O formulário de cartão é do Mercado Pago: o número não passa pela loja, só um código de uso único. */
function cartaoAqui(tela, id, p) {
  const area = el("div", { class: "cartao" });
  const aviso = el("p", { class: "erro", role: "alert", hidden: true });
  const forma = el("div", { id: "cartao-mp" });
  const avisar = (t) => { aviso.hidden = false; aviso.textContent = t; };
  const outro = () => p.pagar && el("a", { class: "bt largo", href: p.pagar }, "Pagar no Mercado Pago");
  const carregando = el("p", { class: "tent", role: "status" }, "Abrindo o formulário seguro…");
  const abrir = async () => {
    let form;
    const montar = async () => {
      form?.unmount();
      form = await new window.MercadoPago(p.cartao, { locale: "pt-BR" }).bricks().create("cardPayment", "cartao-mp", {
        initialization: { amount: (p.total + p.frete) / 100 },
        customization: { paymentMethods: { maxInstallments: 1 } },
        callbacks: {
          onReady: () => {},
          onError: (e) => console.error(e),
          onSubmit: async (dados) => {
            aviso.hidden = true;
            try {
              const r = await pedir({ acao: "cartao", id, cartao: dados });
              if (r.situacao === "recusado") { avisar(r.aviso); await montar(); return; } // o código do cartão só vale uma vez
              form.unmount();
              forma.replaceChildren(el("p", { role: "status" }, r.situacao === "aprovado" ? "Pagamento aprovado! Atualizando…" : "Pagamento em análise. Esta página se atualiza sozinha; não pague de novo."));
              esperarPagamento(tela, id, 120);
            } catch (e) { avisar(e.message); await montar(); }
          },
        },
      });
    };
    try {
      await carregarSdk();
      await montar();
      carregando.remove();
    } catch { carregando.remove(); avisar("Não consegui abrir o formulário do cartão."); const link = outro(); if (link) area.append(link); }
  };
  area.append(carregando, forma, aviso);
  setTimeout(abrir); // o formulário precisa que a caixa já esteja na página
  return area;
}

/** Confere de 5 em 5 segundos, por até 10 minutos, enquanto a pessoa estiver na página. */
function esperarPagamento(tela, id, vezes) {
  setTimeout(async () => {
    if (location.hash !== `#pedido/${id}`) return;
    const p = await pedir({ acao: "acompanhar", id }).catch(() => null);
    if (p && p.situacao !== "novo") { telaPedido(tela, id); recado("Pagamento aprovado!"); }
    else if (vezes > 1) esperarPagamento(tela, id, vezes - 1);
  }, 5000);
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
  const pode = p.pix || p.pagar;
  const total = emReais(p.total + (p.frete || 0));
  const propria = p.extras.frete?.id === 9001;
  const [titulo, frase] = situacaoEscrita(p, pode, propria);
  tela.replaceChildren(el("div", { class: "sec pedido" },
    el("div", { class: `topo-pedido ${p.situacao}` },
      el("p", { class: "numero" }, `Pedido ${p.numero}`),
      el("h1", { tabindex: "-1" }, titulo),
      el("p", {}, `${p.nome}, ${frase}`)),
    pode && el("section", { class: "cartao-pagar", "aria-label": "Pagamento" },
      el("p", { class: "a-pagar" }, el("span", {}, "Total a pagar"), el("strong", {}, total)),
      pagamentoDoPedido(tela, id, p),
      el("p", { class: "seguro" }, "Pagamento processado pelo Mercado Pago. A Caneca Fácil não vê nem guarda os dados do seu cartão.")),
    etapas(p, propria),
    p.rastreio && el("p", { class: "alerta" }, "Código de rastreio: ", el("strong", {}, p.rastreio), " ", el("a", { href: `https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(p.rastreio)}`, target: "_blank", rel: "noopener" }, "Rastrear o envio")),
    el("div", { class: "duas" },
      el("div", {}, el("ul", { class: "itens" }, p.itens.map((i) => el("li", { class: "item" }, el("img", { src: i.imagem, alt: "" }),
        el("div", {}, el("h2", {}, `${i.qtd} × ${i.titulo}`), i.resumo.map((r) => el("p", {}, r)))))),
        el("p", { class: "destino" }, `Entrega em ${p.destino}`)),
      el("aside", { class: "resumo" }, el("h2", {}, "Valores"), linha("Canecas", emReais(p.extras.subtotal ?? p.total)),
        p.extras.desconto > 0 && linha(p.extras.motivo, `− ${emReais(p.extras.desconto)}`), p.extras.presente && linha("Embalagem de presente", p.extras.presente.valor ? emReais(p.extras.presente.valor) : "Grátis"), linha(p.extras.frete ? `Frete (${p.extras.frete.nome})` : "Frete", frete(p.frete)),
        linha(p.frete === null ? "Total sem o frete" : "Total", total, true))),
    p.situacao === "entregue" && avaliacoes(id, p),
    confianca(p.numero),
    el("div", { class: "guardar" }, el("p", {}, "Guarde o link desta página para acompanhar o pedido."),
      el("button", { type: "button", onclick: async () => {
        try { await navigator.clipboard.writeText(location.href); recado("Link copiado."); } catch { recado("Copie o endereço lá em cima, na barra do navegador."); }
      } }, "Copiar link do pedido"), el("a", { class: "bt", href: "#pedidos" }, "Meus pedidos"))));
  $("h1", tela).focus({ preventScroll: true });
}

/** Em uma olhada: em que pé está e o que acontece agora. */
function situacaoEscrita(p, pode, propria) {
  const prazo = loja.vendas.prazo ? ` Prazo de produção: ${loja.vendas.prazo}.` : "";
  return {
    novo: pode ? ["Falta só o pagamento", `recebemos o seu pedido. Assim que o pagamento for confirmado, começamos a produzir.${prazo}`]
      : ["Recebemos o seu pedido", "vamos combinar o pagamento com você pelo WhatsApp."],
    pago: ["Pagamento confirmado", `está tudo certo. A sua caneca entra em produção.${prazo} Avisamos você por e-mail.`],
    produzido: ["Sua caneca está pronta", propria ? "o próximo passo é a entrega." : "o próximo passo é o envio."],
    enviado: ["Seu pedido está a caminho", propria ? "a sua caneca saiu para entrega." : "acompanhe a entrega pelo código de rastreio."],
    entregue: ["Pedido entregue", "esperamos que você goste. Bom café!"],
    cancelado: ["Pedido cancelado", "se você já tinha pago, fale com a gente."],
  }[p.situacao];
}

/** Quem vende, o que garante e como falar: só o que a loja cumpre. */
function confianca(numero) {
  const c = loja.contato;
  const cnpj = c?.documento?.length === 14 ? `CNPJ ${c.documento.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")}` : "";
  const zap = c?.telefone && `https://wa.me/55${c.telefone.replace(/^55(?=\d{10,11}$)/, "")}?text=${encodeURIComponent(`Olá! Quero falar sobre o pedido ${numero}.`)}`;
  return el("section", { class: "confianca", "aria-label": "Compra com segurança" },
    el("div", {}, el("h2", {}, "Garantia"), el("p", {}, "Chegou quebrada, com defeito ou diferente da arte aprovada? Fazemos outra sem custo ou devolvemos o dinheiro."), el("a", { href: "#trocas" }, "Trocas e devoluções")),
    c && el("div", {}, el("h2", {}, "Fale com a gente"), el("p", {}, "Dúvida sobre o pedido? É só chamar."),
      zap && el("a", { class: "bt", href: zap, target: "_blank", rel: "noopener" }, "Chamar no WhatsApp"), c.email && el("a", { href: `mailto:${c.email}` }, c.email)),
    c && el("div", {}, el("h2", {}, "Quem vende"), el("p", {}, c.nome), cnpj && el("p", {}, cnpj), el("p", {}, c.endereco)));
}

// ---------- avaliar ----------
function avaliacoes(id, p) {
  const canecas = [...new Map(p.itens.map((i) => [i.modelo, i])).values()];
  return el("section", { class: "depois" }, el("h2", {}, "O que você achou?"), canecas.map((i) => {
    const feita = p.avaliadas.find((a) => a.modelo === i.modelo);
    if (feita) return el("p", {}, `${i.titulo}: `, estrelas(feita.nota), " Obrigado pela avaliação.");
    const erro = el("p", { class: "erro", role: "alert", hidden: true });
    const nome = el("span", {}, "Nenhuma foto");
    const foto = el("input", { type: "file", accept: "image/*", "aria-label": "Foto da caneca", onchange: () => { nome.textContent = foto.files.length ? "Foto escolhida" : "Nenhuma foto"; } });
    const form = el("form", { class: "avaliar", onsubmit: async (e) => {
      e.preventDefault();
      const d = new FormData(form);
      erro.hidden = true;
      e.submitter.disabled = true;
      try {
        if (!d.get("nota")) throw new Error("Escolha de 1 a 5 estrelas.");
        const arquivo = foto.files[0] && await prepararInspiracao(foto.files[0], 1200).catch(() => { throw new Error("Não consegui abrir essa foto. Tente outra, em JPG ou PNG."); });
        await pedir({ acao: "avaliar", id, modelo: i.modelo, nota: Number(d.get("nota")), texto: d.get("texto"), foto: arquivo ? await blobParaBase64(arquivo) : null });
        form.replaceWith(el("p", { role: "status" }, `${i.titulo}: obrigado pela avaliação.`));
      } catch (falha) { erro.hidden = false; erro.textContent = falha.message; e.submitter.disabled = false; }
    } }, el("h3", {}, i.titulo),
    el("fieldset", { class: "notas" }, el("legend", {}, "Sua nota"), [5, 4, 3, 2, 1].map((n) => [el("input", { type: "radio", name: "nota", value: n, id: `nota-${i.modelo}-${n}`, "aria-label": `${n} de 5` }), el("label", { for: `nota-${i.modelo}-${n}`, "aria-hidden": "true" }, "★")]).flat()),
    el("label", {}, "Conte como foi (opcional)", el("textarea", { name: "texto", rows: 3, maxlength: 600 })),
    el("div", { class: "foto" }, el("label", { class: "bt" }, "Escolher foto", foto), nome),
    el("p", { class: "tent" }, "A sua avaliação, o seu primeiro nome e a foto podem aparecer na loja."), erro, el("button", { class: "forte", type: "submit" }, "Enviar avaliação"));
    return form;
  }));
}
