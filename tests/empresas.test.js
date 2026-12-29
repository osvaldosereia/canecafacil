// As listas das canecas de empresas: nomes colados, cidades e pedidos de arte.
import assert from "node:assert/strict";
import test from "node:test";
import { AREAS } from "../loja/temas-empresas.js";
import { ENFEITES, TRACOS, lerPedidoDeArte } from "../loja/artes-prontas.js";
import { CIDADES, acharCidades } from "../loja/cidades.js";
import { contarNomes, lerLista, nomesCortados, nomesNoResumo, normalizarNomes } from "../loja/nomes.js";
import { lerCidade, promptDaArte } from "../supabase/functions/caneca-loja/artes.js";

const so = (escrito) => lerLista(escrito).map((p) => [p.nome, p.cargo, p.qtd]);

test("lista de nomes: aceita planilha, lista do WhatsApp, vírgulas e nome repetido", () => {
  assert.deepEqual(so("Ana Paula\r\n\r\n  José  da Silva \n"), [["Ana Paula", "", 1], ["José da Silva", "", 1]]);
  assert.deepEqual(so("Ana\tVendas\nBia; Caixa\nCaio, Dono"), [["Ana", "Vendas", 1], ["Bia", "Caixa", 1], ["Caio", "Dono", 1]]);
  assert.deepEqual(so("Ana, Bia, Caio"), [["Ana", "", 1], ["Bia", "", 1], ["Caio", "", 1]]);
  assert.deepEqual(so("1. Ana\n2) Bia\n- Caio\n• Duda\nAna"), [["Ana", "", 2], ["Bia", "", 1], ["Caio", "", 1], ["Duda", "", 1]]);
  assert.deepEqual(so("  \n"), []);
  assert.equal(nomesCortados(`${"a".repeat(31)}\nAna`), 1);
});
test("lista de nomes: o resumo tem todos, em linhas que o servidor aceita", () => {
  const lista = lerLista(Array.from({ length: 99 }, (_, i) => `Pessoa Número ${i}, Cargo da pessoa`).join("\n")), linhas = nomesNoResumo(lista);
  assert.equal(contarNomes(lista), 99);
  assert.ok(linhas.length <= 10 || linhas.every((l) => l.length <= 400), String(linhas.length));
  assert.ok(linhas.length <= 10, `linhas demais: ${linhas.length}`);
  for (const p of lista) assert.ok(linhas.join(" ").includes(p.nome));
});
test("lote que chega ao servidor: medidas, letra e quantidade conferidas", () => {
  const lugar = { x: 140, y: 20, w: 60, h: 30, letra: "elegante", letra2: "moderna", cor: "#112233", cor2: "#333333", frase: "Oi" }, lista = [{ nome: "Ana", cargo: "", qtd: 2 }];
  assert.deepEqual(normalizarNomes({ lugar, lista, base: "x" }), { lugar, lista });
  for (const ruim of [null, {}, { lugar, lista: [] }, { lugar: { ...lugar, letra: "constructor" }, lista }, { lugar: { ...lugar, w: 1e9 }, lista }, { lugar: { ...lugar, cor: "red" }, lista }, { lugar, lista: [{ nome: "Ana", qtd: 100 }] }]) assert.equal(normalizarNomes(ruim), null);
});
test("cidades: acha sem acento, com a sigla, e a capital vem na frente", () => {
  assert.ok(CIDADES.size > 5500);
  assert.equal(acharCidades("cuiab")[0].chave, "mt-cuiaba");
  assert.equal(acharCidades("sao paulo")[0].chave, "sp-sao-paulo");
  assert.equal(acharCidades("Várzea Grande, MT")[0].chave, "mt-varzea-grande");
  assert.equal(acharCidades("bom jesus rn")[0].uf, "RN");
  assert.deepEqual(acharCidades("x"), []);
  for (const c of CIDADES.keys()) assert.match(c, /^[a-z]{2}(-[a-z0-9]+)+$/);
});
test("pedido de arte: só o que existe nas listas; o texto para a IA nunca leva nome de pessoa e pede sem letras", () => {
  const le = (p) => lerPedidoDeArte({ traco: "aquarela", ...p }, CIDADES);
  assert.equal(le({ tipo: "cidade", chave: "mt-cuiaba" }).chave, "mt-cuiaba");
  for (const ruim of [{ tipo: "cidade", chave: "xx-nada" }, { tipo: "area", chave: "__proto__" }, { tipo: "constructor", chave: "x" }, { tipo: "livre", ideia: "a" }, { tipo: "enfeite", chave: "cafe", traco: "toString" }]) assert.equal(le(ruim), null);
  const cidade = { nome: "Cuiabá", uf: "MT", ...lerCidade({ marcos: ["Rio Cuiabá"], clima: "quente" }) };
  for (const traco of Object.keys(TRACOS)) {
    for (const p of [...Object.keys(ENFEITES).map((chave) => ({ tipo: "enfeite", chave })), ...AREAS.map((a) => ({ tipo: "area", chave: a.id })), { tipo: "cidade", chave: "mt-cuiaba" }, { tipo: "livre", ideia: "um caminhão" }]) {
      const texto = promptDaArte(le({ ...p, traco }), p.tipo === "cidade" ? cidade : undefined);
      assert.match(texto, /no (?:\w+,? )*(text|letters)/i, JSON.stringify(p));
      assert.doesNotMatch(texto, /undefined|null|\[object/, JSON.stringify(p));
    }
  }
});
