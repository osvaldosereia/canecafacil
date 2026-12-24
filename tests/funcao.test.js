// A função caneca-studio rodando no Node, com o Supabase e a OpenAI simulados.
import test from "node:test";
import assert from "node:assert/strict";

const chamadas = [];
let dentroDoLimite = true;
let falhaNoArquivo = false;
let situacaoNoInstagram = "FINISHED";
let handler;
const env = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "servico", OPENAI_API_KEY: "chave-falsa" };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (url, opcoes = {}) => {
  chamadas.push({ url, metodo: opcoes.method || "GET", corpo: opcoes.body });
  if (url.includes("graph.")) {
    if (url.includes("status_code")) return Response.json({ status_code: situacaoNoInstagram });
    if (url.includes("permalink")) return Response.json({ permalink: "https://www.instagram.com/p/abc/" });
    return Response.json({ id: String(chamadas.length) });
  }
  if (url.includes("openai")) return Response.json({ data: [{ b64_json: "QUJD" }] });
  if (url.includes("contar_imagem")) return Response.json(dentroDoLimite);
  if (falhaNoArquivo && url.includes("/storage/")) return new Response("", { status: 500 });
  if (/caneca_facil_(artes|geradas)/.test(url) && opcoes.method === "POST") {
    return Response.json([{ ...JSON.parse(opcoes.body), criado_em: "2026-12-23T00:00:00Z" }]);
  }
  if (url.includes("select=video")) return Response.json(url.includes("sumiu") ? [] : [{ video: "geradas/velho.mp4" }]);
  if (url.includes("/rest/v1/")) return opcoes.method ? new Response("") : Response.json([]);
  return Response.json({});
};
await import("../supabase/functions/caneca-studio/index.ts");

async function pedir(corpo, origem = "https://www.canecafacil.com.br") {
  chamadas.length = 0;
  const r = await handler(new Request("https://f", { method: "POST", headers: { origin: origem }, body: JSON.stringify(corpo) }));
  return { status: r.status, dados: await r.json() };
}
const gerar = { acao: "arte", prompt: "p", tamanho: "2480x1120" };

test("gera sem login, contando no limite diário", async () => {
  assert.equal((await pedir(gerar)).status, 200);
  // conta antes de chamar a OpenAI
  assert.deepEqual(chamadas.slice(0, 2).map((c) => c.url.includes("openai")), [false, true]);
});

test("limite atingido e origem de fora não chegam à OpenAI", async () => {
  dentroDoLimite = false;
  assert.equal((await pedir(gerar)).status, 429);
  dentroDoLimite = true;
  assert.ok(!chamadas.some((c) => c.url.includes("openai")));
  assert.equal((await pedir(gerar, "https://outro.example")).status, 403);
  assert.equal(chamadas.length, 0);
});

test("salvar grava três arquivos e a linha; excluir só esconde", async () => {
  const salvo = await pedir({ acao: "salvar", titulo: " Pai ", arte: "QUJD", mockup: "QUJD", miniatura: "QUJD" });
  assert.equal(salvo.status, 200);
  assert.equal(salvo.dados.item.titulo, "Pai");
  assert.equal(chamadas.filter((c) => c.url.includes("/storage/v1/object/caneca-facil/")).length, 3);
  const { id } = salvo.dados.item;
  assert.equal((await pedir({ acao: "excluir", id })).status, 200);
  assert.deepEqual(chamadas.map((c) => c.metodo), ["PATCH"]);
  assert.equal((await pedir({ acao: "excluir", id: "x&y=1" })).status, 400);
});

test("mockup de cada lado: foto grande em qualidade alta, e as duas ficam na arte", async () => {
  const salvo = await pedir({ acao: "salvar", titulo: "Mãe", arte: "QUJD", mockup: "QUJD", mockup_dir: "QUJD", miniatura: "QUJD" });
  assert.equal(salvo.status, 200);
  assert.ok(chamadas.some((c) => c.url.endsWith("/mockup-dir.webp")));
});

test("toda arte gerada é guardada; se guardar falhar, a imagem ainda chega", async () => {
  const { dados } = await pedir({ ...gerar, info: { lado: "dir", comandos: ["Aquarela"], ajuste: "azul" } });
  assert.equal(dados.gerada.lado, "dir");
  assert.equal(dados.gerada.ajuste, "azul");
  assert.equal(dados.gerada.arquivos.arte, `geradas/${dados.gerada.id}.webp`);
  assert.ok(chamadas.some((c) => c.url.endsWith(dados.gerada.arquivos.arte)));
  falhaNoArquivo = true;
  const falha = await pedir(gerar);
  falhaNoArquivo = false;
  assert.equal(falha.status, 200);
  assert.equal(falha.dados.imagem, "QUJD");
  assert.equal(falha.dados.gerada, null);
});

test("vídeo entra na arte, toma o lugar do anterior e só aceita MP4", async () => {
  const mp4 = btoa("\0\0\0\x18ftypisom");
  const { status, dados } = await pedir({ acao: "video", onde: "gerada", id: "abc-12345", video: mp4 });
  assert.equal(status, 200);
  assert.match(dados.video, /^geradas\/abc-12345-video-[0-9a-f]{8}\.mp4$/);
  assert.deepEqual(chamadas.map((c) => c.metodo), ["GET", "POST", "PATCH", "DELETE"]);
  assert.equal(chamadas[1].corpo.type, "video/mp4");
  assert.ok(chamadas[3].url.endsWith("/geradas/velho.mp4"));
  for (const errado of [{ video: "QUJD" }, { onde: "outra" }, { id: "sumiu-123" }]) {
    assert.equal((await pedir({ acao: "video", onde: "gerada", id: "abc-12345", video: mp4, ...errado })).status, 400);
    assert.ok(!chamadas.some((c) => c.url.includes("/storage/")));
  }
});

test("instagram: vídeo primeiro, fotos na ordem, e só publica com tudo pronto", async () => {
  const pedido = { acao: "instagram", id: "arte-1234", legenda: " Oi ", ia: true, paginas: ["QUJD", "QUJD", "QUJD", "QUJD"] };
  assert.equal((await pedir(pedido)).status, 400); // sem a chave, nada acontece
  assert.equal((await pedir({ acao: "dados" })).dados.instagram, false);
  Object.assign(env, { INSTAGRAM_TOKEN: "t-secreto", INSTAGRAM_CONTA: "99" });
  const { status, dados } = await pedir(pedido);
  assert.equal(status, 200);
  assert.equal(dados.link, "https://www.instagram.com/p/abc/");
  const envios = chamadas.filter((c) => c.url.endsWith("99/media")).map((c) => Object.fromEntries(c.corpo));
  assert.equal(envios.length, 6);
  assert.equal(envios[0].media_type, "VIDEO");
  assert.ok(envios.slice(1, 5).every((e, i) => e.image_url.endsWith(`-${i + 1}.jpg`)));
  assert.deepEqual([envios[5].media_type, envios[5].caption, envios[5].children.split(",").length], ["CAROUSEL", "Oi", 5]);
  assert.ok(!JSON.stringify(dados).includes("t-secreto") && !chamadas.some((c) => c.url.includes("t-secreto")));
  situacaoNoInstagram = "ERROR";
  assert.equal((await pedir(pedido)).status, 502);
  assert.ok(!chamadas.some((c) => c.url.includes("media_publish")));
});
