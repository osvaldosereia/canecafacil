// Contagem de visitas (nossa, sem identificar ninguém) e, só com o aceite do cliente, Google Analytics e Pixel da Meta.
import { $, el, lembrar, pedir } from "./base.js";
import { loja } from "./sacola.js";

const vistos = new Set();
/** Conta uma vez por visita cada página: "" é a loja; com código, a caneca. */
export function contarVisita(modelo = "") {
  try {
    const chave = `caneca-vista-${modelo}`;
    if (vistos.has(chave) || sessionStorage.getItem(chave)) return;
    vistos.add(chave);
    sessionStorage.setItem(chave, "1");
  } catch { /* navegação privada: conta uma vez por página aberta */ }
  pedir({ acao: "visita", modelo }).catch(() => {});
}

let ligada = false;
const script = (src) => document.head.append(el("script", { src, async: true }));
function ligar({ google, meta }) {
  if (ligada) return;
  ligada = true;
  if (google) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); }; // o Google só aceita `arguments`
    window.gtag("js", new Date());
    window.gtag("config", google);
    script(`https://www.googletagmanager.com/gtag/js?id=${google}`);
  }
  if (meta) {
    const f = (window.fbq = window._fbq = function fbq(...a) { if (f.callMethod) f.callMethod(...a); else f.queue.push(a); });
    Object.assign(f, { push: f, loaded: true, version: "2.0", queue: [] });
    f("init", meta);
    f("track", "PageView");
    script("https://connect.facebook.net/en_US/fbevents.js");
  }
}

/** Mostra a pergunta só se o dono cadastrou alguma medição e o cliente ainda não respondeu. */
export function prepararMedicao() {
  const { medicao } = loja.vendas;
  if (!medicao.google && !medicao.meta) return;
  const resposta = lembrar("caneca-medicao");
  if (resposta === "sim") { ligar(medicao); return; }
  if (resposta === "nao" || $("#medicao")) return;
  const responder = (r) => { lembrar("caneca-medicao", r); $("#medicao").remove(); if (r === "sim") ligar(medicao); };
  document.body.append(el("div", { id: "medicao", class: "medicao", role: "region", "aria-label": "Medição de visitas" },
    el("p", {}, "Podemos usar cookies do Google e da Meta para medir as visitas e os anúncios? ", el("a", { href: "#privacidade" }, "Saiba mais")),
    el("div", { class: "lin" }, el("button", { type: "button", onclick: () => responder("nao") }, "Não"), el("button", { type: "button", class: "forte", onclick: () => responder("sim") }, "Aceitar"))));
}

const NOMES = { ver: ["view_item", "ViewContent"], carrinho: ["add_to_cart", "AddToCart"], finalizar: ["begin_checkout", "InitiateCheckout"], comprar: ["purchase", "Purchase"] };
/** `itens`: [{ modelo, titulo, qtd, preco }], em centavos. */
export function medir(evento, itens, { total, numero } = {}) {
  if (!ligada) return;
  const valor = (total ?? itens.reduce((s, i) => s + i.qtd * i.preco, 0)) / 100;
  const [noGoogle, naMeta] = NOMES[evento];
  window.gtag?.("event", noGoogle, { currency: "BRL", value: valor, ...(numero && { transaction_id: String(numero) }), items: itens.map((i) => ({ item_id: i.modelo, item_name: i.titulo, quantity: i.qtd, price: i.preco / 100 })) });
  window.fbq?.("track", naMeta, { currency: "BRL", value: valor, content_type: "product", content_ids: itens.map((i) => i.modelo) });
}
