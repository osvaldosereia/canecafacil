// A ponte com o Bendito3D: só pedido assinado passa, e as contas de fora são de mentira.
import test from "node:test";
import assert from "node:assert/strict";

const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const { kty, crv, x, y } = await crypto.subtle.exportKey("jwk", par.publicKey);
const segredos = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s", RESEND_API_KEY: "r", EMAIL_REMETENTE: "Caneca Fácil <pedidos@exemplo.com>", MERCADOPAGO_TOKEN: "t", MELHORENVIO_TOKEN: "t", PONTE_CHAVE_PUBLICA: JSON.stringify({ kty, crv, x, y }) };
const LOJA = { nome: "Loja", telefone: "65999990000", email: "loja@exemplo.com", cep: "78000000", rua: "Rua A", numero: "1", bairro: "Centro", cidade: "Cuiabá", uf: "MT" };
const antes = { Deno: globalThis.Deno, fetch: globalThis.fetch };
let handler, feitas = [], enviados = [], cartas = [], linhas = [], criar = {};
globalThis.Deno = { env: { get: (k) => segredos[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (endereco, { method = "GET", body } = {}) => {
  const url = new URL(endereco), corpo = typeof body === "string" ? JSON.parse(body) : body;
  if (url.host === "api.mercadopago.com") {
    if (method === "POST") { enviados.push(corpo); return Response.json({ external_reference: corpo.external_reference, status: "pending", point_of_interaction: { transaction_data: { qr_code: "0002", qr_code_base64: "QUJD" } }, ...criar }); }
    if (url.pathname.endsWith("/search")) return Response.json({ results: feitas });
    return Response.json({ external_reference: url.pathname.endsWith("/7") ? "B3D-261230-ABCDE" : "cf123" });
  }
  if (url.host === "melhorenvio.com.br") { enviados.push(corpo); return Response.json([{ id: 1, name: "PAC", company: { name: "Correios" }, price: "20.00" }]); }
  if (url.host === "api.resend.com") { cartas.push(corpo); return Response.json({ id: "x" }); }
  const tabela = url.pathname.split("/").at(-1);
  if (tabela === "caneca_facil_vitrine") return Response.json([{ id: 1, loja: LOJA }]);
  if (tabela === "bendito3d_documentos") {
    if (method === "POST") { linhas.push({ nota: null, envio: null, rastreio: "", ...corpo }); return Response.json([linhas.at(-1)]); }
    const l = linhas.find((l) => `eq.${l.id}` === url.searchParams.get("id"));
    if (l && method === "PATCH") Object.assign(l, corpo);
    return Response.json(l ? [l] : []);
  }
  return Response.json([]);
};
await import("../supabase/functions/caneca-ponte/index.ts");
test.after(() => Object.assign(globalThis, antes));

const b64 = (b) => Buffer.from(b).toString("base64url");
async function pedir(dados, { chave = par.privateKey, em = Date.now(), trocado } = {}) {
  const corpo = JSON.stringify(dados);
  const s = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, chave, new TextEncoder().encode(`${em}.${corpo}`));
  const r = await handler(new Request("https://f", { method: "POST", headers: { "x-assinatura": `${em}.${b64(s)}` }, body: trocado ?? corpo }));
  return { status: r.status, dados: await r.json() };
}
const N = "B3D-261230-ABCDE";
const pessoa = { nome: "Maria Silva", cpf: "52998224725", email: "m@exemplo.com" };

test("ponte: sem assinatura, com outra chave, vencida ou com o corpo trocado não passa", async () => {
  assert.equal((await handler(new Request("https://f", { method: "POST", body: "{}" }))).status, 401);
  const outra = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  assert.equal((await pedir({ acao: "estado" }, { chave: outra.privateKey })).status, 401);
  assert.equal((await pedir({ acao: "estado" }, { em: Date.now() - 180_000 })).status, 401);
  assert.equal((await pedir({ acao: "estado" }, { trocado: '{"acao":"listas"}' })).status, 401);
  assert.deepEqual((await pedir({ acao: "estado" })).dados.pagamento, true);
  assert.equal((await pedir({ acao: "constructor" })).status, 400);
});

test("ponte: Pix com o número do pedido; pago só com o valor inteiro aprovado", async () => {
  const r = await pedir({ acao: "pix", numero: N, valor: 5230, ...pessoa });
  assert.equal(r.dados.pix.copia, "0002");
  assert.deepEqual([enviados.at(-1).transaction_amount, enviados.at(-1).external_reference, enviados.at(-1).notification_url], [52.3, N, "https://bendito3d.com.br/api/pagamento"]);
  const c = { external_reference: N, status: "approved", currency_id: "BRL", transaction_amount: 52.3, payment_method_id: "pix" };
  for (const [f, pago] of [[[], false], [[{ ...c, status: "pending" }], false], [[{ ...c, transaction_amount: 1 }], false], [[{ ...c, external_reference: "outro" }], false], [[c], true]]) {
    feitas = f;
    assert.equal((await pedir({ acao: "conferir", numero: N, valor: 5230 })).dados.pago, pago);
  }
  feitas = [];
  assert.equal((await pedir({ acao: "conferir", numero: "cf123", valor: 5230 })).status, 400);
  assert.equal((await pedir({ acao: "numero_da_cobranca", id: "7" })).dados.numero, N);
  assert.equal((await pedir({ acao: "numero_da_cobranca", id: "8" })).dados.numero, "");
});

test("ponte: cartão respeita as parcelas, traduz a recusa e não cobra duas vezes", async () => {
  const cartao = { token: "a".repeat(32), payment_method_id: "visa", installments: 3, payer: { identification: { number: "52998224725" } } };
  const pagar = (valor, c = cartao) => pedir({ acao: "cartao", numero: N, valor, email: pessoa.email, cartao: c });
  assert.equal((await pagar(2000)).dados.situacao, "recusado"); // 3x só acima de R$ 30
  criar = { status: "approved" };
  assert.equal((await pagar(5000)).dados.situacao, "aprovado");
  criar = { status: "rejected", status_detail: "cc_rejected_insufficient_amount" };
  const nao = (await pagar(5000)).dados;
  assert.ok(nao.situacao === "recusado" && nao.aviso.length > 10);
  feitas = [{ external_reference: N, status: "in_process" }];
  const n = enviados.length;
  assert.ok((await pagar(5000)).dados.situacao === "analise" && enviados.length === n);
  feitas = []; criar = {};
  assert.equal((await pagar(5000, { token: "x" })).status, 400);
});

test("ponte: frete com as medidas das peças; Cuiabá é entrega própria", async () => {
  const pecas = [{ width: 8, height: 10, length: 8, weight: 0.05, insurance_value: 9, quantity: 12 }];
  const r = (await pedir({ acao: "frete", cep: "01310100", pecas })).dados;
  assert.deepEqual(r.opcoes.map((o) => o.preco), [2000]);
  assert.equal(enviados.at(-1).products[0].quantity, 12);
  assert.equal((await pedir({ acao: "frete", cep: "78005000", pecas })).dados.opcoes[0].preco, 700);
  assert.equal((await pedir({ acao: "frete", cep: "01310100", pecas: [{ ...pecas[0], width: 0 }] })).status, 400);
});

test("ponte: e-mail sai com o nome da outra loja e as imagens dentro", async () => {
  const r = await pedir({ acao: "email", para: "m@exemplo.com", assunto: "Oi", texto: "t", html: '<img src="cid:peca-1">', responder: "contato@exemplo.com", imagens: [{ nome: "peca-1", tipo: "image/jpeg", conteudo: "QUJD" }, { nome: "x", tipo: "text/html", conteudo: "QUJD" }] });
  assert.equal(r.dados.enviado, true);
  assert.deepEqual([cartas[0].from, cartas[0].reply_to, cartas[0].attachments.length, cartas[0].attachments[0].content_id], ["Bendito3D <pedidos@exemplo.com>", "contato@exemplo.com", 1, "peca-1"]);
});

test("ponte: sem pagar não sai nota, e sem nota não sai etiqueta", async () => {
  const pedido = { id: "e".repeat(48), numero: N, situacao: "novo", total: 5000, frete: 2000, cliente: pessoa, endereco: { cep: "01310100" }, itens: [{ titulo: "A", preco: 5000, qtd: 1 }],
    extras: { frete: { id: 1 }, pecas: [{ width: 8, height: 10, length: 8, weight: 0.05, insurance_value: 50, quantity: 1 }] } };
  const fiscal = { produto: "1", natureza: "2", pix: "3", cartao: "4", ligado: true };
  assert.match((await pedir({ acao: "nota_emitir", pedido, fiscal })).dados.erro, /pago/);
  assert.match((await pedir({ acao: "nota_emitir", pedido, fiscal: { ...fiscal, ligado: false } })).dados.erro, /desligada/);
  assert.match((await pedir({ acao: "envio_opcoes", pedido })).dados.erro, /nota fiscal primeiro/);
  assert.equal(linhas.length, 1); // o mesmo pedido, sem repetir
  assert.equal(linhas[0].extras.loja, "Bendito3D");
});
