// A foto da caneca vai dentro do e-mail; a que não baixar continua com o endereço de fora.
import test from "node:test";
import assert from "node:assert/strict";

test("e-mail: foto e logo vão dentro da mensagem, e falha numa delas não estraga o resto", async () => {
  globalThis.Deno = { env: { get: () => "https://x.test" } };
  const antes = globalThis.fetch, pedidas = [];
  globalThis.fetch = async (url) => {
    pedidas.push(url);
    if (url.includes("caiu")) throw new TypeError("caiu");
    return new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": url.includes("webp") ? "image/webp" : "image/png" } });
  };
  try {
    const { comImagensDentro } = await import("../supabase/functions/_comum/email.ts");
    const img = (u) => `<img src="${u}" width="84">`;
    const { html, attachments } = await comImagensDentro(["https://a/logo.png", "https://a/f?width=1&#38;height=1", "https://a/caiu.png", "https://a/x.webp", "https://a/logo.png"].map(img).join(""));
    assert.ok(pedidas.includes("https://a/f?width=1&height=1"));
    assert.equal(pedidas.length, 4, "a repetida baixa uma vez só");
    assert.equal(html, ["cid:imagem-1", "cid:imagem-2", "https://a/caiu.png", "https://a/x.webp", "cid:imagem-1"].map(img).join(""));
    assert.deepEqual(attachments.map((a) => [a.content_id, a.filename, a.content]), [["imagem-1", "imagem-1.png", "AQID"], ["imagem-2", "imagem-2.png", "AQID"]]);
  } finally { globalThis.fetch = antes; }
});

test("e-mail: propaganda do Bendito3D com o cupom já no link, menos no pedido cancelado", async () => {
  globalThis.Deno = { env: { get: () => "https://x.test" } };
  const { montarEmail } = await import("../supabase/functions/_comum/email.ts");
  const p = { id: "a", numero: 1, situacao: "pago", total: 1990, frete: 700, rastreio: "", teste: false, cliente: { nome: "Ana", email: "a@a.test" }, endereco: { cidade: "Cuiabá", uf: "MT" }, itens: [{ titulo: "Caneca", qtd: 1 }] };
  const pago = montarEmail(p), cancelado = montarEmail({ ...p, situacao: "cancelado" });
  assert.match(pago.html, /href="https:\/\/bendito3d\.com\.br\/\?cupom=CANECA10&#38;/);
  assert.match(pago.html, /bendito3d-logo\.png/);
  assert.match(pago.texto, /bendito3d\.com\.br\/\?cupom=CANECA10&utm/);
  assert.doesNotMatch(cancelado.html + cancelado.texto, /bendito3d/i);
});

test("e-mail: a propaganda editada no admin entra no lugar do padrão, desliga e não deixa passar código", async () => {
  globalThis.Deno = { env: { get: () => "https://x.test" } };
  const { montarEmail } = await import("../supabase/functions/_comum/email.ts");
  const { PADRAO, normalizarPropaganda, erroDaPropaganda } = await import("../loja/propaganda.js");
  const p = { id: "a", numero: 1, situacao: "pago", total: 1990, frete: 700, rastreio: "", teste: false, cliente: { nome: "Ana", email: "a@a.test" }, endereco: { cidade: "Cuiabá", uf: "MT" }, itens: [{ titulo: "Caneca", qtd: 1 }] };
  const foto = "propaganda/12345678-1234-1234-1234-123456789012.jpg";
  const nova = normalizarPropaganda({ ...PADRAO, titulo: 'Natal <img src=x onerror="a">', link: "loja.com.br/natal?a=1", cupom: "", regra: "", logo: false, foto });
  const e = montarEmail(p, { propaganda: nova });
  assert.match(e.html, /Natal &#60;img/);
  assert.match(e.html, /loja\.com\.br\/natal\?a=1&#38;utm_source=canecafacil/);
  assert.match(e.html, /https:\/\/x\.test\/storage\/v1\/object\/public\/caneca-facil\/propaganda\/1234/);
  assert.doesNotMatch(e.html, /bendito|Cupom/i);
  assert.doesNotMatch(montarEmail(p, { propaganda: { ...nova, ligada: false } }).html, /Natal/);
  assert.equal(normalizarPropaganda({ link: "javascript:alert(1)", foto: "../x" }).link, "");
  assert.equal(erroDaPropaganda(normalizarPropaganda({ titulo: "a", botao: "b", link: "http://x.com.br" })), "Confira o endereço do site.");
});

test("aviso de venda: vai para o e-mail da loja, com o caminho do pedido, e não aceita código no nome", async () => {
  globalThis.Deno = { env: { get: (k) => (k === "SUPABASE_URL" ? "https://x.test" : "s") } };
  const { avisarLoja, montarAvisoDaLoja } = await import("../supabase/functions/_comum/email.ts");
  const p = { id: "abc", numero: 7, situacao: "pago", total: 1990, frete: 700, rastreio: "", teste: false, extras: { pagamento: { meio: "pix" } }, cliente: { nome: "<b>Ana</b> Lima", email: "a@a.test", whatsapp: "65999990000" }, endereco: { cidade: "Cuiabá", uf: "MT" }, itens: [{ titulo: "Mãe leoa", qtd: 2 }] };
  const antes = globalThis.fetch, cartas = [];
  let email = "loja@x.test";
  globalThis.fetch = async (url, o = {}) => {
    if (String(url).includes("resend")) { cartas.push({ ...JSON.parse(o.body), chave: o.headers["Idempotency-Key"] }); return Response.json({}); }
    return Response.json([{ id: 1, dados: {}, loja: { email }, vendas: {}, propaganda: null }]);
  };
  try {
    await avisarLoja(p);
    assert.deepEqual([cartas[0].to, cartas[0].subject.replace(/\s/g, " "), cartas[0].chave], [["loja@x.test"], "Venda nova: R$ 26,90 (pedido 7)", "abc-loja-pago"]);
    assert.match(cartas[0].html, /admin\/#pedido=abc/);
    assert.match(cartas[0].text, /pago por Pix[\s\S]*2 × Mãe leoa[\s\S]*wa\.me\/5565999990000/);
    assert.doesNotMatch(cartas[0].html, /<b>Ana/);
    email = "";
    await avisarLoja(p);
    assert.equal(cartas.length, 1, "sem e-mail em Dados da loja, não há para quem mandar");
    assert.match(montarAvisoDaLoja({ ...p, situacao: "novo", frete: null }).assunto, /falta combinar o frete/);
    globalThis.fetch = async () => { throw new TypeError("caiu"); };
    await avisarLoja(p); // não lança: o pedido vale mais que o aviso
  } finally { globalThis.fetch = antes; }
});
