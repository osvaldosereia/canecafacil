// Pagamento: escolher Pix, cartão ou boleto, na finalização e na página do pedido.

import { el, pedir, recado } from "./base.js";

const DESENHOS = {
  pix: "M12 3l9 9-9 9-9-9zM8 8l4 4 4-4M8 16l4-4 4 4",
  cartao: "M3 6h18v12H3zM3 10h18M6 15h4",
  boleto: "M4 6v12M7 6v12M11 6v12M14 6v12M16 6v12M20 6v12",
};
const TEXTOS = {
  pix: ["Pix", "Aprovação na hora"],
  cartao: ["Cartão", "Crédito ou débito, à vista"],
  boleto: ["Boleto", "Confirmação em até 3 dias úteis"],
};

function icone(nome) {
  const [svg, traco] = ["svg", "path"].map((t) => document.createElementNS("http://www.w3.org/2000/svg", t));
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  traco.setAttribute("d", DESENHOS[nome]);
  svg.append(traco);
  return svg;
}

const copiar = async (texto, aviso) => {
  try { await navigator.clipboard.writeText(texto); recado(aviso); } catch { recado("Selecione o código e copie."); }
};

/** As formas, uma embaixo da outra; o conteúdo da escolhida abre dentro dela. `montar[nome](caixa)` roda só na primeira vez. */
export function escolherForma(montar, inicial) {
  const montadas = new Set();
  let atual = null;
  const partes = Object.keys(montar).map((nome) => {
    const caixa = el("div", { class: "dentro-forma", hidden: true });
    const radio = el("input", { type: "radio", name: "forma", value: nome, onchange: () => abrir(nome) });
    return { nome, caixa, radio, no: el("div", { class: "forma" }, el("label", {}, radio, icone(nome), el("span", {}, el("strong", {}, TEXTOS[nome][0]), el("small", {}, TEXTOS[nome][1]))), caixa) };
  });
  const abrir = (nome) => {
    atual = nome;
    for (const p of partes) { p.caixa.hidden = p.nome !== nome; p.radio.checked = p.nome === nome; }
    if (!montadas.has(nome)) { montadas.add(nome); montar[nome](partes.find((p) => p.nome === nome).caixa); }
  };
  const no = el("div", { class: "formas", role: "radiogroup", "aria-label": "Forma de pagamento" }, partes.map((p) => p.no));
  abrir(montar[inicial] ? inicial : partes[0].nome);
  return { no, abrir, atual: () => atual };
}

// ---------- cartão ----------
let sdk; // o código do Mercado Pago só é baixado quando alguém escolhe cartão
const carregarSdk = () => (sdk ??= new Promise((ok, falha) => {
  const s = el("script", { src: "https://sdk.mercadopago.com/js/v2" });
  s.onload = ok;
  s.onerror = () => { sdk = null; s.remove(); falha(new Error("sem o formulário")); };
  document.head.append(s);
}));

let quantos = 0;
/** Os campos são do Mercado Pago: o número do cartão não passa pela loja, só um código de uso único. */
export function formularioDoCartao(caixa, chave, valor) {
  const id = `cartao-mp-${++quantos}`;
  const estado = el("p", { class: "tent", role: "status" }, "Abrindo o formulário seguro…");
  const lugar = el("div", { id });
  caixa.replaceChildren(estado, lugar);
  let form = null;
  const montar = async () => {
    try {
      form?.unmount();
      form = null;
      await carregarSdk();
      form = await new window.MercadoPago(chave, { locale: "pt-BR" }).bricks().create("cardPayment", id, {
        // este e-mail só evita que o formulário peça outro: a cobrança usa o do pedido
        initialization: { amount: valor / 100, payer: { email: "pedidos@canecafacil.com.br" } },
        customization: {
          paymentMethods: { maxInstallments: 1 },
          visual: { hidePaymentButton: true, hideFormTitle: true, style: { customVariables: { baseColor: "#c2410c", formPadding: "0px" } } },
        },
        callbacks: { onReady: () => estado.remove(), onError: (e) => console.warn("cartão", e?.cause) },
      });
    } catch { estado.textContent = "Não consegui abrir o formulário do cartão. Escolha Pix ou recarregue a página."; caixa.prepend(estado); }
  };
  const pronto = montar();
  return {
    /** Os dados para cobrar, ou null se falta algum campo (o próprio formulário mostra qual). */
    async dados() {
      await pronto;
      const d = await form?.getFormData().catch(() => null);
      return d?.token ? { token: d.token, payment_method_id: d.payment_method_id, issuer_id: d.issuer_id, payer: { identification: d.payer?.identification } } : null;
    },
    denovo: montar, // o código do cartão só vale uma vez
  };
}

