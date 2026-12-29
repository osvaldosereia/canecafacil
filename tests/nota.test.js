// Nota fiscal (Bling) e etiqueta de envio (Melhor Envio), com os dois serviços de mentira.
import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { barrasDaChave, lerXml, montarNota, normalizarFiscal } from "../loja/nota.js";

const ID = "d".repeat(48), CHAVE = "51261200000000000191550010000006141000000010";
const XML = `<?xml version="1.0"?><nfeProc><NFe><infNFe><ide><natOp>Venda</natOp><serie>1</serie><nNF>614</nNF><dhEmi>2026-12-29T10:00:00-04:00</dhEmi><tpNF>1</tpNF></ide><emit><CNPJ>00000000000191</CNPJ><xNome>LOJA A &amp; B LTDA</xNome><enderEmit><UF>MT</UF></enderEmit><IE>123456789</IE></emit><dest><CPF>52998224725</CPF><xNome>Maria Silva</xNome><enderDest><UF>SP</UF></enderDest></dest><det><prod><CFOP>6102</CFOP></prod></det><total><ICMSTot><vNF>85.60</vNF></ICMSTot></total></infNFe></NFe><protNFe><infProt><chNFe>${CHAVE}</chNFe><dhRecbto>2026-12-29T10:00:05-04:00</dhRecbto><nProt>151260000000001</nProt></infProt></protNFe></nfeProc>`;
const PRODUTO = { id: 1, codigo: "CANECA", nome: "Caneca", unidade: "UN", tributacao: { ncm: "6912.00.00", origem: 0, cest: "" } };
const FISCAL = { produto: "1", natureza: "2", pix: "3", cartao: "4", ligado: true };
const LOJA = { nome: "Caneca Fácil", documento: "", telefone: "65999990000", email: "loja@exemplo.com", cep: "78000000", rua: "Rua A", numero: "1", bairro: "Centro", cidade: "Cuiabá", uf: "MT" };
const novoPedido = () => ({
  id: ID, numero: 1010, situacao: "pago", historico: [], rastreio: "", observacao: "", teste: false, emails: [], nota: null, envio: null,
  itens: [{ titulo: "A", preco: 1990, qtd: 1, modelo: "x", arte: "d/1.webp" }, { titulo: "B", preco: 1990, qtd: 1, modelo: "y", arte: "d/2.webp" }, { titulo: "C", preco: 2990, qtd: 1, modelo: "z", arte: "d/3.webp" }],
  total: 6560, frete: 2000, extras: { subtotal: 6970, desconto: 910, presente: { valor: 500 }, frete: { id: 1 }, pagamento: { meio: "cartao" } },
  cliente: { nome: "Maria Silva", cpf: "52998224725", whatsapp: "11999990000", email: "m@exemplo.com" }, endereco: { cep: "01310100", rua: "Av. B", numero: "2", complemento: "", bairro: "Centro", cidade: "São Paulo", uf: "SP" },
});

