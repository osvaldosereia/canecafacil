import test from "node:test";
import assert from "node:assert/strict";
import { lerCotacao } from "../loja/frete.js";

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

test("Cuiabá e Várzea Grande: entrega própria por R$ 7,00; fora dali não", async () => {
  const { entregaPropria } = await import("../loja/frete.js");
  for (const cep of ["78000000", "78005000", "78109999", "78110000", "78169999"]) assert.equal(entregaPropria(cep)?.preco, 700, cep);
  for (const cep of ["78170000", "78200000", "78700000", "77999999", "01310100", "7800000"]) assert.equal(entregaPropria(cep), null, cep);
});

test("pedido grande: caixas de 24, dentro dos limites dos Correios", async () => {
  const { caixas } = await import("../loja/frete.js");
  assert.deepEqual(caixas(24), [{ canecas: 24, width: 39, height: 32, length: 52, weight: 13 }]);
  assert.equal(caixas(50).length, 3);
  assert.deepEqual(caixas(50)[2], { canecas: 2, width: 26, height: 16, length: 16, weight: 1.08 });
  for (let n = 24; n <= 100; n++) for (const c of caixas(n)) assert.ok(c.weight <= 30 && c.width + c.height + c.length <= 200, String(n));
});

test("pix: gera com o código do pedido, guarda e reaproveita", async () => {
  const env = { MERCADOPAGO_TOKEN: "x", SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s" };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: () => {} };
  const enviados = [], gravados = [];
  globalThis.fetch = async (url, opcoes = {}) => {
    if (new URL(url).host !== "api.mercadopago.com") { gravados.push(JSON.parse(opcoes.body)); return Response.json([{}]); }
    enviados.push([JSON.parse(opcoes.body), opcoes.headers["X-Idempotency-Key"]]);
    return Response.json({ point_of_interaction: { transaction_data: { qr_code: "000201abc", qr_code_base64: "aGVsbG8=" } } });
  };
  const { gerarPix } = await import("../supabase/functions/_comum/pagamento.ts");
  const p = { id: "a".repeat(48), numero: 1, situacao: "novo", total: 1990, frete: 700, cliente: { nome: "Ana Teste", email: "a@exemplo.com", cpf: "52998224725" }, extras: { pagamento: { codigo: "cf" + "2".repeat(30), valor: 2690 } } };
  const pix = await gerarPix(p);
  assert.deepEqual([pix.copia, enviados[0][0].transaction_amount, enviados[0][0].external_reference], ["000201abc", 26.9, p.extras.pagamento.codigo]);
  assert.ok(enviados[0][1]);
  assert.equal(gravados[0].extras.pagamento.pix.valor, 2690);
  await gerarPix({ ...p, extras: gravados[0].extras });
  assert.equal(enviados.length, 1);
  assert.equal(await gerarPix({ ...p, situacao: "pago" }), null);
});

test("cartão: valor do pedido, à vista, sem cobrar duas vezes", async () => {
  const env = { MERCADOPAGO_TOKEN: "x", MERCADOPAGO_PUBLIC_KEY: "APP_USR-publica", SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s" };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: () => {} };
  let feitos = [], resposta = null;
  const cobrados = [];
  globalThis.fetch = async (url, opcoes = {}) => {
    const u = new URL(url);
    if (u.host !== "api.mercadopago.com") return Response.json([{}]);
    if (u.pathname.endsWith("/search")) return Response.json({ results: feitos });
    cobrados.push(JSON.parse(opcoes.body));
    return Response.json(resposta ?? { status: "approved", external_reference: cobrados.at(-1).external_reference });
  };
  const { pagarComCartao } = await import("../supabase/functions/_comum/pagamento.ts");
  const p = { id: "a".repeat(48), numero: 1, situacao: "novo", total: 1990, frete: 700, cliente: { nome: "Ana", email: "a@exemplo.com" }, endereco: { cidade: "Cuiabá", uf: "MT" }, itens: [], historico: [], extras: {} };
  const cartao = { token: "abc123".repeat(5), payment_method_id: "master", issuer_id: "24", transaction_amount: 0.01, installments: 12, payer: { identification: { number: "52998224725" } } };
  assert.equal((await pagarComCartao(p, cartao)).situacao, "aprovado");
  assert.deepEqual([cobrados[0].transaction_amount, cobrados[0].installments], [26.9, 1]);
  resposta = { status: "rejected", status_detail: "cc_rejected_insufficient_amount" };
  assert.match((await pagarComCartao(p, cartao)).aviso, /limite/);
  feitos = [{ status: "approved" }];
  assert.equal((await pagarComCartao(p, cartao)).situacao, "analise");
  assert.equal(cobrados.length, 2);
  await assert.rejects(pagarComCartao({ ...p, situacao: "pago" }, cartao));
});

test("boleto: endereço vai junto, vale três dias e é reaproveitado", async () => {
  const env = { MERCADOPAGO_TOKEN: "x", SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s" };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: () => {} };
  const enviados = [], gravados = [];
  globalThis.fetch = async (url, opcoes = {}) => {
    if (new URL(url).host !== "api.mercadopago.com") { gravados.push(JSON.parse(opcoes.body)); return Response.json([{}]); }
    enviados.push(JSON.parse(opcoes.body));
    return Response.json({ transaction_details: { external_resource_url: "https://www.mercadopago.com.br/payments/1/ticket", digitable_line: "23790 12345" } });
  };
  const { gerarBoleto } = await import("../supabase/functions/_comum/pagamento.ts");
  const p = { id: "a".repeat(48), numero: 1, situacao: "novo", total: 1990, frete: 700, cliente: { nome: "Ana Teste", email: "a@exemplo.com", cpf: "52998224725" }, endereco: { cep: "01001-000", rua: "Praça", numero: "1", bairro: "Sé", cidade: "São Paulo", uf: "SP" }, extras: {} };
  const b = await gerarBoleto(p);
  assert.equal(b.linha, "2379012345");
  assert.deepEqual([enviados[0].payment_method_id, enviados[0].payer.address.zip_code], ["bolbradesco", "01001000"]);
  await gerarBoleto({ ...p, extras: gravados[0].extras });
  assert.equal(enviados.length, 1);
});