/** Pedidos com o cartão em análise nesta visita: o aviso vale antes de a busca do Mercado Pago mostrar. */
export const emAnalise = new Set();
export async function pagarCartao(id, cartao) {
  const r = await pedir({ acao: "cartao", id, cartao });
  if (r.situacao === "analise") emAnalise.add(id);
  return r;
}

// ---------- na página do pedido ----------
/** O pedido que acabou de ser feito: { id, forma, aviso }. Abre a página já na forma escolhida. */
let chegada = null;
export const chegarCom = (c) => { chegada = c; };

function comTentativa(caixa, texto, fazer) {
  const tentar = async () => {
    caixa.replaceChildren(el("p", { class: "tent", role: "status" }, texto));
    try { await fazer(); }
    catch (e) { caixa.replaceChildren(el("p", { class: "erro", role: "alert" }, e.message), el("button", { type: "button", onclick: tentar }, "Tentar de novo")); }
  };
  tentar();
}

const abrirPix = (id, depois) => (caixa) => comTentativa(caixa, "Gerando o código Pix…", async () => {
  const pix = await pedir({ acao: "pix", id });
  caixa.replaceChildren(
    el("ol", {}, el("li", {}, "Abra o app do seu banco e escolha Pix."), el("li", {}, "Leia o QR code ou use o copia e cola."), el("li", {}, "Pague. Esta página se atualiza sozinha.")),
    el("img", { src: `data:image/png;base64,${pix.imagem}`, alt: "QR code do Pix", width: 220, height: 220 }),
    el("button", { type: "button", class: "forte largo", onclick: () => copiar(pix.copia, "Código Pix copiado.") }, "Copiar código Pix"),
    el("textarea", { readonly: true, rows: 3, "aria-label": "Código Pix copia e cola" }, pix.copia));
  depois();
});

const abrirBoleto = (id, pronto) => (caixa) => comTentativa(caixa, "Gerando o boleto…", async () => {
  const b = pronto ?? await pedir({ acao: "boleto", id });
  caixa.replaceChildren(...[
    el("p", {}, `Pague até ${new Date(b.vence).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}, no app do banco ou na lotérica. A produção começa quando o banco confirmar.`),
    el("a", { class: "bt forte largo", href: b.url, target: "_blank", rel: "noopener" }, "Abrir o boleto"),
    b.linha && el("button", { type: "button", class: "largo", onclick: () => copiar(b.linha, "Código de barras copiado.") }, "Copiar código de barras"),
    b.linha && el("textarea", { readonly: true, rows: 2, "aria-label": "Código de barras do boleto" }, b.linha)].filter(Boolean));
});

/** `atualizar` abre a página de novo; `esperar` confere sozinho até o pagamento entrar. */
export function pagamentoDoPedido(id, p, { atualizar, esperar }) {
  const veio = chegada?.id === id ? chegada : null;
  chegada = null;
  const abrirCartao = (caixa) => {
    if (!p.cartao) { caixa.append(el("a", { class: "bt forte largo", href: p.pagar }, "Continuar no Mercado Pago")); return; }
    const lugar = el("div", {});
    const erro = el("p", { class: "erro", role: "alert", hidden: !veio?.aviso }, veio?.aviso ?? "");
    const form = formularioDoCartao(lugar, p.cartao, p.total + p.frete);
    const avisar = (t) => { erro.textContent = t; erro.hidden = false; };
    const botao = el("button", { type: "button", class: "forte largo", onclick: async () => {
      erro.hidden = true;
      botao.disabled = true;
      try {
        const cartao = await form.dados();
        if (!cartao) { avisar("Confira os dados do cartão."); return; }
        const r = await pagarCartao(id, cartao);
        if (r.situacao === "recusado") { avisar(r.aviso); await form.denovo(); } else atualizar();
      } catch (e) { avisar(e.message); await form.denovo(); }
      finally { botao.disabled = false; }
    } }, "Pagar com cartão");
    caixa.append(erro, lugar, botao);
  };
  const boleto = p.boleto?.url ? p.boleto : null;
  const montar = { ...(p.pix && { pix: abrirPix(id, esperar) }), ...((p.cartao || p.pagar) && { cartao: abrirCartao }), ...(p.boleto && { boleto: abrirBoleto(id, boleto) }) };
  return escolherForma(montar, veio?.forma ?? (boleto ? "boleto" : "pix")).no;
}
