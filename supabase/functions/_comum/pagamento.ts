// Pagamento pela Stone, no checkout do Pagar.me: o cliente paga numa página deles. Só liga com o segredo PAGARME_SECRET_KEY.
import { banco, env, sortear } from "./base.ts";
import { avisarCliente, type PedidoGravado } from "./email.ts";

export const pagamentoLigado = () => Boolean(env("PAGARME_SECRET_KEY"));

async function pagarme(caminho: string, corpo?: unknown) {
  const chave = env("PAGARME_SECRET_KEY");
  const base = chave.startsWith("sk_test") ? "https://sdx-api.pagar.me/core/v5" : "https://api.pagar.me/core/v5";
  const r = await fetch(base + caminho, {
    method: corpo ? "POST" : "GET",
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: "Basic " + btoa(chave + ":"), Accept: "application/json", "Content-Type": "application/json", "User-Agent": "caneca-facil/1.0" },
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
    const r = await pagarme("/paymentlinks", {
      type: "order", name: `Caneca Fácil ${numero}`, order_code: codigo, max_paid_sessions: 1,
      payment_settings: {
        accepted_payment_methods: ["pix", "credit_card"],
        pix_settings: { expires_in: 86400 },
        credit_card_settings: { operation_type: "auth_and_capture", installments: [{ number: 1, total: valor }] },
      },
      cart_settings: { items: [{ name: `Pedido ${numero}`, amount: valor, default_quantity: 1 }] },
      flow_settings: { success_url: voltarPara },
    });
    if (!/^https:\/\/[\w.-]+\.pagar\.me\//.test(r.url)) throw new Error("resposta sem o endereço de pagamento");
    const pagamento = { codigo, url: r.url as string, valor };
    await banco(`caneca_facil_pedidos?id=eq.${id}`, { extras: { ...(await banco(`caneca_facil_pedidos?select=extras&id=eq.${id}`))[0]?.extras, pagamento } }, "PATCH");
    return pagamento;
  } catch (erro) {
    console.error("[pagamento] criar", (erro as Error).message);
    return null;
  }
}

/** Pergunta ao Pagar.me se o pedido foi pago e, se foi, marca. O que chega de fora nunca marca nada sozinho. */
export async function conferirPagamento<T extends PedidoGravado & { historico: unknown[] }>(p: T): Promise<T> {
  const pagamento = (p.extras as { pagamento?: { codigo: string; valor: number } } | undefined)?.pagamento;
  if (p.situacao !== "novo" || !pagamento || !pagamentoLigado()) return p;
  try {
    const r = await pagarme(`/orders?code=${encodeURIComponent(pagamento.codigo)}`);
    const pago = (r.data ?? []).some((o: { code: string; status: string; amount: number }) => o.code === pagamento.codigo && o.status === "paid" && o.amount >= pagamento.valor);
    if (!pago) return p;
    // o filtro por "novo" deixa só um dos pedidos ao mesmo tempo marcar e avisar
    const [linha] = await banco(`caneca_facil_pedidos?id=eq.${p.id}&situacao=eq.novo`, {
      situacao: "pago", historico: [...p.historico, { situacao: "pago", em: new Date().toISOString(), por: "Pagar.me" }],
    }, "PATCH");
    if (!linha) return p;
    await avisarCliente(linha);
    return linha;
  } catch (erro) {
    console.error("[pagamento] conferir", (erro as Error).message);
    return p;
  }
}
