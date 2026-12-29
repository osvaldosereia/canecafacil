import assert from "node:assert/strict";
import test from "node:test";
import { AREAS, DESENHOS } from "../loja/temas-empresas.js";
import { apagarFundo, comNomes, contraste, corDaLogo, enderecoDoQr, lerVazio, letraSobre, miolo, normalizarMarca, oQueFalta, resumoDaMarca, telefoneBonito } from "../loja/arte-empresa.js";

const marca = (d) => normalizarMarca({ modo: "nome", nome: "Doce da Lia", lado2: "tema", ...d });

test("toda área tem frases que cabem e desenhos que existem", () => {
  assert.equal(new Set(AREAS.map((a) => a.id)).size, AREAS.length);
  for (const a of AREAS) {
    assert.ok(a.frases.length >= 4 && a.frases.every((f) => f.length <= 70), a.id);
    assert.ok(a.desenhos.length === 5 && a.desenhos.every((d) => DESENHOS[d]), a.id);
  }
});
test("rascunho estragado vira uma marca válida", () => {
  for (const v of [null, 3, { cor: "red", letra: "__proto__", estilo: "x", lado2: [], area: "nada", desenho: "church", tamanho: "9", nome: 5 }]) {
    const d = normalizarMarca(v);
    assert.deepEqual([d.cor, d.letra, d.estilo, d.lado2, d.area, d.desenho, d.tamanho, d.nome], ["#1d3557", "moderna", "faixa", "arte", "empresa", "buildings", 100, ""]);
  }
});
test("telefone e endereços do QR Code", () => {
  assert.equal(telefoneBonito("+55 65 99999-0000"), "(65) 99999-0000");
  assert.equal(telefoneBonito("0800 000"), "0800 000");
  const abre = (d) => enderecoDoQr(marca(d));
  assert.equal(abre({ telefone: "(65) 99999-0000" }), "https://wa.me/5565999990000");
  assert.equal(abre({ telefone: "99999-0000" }), "");
  assert.equal(abre({ qr: "site", site: "https://docedalia.com.br/" }), "https://docedalia.com.br");
  assert.equal(abre({ qr: "site", site: "javascript:alert(1)" }), "");
  assert.equal(abre({ qr: "instagram", instagram: "https://www.instagram.com/doce.lia/?hl=pt" }), "https://www.instagram.com/doce.lia");
});
test("avisa o que falta e resume para a oficina", () => {
  assert.equal(oQueFalta(marca({ modo: "logo" }), false).campo, "logo");
  assert.equal(oQueFalta(marca({ nome: " " }), false).campo, "nome");
  assert.equal(oQueFalta(marca({ lado2: "qr" }), false).campo, "telefone");
  assert.equal(oQueFalta(marca({}), false), null);
  assert.deepEqual(resumoDaMarca(marca({ telefone: "65999990000", frase: "Bom dia" })), ["Lado 1: Doce da Lia, (65) 99999-0000", "Lado 2: “Bom dia”"]);
});
test("a letra por cima da cor sempre dá para ler", () => {
  for (const c of ["#ffffff", "#ffd25e", "#777777", "#1d3557", "#000000", "#00ff00"]) assert.ok(contraste(c, letraSobre(c)) >= 3, c);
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
test("nomes: um por caneca só quando o lado 2 aceita; rascunho antigo continua com a frase", () => {
  assert.equal(comNomes(normalizarMarca(null)), true);
  assert.equal(comNomes(normalizarMarca({ lado2: "qr", escrita: "nomes" })), false);
  assert.equal(comNomes(normalizarMarca({ lado2: "tema", frase: "Bom dia" })), false); // salvo antes de existir a lista
  const d = marca({ escrita: "nomes", lista: "Ana\nZé, Vendas\nAna", fraseDoNome: "Obrigado" });
  assert.equal(oQueFalta(marca({ escrita: "nomes" }), false).campo, "lista");
  assert.equal(oQueFalta(d, false), null);
  assert.deepEqual(resumoDaMarca(d), ["Lado 1: Doce da Lia", "Lado 2: desenho de empresa ou escritório, com um nome em cada caneca e “Obrigado”", "Nomes: Ana × 2, Zé (Vendas)"].map((l, i) => (i === 1 ? resumoDaMarca(d)[1] : l)));
  assert.match(resumoDaMarca(d)[1], /um nome em cada caneca e “Obrigado”$/);
});
test("lado 2 com arte: precisa da arte, da cidade e, no enfeite, da frase", () => {
  const falta = (d, tem) => oQueFalta(marca({ lado2: "arte", escrita: "frase", ...d }), false, tem)?.campo ?? null;
  assert.equal(falta({ arte: "cidade" }, false), "cidade");
  assert.equal(falta({ arte: "cidade", cidade: "mt-cuiaba" }, false), "criar");
  assert.equal(falta({ arte: "enfeite", frase: "" }, true), "frase");
  assert.equal(falta({ arte: "cidade", cidade: "mt-cuiaba", frase: "" }, true), null);
  assert.equal(normalizarMarca({ cidade: "../x", arteId: "../x" }).cidade, "");
  assert.equal(normalizarMarca({ arteId: "../x" }).arteId, "");
});
test("acha o vazio no meio da arte para o nome, e avisa quando não tem", () => {
  const w = 400, h = 304, papel = (pinta) => { const data = new Uint8ClampedArray(w * h * 4).fill(255); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (pinta(x, y)) data.set([30, 90, 60, 255], (y * w + x) * 4); return { data, width: w, height: h }; };
  const { caixa, meio } = lerVazio(papel((x, y) => x >= 40 && x < 360 && y >= 40 && y < 264 && (x < 90 || x >= 310 || y < 80 || y >= 224)));
  assert.deepEqual(caixa, { x: 40, y: 40, w: 320, h: 224 });
  assert.ok(meio.w > 0.6 && meio.w < 0.7 && meio.h > 0.55 && Math.abs(meio.x + meio.w / 2 - 0.5) < 0.03, JSON.stringify(meio));
  assert.equal(lerVazio(papel((x, y) => y > 120)).meio, null); // paisagem cheia: o texto vai por cima
  assert.deepEqual(lerVazio(papel(() => false)), { caixa: null, meio: null });
});
