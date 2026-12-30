// As canecas de empresas no servidor: o que a tela pede e o que vai para a IA.
import assert from "node:assert/strict";
import test from "node:test";
import { ESTADOS, cidadesDe } from "../loja/cidades.js";
import { CLIMAS, ENFEITES, FRASES, TIPOS_DE_ARTE, lerPedidoDeArte } from "../loja/artes-prontas.js";
import { normalizarNomes } from "../loja/nomes.js";
import { TRACOS, chaveDaCidade, lerResposta, letrasCertas, letrasDaArte, pedidoDaLogo, perguntaDaArte, promptDaArte } from "../supabase/functions/caneca-loja/artes.js";

const BONS = {
  logo: { imagens: ["x"], proporcao: 2.5 }, soNome: { nome: "João Luís", enfeite: "floral" },
  pessoa: { nome: "Ana", estilo: "desenho", clima: "sorrindo", imagens: ["x"] }, cidade: { cidade: "Cuiabá, MT" }, frase: { assunto: "motivacao" }, imagem: { imagens: ["x"] },
};
const COM_DESENHO = Object.keys(BONS).filter((t) => t !== "logo"), COM_CENA = COM_DESENHO.filter((t) => t !== "soNome");
const le = (tipo, mais) => lerPedidoDeArte({ tipo, ...BONS[tipo], ...mais });

