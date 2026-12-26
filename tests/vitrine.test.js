// Preços e filtros da loja.
import test from "node:test";
import assert from "node:assert/strict";
import { emPlanilha, juntarClientes, lojaCompleta, normalizarLoja, somarVendas } from "../loja/pedido.js";
import { comPrecos, doFiltro, filtrarVitrine, filtrosComCaneca, lerPreco, maisVendidas, marcar, normalizarVitrine, precoDe } from "../site/lib/vitrine.js";

const nome = { tipo: "nome" };
const padrao = normalizarVitrine();
const m = (id, categoria, personalizar = [], tags = []) => ({ id, categoria, personalizar, tags });
const modelos = [m("a", "Pet", [nome, { tipo: "personagem", resposta: "ambos" }]), m("b", "Pet"), m("c", "Amor", [nome, nome], ["presente religioso"]), m("d", "Amor", [], ["presenteado"])]
  .map((x) => ({ ...x, preco: precoDe(x, padrao) }));
const ids = (l) => l.map((x) => x.id);
const f = (regra, valor) => ({ id: regra, regra, valor });

test("preço pelo número de tipos de personalização, e promoção nunca encarece", () => {
  assert.deepEqual(modelos.map((x) => x.preco), [2990, 1990, 2490, 1990]); // dois nomes são um tipo só
  assert.equal(precoDe(m("x", "", [nome, { tipo: "frase" }, { tipo: "data" }]), padrao), 2990);
  assert.equal(precoDe({ ...m("x", "", [nome]), preco_proprio: 3990 }, padrao), 3990);
  const promo = normalizarVitrine({ precos: { sem: 1500 }, promocao: { categorias: ["Pet"], canecas: ["c"] } });
  assert.deepEqual(modelos.map((x) => precoDe(x, promo)), [1990, 1500, 1990, 1500]);
});

test("cada regra acha as canecas certas e os filtros somam", () => {
  assert.deepEqual(ids(doFiltro(modelos, f("personalizavel"))), ["a", "c"]);
  assert.deepEqual(ids(doFiltro(modelos, f("pronta"))), ["b", "d"]);
  assert.deepEqual(ids(doFiltro(modelos, f("foto"))), ["a"]);
  assert.deepEqual(ids(doFiltro(modelos, f("nome"))), ["a", "c"]);
  assert.deepEqual(ids(doFiltro(modelos, f("preco", 1990))), ["b", "d"]);
  assert.deepEqual(ids(doFiltro(modelos, f("preco_ate", 2490))), ["b", "c", "d"]);
  assert.deepEqual(ids(doFiltro(modelos, f("novas", 2))), ["a", "b"]);
  assert.deepEqual(ids(doFiltro(modelos, f("tag", "presente"))), ["c"]);
  assert.deepEqual(ids(doFiltro(modelos, f("vendidas", 2), ["c", "saiu", "a", "b"])), ["c", "a"]);
  assert.deepEqual(ids(doFiltro(modelos, f("escolhidas", ["d", "a"]))), ["d", "a"]);
  assert.deepEqual(ids(filtrarVitrine(modelos, [f("personalizavel"), f("vendidas", 9)], ["c", "b", "a"])), ["c", "a"]);
  assert.deepEqual(ids(filtrarVitrine(modelos, [])), ["a", "b", "c", "d"]);
});

test("filtro vazio ou escondido não aparece, e um preço toma o lugar do outro", () => {
  const visiveis = filtrosComCaneca(modelos, padrao.filtros, []).map((x) => x.id);
  assert.ok(!visiveis.includes("vendidas") && !visiveis.includes("destaques") && visiveis.includes("personalizaveis"));
  assert.deepEqual(filtrosComCaneca(modelos, [{ ...f("nome"), ativo: false }], []), []);
  const [caro, barato, novas] = [{ id: "1", regra: "preco" }, { id: "2", regra: "preco_ate" }, { id: "3", regra: "novas" }];
  assert.deepEqual(marcar([caro, novas], barato).map((x) => x.id), ["3", "2"]);
  assert.deepEqual(marcar([caro, novas], caro).map((x) => x.id), ["3"]);
});

test("mudar um preço leva junto o filtro dele", () => {
  const nova = comPrecos(padrao, { ...padrao.precos, sem: 2190 });
  assert.deepEqual(nova.filtros.filter((x) => x.regra === "preco").map((x) => [x.nome, x.valor]), [["R$ 21,90", 2190], ["R$ 24,90", 2490], ["R$ 29,90", 2990]]);
});

test("o que vem estragado é consertado ou sai", () => {
  const v = normalizarVitrine({ precos: { sem: -5, um: 2600.5, dois: 3500 }, filtros: [
    { id: "1", nome: " Ok ", regra: "novas", valor: 9999 }, { id: "1", nome: "Repetido", regra: "foto" }, { id: "2", nome: "", regra: "foto" }, { id: "3", nome: "X", regra: "constructor" }, { id: "4", nome: "Sem preço", regra: "preco" }, null] });
  assert.deepEqual(v.precos, { sem: 1990, um: 2490, dois: 3500, promocao: 1990 });
  assert.deepEqual(v.filtros, [{ id: "1", nome: "Ok", regra: "novas", valor: 200, ativo: true }]);
  assert.deepEqual(normalizarVitrine({ filtros: [] }).filtros, []); // apagar todos é uma escolha
  assert.deepEqual(["24,90", "R$ 24.9", "24", "0", "abc", "1.000,00", ""].map(lerPreco), [2490, 2490, 2400, null, null, null, null]);
  assert.deepEqual(maisVendidas([{ itens: [{ modelo: "a", qtd: 1 }, { modelo: "b", qtd: 3 }] }, { situacao: "cancelado", itens: [{ modelo: "a", qtd: 9 }] }]), ["b", "a"]);
});

test("gestão: clientes por CPF, vendas sem os testes e planilha sem fórmula", () => {
  const p = (numero, cpf, mais) => ({ numero, cliente: { cpf, nome: `N${numero}` }, endereco: {}, itens: [{ qtd: 2 }], total: 4000, frete: 1000, situacao: "pago", criado_em: "2026-12-20T12:00:00Z", ...mais });
  const pedidos = [p(4, "1"), p(3, "2", { teste: true }), p(2, "1", { situacao: "cancelado" }), p(1, "1", { criado_em: "2026-01-01T12:00:00Z" })];
  assert.deepEqual(juntarClientes(pedidos).map((c) => [c.nome, c.pedidos.length, c.gasto]), [["N4", 3, 10000], ["N3", 1, 0]]);
  assert.deepEqual(somarVendas(pedidos, new Date("2026-12-01")), { pedidos: 1, canecas: 2, total: 5000 });
  assert.equal(emPlanilha([["=1+1", 'a"b', 3]]), '\ufeff"\'=1+1";"a""b";"3"');
  assert.ok(!lojaCompleta(normalizarLoja(null)) && lojaCompleta(normalizarLoja({ nome: "L", cep: "01310100", rua: "R", numero: "1", cidade: "C", uf: "SP" })));
});
