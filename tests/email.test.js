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
