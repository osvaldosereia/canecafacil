import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { AREAS, DESENHOS } from "../loja/temas-empresas.js";
import { LADO_2, LETRAS, LINHAS, apagarFundo, comArte, corDaLogo, lerVazio, letrasDaMarca, miolo, normalizarAjuste, normalizarMarca, oQueFalta, pintarLogo, resumoDaMarca, telefoneBonito, textoDoLado2 } from "../loja/arte-empresa.js";

const ID = "00000000-0000-4000-8000-000000000001", OUTRO = "00000000-0000-4000-8000-000000000002";
const arte = (id = ID, mais = {}) => ({ arteId: id, feitas: [{ id, texto: "", autor: "", frases: [] }], ...mais });
const marca = (d) => normalizarMarca({ modo: "nome", nome: "Doce da Lia", ...d });

test("áreas e símbolos do contato", () => {
  assert.equal(new Set(AREAS.map((a) => a.id)).size, AREAS.length);
  assert.deepEqual(Object.keys(DESENHOS), ["whatsapp-logo", "globe", "instagram-logo"]);
});
test("rascunho estragado ou antigo vira uma marca válida", () => {
  for (const v of [null, 3, { cor: "red", letra: "__proto__", estilo: "cheio", lado2: [], area: "nada", tamanho: "9", nome: 5, estilos: { site: { letra: "__proto__", tam: 9999, cor: "azul" }, nome: 4, faz: null }, pessoa: { arteId: "../x", feitas: [{ id: "../x" }], nome: 4 }, cidade: { uf: "mt" }, frase: null }]) {
    const d = normalizarMarca(v);
    assert.deepEqual([d.lado2, d.area, d.tamanho, d.nome, d.pessoa.arteId, d.cidade.uf, d.frase.frase], ["", "empresa", 80, "", "", "", ""]);
    assert.deepEqual([d.estilos.site, d.estilos.nome, d.estilos.grande.letra], [{ letra: "moderna", tam: 0, cor: "" }, { letra: "moderna", tam: 0, cor: "" }, "elegante"]);
    assert.deepEqual(normalizarMarca(d), d);
  }
  // do tempo dos modelos: o que era do exemplo sai, e o que a pessoa escreveu fica
  const antigo = normalizarMarca({ lado2: "arte", estilo: "faixa", telefone: "(00) 00000-0000", instagram: "@docedalia", letra: "forte", letraDoNome: "alegre", cor: "#a61b1b", exemplo: { telefone: "(00) 00000-0000", instagram: "@suaempresa" } });
  assert.deepEqual([antigo.telefone, antigo.instagram, antigo.lado2], ["", "@docedalia", ""]);
  assert.deepEqual([antigo.estilos.nome, antigo.estilos.site, antigo.estilos.grande.letra], [{ letra: "forte", tam: 0, cor: "#a61b1b" }, { letra: "forte", tam: 0, cor: "" }, "alegre"]);
});
test("telefone do jeito que se lê", () => {
  assert.equal(telefoneBonito("+55 65 99999-0000"), "(65) 99999-0000");
  assert.equal(telefoneBonito("0800 000"), "0800 000");
});
test("avisa o que falta, um lado de cada vez", () => {
  const falta = (d, temLogo = false) => oQueFalta(marca(d), temLogo)?.campo ?? null;
  assert.equal(falta({ modo: "logo" }), "logo");
  assert.equal(falta({ nome: " " }), "nome");
  assert.equal(falta({}), "lado2");
  assert.equal(falta({ lado2: "repetir" }), null);
  assert.equal(falta({ lado2: "pessoa" }), "pessoa_nome");
  for (const lado2 of Object.keys(LADO_2).filter((l) => l !== "repetir")) {
    assert.equal(falta({ lado2, pessoa: { nome: "Ana" } }), `criar_${lado2}`);
    assert.equal(falta({ lado2, [lado2]: arte(ID, { nome: "Ana", frase: "Bom dia" }) }), null);
  }
  assert.equal(falta({ lado2: "frase", frase: arte() }), "frase");
  assert.equal(falta({ lado2: "frase", frase: { frase: "Bom dia" } }), null, "a frase pode ir sem desenho");
});
test("o que vai escrito no lado direito e o resumo para a oficina", () => {
  const ver = (d) => [textoDoLado2(marca(d)), resumoDaMarca(marca(d))[1]];
  assert.equal(resumoDaMarca(marca({ telefone: "65999990000" }))[0], "Lado esquerdo: Doce da Lia, (65) 99999-0000");
  assert.deepEqual(ver({ lado2: "repetir" }), [null, "Lado direito: igual ao esquerdo"]);
  assert.deepEqual(ver({ lado2: "pessoa", pessoa: arte(ID, { nome: "Ana ", pedido: "de azul" }) }), [{ nome: "Ana", cargo: "" }, "Lado direito: desenho da foto de Ana, pedido: “de azul”"]);
  assert.deepEqual(ver({ lado2: "cidade", cidade: arte(ID, { uf: "MT", cidade: "Cuiabá", texto: "Terra do caju" }) }), [{ nome: "Cuiabá", cargo: "Terra do caju" }, "Lado direito: homenagem a Cuiabá, MT, “Terra do caju”"]);
  assert.deepEqual(ver({ lado2: "frase", frase: arte(ID, { texto: "Viver é muito perigoso", autor: "Guimarães Rosa" }) }), [{ nome: "Viver é muito perigoso", cargo: "Guimarães Rosa" }, "Lado direito: “Viver é muito perigoso”, Guimarães Rosa"]);
  assert.deepEqual(ver({ lado2: "frase", frase: arte(ID, { frase: "A minha", texto: "Outra", autor: "Alguém" }) })[0], { nome: "A minha", cargo: "" }, "a frase da pessoa vale mais que a sugerida");
  assert.deepEqual(ver({ lado2: "imagem", imagem: arte() }), [null, "Lado direito: arte da imagem enviada"]);
  const cheio = marca({ nome: "x".repeat(50), faz: "x".repeat(60), registro: "x".repeat(40), site: "x".repeat(60), lado2: "pessoa", pessoa: arte(ID, { nome: "x".repeat(30), texto: "y".repeat(90), pedido: "z".repeat(500) }) });
  assert.ok(resumoDaMarca(cheio).every((l) => l.length <= 400));
});
test("cada linha guarda a letra, o tamanho e a cor dela", () => {
  const d = marca({ estilos: { site: { letra: "cartaz", tam: 22.4, cor: "#112233" }, telefone: { letra: "nobre" } } });
  assert.deepEqual([d.estilos.site, d.estilos.telefone], [{ letra: "cartaz", tam: 22, cor: "#112233" }, { letra: "nobre", tam: 0, cor: "" }]);
  assert.deepEqual(Object.keys(d.estilos), [...LINHAS, "grande", "miudo"]);
  assert.deepEqual(letrasDaMarca(d).sort(), ["cartaz", "elegante", "moderna", "nobre"]);
  for (const l of Object.values(LETRAS)) assert.ok(existsSync(new URL(`../loja/fontes/${l.arquivo}.woff2`, import.meta.url)), l.nome);
});
test("trocar a cor da logo guarda o branco de dentro, menos na logo toda clara", () => {
  const data = () => new Uint8ClampedArray([20, 20, 20, 255, 255, 255, 255, 255, 200, 30, 30, 90]);
  const [a, b] = [data(), data()];
  pintarLogo(a, "#0a6040", false);
  pintarLogo(b, "#0a6040", true);
  assert.deepEqual([...a], [10, 96, 64, 255, 255, 255, 255, 255, 10, 96, 64, 90]);
  assert.deepEqual([...b.slice(4, 8)], [10, 96, 64, 255]);
});
test("ajuste da logo estragado vira o de sempre", () => {
  for (const v of [null, 3, { folga: 900, cor: "x", riscos: [{ r: 2, p: [1, 2] }, { r: 0.1, p: [1] }, { r: 0.1, p: ["a", 1] }, null] }]) assert.deepEqual(normalizarAjuste(v), { semFundo: true, folga: 38, dentro: false, cor: "", riscos: [] });
  const bom = { semFundo: false, folga: 60, dentro: true, cor: "#112233", riscos: [{ r: 0.04, p: [0.1, 0.2, 0.3, 0.4] }] };
  assert.deepEqual(normalizarAjuste(JSON.parse(JSON.stringify(bom))), bom);
});
test("cada arte nova entra na frente e fica escolhida; as antigas dão para usar de novo", () => {
  let lado = normalizarMarca(null).frase;
  for (const id of [ID, OUTRO]) lado = comArte(lado, { id, texto: `de ${id}`, autor: "", frases: [] });
  assert.deepEqual([lado.arteId, lado.feitas.map((f) => f.id)], [OUTRO, [OUTRO, ID]]);
  assert.equal(comArte({ ...lado, texto: "o que a pessoa escreveu" }, { id: ID, texto: "", autor: "", frases: [] }).texto, "o que a pessoa escreveu");
  for (let i = 0; i < 20; i++) lado = comArte(lado, { id: ID, texto: "", autor: "", frases: [] });
  assert.equal(lado.feitas.length, 8);
});
test("tira o fundo liso da logo e deixa o branco de dentro", () => {
  // 7 × 7: moldura de cor com um branco no meio, em fundo branco
  const w = 7, data = new Uint8ClampedArray(w * w * 4).fill(255);
  for (let y = 2; y < 5; y++) for (let x = 2; x < 5; x++) if (x !== 3 || y !== 3) data.set([200, 20, 20, 255], (y * w + x) * 4);
  const img = { data, width: w, height: w }, alfa = (x, y) => data[(y * w + x) * 4 + 3];
  assert.equal(apagarFundo(img), true);
  assert.deepEqual([alfa(0, 0), alfa(1, 3), alfa(3, 3), alfa(2, 2)], [0, 0, 255, 255]);
  assert.deepEqual(miolo(img), { x: 2, y: 2, w: 3, h: 3 });
  assert.equal(apagarFundo(img), false); // já está sem fundo
  assert.equal(corDaLogo({ data: new Uint8ClampedArray(4000).fill(128) }), null);
});
test("acha o vazio no meio da arte para o nome, e avisa quando não tem", () => {
  const w = 400, h = 304, papel = (pinta) => { const data = new Uint8ClampedArray(w * h * 4).fill(255); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (pinta(x, y)) data.set([30, 90, 60, 255], (y * w + x) * 4); return { data, width: w, height: h }; };
  const { caixa, meio } = lerVazio(papel((x, y) => x >= 40 && x < 360 && y >= 40 && y < 264 && (x < 90 || x >= 310 || y < 80 || y >= 224)));
  assert.deepEqual(caixa, { x: 40, y: 40, w: 320, h: 224 });
  assert.ok(meio.w > 0.6 && meio.w < 0.7 && meio.h > 0.55 && Math.abs(meio.x + meio.w / 2 - 0.5) < 0.03, JSON.stringify(meio));
  assert.equal(lerVazio(papel((x, y) => y > 120)).meio, null); // paisagem cheia: o texto vai por cima
  assert.deepEqual(lerVazio(papel(() => false)), { caixa: null, meio: null });
});
