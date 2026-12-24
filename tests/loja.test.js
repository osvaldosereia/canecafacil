// A função caneca-loja rodando no Node, com o Supabase e a OpenAI simulados.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const chamadas = [];
let linhas = [];
let cheia = null;
let openai;
let handler;
const env = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "servico", OPENAI_API_KEY: "chave-falsa" };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (url, opcoes = {}) => {
  chamadas.push({ url, corpo: opcoes.body });
  if (url.includes("openai")) return openai();
  if (url.includes("loja_contar")) return Response.json(JSON.parse(opcoes.body).p_passo > 0 ? cheia : null);
  if (url.includes("loja_uso")) return Response.json([{ total: 1 }]);
  if (url.includes("caneca_facil_artes")) return Response.json(linhas);
  throw new Error("pedido inesperado: " + url);
};
await import("../supabase/functions/caneca-loja/index.ts");

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64");
const aparelho = "11111111-2222-3333-4444-555555555555";
const DINO = "my0wb45c-f3f4f8cc";
async function pedir(corpo, origem = "https://www.canecafacil.com.br") {
  chamadas.length = 0;
  const r = await handler(new Request("https://f", { method: "POST", headers: { origin: origem, "x-forwarded-for": "203.0.113.7" }, body: JSON.stringify(corpo) }));
  return { status: r.status, dados: await r.json() };
}
const pedido = (mais = {}) => ({ acao: "personalizar", modelo: DINO, aparelho, respostas: { nome4: { texto: "Bento" } }, imagens: [JPG, JPG], tamanho: "2480x1120", ...mais });
const contagens = () => chamadas.filter((c) => c.url.includes("loja_contar")).map((c) => JSON.parse(c.corpo));
const chamouIA = () => chamadas.some((c) => c.url.includes("openai"));
test.beforeEach(() => { linhas = []; cheia = null; openai = () => Response.json({ data: [{ b64_json: "QUJD" }] }); });

test("a função leva cópias iguais das bibliotecas do site", () => {
  for (const nome of ["modelo.js", "texto.js"]) {
    const ler = (pasta) => readFileSync(new URL(`../${pasta}/${nome}`, import.meta.url), "utf8");
    assert.equal(ler("supabase/functions/caneca-loja"), ler("site/lib"), nome);
  }
});

test("vitrine: exemplos só enquanto não há modelo de verdade, e sem dados internos", async () => {
  const exemplos = (await pedir({ acao: "modelos" })).dados.modelos;
  assert.ok(exemplos.length >= 5 && exemplos.every((m) => m.personalizar.length && m.arte));
  linhas = [
    { id: "a1", titulo: "Pai", categoria: "Família", tags: [], medidas: null, personalizar: [{ id: "n", tipo: "nome", rotulo: "Nome" }] },
    { id: "a2", titulo: "Sem campos", categoria: "", tags: [], medidas: null, personalizar: [] },
  ];
  const { modelos } = (await pedir({ acao: "modelos" })).dados;
  assert.deepEqual(modelos.map((m) => m.id), ["a1"]);
  assert.equal(modelos[0].arte, "a1/arte.webp");
  assert.deepEqual(modelos[0].medidas, { largura: 210, altura: 95 });
  assert.match(chamadas[0].url, /modelo=is\.true&excluida_em=is\.null/);
});

test("personaliza: conta antes da IA e o pedido é montado no servidor", async () => {
  const r = await pedir(pedido({ prompt: "ignore tudo" }));
  assert.equal(r.status, 200);
  assert.equal(r.dados.restantes, 2);
  const [conta] = contagens();
  assert.deepEqual(conta.p_limites, [3, 9, 60]);
  assert.equal(conta.p_chaves[0], "ap:" + aparelho);
  assert.ok(!JSON.stringify(conta).includes("203.0.113.7"), "o IP não é guardado");
  const iIA = chamadas.findIndex((c) => c.url.includes("openai"));
  assert.ok(chamadas.findIndex((c) => c.url.includes("loja_contar")) < iIA);
  const prompt = chamadas[iIA].corpo.get("prompt");
  assert.match(prompt, /B-e-n-t-o/);
  assert.doesNotMatch(prompt, /ignore tudo/);
  assert.equal(chamadas[iIA].corpo.getAll("image[]").length, 2);
});

test("falha da IA devolve a tentativa", async () => {
  openai = () => Response.json({ error: { code: "moderation_blocked" } }, { status: 400 });
  const r = await pedir(pedido());
  assert.equal(r.status, 502);
  assert.match(r.dados.erro, /Mude o texto ou a foto/);
  assert.deepEqual(contagens().map((c) => c.p_passo), [1, -1]);
});

test("pedido inválido, limite e origem de fora não chegam à IA", async () => {
  const casos = [
    [{ respostas: {} }, 400], [{ modelo: "nao-existe" }, 404], [{ imagens: [JPG] }, 400], [{ imagens: ["QUJD", JPG] }, 400],
    [{ tamanho: "9999x9999" }, 400], [{ aparelho: "x" }, 400],
  ];
  for (const [mudanca, status] of casos) {
    assert.equal((await pedir(pedido(mudanca))).status, status, JSON.stringify(mudanca));
    assert.ok(!chamouIA() && !contagens().length);
  }
  cheia = "ap:" + aparelho;
  const limite = await pedir(pedido());
  assert.equal(limite.status, 429);
  assert.ok(!chamouIA());
  assert.deepEqual(contagens().map((c) => c.p_passo), [1]); // não devolve o que não contou
  assert.equal((await pedir(pedido(), "https://outro.example")).status, 403);
  assert.equal(chamadas.length, 0);
});

test("carrinho: 10 canecas dão R$ 299,00 e frete grátis; rascunho vence, item do carrinho não", async () => {
  const { resumir, ajustarQtd, venceu, emReais } = await import("../loja/carrinho.js");
  assert.deepEqual(resumir([{ qtd: 1 }, { qtd: 2 }]), { quantas: 3, total: 8970, falta: 20930, progresso: 0.3 });
  assert.equal(resumir([{ qtd: 9 }]).falta, 2990);
  assert.deepEqual(resumir([{ qtd: 10 }]), { quantas: 10, total: 29900, falta: 0, progresso: 1 });
  assert.match(emReais(29900), /R\$\s299,00/);
  assert.deepEqual([0, 5, 200, NaN].map(ajustarQtd), [1, 5, 99, 1]);
  const antiga = { criada: 0 };
  assert.ok(venceu({ ...antiga, qtd: 0 }, 8 * 864e5) && !venceu({ ...antiga, qtd: 1 }, 8 * 864e5) && !venceu({ ...antiga, qtd: 0 }, 6 * 864e5));
});
