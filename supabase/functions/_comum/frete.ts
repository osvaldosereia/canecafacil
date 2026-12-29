// Melhor Envio: cotação para a loja, compra e impressão da etiqueta para a equipe. Só liga com o segredo MELHORENVIO_TOKEN e com o CEP e o e-mail em "Dados da loja".
import { CANECA_EMBALADA, POR_CAIXA, caixas, entregaPropria, lerCotacao } from "../../../loja/frete.js";
import { autorizada } from "../../../loja/nota.js";
import { Erro, banco, env, tabelaDo } from "./base.ts";
import type { PedidoComNota } from "./nota.ts";

type Remetente = { cep: string; email: string };
const BASE = () => env("MELHORENVIO_URL") || "https://melhorenvio.com.br"; // para testar: https://sandbox.melhorenvio.com.br
const cabecalhos = (loja: Remetente) => ({ Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${env("MELHORENVIO_TOKEN")}`, "User-Agent": `Caneca Facil (${loja.email})` });
const ligado = (loja: Remetente) => Boolean(env("MELHORENVIO_TOKEN") && loja.cep.length === 8 && loja.email);

/** Uma peça embalada, no formato do Melhor Envio: centímetros, quilos e reais. */
export type Peca = { id: string; width: number; height: number; length: number; weight: number; insurance_value: number; quantity: number };
const canecas = (quantas: number, valor: number) => (quantas < POR_CAIXA
  ? { products: [{ id: "caneca", ...CANECA_EMBALADA, insurance_value: valor / 100, quantity: quantas }] }
  : { volumes: caixas(quantas).map(({ canecas, ...c }) => ({ ...c, insurance: canecas * valor / 100 })) });

async function calcular(cep: string, carga: object, loja: Remetente) {
  const r = await fetch(`${BASE()}/api/v2/me/shipment/calculate`, {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: cabecalhos(loja),
    body: JSON.stringify({ from: { postal_code: loja.cep }, to: { postal_code: cep }, ...carga }),
  });
  if (!r.ok) throw new Error(`resposta ${r.status}`);
  return await r.json();
}

/** Onde a loja entrega, só a entrega própria. Fora dali, o Melhor Envio. null: frete automático desligado. Lista vazia: nenhuma transportadora atende, ou o serviço falhou. */
export const cotar = (cep: string, quantas: number, valorDaCaneca: number, loja: Remetente) => cotarCarga(cep, canecas(quantas, valorDaCaneca), loja);
export async function cotarCarga(cep: string, carga: object, loja: Remetente) {
  const propria = entregaPropria(cep);
  if (propria) return [propria];
  if (!ligado(loja)) return null;
  try { return lerCotacao(await calcular(cep, carga, loja)); }
  catch (erro) {
    console.error("[frete]", (erro as Error).message);
    return [];
  }
}

// ---------- etiqueta de envio ----------
type Loja = Remetente & { nome: string; telefone: string; rua: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string };
type Etiqueta = { id: string; protocolo: string; preco: number; rastreio: string; situacao: string };
/** comprando: no meio da compra; comprada: já paga; pronta: gerada, dá para imprimir. */
export type Envio = { estado: "comprando" | "comprada" | "pronta"; servico: string; preco: number; etiquetas: Etiqueta[]; em: string; por: string };

const PRECISA = { "cart-write": "pôr no carrinho", "shipping-checkout": "comprar", "shipping-generate": "gerar", "shipping-print": "imprimir", "orders-read": "consultar", "shipping-tracking": "rastrear" };

/** O que o token pode fazer e até quando vale. Está escrito nele mesmo. */
export function permissoes() {
  try {
    const { scopes = [], exp } = JSON.parse(atob(env("MELHORENVIO_TOKEN").split(".")[1].replaceAll("-", "+").replaceAll("_", "/")));
    return { faltam: Object.entries(PRECISA).filter(([s]) => !scopes.includes(s)).map(([, nome]) => nome), vence: exp ? new Date(exp * 1000).toISOString() : null };
  } catch { return null; }
}

async function me(loja: Remetente, caminho: string, metodo = "GET", corpo?: unknown) {
  const r = await fetch(`${BASE()}/api/v2/me${caminho}`, { method: metodo, signal: AbortSignal.timeout(20000), headers: cabecalhos(loja), body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  if (r.ok) return r;
  const d = await r.json().catch(() => null);
  console.error("[envio]", metodo, r.status, caminho.replace(/[0-9a-f-]{20,}/g, "…"));
  if (r.status === 401 || r.status === 403) throw new Erro(503, "O Melhor Envio não deixou. O token precisa das permissões de carrinho, compra, geração e impressão de etiquetas.");
  const motivos = [...Object.values(d?.errors ?? {}).flat(), d?.error, d?.message].filter((m) => typeof m === "string" && m);
  if (r.status < 500) throw new Erro(422, `Melhor Envio: ${[...new Set(motivos)].join(" ").slice(0, 500) || `não aceitou (${r.status}).`}`);
  throw new Error(`resposta ${r.status}`);
}
const lerMe = async (...a: Parameters<typeof me>) => await (await me(...a)).json();

/** Quanto há na carteira, em centavos. */
export async function saldo(loja: Remetente): Promise<number | null> {
  if (!ligado(loja)) return null;
  try { return Math.round(Number((await lerMe(loja, "/balance")).balance) * 100); } catch { return null; }
}

const quantas = (p: PedidoComNota) => p.itens.reduce((s, i) => s + i.qtd, 0);
const porCaneca = (p: PedidoComNota) => Math.round((p.total - (p.extras?.presente?.valor ?? 0)) / quantas(p));
/** O Bendito3D manda as medidas das peças junto com o pedido; as canecas são todas iguais. */
const cargaDo = (p: PedidoComNota) => { const pecas = (p.extras as { pecas?: Peca[] } | undefined)?.pecas; return pecas ? { products: pecas } : canecas(quantas(p), porCaneca(p)); };

function podeEnviar(p: PedidoComNota, loja: Loja) {
  if (!ligado(loja) || !loja.nome || !loja.telefone || !loja.rua || !loja.numero || !loja.cidade || !loja.uf) throw new Erro(400, "Falta algum dado de quem envia. Complete em Dados da loja, com telefone e e-mail.");
  if (entregaPropria(p.endereco.cep)) throw new Erro(400, "Este pedido é entrega própria.");
  if (!autorizada(p.nota)) throw new Erro(400, "Emita a nota fiscal primeiro: a etiqueta leva a chave dela.");
}

/** Os preços de agora, com o serviço que o cliente escolheu marcado. */
export async function opcoesDeEnvio(p: PedidoComNota, loja: Loja) {
  podeEnviar(p, loja);
  const [opcoes, carteira] = await Promise.all([cotarCarga(p.endereco.cep, cargaDo(p), loja), saldo(loja)]);
  if (!opcoes?.length) throw new Erro(502, "O Melhor Envio não devolveu preços agora. Tente de novo em um minuto.");
  return { opcoes, saldo: carteira, escolhida: p.extras?.frete?.id ?? null, permissoes: permissoes() };
}

const gravar = async (p: PedidoComNota, envio: Envio | null, mais: Record<string, unknown> = {}, filtro = ""): Promise<PedidoComNota | null> =>
  (await banco(`${tabelaDo(p)}?id=eq.${p.id}${filtro}`, { envio, ...mais }, "PATCH"))[0] ?? null;

/** Compra com o saldo da carteira. `limite` é o preço que a pessoa viu e aceitou, em centavos. */
export async function comprarEnvio(p: PedidoComNota, loja: Loja, servico: number, limite: number, por: string): Promise<PedidoComNota> {
  podeEnviar(p, loja);
  if (p.envio) throw new Erro(409, "Este pedido já tem etiqueta. Atualize a página.");
  const cotacao = await calcular(p.endereco.cep, cargaDo(p), loja).catch(() => null);
  const opcao = lerCotacao(cotacao).find((o) => o.id === servico);
  if (!opcao) throw new Erro(422, "Este serviço não atende mais este endereço. Escolha outro.");
  if (opcao.preco > limite) throw new Erro(409, "O preço mudou. Abra de novo para ver o valor de agora.");
  type Pacote = { dimensions: Record<"width" | "height" | "length", unknown>; weight: unknown };
  const pacotes: Pacote[] = cotacao.find((s: { id: number }) => Number(s.id) === servico).packages ?? [];
  const volumes = pacotes.map((v) => ({ width: Number(v.dimensions.width), height: Number(v.dimensions.height), length: Number(v.dimensions.length), weight: Number(v.weight) }));
  if (!volumes.length || volumes.some((v) => !Object.values(v).every((n) => n > 0))) throw new Erro(502, "O Melhor Envio não informou o tamanho do pacote. Tente de novo.");
  // os Correios aceitam um pacote por etiqueta; a Jadlog, vários
  const levas = /^correios/i.test(opcao.nome) ? volumes.map((v) => [v]) : [volumes];
  const comeco: Envio = { estado: "comprando", servico: opcao.nome, preco: 0, etiquetas: [], em: new Date().toISOString(), por };
  const preso = await gravar(p, comeco, {}, "&envio=is.null");
  if (!preso) throw new Erro(409, "Esta etiqueta já está sendo comprada. Atualize a página.");
  p = preso;
  const etiquetas: Etiqueta[] = [];
  const desistir = async () => {
    await Promise.all(etiquetas.map((e) => me(loja, `/cart/${e.id}`, "DELETE").catch(() => {})));
    await gravar(p, null);
  };
  try {
    const porLeva = levas.map((_, i) => Math.floor(quantas(p) / levas.length) + (i < quantas(p) % levas.length ? 1 : 0));
    for (const [i, leva] of levas.entries()) {
      const r = await lerMe(loja, "/cart", "POST", montarEtiqueta(p, loja, servico, leva, porLeva[i]));
      etiquetas.push({ id: String(r.id), protocolo: String(r.protocol ?? ""), preco: Math.round(Number(r.price) * 100), rastreio: "", situacao: "pending" });
    }
  } catch (erro) {
    await desistir();
    throw erro instanceof Erro ? erro : new Erro(502, "O Melhor Envio não respondeu. Nada foi comprado.");
  }
  const preco = etiquetas.reduce((s, e) => s + e.preco, 0);
  if (!(preco > 0) || preco > limite) {
    await desistir();
    throw new Erro(409, "O preço mudou na hora da compra. Nada foi comprado. Abra de novo para ver o valor de agora.");
  }
  p = await gravar(p, { ...comeco, preco, etiquetas }) ?? p; // antes de pagar, para não perder o número se a resposta não vier
  try { await me(loja, "/shipment/checkout", "POST", { orders: etiquetas.map((e) => e.id) }); }
  catch (erro) {
    if (erro instanceof Erro) { await desistir(); throw erro; }
    throw new Erro(502, "O Melhor Envio não respondeu na hora de pagar. Toque em Conferir antes de comprar de novo.");
  }
  p = await gravar(p, { ...comeco, estado: "comprada", preco, etiquetas }) ?? p;
  return conferirEnvio(p, loja).catch(() => p);
}

/** Os dados de quem envia saem como na nota; o endereço é o de onde o pacote sai. */
export function montarEtiqueta(p: PedidoComNota, loja: Loja, servico: number, volumes: Array<Record<string, number>>, canecas: number) {
  const emitente = p.nota!.emitente!, c = p.cliente, e = p.endereco as unknown as Record<string, string>;
  const cada = porCaneca(p) / 100;
  const { loja: marca = "Caneca Fácil", produto = "Caneca personalizada" } = (p.extras ?? {}) as { loja?: string; produto?: string };
  return {
    service: servico,
    from: { name: emitente.nome, email: loja.email, phone: loja.telefone, company_document: emitente.cnpj, state_register: emitente.ie, address: loja.rua, number: loja.numero, complement: loja.complemento, district: loja.bairro, city: loja.cidade, state_abbr: loja.uf, postal_code: loja.cep, country_id: "BR" },
    to: { name: c.nome, email: c.email, phone: c.whatsapp, document: c.cpf, address: e.rua, number: e.numero, complement: e.complemento ?? "", district: e.bairro, city: e.cidade, state_abbr: e.uf, postal_code: e.cep, country_id: "BR" },
    products: [{ name: produto, quantity: canecas, unitary_value: cada }],
    volumes,
    options: { insurance_value: Math.round(cada * canecas * 100) / 100, receipt: false, own_hand: false, reverse: false, non_commercial: false, invoice: { key: p.nota!.chave }, platform: marca, tags: [{ tag: `Pedido ${p.numero}` }] },
  };
}

/** Vê em que pé está cada etiqueta, gera as que já foram pagas e anota o rastreio no pedido. */
export async function conferirEnvio(p: PedidoComNota, loja: Loja): Promise<PedidoComNota> {
  const envio = p.envio as Envio | null;
  if (!envio) return p;
  if (!envio.etiquetas.length) {
    if (Date.now() - Date.parse(envio.em) < 60_000) throw new Erro(409, "A compra está em andamento. Espere um minuto.");
    return await gravar(p, null) ?? p; // parou antes de pôr no carrinho: nada foi pago
  }
  const ler = () => Promise.all(envio.etiquetas.map((e) => lerMe(loja, `/orders/${e.id}`)));
  let vistas = await ler();
  if (vistas.every((v) => v.status === "canceled")) return await gravar(p, null, envio.etiquetas.some((e) => e.rastreio && e.rastreio === p.rastreio) ? { rastreio: "" } : {}) ?? p;
  if (vistas.some((v) => v.status === "pending" && !v.paid_at)) {
    if (envio.estado !== "comprando") return p;
    await Promise.all(envio.etiquetas.map((e) => me(loja, `/cart/${e.id}`, "DELETE").catch(() => {})));
    return await gravar(p, null) ?? p;
  }
  const gerar = vistas.filter((v) => v.status === "released" && !v.generated_at).map((v) => v.id);
  if (gerar.length) {
    await me(loja, "/shipment/generate", "POST", { orders: gerar });
    vistas = await ler();
  }
  const etiquetas = envio.etiquetas.map((e, i) => ({ ...e, situacao: String(vistas[i].status), rastreio: String(vistas[i].tracking || vistas[i].self_tracking || e.rastreio || "") }));
  const rastreio = etiquetas.find((e) => e.rastreio)?.rastreio;
  const pronta = vistas.every((v) => v.generated_at || ["posted", "delivered"].includes(v.status));
  return await gravar(p, { ...envio, estado: pronta ? "pronta" : "comprada", etiquetas }, rastreio && !p.rastreio ? { rastreio } : {}) ?? p;
}

/** As etiquetas para imprimir: a imagem de cada uma, quando o Melhor Envio dá, e o link do PDF deles. */
export async function imprimirEnvio(p: PedidoComNota, loja: Loja) {
  const envio = p.envio as Envio | null;
  if (envio?.estado !== "pronta") throw new Erro(400, "A etiqueta de envio ainda não está pronta.");
  const pdf = String((await lerMe(loja, "/shipment/print", "POST", { mode: "public", orders: envio.etiquetas.map((e) => e.id) })).url ?? "");
  const imagens = await Promise.all(envio.etiquetas.map((e) => imagem(loja, e.id).catch((erro) => { console.error("[envio] imagem", (erro as Error).message); return null; })));
  return { imagens: imagens.every(Boolean) ? imagens : [], pdf: /^https:\/\//.test(pdf) ? pdf : "" };
}

async function imagem(loja: Remetente, id: string): Promise<string | null> {
  let r = await me(loja, `/imprimir/jpeg/${id}`);
  if (/json/.test(r.headers.get("content-type") ?? "")) {
    const d = await r.json();
    const url = [d, d?.url, d?.link, d?.[0]].find((u) => typeof u === "string" && /^https:\/\/([\w-]+\.)*(melhorenvio\.com\.br|amazonaws\.com)\//.test(u));
    if (!url) return null;
    r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
  }
  const b = new Uint8Array(await r.arrayBuffer());
  const tipo = b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b[0] === 0x89 && b[1] === 0x50 ? "image/png" : "";
  if (!tipo) return null;
  let t = "";
  for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192));
  return `data:${tipo};base64,${btoa(t)}`;
}