let pedido, vitrine, chamadas, bling, envio, cartas, arquivos;
const recomecar = () => {
  pedido = novoPedido(); vitrine = { id: 1, fiscal: FISCAL, loja: LOJA }; chamadas = []; cartas = []; arquivos = [];
  bling = { situacao: 1, valorNota: 85.6, criar: null, enviar: () => { bling.situacao = 5; return Response.json({ data: {} }); }, lista: [] };
  envio = { status: "pending", gerada: false, preco: 25.1, checkout: null };
};
const valorDe = (l, caminho) => caminho.split(/->>?/).reduce((v, k) => v?.[k], l);
const segredos = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s", RESEND_API_KEY: "r", MELHORENVIO_TOKEN: `a.${btoa(JSON.stringify({ scopes: ["cart-write"], exp: 1900000000 }))}.b` };
let handler;
const antes = { Deno: globalThis.Deno, fetch: globalThis.fetch };
globalThis.Deno = { env: { get: (k) => segredos[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (endereco, { method = "GET", body } = {}) => {
  const url = new URL(endereco), corpo = typeof body === "string" ? JSON.parse(body) : body;
  if (url.host === "api.resend.com") { cartas.push(corpo); return Response.json({ id: "x" }); }
  if (url.host === "api.bling.com.br") {
    const rota = url.pathname.replace("/Api/v3", "");
    chamadas.push(`${method} ${rota}`);
    if (rota === "/produtos/1") return Response.json({ data: PRODUTO });
    if (rota === "/nfe" && method === "POST") { bling.corpo = corpo; return bling.criar?.() ?? Response.json({ data: { id: 77 } }, { status: 201 }); }
    if (rota === "/nfe") return Response.json({ data: bling.lista });
    if (rota === "/nfe/77/enviar") return bling.enviar();
    if (rota === "/nfe/77" && method === "PUT") { bling.corpo = corpo; bling.situacao = 1; return Response.json({}); }
    if (rota === "/nfe/77") return Response.json({ data: { id: 77, numero: "000614", serie: 1, situacao: bling.situacao, valorNota: bling.valorNota, chaveAcesso: bling.situacao === 5 ? CHAVE : "" } });
    if (rota.startsWith("/nfe/documento/")) { const f = url.searchParams.get("formato"); return Response.json({ data: [{ nome: `n.${f}`, conteudo: gzipSync(f === "xml" ? XML : "%PDF-1.4").toString("base64") }] }); }
  }
  if (url.host === "melhorenvio.com.br") {
    const rota = url.pathname.replace("/api/v2/me", "");
    chamadas.push(`${method} ${rota}`);
    if (rota === "/shipment/calculate") return Response.json([{ id: 1, name: "PAC", company: { name: "Correios" }, price: "25.10", packages: [{ dimensions: { width: 16, height: 13, length: 39 }, weight: "1.50" }] }]);
    if (rota === "/balance") return Response.json({ balance: 40 });
    if (rota === "/cart") { envio.corpo = corpo; return Response.json({ id: "e1", protocol: "ORD-1", price: envio.preco }, { status: 201 }); }
    if (rota === "/shipment/checkout") { if (envio.checkout) return envio.checkout(); envio.status = "released"; return Response.json({ purchase: {} }); }
    if (rota === "/shipment/generate") { envio.gerada = true; return Response.json({ e1: { status: true } }); }
    if (rota === "/orders/e1") return Response.json({ id: "e1", status: envio.status, paid_at: envio.status === "pending" ? null : "x", generated_at: envio.gerada ? "x" : null, tracking: envio.gerada ? "AA123456789BR" : null });
    if (rota === "/shipment/print") return Response.json({ url: "https://melhorenvio.com.br/imprimir/abc" });
    if (rota === "/imprimir/jpeg/e1") return new Response(new Uint8Array([0xff, 0xd8, 1]), { headers: { "content-type": "image/jpeg" } });
    return Response.json({});
  }
  const nome = url.pathname.split("/").at(-1);
  if (url.pathname.includes("/sign/")) return Response.json(corpo.paths.map((path) => ({ path, signedURL: `/s/${path}?token=t` })));
  if (url.pathname.includes("/storage/")) { arquivos.push(url.pathname.split("/").at(-1)); return Response.json({}); }
  if (nome === "get_bling_access_token_cache_v1") return Response.json({ token: "t" });
  if (nome === "reserve_bling_hub_rate_slot_v2") return Response.json(0);
  if (nome === "caneca_facil_loja_contar") return Response.json(null);
  if (nome === "caneca_facil_sessoes") return Response.json([{ pessoa: { id: "1", nome: "Ana", dono: true } }]);
  const linha = nome === "caneca_facil_vitrine" ? vitrine : nome === "caneca_facil_pedidos" ? pedido : null;
  if (!linha) return Response.json([]);
  const passa = [...url.searchParams].filter(([k]) => k !== "select").every(([k, v]) => (v === "is.null" ? valorDe(linha, k) == null : String(valorDe(linha, k)) === v.slice(3)));
  if (!passa) return Response.json([]);
  if (method === "PATCH") Object.assign(linha, corpo);
  return Response.json([structuredClone(linha)]);
};
await import("../supabase/functions/caneca-admin/index.ts");
const admin = handler;
await import("../supabase/functions/caneca-loja/index.ts");
const loja = handler;
const chamar = async (funcao, corpo) => {
  const r = await funcao(new Request("https://f", { method: "POST", headers: { origin: "https://www.canecafacil.com.br" }, body: JSON.stringify({ id: ID, sessao: "a".repeat(48), ...corpo }) }));
  return { status: r.status, dados: await r.json() };
};
const pedir = (acao, mais) => chamar(admin, { acao, ...mais });
test.after(() => Object.assign(globalThis, antes));

test("nota: um produto só para todas as canecas, e a conta fecha com o pedido", () => {
  const n = montarNota(novoPedido(), FISCAL, PRODUTO);
  assert.deepEqual(n.itens.map((i) => [i.codigo, i.quantidade, i.valor]), [["CANECA", 2, 19.9], ["CANECA", 1, 29.9]]);
  const soma = n.itens.reduce((s, i) => s + i.quantidade * i.valor, 0) - n.desconto + n.despesas + n.transporte.frete;
  assert.equal(Math.round(soma * 100), 8560);
  assert.deepEqual([n.parcelas[0].valor, n.parcelas[0].formaPagamento.id, n.contato.contribuinte, n.transporte.fretePorConta], [85.6, 4, 9, 0]);
  assert.equal(normalizarFiscal({ ...FISCAL, natureza: "" }).ligado, false, "não liga pela metade");
});

test("nota: a etiqueta tira os dados do XML, e o código de barras tem o tamanho certo", () => {
  const n = lerXml(XML);
  assert.deepEqual([n.numero, n.serie, n.protocolo, n.valor, n.emitente.nome, n.emitente.uf, n.destinatario.cpf, n.destinatario.uf, n.cfop], ["614", "1", "151260000000001", 8560, "LOJA A & B LTDA", "MT", "52998224725", "SP", "6102"]);
  assert.match(barrasDaChave(CHAVE), /viewBox="0 0 277 1"/);
  assert.throws(() => barrasDaChave("123"));
});

test("nota: emite uma vez, guarda PDF e XML e manda ao cliente", async () => {
  recomecar();
  const { status, dados } = await pedir("nota_emitir");
  assert.equal(status, 200, dados.erro);
  assert.deepEqual([pedido.nota.estado, pedido.nota.numero, pedido.nota.chave, pedido.nota.arquivos], ["autorizada", "614", CHAVE, true]);
  assert.deepEqual(arquivos.sort(), ["nota.pdf", "nota.xml"]);
  assert.deepEqual([cartas.length, cartas[0].to[0], cartas[0].attachments.length, atob(cartas[0].attachments[0].content)], [1, "m@exemplo.com", 2, "%PDF-1.4"]);
  await pedir("nota_emitir");
  await pedir("nota_conferir");
  assert.equal(chamadas.filter((c) => c === "POST /nfe").length, 1);
  assert.equal(chamadas.filter((c) => c === "POST /nfe/77/enviar").length, 1);
  assert.equal(cartas.length, 1);
  assert.match((await pedir("nota_baixar")).dados.pdf, /nota\.pdf\?token=t&download=nota-fiscal-pedido-1010\.pdf$/);
});

test("nota: desligada, de teste ou sem pagar não emite", async () => {
  recomecar();
  vitrine.fiscal = { ...FISCAL, ligado: false };
  assert.equal((await pedir("nota_emitir")).status, 400);
  recomecar(); pedido.teste = true;
  assert.equal((await pedir("nota_emitir")).status, 400);
  recomecar(); pedido.situacao = "novo";
  assert.equal((await pedir("nota_emitir")).status, 400);
  assert.deepEqual(chamadas, []);
});

test("nota: valor diferente não vai para a Sefaz; recusada corrige a mesma nota", async () => {
  recomecar();
  bling.valorNota = 90;
  await pedir("nota_emitir");
  assert.ok(pedido.nota.estado === "recusada" && /90,00/.test(pedido.nota.recado) && !chamadas.includes("POST /nfe/77/enviar"));
  bling.valorNota = 85.6;
  bling.enviar = () => { bling.situacao = 4; return Response.json({ error: { description: "Rejeição", fields: [{ msg: "CEP inválido." }] } }, { status: 400 }); };
  await pedir("nota_emitir");
  assert.ok(pedido.nota.estado === "recusada" && /CEP inválido/.test(pedido.nota.recado));
  bling.enviar = () => { bling.situacao = 5; return Response.json({}); };
  await pedir("nota_emitir");
  assert.equal(pedido.nota.estado, "autorizada");
  assert.equal(chamadas.filter((c) => c === "POST /nfe").length, 1, "não cria outra nota");
});

test("nota: o Bling diz não, volta ao começo; não responde, procura antes de repetir", async () => {
  recomecar();
  bling.criar = () => Response.json({ error: { description: "Dados inválidos", fields: [{ msg: "Informe o bairro." }] } }, { status: 400 });
  const nao = await pedir("nota_emitir");
  assert.ok(nao.status === 422 && /Informe o bairro/.test(nao.dados.erro) && pedido.nota === null);
  bling.criar = () => { throw new TypeError("caiu"); };
  assert.equal((await pedir("nota_emitir")).status, 502);
  assert.equal(pedido.nota.estado, "criando");
  assert.equal((await pedir("nota_conferir")).status, 409, "cedo demais");
  pedido.nota.em = new Date(Date.now() - 120_000).toISOString();
  await pedir("nota_conferir");
  assert.equal(pedido.nota, null, "não achou: libera");
  bling.criar = null;
  pedido.nota = { estado: "criando", em: new Date(Date.now() - 120_000).toISOString(), por: "Ana" };
  bling.lista = [{ id: 77, situacao: 1, contato: { numeroDocumento: "529.982.247-25" } }];
  const n = chamadas.filter((c) => c === "POST /nfe").length;
  // a de mentira só tem este pedido, e ele ainda não guarda o número da nota
  await pedir("nota_conferir");
  assert.equal(pedido.nota.estado, "autorizada");
  assert.equal(chamadas.filter((c) => c === "POST /nfe").length, n);
});

test("nota: se o Bling exigir o número, vai o seguinte ao último", async () => {
  recomecar();
  bling.lista = [{ id: 5, numero: "000613" }];
  let vez = 0;
  bling.criar = () => (vez++ ? null : Response.json({ error: { description: "Dados inválidos", fields: [{ msg: "O campo número é obrigatório." }] } }, { status: 400 }));
  await pedir("nota_emitir");
  assert.equal(bling.corpo.numero, "000614");
});

test("loja: o cliente baixa a nota com o fim do CPF", async () => {
  recomecar();
  await pedir("nota_emitir");
  assert.equal((await chamar(loja, { acao: "nota", cpf: "0000" })).status, 403);
  assert.match((await chamar(loja, { acao: "nota", cpf: "4725" })).dados.xml, /nota\.xml/);
});

test("envio: só com nota; mostra preço e saldo, compra uma vez, gera e anota o rastreio", async () => {
  recomecar();
  assert.equal((await pedir("envio_opcoes")).status, 400, "sem nota");
  await pedir("nota_emitir");
  const o = (await pedir("envio_opcoes")).dados;
  assert.deepEqual([o.opcoes[0].preco, o.saldo, o.escolhida], [2510, 4000, 1]);
  assert.ok(o.permissoes.faltam.includes("comprar") && !o.permissoes.faltam.includes("pôr no carrinho"));
  assert.equal((await pedir("envio_comprar", { servico: 1, preco: 2000 })).status, 409, "mais caro do que a pessoa aceitou");
  const { status, dados } = await pedir("envio_comprar", { servico: 1, preco: 2510 });
  assert.equal(status, 200, dados.erro);
  assert.deepEqual([pedido.envio.estado, pedido.envio.preco, pedido.rastreio], ["pronta", 2510, "AA123456789BR"]);
  const c = envio.corpo;
  assert.deepEqual([c.from.company_document, c.from.state_register, c.from.name, c.to.document, c.options.invoice.key, c.volumes], ["00000000000191", "123456789", "LOJA A & B LTDA", "52998224725", CHAVE, [{ width: 16, height: 13, length: 39, weight: 1.5 }]]);
  assert.equal(c.options.insurance_value, 60.6);
  assert.equal((await pedir("envio_comprar", { servico: 1, preco: 2510 })).status, 409);
  assert.equal(chamadas.filter((x) => x === "POST /shipment/checkout").length, 1);
  const i = (await pedir("envio_imprimir")).dados;
  assert.ok(i.imagens[0].startsWith("data:image/jpeg;base64,") && i.pdf.startsWith("https://melhorenvio.com.br/"));
});

test("envio: sem saldo ou com preço maior no carrinho, desfaz; sem resposta ao pagar, confere", async () => {
  recomecar();
  await pedir("nota_emitir");
  envio.checkout = () => Response.json({ error: "Saldo insuficiente." }, { status: 422 });
  const semSaldo = await pedir("envio_comprar", { servico: 1, preco: 2510 });
  assert.ok(/Saldo insuficiente/.test(semSaldo.dados.erro) && pedido.envio === null && chamadas.includes("DELETE /cart/e1"));
  envio.checkout = null; envio.preco = 30;
  assert.equal((await pedir("envio_comprar", { servico: 1, preco: 2510 })).status, 409);
  assert.equal(pedido.envio, null);
  envio.preco = 25.1;
  envio.checkout = () => { envio.status = "released"; throw new TypeError("caiu"); };
  assert.equal((await pedir("envio_comprar", { servico: 1, preco: 2510 })).status, 502);
  assert.equal(pedido.envio.estado, "comprando");
  await pedir("envio_conferir");
  assert.equal(pedido.envio.estado, "pronta");
});
