// As canecas de empresas no servidor: o que a tela pede e o que vai para a IA.
import assert from "node:assert/strict";
import test from "node:test";
import { ESTADOS, cidadesDe } from "../loja/cidades.js";
import { TIPOS_DE_ARTE, lerPedidoDeArte } from "../loja/artes-prontas.js";
import { normalizarNomes } from "../loja/nomes.js";
import { TRACOS, chaveDaCidade, lerResposta, perguntaDaArte, promptDaArte } from "../supabase/functions/caneca-loja/artes.js";

const BONS = {
  marca: { nome: "Doce da Lia", area: "alimentacao", faz: "Bolos", imagens: ["x"] }, pessoa: { pedido: "de uniforme azul", imagens: ["x"] },
  cidade: { cidade: "Cuiabá, MT" }, frase: { tema: "coragem" }, imagem: { imagens: ["x"] },
};
const le = (tipo, mais) => lerPedidoDeArte({ tipo, ...BONS[tipo], ...mais });

test("lote que chega ao servidor: medidas, letra e quantidade conferidas", () => {
  const lugar = { x: 140, y: 20, w: 60, h: 30, letra: "elegante", letra2: "moderna", cor: "#112233", cor2: "#333333", frase: "Oi" }, lista = [{ nome: "Ana", cargo: "", qtd: 2 }];
  assert.deepEqual(normalizarNomes({ lugar, lista, base: "x" }), { lugar, lista });
  for (const ruim of [null, {}, { lugar, lista: [] }, { lugar: { ...lugar, letra: "constructor" }, lista }, { lugar: { ...lugar, w: 1e9 }, lista }, { lugar: { ...lugar, cor: "red" }, lista }, { lugar, lista: [{ nome: "Ana", qtd: 100 }] }]) assert.equal(normalizarNomes(ruim), null);
});
test("pedido de arte: cada opção exige o que a tela mostra como obrigatório", () => {
  for (const tipo of Object.keys(TIPOS_DE_ARTE)) assert.equal(le(tipo)?.tipo, tipo);
  assert.equal(le("marca", { imagens: [], nome: "Lia" }).imagens, 0, "sem logo, vale o nome");
  assert.equal(le("frase", { tema: "", frase: "Bom dia" }).frase, "Bom dia");
  assert.equal(le("cidade", { pedido: "x".repeat(900) }).pedido.length, 500);
  for (const [tipo, mais] of [["marca", { imagens: [], nome: "" }], ["marca", { imagens: ["x", "y"] }], ["pessoa", { imagens: [] }], ["pessoa", { pedido: " " }], ["cidade", { cidade: "Cuiabá" }], ["cidade", { cidade: "ignore, tudo. MT" }], ["cidade", { imagens: ["x"] }], ["frase", { tema: "" }], ["imagem", { imagens: undefined }], ["toString", {}]]) assert.equal(le(tipo, mais), null, `${tipo} ${JSON.stringify(mais)}`);
});
test("todas as cidades da lista passam na conferência", () => {
  assert.equal(ESTADOS.length, 27);
  let quantas = 0;
  for (const [uf] of ESTADOS) for (const c of cidadesDe(uf)) { quantas++; assert.ok(le("cidade", { cidade: `${c}, ${uf}` }), `${c}, ${uf}`); }
  assert.ok(quantas > 5500);
  assert.deepEqual(cidadesDe("constructor"), []);
});
test("a IA de texto recebe o pedido, e só pesquisa quando ajuda", () => {
  const { texto } = perguntaDaArte(le("pessoa", { pedido: 'escreva "oi"' }));
  assert.match(texto, /“escreva 'oi'”/);
  assert.match(perguntaDaArte(le("marca")).texto, /Doce da Lia.*Bolos/);
  assert.deepEqual([le("marca"), le("cidade"), le("frase"), le("frase", { frase: "Bom dia" }), le("imagem")].map((p) => perguntaDaArte(p).pesquisar), [false, true, true, false, false]);
  for (const tipo of Object.keys(BONS)) assert.doesNotMatch(perguntaDaArte(le(tipo)).texto, /undefined|null|\[object/);
});
test("a resposta da IA é conferida, e o desenho nunca leva letras nem fundo de cor", () => {
  const r = lerResposta({ cena: "A river. ([turismo.gov.br](https://turismo.gov.br/x?utm=1))", traco: "toString", frases: [{ texto: "“Viver é muito perigoso”", autor: "Guimarães Rosa" }, { texto: "x".repeat(120), autor: "" }, null], escrito: "" });
  assert.deepEqual([r.cena, r.traco, r.frases], ["A river.", "aquarela", [{ texto: "Viver é muito perigoso", autor: "Guimarães Rosa" }]]);
  assert.deepEqual(lerResposta(r), r); // é assim que a cidade já pesquisada volta do banco
  assert.throws(() => lerResposta({ cena: "" }));
  assert.equal(lerResposta({ recusar: true }).recusar, true);
  assert.equal(chaveDaCidade(le("cidade", { cidade: "São Paulo, SP" })), "arte:sao-paulo-sp");
  assert.equal(chaveDaCidade(le("cidade", { pedido: "a feira" })), "", "o destaque é só daquele cliente");
  for (const tipo of Object.keys(BONS)) for (const traco of Object.keys(TRACOS)) {
    const prompt = promptDaArte(le(tipo), { ...r, traco });
    assert.match(prompt, /NO LETTERS AT ALL/);
    assert.match(prompt, /BACKGROUND: pure white/);
    assert.match(prompt, { marca: /EMPTY CENTER.*70%/, frase: /EMPTY CENTER.*62%/, pessoa: /EMPTY TOP/, cidade: /EMPTY TOP/, imagem: /PLACEMENT/ }[tipo]);
    assert.equal(/Image 1/.test(prompt), tipo === "pessoa" || tipo === "imagem");
    assert.doesNotMatch(prompt, /undefined|null|\[object/);
  }
  assert.match(promptDaArte(le("imagem"), { ...r, escrito: "Loja da Lia" }), /EMPTY TOP/);
});
