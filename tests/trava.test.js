import test from "node:test";
import assert from "node:assert/strict";
import { encaixar } from "../site/lib/trava.js";
import { montarPersonalizacao, normalizarCampos } from "../site/lib/modelo.js";

const [W, H] = [800, 320];
/** Fundo liso com retângulos: [x, y, largura, altura, cor]. */
function pintar(fundo, ...pecas) {
  const p = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const peca = pecas.findLast(([px, py, w, h]) => x >= px && x < px + w && y >= py && y < py + h);
    p.set(peca ? peca[4] : fundo, (y * W + x) * 4);
  }
  return p;
}
const cor = (p, x, y) => [...p.slice((y * W + x) * 4, (y * W + x) * 4 + 3)];
const AREA = { x: 0.5, y: 0.25, w: 0.25, h: 0.25 }; // de 400 a 600, de 80 a 160
const [CREME, VINHO, PRETO] = [[240, 230, 210], [120, 30, 40], [20, 20, 20]];

test("trava: entra a letra nova inteira, some a antiga, e o resto fica como na original", () => {
  const original = pintar(CREME, [420, 90, 150, 60, VINHO], [100, 220, 500, 40, PRETO], [480, 60, 24, 24, PRETO], [640, 90, 40, 40, PRETO]);
  // nome novo passa da área; a frase mudou; o enfeite que entra um pouco na área andou 8 pixels; o fundo veio um tom mais claro
  const nova = pintar([246, 236, 216], [404, 100, 216, 40, VINHO], [100, 220, 300, 40, PRETO], [488, 60, 24, 24, PRETO], [604, 145, 40, 14, PRETO]);
  const copia = original.slice();
  const pronta = encaixar(original, nova, W, H, [AREA]);
  assert.deepEqual(original, copia, "não mexe na arte que recebeu");
  assert.ok(cor(pronta, 612, 120)[0] < 140, "a ponta que passou da área entra");
  assert.deepEqual(cor(pronta, 500, 94).map((v, k) => Math.abs(v - CREME[k]) <= 2), [true, true, true], "a letra antiga some, no tom do fundo original");
  assert.deepEqual(cor(pronta, 550, 240), PRETO, "a frase é a original");
  assert.deepEqual(cor(pronta, 606, 150), CREME, "o que a IA pôs na folga não deixa sombra");
  assert.deepEqual(cor(pronta, 482, 70), PRETO);
  assert.deepEqual(cor(pronta, 508, 70), CREME, "o enfeite não fica dobrado");
});

test("trava: só vale quando todas as trocas são texto em lugar marcado", () => {
  const campos = normalizarCampos([{ id: "n", tipo: "nome", area: AREA }, { id: "p", tipo: "personagem", obrigatorio: false, area: AREA }, { id: "f", tipo: "frase", obrigatorio: false }]);
  const travar = (respostas) => montarPersonalizacao(campos, respostas).travar;
  assert.deepEqual(travar({ n: { texto: "Zé" } }), [AREA]);
  assert.equal(travar({ n: { texto: "Zé" }, p: { foto: true } }), null);
  assert.equal(travar({ n: { texto: "Zé" }, f: { texto: "Oi" } }), null);
});

test("sem nome: o cliente tira o nome, a área é refeita sem letras e o resto fica travado", async () => {
  const { erroNasRespostas } = await import("../site/lib/modelo.js");
  const campos = normalizarCampos([{ id: "n", tipo: "nome", atual: "Sofia", area: AREA }, { id: "f", tipo: "frase", obrigatorio: false }]);
  assert.equal(erroNasRespostas(campos, { n: { texto: "", tirar: true } }), "");
  const r = montarPersonalizacao(campos, { n: { texto: "Zé", tirar: true } });
  assert.deepEqual([r.travar, r.marcas.length], [[AREA], 1]);
  assert.match(r.prompt, /currently "Sofia"\): REMOVE this name.*WITHOUT any name/);
  assert.doesNotMatch(r.prompt, /Zé/);
  assert.match(montarPersonalizacao(campos, { f: { texto: "Oi", tirar: true } }).prompt, /"Oi"/, "só o nome pode ser tirado");
});
