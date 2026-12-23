import test from "node:test";
import assert from "node:assert/strict";
import { crc32 } from "node:zlib";
import { pixelsDaArte, planoFolha, PADRAO } from "../site/lib/medidas.js";
import { pngComDpi } from "../site/lib/png.js";
import { areaDoAlvo, posicaoImagem, camadaVazia } from "../site/lib/composicao.js";
import { montarPromptArte, montarPromptMockup } from "../site/lib/prompt.js";
import {
  normalizarConfig, configPadrao, adicionarItem, alterarItem, removerItem, filtrarItens, novoId, caminhosDoItem,
} from "../site/lib/acervo.js";
import { criarRepositorio, ErroGitHub } from "../site/lib/github.js";

test("pixels da arte padrão: 300 DPI, múltiplos de 16, dentro dos limites", () => {
  const px = pixelsDaArte(PADRAO.arte.largura, PADRAO.arte.altura);
  assert.equal(px.largura % 16, 0);
  assert.equal(px.altura % 16, 0);
  assert.equal(px.tamanho, `${px.largura}x${px.altura}`);
  assert.ok(px.largura * px.altura <= 2560 * 1440);
  assert.ok(px.dpi >= 290 && px.dpi <= 310, `dpi ${px.dpi}`);
  assert.ok(Math.abs(px.largura / px.altura - 210 / 95) < 0.02);
});

test("arte grande é reduzida e proporção > 3 é limitada", () => {
  const grande = pixelsDaArte(400, 200);
  assert.ok(grande.largura * grande.altura <= 2560 * 1440);
  assert.ok(grande.largura <= 3840);
  const longa = pixelsDaArte(300, 50);
  assert.equal(longa.ajustada, true);
  assert.ok(longa.largura / longa.altura <= 3);
  assert.throws(() => pixelsDaArte(5, 95));
});

test("faixa de 10 × 24,7 cm: a arte padrão sai em tamanho real, centralizada", () => {
  const plano = planoFolha(PADRAO.papel, PADRAO.arte);
  assert.equal(plano.maximo, 1);
  assert.equal(plano.girar, true);
  assert.deepEqual(plano.caixa, { largura: 95, altura: 210 });
  assert.deepEqual(plano.posicoes, [{ x: 2.5, y: 18.5 }]);
});

test("a arte pode ocupar o papel inteiro, sem margem", () => {
  const plano = planoFolha(PADRAO.papel, { largura: 247, altura: 100 });
  assert.equal(plano.maximo, 1);
  assert.deepEqual(plano.caixa, { largura: 100, altura: 247 });
  assert.deepEqual(plano.posicoes, [{ x: 0, y: 0 }]);
  assert.equal(planoFolha(PADRAO.papel, { largura: 248, altura: 100 }).cabe, false);
});

test("folha A4: duas artes giradas, sem encostar nas bordas nem uma na outra", () => {
  const plano = planoFolha({ largura: 210, altura: 297 }, PADRAO.arte);
  assert.equal(plano.maximo, 2);
  const [a, b] = plano.posicoes;
  assert.ok(a.x >= 5 && a.y >= 5);
  assert.ok(b.x + plano.caixa.largura <= 205);
  assert.ok(b.x - (a.x + plano.caixa.largura) >= 4 - 1e-9);
});

test("os dois lados dividem a arte ao meio e a imagem nunca é esticada", () => {
  assert.deepEqual(areaDoAlvo("esq", 2480, 1110), { x: 0, y: 0, w: 1240, h: 1110 });
  assert.deepEqual(areaDoAlvo("dir", 2480, 1110), { x: 1240, y: 0, w: 1240, h: 1110 });
  const area = areaDoAlvo("dir", 2000, 1000);
  for (const encaixe of ["preencher", "inteira"]) {
    const p = posicaoImagem({ ...camadaVazia(), encaixe }, area, 400, 200);
    assert.equal(p.w / p.h, 2);
    assert.equal(p.x + p.w / 2, 1500);
  }
  assert.equal(posicaoImagem({ ...camadaVazia(), encaixe: "inteira", dx: 0.1 }, area, 400, 200).x, 1100);
});

test("nenhuma posição sai do papel", () => {
  for (const papel of [PADRAO.papel, { largura: 210, altura: 297 }, { largura: 215.9, altura: 279.4 }]) {
    for (const arte of [PADRAO.arte, { largura: 200, altura: 85 }, { largura: 100, altura: 50 }]) {
      const plano = planoFolha(papel, arte);
      for (const { x, y } of plano.posicoes) {
        assert.ok(x >= -1e-9 && y >= -1e-9);
        assert.ok(x + plano.caixa.largura <= papel.largura + 1e-9);
        assert.ok(y + plano.caixa.altura <= papel.altura + 1e-9);
      }
    }
  }
});

test("arte maior que o papel é recusada", () => {
  assert.equal(planoFolha({ largura: 90, altura: 297 }, PADRAO.arte).cabe, false);
  assert.equal(planoFolha({ largura: 100, altura: 100 }, PADRAO.arte).maximo, 0);
});

test("PNG baixado leva a resolução de 300 DPI", () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const saida = Buffer.from(pngComDpi(new Uint8Array(png), 300));
  assert.equal(saida.length, png.length + 21);
  assert.equal(saida.toString("latin1", 37, 41), "pHYs");
  assert.equal(saida.readUInt32BE(41), 11811);
  assert.equal(saida.readUInt32BE(50), crc32(saida.subarray(37, 50)));
  assert.equal(saida.toString("latin1", 58, 62), "IDAT");
});

