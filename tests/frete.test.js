import test from "node:test";
import assert from "node:assert/strict";
import { comFreteGratis, lerCotacao } from "../loja/frete.js";

test("frete: só entram serviços com preço, do mais barato para o mais caro, em centavos", () => {
  const opcoes = lerCotacao([
    { id: 2, name: "SEDEX", company: { name: "Correios" }, price: "30.00", custom_price: "28.51", custom_delivery_time: 3 },
    { id: 3, name: ".Package", company: { name: "Jadlog" }, error: "Não atende este trecho." },
    { id: 12, name: "éFácil", company: { name: "LATAM Cargo" }, price: "9.90" },
    { id: 1, name: "PAC", company: { name: "Correios" }, price: "19.90", delivery_time: 8 },
  ]);
  assert.deepEqual(opcoes, [{ id: 1, nome: "Correios PAC", preco: 1990, prazo: 8 }, { id: 2, nome: "Correios SEDEX", preco: 2851, prazo: 3 }]);
  assert.deepEqual(lerCotacao({ message: "Unauthenticated." }), []);
});

test("frete grátis zera só a opção mais barata", () => {
  const opcoes = [{ id: 1, preco: 1990 }, { id: 2, preco: 2851 }];
  assert.deepEqual(comFreteGratis(opcoes, true).map((o) => o.valor), [0, 2851]);
  assert.deepEqual(comFreteGratis(opcoes, false).map((o) => o.valor), [1990, 2851]);
});

test("pagamento: só marca como pago o que o Pagar.me confirma, com o mesmo código e valor", async () => {
  const env = { PAGARME_SECRET_KEY: "sk_test_x", SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s" };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: () => {} };
  const pedidos = [], gravados = [];
  let resposta = { data: [] };
  globalThis.fetch = async (url, opcoes = {}) => {
    const u = new URL(url);
    if (u.host.endsWith("pagar.me")) { pedidos.push(u.host + u.pathname + u.search); return Response.json(resposta); }
    gravados.push(JSON.parse(opcoes.body));
    return Response.json([{ ...pedido, ...gravados.at(-1) }]);
  };
  const { conferirPagamento } = await import("../supabase/functions/_comum/pagamento.ts");
  const pedido = { id: "a".repeat(48), situacao: "novo", historico: [], extras: { pagamento: { codigo: "cf" + "1".repeat(30), valor: 5230 } } };
  for (const data of [[], [{ code: pedido.extras.pagamento.codigo, status: "pending", amount: 5230 }], [{ code: pedido.extras.pagamento.codigo, status: "paid", amount: 100 }], [{ code: "outro", status: "paid", amount: 5230 }]]) {
    resposta = { data };
    assert.equal((await conferirPagamento(pedido)).situacao, "novo");
  }
  assert.equal(gravados.length, 0);
  assert.ok(pedidos[0].startsWith("sdx-api.pagar.me/core/v5/orders?code=cf"));
  resposta = { data: [{ code: pedido.extras.pagamento.codigo, status: "paid", amount: 5230 }] };
  assert.equal((await conferirPagamento(pedido)).situacao, "pago");
});
