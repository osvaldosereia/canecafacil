import test from "node:test";
import assert from "node:assert/strict";
import { calcular, normalizarVendas, proximaOferta } from "../loja/ofertas.js";
import { COMEMORATIVAS, comprouNaData, dataValida, quandoCai } from "../loja/datas.js";
import { PAGINAS, lerPagina, textoDaPagina } from "../loja/paginas.js";

const item = (modelo, qtd, preco) => ({ modelo, qtd, preco });
const vendas = (v) => normalizarVendas(v);

test("sem nada ligado, a conta é a de sempre; frete grátis usa o valor com desconto", () => {
  const c = calcular([item("a", 10, 2990)], { vendas: vendas(null) });
  assert.deepEqual([c.total, c.desconto, c.falta, c.embalagem], [29900, 0, 0, 0]);
  assert.equal(calcular([item("a", 10, 2990)], { vendas: vendas({ faixas: [{ quantas: 10, desconto: 10 }] }) }).falta, 2990);
});

test("vale o maior desconto, sem somar", () => {
  const v = vendas({ faixas: [{ quantas: 3, desconto: 10 }, { quantas: 6, desconto: 20 }], leve: { leve: 3, pague: 2 } });
  const tres = calcular([item("a", 2, 2990), item("b", 1, 1990)], { vendas: v });
  assert.deepEqual([tres.motivo, tres.desconto], ["Leve 3, pague 2", 1990]); // sai de graça a mais barata
  const cupom = { codigo: "X", tipo: "valor", valor: 3000, minimo: 0 };
  assert.equal(calcular([item("a", 3, 2990)], { vendas: v, cupom }).motivo, "Cupom X");
  assert.match(calcular([item("a", 3, 2990)], { vendas: v, cupom: { ...cupom, valor: 100 } }).avisoDoCupom, /não se somam/);
  assert.equal(calcular([item("a", 1, 1990)], { vendas: v, cupom }).total, 0, "nunca fica negativo");
});

test("cupom de frete soma com o desconto e respeita o mínimo", () => {
  const cupom = { codigo: "F", tipo: "frete", valor: 0, minimo: 5000 };
  const c = calcular([item("a", 2, 2990)], { vendas: vendas({ faixas: [{ quantas: 2, desconto: 10 }] }), cupom });
  assert.deepEqual([c.falta, c.desconto], [0, 598]);
  const pouco = calcular([item("a", 1, 2990)], { vendas: vendas(null), cupom });
  assert.ok(pouco.falta > 0 && /a partir de/.test(pouco.avisoDoCupom));
});

test("kit: só com todas as canecas, e cada caneca entra em um kit só", () => {
  const v = vendas({ kits: [{ id: "1", nome: "Casal", desconto: 10, canecas: ["a", "b"] }, { id: "2", nome: "Outro", desconto: 10, canecas: ["b", "c"] }] });
  assert.equal(calcular([item("a", 3, 2000)], { vendas: v }).desconto, 0);
  assert.equal(calcular([item("a", 2, 2000), item("b", 1, 3000), item("c", 1, 1000)], { vendas: v }).desconto, 500);
});

test("ajustes estragados não ligam oferta nenhuma", () => {
  const v = vendas({ faixas: [{ quantas: 0, desconto: 10 }, { quantas: 3, desconto: 99 }], leve: { leve: 2, pague: 2 }, kits: [{ id: "1", nome: "x", desconto: 5, canecas: ["a"] }], presente: "9", empresas: 1, paginas: 3 });
  assert.deepEqual([v.faixas, v.leve, v.kits, v.presente, v.empresas, v.paginas.trocas], [[], null, [], null, null, ""]);
  assert.equal(vendas({ leve: { leve: 20, pague: 1 } }).leve, null, "acima do desconto máximo");
  assert.match(proximaOferta(2, vendas({ leve: { leve: 3, pague: 2 } })), /mais 1 caneca/);
  assert.equal(proximaOferta(9, vendas({ faixas: [{ quantas: 5, desconto: 10 }] })), "");
});

test("datas: móveis, virada do ano e quem comprou na época", () => {
  const maes = COMEMORATIVAS.find((d) => d.nome === "Dia das Mães");
  assert.equal(quandoCai(maes, new Date(2027, 0, 5)).em.toDateString(), new Date(2027, 4, 9).toDateString());
  assert.equal(quandoCai({ dia: 25, mes: 12 }, new Date(2026, 11, 26)).em.getFullYear(), 2027);
  assert.equal(quandoCai({ dia: 26, mes: 12 }, new Date(2026, 11, 26, 23)).dias, 0);
  assert.ok(dataValida(29, 2) && !dataValida(31, 4) && !dataValida(1, 13) && !dataValida(1.5, 1));
  const cliente = (criado_em, situacao = "pago") => ({ pedidos: [{ criado_em, situacao }] });
  const lista = [cliente("2026-04-20T12:00:00Z"), cliente("2026-01-10T12:00:00Z"), cliente("2026-04-20T12:00:00Z", "cancelado")];
  assert.deepEqual(comprouNaData(lista, maes, new Date(2027, 3, 1)), [lista[0]]);
});

test("páginas: o texto da equipe toma o lugar do nosso", () => {
  for (const n of Object.keys(PAGINAS)) assert.ok(lerPagina(textoDaPagina(n)).length > 4);
  assert.deepEqual(lerPagina(textoDaPagina("trocas", vendas({ paginas: { trocas: "## Oi\n\ntexto" } }))), [["h2", "Oi"], ["p", "texto"]]);
  assert.match(textoDaPagina("entrega", vendas({ prazo: "5 dias úteis" })), /5 dias úteis/);
});
