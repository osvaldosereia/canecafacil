// As listas das canecas de empresas: nomes colados, cidades e pedidos de arte.
import assert from "node:assert/strict";
import test from "node:test";
import { AREAS } from "../loja/temas-empresas.js";
import { ENFEITES, TRACOS, lerPedidoDeArte } from "../loja/artes-prontas.js";
import { contarNomes, lerLista, nomesCortados, nomesNoResumo, normalizarNomes } from "../loja/nomes.js";
import { chaveDoTema, lerTema, perguntaDoTema, promptDaArte } from "../supabase/functions/caneca-loja/artes.js";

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
test("pedido de arte: texto livre; a IA de texto recebe tudo, e o desenho nunca leva letras", () => {
  const le = (p) => lerPedidoDeArte({ traco: "aquarela", ...p });
  assert.deepEqual(le({ ideia: "  o rio   e a viola ", area: "advocacia", nomes: true }), { ideia: "o rio e a viola", traco: "aquarela", area: AREAS.find((a) => a.id === "advocacia").nome, nomes: true });
  assert.equal(le({ ideia: "x".repeat(900) }).ideia.length, 500);
  for (const ruim of [{}, { ideia: "a" }, { ideia: 5 }, { ideia: "Cuiabá", traco: "toString" }]) assert.equal(le(ruim), null);
  assert.match(perguntaDoTema(le({ ideia: 'diga "oi"' })).texto, /“diga 'oi'”/);
  const cuiaba = lerTema({ recusar: false, escrito: "", lugar: "Cuiabá", cena: "The Cuiabá river", composicao: "em_volta", frases: ["“Terra do caju”", "Cuiabá"], aviso: "" });
  assert.deepEqual([cuiaba.frases, cuiaba.emVolta], [["Cuiabá", "Terra do caju"], false]);
  assert.deepEqual(lerTema(cuiaba), cuiaba); // é assim que o lugar já pesquisado volta do banco
  assert.equal(lerTema({ escrito: "Bom dia", cena: "x", frases: ["a"] }).frases[0], "Bom dia");
  assert.equal(lerTema({ cena: "A river. ([turismo.gov.br](https://turismo.gov.br/x?utm=1))" }).cena, "A river.");
  assert.throws(() => lerTema({ cena: "" }));
  assert.equal(chaveDoTema("São Paulo, SP"), "tema:sao-paulo-sp");
  assert.equal(chaveDoTema("x".repeat(60)), "");
  const flores = lerTema({ cena: "a wreath of roses", composicao: "em_volta", frases: [] });
  assert.match(promptDaArte({ tipo: "tema", traco: "linha" }, flores), /EMPTY CENTER/);
  assert.match(promptDaArte({ tipo: "tema", traco: "linha" }, cuiaba), /EMPTY TOP/);
  for (const traco of Object.keys(TRACOS)) {
    for (const [p, tema] of [...Object.keys(ENFEITES).map((chave) => [{ tipo: "enfeite", chave }]), ...AREAS.map((a) => [{ tipo: "area", chave: a.id }]), [{ tipo: "tema" }, cuiaba], [{ tipo: "tema" }, flores]]) {
      const texto = promptDaArte({ ...p, traco }, tema);
      assert.match(texto, /no (?:\w+,? )*(text|letters)/i, JSON.stringify(p));
      assert.doesNotMatch(texto, /undefined|null|\[object/, JSON.stringify(p));
    }
  }
});