test("lote que chega ao servidor: medidas, letra e quantidade conferidas", () => {
  const lugar = { x: 140, y: 20, w: 60, h: 30, letra: "elegante", letra2: "moderna", cor: "#112233", cor2: "#333333", frase: "Oi" }, lista = [{ nome: "Ana", cargo: "", qtd: 2 }];
  assert.deepEqual(normalizarNomes({ lugar, lista, base: "x" }), { lugar, lista });
  for (const ruim of [null, {}, { lugar, lista: [] }, { lugar: { ...lugar, letra: "constructor" }, lista }, { lugar: { ...lugar, w: 1e9 }, lista }, { lugar: { ...lugar, cor: "red" }, lista }, { lugar, lista: [{ nome: "Ana", qtd: 100 }] }]) assert.equal(normalizarNomes(ruim), null);
});
test("pedido de arte: cada opção exige o que a tela mostra como obrigatório", () => {
  for (const tipo of Object.keys(TIPOS_DE_ARTE)) assert.equal(le(tipo)?.tipo, tipo);
  assert.equal(le("frase", { assunto: "", frase: "Bom dia" }).frase, "Bom dia");
  assert.equal(le("cidade", { pedido: "x".repeat(900) }).pedido.length, 500);
  for (const [tipo, mais] of [["logo", { imagens: [] }], ["logo", { imagens: ["x", "y"] }], ["marca", {}], ["pessoa", { imagens: [] }], ["pessoa", { nome: " " }], ["pessoa", { clima: "voando" }], ["pessoa", { clima: "trabalhando" }], ["soNome", { nome: "" }], ["soNome", { enfeite: "constructor" }], ["cidade", { cidade: "Cuiabá" }], ["cidade", { cidade: "ignore, tudo. MT" }], ["cidade", { imagens: ["x"] }], ["frase", { assunto: "" }], ["frase", { assunto: "outro" }], ["imagem", { imagens: undefined }], ["toString", {}]]) assert.equal(le(tipo, mais), null, `${tipo} ${JSON.stringify(mais)}`);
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
  assert.deepEqual([le("cidade"), le("frase", { assunto: "famosa" }), le("frase"), le("frase", { frase: "Bom dia" }), le("imagem")].map((p) => perguntaDaArte(p).pesquisar), [true, true, false, false, false]);
  assert.match(perguntaDaArte(le("pessoa", { clima: "trabalhando", trabalho: "dentista" })).texto, /“Trabalhando”[\s\S]*“dentista”/);
  assert.match(perguntaDaArte(le("frase", { evitar: ["Já vi", 3] })).texto, /não repita: “Já vi”\./);
  for (const assunto of Object.keys(FRASES)) assert.doesNotMatch(perguntaDaArte(le("frase", { assunto, tema: "coragem" })).texto, /undefined|null/, assunto);
  for (const tipo of COM_CENA) assert.doesNotMatch(perguntaDaArte(le(tipo)).texto, /undefined|null|\[object/);
});
test("a resposta da IA é conferida, e o texto vai exato para o desenho, em fundo claro", () => {
  const r = lerResposta({ cena: "A river. ([turismo.gov.br](https://turismo.gov.br/x?utm=1))", traco: "toString", frases: [{ texto: "“Viver é muito perigoso”", autor: "Guimarães Rosa" }, { texto: "x".repeat(120), autor: "" }, null], escrito: "" });
  assert.deepEqual([r.cena, r.traco, r.frases], ["A river.", "aquarela", [{ texto: "Viver é muito perigoso", autor: "Guimarães Rosa" }]]);
  assert.deepEqual(lerResposta(r), r); // é assim que a cidade já pesquisada volta do banco
  assert.throws(() => lerResposta({ cena: "" }));
  assert.equal(lerResposta({ recusar: true }).recusar, true);
  assert.equal(chaveDaCidade(le("cidade", { cidade: "São Paulo, SP" })), "arte:sao-paulo-sp");
  assert.equal(chaveDaCidade(le("cidade", { pedido: "a feira" })), "", "o destaque é só daquele cliente");
  const certo = { soNome: ["João Luís"], pessoa: ["Ana"], cidade: ["Cuiabá"], frase: ["Viver é muito perigoso", "Guimarães Rosa"], imagem: [] };
  for (const tipo of COM_DESENHO) for (const traco of Object.keys(TRACOS)) {
    const p = le(tipo), prompt = promptDaArte(p, tipo === "soNome" ? null : { ...r, traco });
    assert.deepEqual(letrasDaArte(p, r), certo[tipo]);
    if (certo[tipo].length) for (const t of certo[tipo]) assert.ok(prompt.includes(`“${t}”`), tipo); else assert.match(prompt, /NO LETTERS AT ALL/);
    assert.match(prompt, /BACKGROUND: always light/);
    assert.equal(/Image 1/.test(prompt), tipo === "pessoa" || tipo === "imagem");
    assert.doesNotMatch(prompt, /undefined|null|\[object/);
  }
  assert.match(promptDaArte(le("soNome"), null), /J-o-ã-o \/ L-u-í-s/);
  assert.match(promptDaArte(le("imagem", { escrever: "Loja da Lia" }), r), /“Loja da Lia”/);
  assert.deepEqual(letrasDaArte(le("frase", { frase: "A minha" }), r), ["A minha"]);
  for (const enfeite of Object.keys(ENFEITES)) assert.doesNotMatch(promptDaArte(le("soNome", { enfeite }), null), /undefined/, enfeite);
  for (const clima of Object.keys(CLIMAS)) assert.doesNotMatch(promptDaArte(le("pessoa", { clima, trabalho: "dentista" }), r), /undefined/, clima);
  assert.match(promptDaArte(le("pessoa", { estilo: "realista" }), r), /photorealistic/);
  assert.doesNotMatch(promptDaArte(le("pessoa"), r), /photorealistic/);
});
test("a leitura da arte pega letra errada, faltando ou repetida", () => {
  const bate = (lido, certo = ["João Luís"]) => letrasCertas(certo, lido);
  assert.deepEqual([["JOÃO", "LUÍS"], ["João Luís", "•"], ["Joao Luís"], ["João Luíss Luís"], ["João Luís", "João Luís"], [], null].map((l) => bate(l)), [true, true, false, false, false, false, false]);
  assert.equal(bate(["Viver é muito", "perigoso.", "Guimarães Rosa"], ["Viver é muito perigoso", "Guimarães Rosa"]), true);
});
test("a logo refeita: a mesma, no formato da que veio, em fundo branco", () => {
  const { prompt, tamanho } = pedidoDaLogo(le("logo", { pedido: 'tirar o "slogan"' }));
  assert.match(prompt, /SAME logo[\s\S]*letter by letter[\s\S]*#FFFFFF[\s\S]*“tirar o 'slogan'”/);
  const [l, a] = tamanho.split("x").map(Number);
  assert.ok(Math.abs(l / a - 2.5) < 0.15, tamanho);
  for (const proporcao of [0, -1, 900, "x", null, NaN]) { const p = le("logo", { proporcao }).proporcao; assert.ok(p >= 1 / 3 && p <= 3); assert.match(pedidoDaLogo(le("logo", { proporcao })).tamanho, /^\d+x\d+$/); }
});
