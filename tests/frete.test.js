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

test("pagamento: só marca como pago o que o Mercado Pago confirma, com o mesmo código e valor", async () => {
  const env = { MERCADOPAGO_TOKEN: "TEST-x", SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s" };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: () => {} };
  const consultas = [], gravados = [];
  let resposta = { results: [] };
  const pedido = { id: "a".repeat(48), situacao: "novo", historico: [], extras: { pagamento: { codigo: "cf" + "1".repeat(30), valor: 5230 } } };
  globalThis.fetch = async (url, opcoes = {}) => {
    const u = new URL(url);
    if (u.host === "api.mercadopago.com") { consultas.push(u.pathname + u.search); return Response.json(resposta); }
    gravados.push(JSON.parse(opcoes.body));
    return Response.json([{ ...pedido, ...gravados.at(-1) }]);
  };
  const { conferirPagamento, pagamentoLigado } = await import("../supabase/functions/_comum/pagamento.ts");
  assert.equal(pagamentoLigado(), true);
  const certo = { external_reference: pedido.extras.pagamento.codigo, status: "approved", currency_id: "BRL", transaction_amount: 52.3 };
  for (const results of [[], [{ ...certo, status: "pending" }], [{ ...certo, transaction_amount: 1 }], [{ ...certo, external_reference: "outro" }]]) {
    resposta = { results };
    assert.equal((await conferirPagamento(pedido)).situacao, "novo");
  }
  assert.equal(gravados.length, 0);
  assert.ok(consultas[0].includes("/v1/payments/search?") && consultas[0].includes("external_reference=cf"));
  resposta = { results: [certo] };
  assert.equal((await conferirPagamento(pedido)).situacao, "pago");
});
