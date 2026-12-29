// Aviso do Pagar.me (webhook). Do que chega só se aproveita o código do pedido: a situação é perguntada a eles.
import { banco } from "../_comum/base.ts";
import { conferirPagamento } from "../_comum/pagamento.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST.", { status: 405 });
  const aviso = await req.json().catch(() => null);
  for (const codigo of new Set([aviso?.data?.code, aviso?.data?.order?.code])) {
    if (typeof codigo !== "string" || !/^cf[0-9a-f]{30}$/.test(codigo)) continue;
    const [p] = await banco(`caneca_facil_pedidos?select=*&extras->pagamento->>codigo=eq.${codigo}`);
    if (p) await conferirPagamento(p);
  }
  return new Response("ok");
});