test("prompt da arte leva comandos marcados, extra e inspiração", () => {
  const p = montarPromptArte({
    comandos: ["Estilo aquarela", "  "],
    extra: 'Escrever "Feliz Natal"',
    arte: { largura: 210, altura: 95 },
    pixels: pixelsDaArte(210, 95),
    inspiracoes: 2,
  });
  assert.match(p, /- Estilo aquarela/);
  assert.match(p, /- Escrever "Feliz Natal"/);
  assert.match(p, /2 attached images/);
  assert.match(p, /21 x 9,5 cm/);
  assert.doesNotMatch(p, /- \s*$/m);
  assert.doesNotMatch(montarPromptArte({ arte: { largura: 210, altura: 95 }, pixels: pixelsDaArte(210, 95) }), /INSPIRATION|OWNER/);
  assert.match(montarPromptMockup(), /SQUARE 1:1/);
});

test("config normalizada completa campos e limpa lixo", () => {
  assert.deepEqual(normalizarConfig(null), configPadrao());
  const c = normalizarConfig({ papel: { largura: "106", altura: -1 }, comandos: [{ id: 1, texto: " oi " }, { texto: "" }], categorias: ["A", "A", " "] });
  assert.equal(c.papel.largura, 106);
  assert.equal(c.papel.altura, 247);
  assert.deepEqual(c.comandos, [{ id: "1", texto: "oi" }]);
  assert.deepEqual(c.categorias, ["A"]);
});

test("índice: adicionar, alterar, remover e buscar sem acento", () => {
  let i = { itens: [] };
  i = adicionarItem(i, { id: "a", titulo: "Pai Churrasqueiro", categoria: "Datas comemorativas", criadoEm: "2026-01-01", comandos: ["Estilo cartoon"] });
  i = adicionarItem(i, { id: "b", titulo: "Mãe Coração", categoria: "", criadoEm: "2026-02-01" });
  assert.deepEqual(i.itens.map((x) => x.id), ["b", "a"]);
  i = alterarItem(i, "a", { titulo: "Pai Churrasco", id: "x" });
  assert.equal(i.itens[1].id, "a");
  assert.equal(filtrarItens(i.itens, { busca: "mae" }).length, 1);
  assert.equal(filtrarItens(i.itens, { busca: "cartoon pai" }).length, 1);
  assert.equal(filtrarItens(i.itens, { categoria: "Datas comemorativas" }).length, 1);
  assert.equal(filtrarItens(i.itens, { categoria: "Sem categoria" })[0].id, "b");
  assert.deepEqual(removerItem(i, "a").itens.map((x) => x.id), ["b"]);
  assert.match(novoId(new Date(2026, 11, 5, 9, 3, 7)), /^20261205-090307-[0-9a-z]{2}$/);
  assert.equal(caminhosDoItem("x").arte, "acervo/itens/x/arte.webp");
});

function githubFalso({ conflitos = 0 } = {}) {
  const chamadas = [];
  let head = "c0";
  let indice = { itens: [{ id: "velho" }] };
  const fetch = async (url, op = {}) => {
    const caminho = url.replace("https://api.github.com/repos/osvaldosereia/canecafacil", "");
    const corpo = op.body ? JSON.parse(op.body) : undefined;
    chamadas.push({ metodo: op.method, caminho, corpo, auth: op.headers?.Authorization });
    const ok = (dados) => ({ ok: true, status: 200, json: async () => dados, text: async () => JSON.stringify(dados) });
    if (caminho === "/git/ref/heads/main") return ok({ object: { sha: head } });
    if (caminho.startsWith("/git/commits/")) return ok({ tree: { sha: "t-" + head } });
    if (caminho.startsWith("/contents/acervo/indice.json")) return ok(indice);
    if (caminho === "/git/blobs") return ok({ sha: "blob" + chamadas.length });
    if (caminho === "/git/trees") return ok({ sha: "arvore" });
    if (caminho === "/git/commits") return ok({ sha: "novo" });
    if (caminho === "/git/refs/heads/main") {
      if (conflitos-- > 0) {
        head = "c" + chamadas.length;
        indice = { itens: [...indice.itens, { id: "concorrente" }] };
        return { ok: false, status: 422, json: async () => ({ message: "not fast forward" }) };
      }
      return ok({});
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  return { fetch, chamadas };
}

test("salvar faz um commit com arquivos e JSON e refaz em caso de corrida", async () => {
  const gh = githubFalso({ conflitos: 1 });
  const repo = criarRepositorio({ token: "tk", fetch: gh.fetch });
  const r = await repo.salvar("msg", [{ caminho: "a.webp", base64: "AAAA" }, { caminho: "b.webp", apagar: true }], {
    "acervo/indice.json": { padrao: { itens: [] }, alterar: (i) => ({ itens: [{ id: "novo" }, ...i.itens] }) },
  });
  assert.deepEqual(r.json["acervo/indice.json"].itens.map((x) => x.id), ["novo", "velho", "concorrente"]);
  assert.equal(gh.chamadas.filter((c) => c.caminho === "/git/blobs").length, 1);
  const arvores = gh.chamadas.filter((c) => c.caminho === "/git/trees");
  assert.equal(arvores.length, 2);
  const ultima = arvores.at(-1).corpo;
  assert.equal(ultima.base_tree.startsWith("t-"), true);
  assert.deepEqual(ultima.tree.find((e) => e.path === "b.webp").sha, null);
  assert.ok(gh.chamadas.every((c) => c.auth === "Bearer tk"));
});

test("salvar sem token falha com mensagem clara", async () => {
  const repo = criarRepositorio({ token: "", fetch: async () => { throw new Error("não deveria chamar"); } });
  await assert.rejects(repo.salvar("x", []), ErroGitHub);
});
