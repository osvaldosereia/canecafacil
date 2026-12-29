// Pagamento pelo Mercado Pago (Checkout Pro): o cliente paga numa página deles. Só liga com o segredo MERCADOPAGO_TOKEN.
import { banco, env, sortear } from "./base.ts";
import { avisarCliente, type PedidoGravado } from "./email.ts";

export const pagamentoLigado = () => Boolean(env("MERCADOPAGO_TOKEN"));

async function mercadopago(caminho: string, corpo?: unknown) {
  const r = await fetch("https://api.mercadopago.com" + caminho, {
    method: corpo ? "POST" : "GET",
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: "Bearer " + env("MERCADOPAGO_TOKEN"), Accept: "application/json", "Content-Type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error(`resposta ${r.status}`);
  return await r.json();
}

/** Cria a página de pagamento do pedido: Pix, ou cartão à vista. Sem ela (null), o pedido segue e a equipe combina. */
export async function criarCobranca(id: string, numero: number, valor: number, voltarPara: string) {
  if (!pagamentoLigado() || valor < 100) return null;
  const codigo = "cf" + sortear().slice(0, 30);
  try {
    const r = await mercadopago("/checkout/preferences", {
      items: [{ title: `Caneca Fácil: pedido ${numero}`, quantity: 1, currency_id: "BRL", unit_price: valor / 100 }],
      external_reference: codigo,
      notification_url: `${env("SUPABASE_URL")}/functions/v1/caneca-pagamento`,
      back_urls: { success: voltarPara, pending: voltarPara, failure: voltarPara },
      auto_return: "approved",
      statement_descriptor: "CANECA FACIL",
      payment_methods: { installments: 1, excluded_payment_types: [{ id: "ticket" }] },
    });
    if (!/^https:\/\/[\w.-]+\.mercadopago\.com(\.br)?\//.test(r.init_point)) throw new Error("resposta sem o endereço de pagamento");
    const pagamento = { codigo, url: r.init_point as string, valor };
    await banco(`caneca_facil_pedidos?id=eq.${id}`, { extras: { ...(await banco(`caneca_facil_pedidos?select=extras&id=eq.${id}`))[0]?.extras, pagamento } }, "PATCH");
    return pagamento;
  } catch (erro) {
    console.error("[pagamento] criar", (erro as Error).message);
    return null;
  }
}

/** O código do pedido de um aviso de pagamento, perguntado ao Mercado Pago. */
export async function codigoDoPagamento(numero: string): Promise<string> {
  if (!pagamentoLigado() || !/^\d{1,20}$/.test(numero)) return "";
  try { return String((await mercadopago(`/v1/payments/${numero}`)).external_reference ?? ""); }
  catch (erro) { console.error("[pagamento] aviso", (erro as Error).message); return ""; }
}

/** Pergunta ao Mercado Pago se o pedido foi pago e, se foi, marca. O que chega de fora nunca marca nada sozinho. */
export async function conferirPagamento<T extends PedidoGravado & { historico: unknown[] }>(p: T): Promise<T> {
  const pagamento = (p.extras as { pagamento?: { codigo: string; valor: number } } | undefined)?.pagamento;
  if (p.situacao !== "novo" || !pagamento || !pagamentoLigado()) return p;
  try {
    const r = await mercadopago(`/v1/payments/search?sort=date_created&criteria=desc&external_reference=${encodeURIComponent(pagamento.codigo)}`);
    const pago = (r.results ?? []).some((c: { external_reference: string; status: string; currency_id: string; transaction_amount: number }) =>
      c.external_reference === pagamento.codigo && c.status === "approved" && c.currency_id === "BRL" && Math.round(c.transaction_amount * 100) >= pagamento.valor);
    if (!pago) return p;
    // o filtro por "novo" deixa só um dos pedidos ao mesmo tempo marcar e avisar
    const [linha] = await banco(`caneca_facil_pedidos?id=eq.${p.id}&situacao=eq.novo`, {
      situacao: "pago", historico: [...p.historico, { situacao: "pago", em: new Date().toISOString(), por: "Mercado Pago" }],
    }, "PATCH");
    if (!linha) return p;
    await avisarCliente(linha);
    return linha;
  } catch (erro) {
    console.error("[pagamento] conferir", (erro as Error).message);
    return p;
  }
}
