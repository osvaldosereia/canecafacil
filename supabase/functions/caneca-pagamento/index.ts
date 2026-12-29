// Aviso do Mercado Pago (webhook). Do que chega só se aproveita o número do pagamento: o resto é perguntado a eles.
import { banco } from "../_comum/base.ts";
import { codigoDoPagamento, conferirPagamento } from "../_comum/pagamento.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST.", { status: 405 });
  const busca = new URL(req.url).searchParams;
  const aviso = await req.json().catch(() => null);
  const codigo = await codigoDoPagamento(String(aviso?.data?.id ?? busca.get("data.id") ?? busca.get("id") ?? ""));
  if (/^cf[0-9a-f]{30}$/.test(codigo)) {
    const [p] = await banco(`caneca_facil_pedidos?select=*&extras->pagamento->>codigo=eq.${codigo}`);
    if (p) await conferirPagamento(p);
  }
  return new Response("ok");
});
