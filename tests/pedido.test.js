import test from "node:test";
import assert from "node:assert/strict";
import { ETAPAS, NA_OFICINA, SITUACOES, aRefazer, diasDoPrazo, diasQueFaltam, paraCliente, pedacosDoPeriodo, prazoEscrito, proxima, relatorioDeVendas } from "../loja/pedido.js";

test("as etapas seguem em ordem e o cliente não vê a etapa só da equipe", () => {
  const caminho = ["novo"];
  while (proxima(caminho.at(-1))) caminho.push(proxima(caminho.at(-1)));
  assert.deepEqual(caminho, ETAPAS);
  assert.equal(paraCliente("embalado"), "produzido");
  assert.equal(paraCliente("enviado"), "enviado");
  assert.ok([...ETAPAS, ...NA_OFICINA].every((s) => SITUACOES[s]));
});

test("prazo em dias úteis: pula fim de semana e feriado, e conta o atraso", () => {
  assert.deepEqual(["até 5 dias úteis", "3 a 5 dias", "", undefined].map(diasDoPrazo), [5, 5, null, null]);
  const pago = (em, situacao = "pago") => ({ situacao, criado_em: em, historico: [{ situacao: "pago", em }] });
  const p = pago("2026-12-28T15:00:00"); // segunda; o dia 1/1 é feriado: vence na terça, 5/1
  const em = (d) => diasQueFaltam(p, 5, new Date(d));
  assert.equal(em("2026-12-28T16:00:00"), 5);
  assert.equal(em("2027-01-02T09:00:00"), 2);
  assert.equal(em("2027-01-05T23:00:00"), 0);
  assert.equal(em("2027-01-07T09:00:00"), -2);
  const sexta = pago("2027-01-08T10:00:00");
  assert.equal(diasQueFaltam(sexta, 0, new Date("2027-01-09T10:00:00")), -1); // venceu e hoje é sábado
  assert.equal(diasQueFaltam(pago("2026-12-28T15:00:00", "enviado"), 5), null);
  assert.equal(diasQueFaltam(p, null), null);
  assert.deepEqual([-2, -1, 0, 1, 4].map(prazoEscrito), ["Atrasado 2 dias úteis", "Atrasado 1 dia útil", "Vence hoje", "Falta 1 dia útil", "Faltam 4 dias úteis"]);
});

test("a refazer: só as que ainda não ficaram prontas, com a posição certa", () => {
  assert.deepEqual(aRefazer({ refazer: [{ item: 0, feita_em: "x" }, { item: 1 }] }), [{ item: 1, i: 1 }]);
  assert.deepEqual(aRefazer({}), []);
});

test("relatório: só vendas pagas e de verdade, no período, juntadas do que mais saiu para o que menos saiu", () => {
  const venda = (criado_em, itens, mais = {}) => ({ situacao: "pago", criado_em, itens, total: itens.reduce((s, i) => s + i.qtd * i.preco, 0), frete: 700, endereco: { uf: "MT" }, ...mais });
  const a = { modelo: "aaa", titulo: "Mãe", qtd: 1, preco: 2990, resumo: ["Nome: Ana"] }, b = { modelo: "bbb", titulo: "Pai", qtd: 3, preco: 1990, resumo: [] };
  const pedidos = [venda("2026-12-28T10:00:00", [a, b]), venda("2026-12-20T10:00:00", [a], { endereco: { uf: "SP" }, extras: { desconto: 299 } }), venda("2026-12-28T10:00:00", [a], { teste: true }), venda("2026-12-28T10:00:00", [a], { situacao: "novo" }), venda("2026-11-01T10:00:00", [a])];
  const r = relatorioDeVendas(pedidos, new Date("2026-12-01T00:00:00"), new Date("2026-12-30T00:00:00"), (m) => ({ aaa: "Família" })[m]);
  assert.deepEqual([r.vendas.length, r.canecas, r.total, r.frete, r.desconto], [2, 5, 2990 + 5970 + 700 + 2990 + 700, 1400, 299]);
  assert.deepEqual(r.caneca, [{ chave: "bbb", nome: "Pai", qtd: 3, valor: 5970 }, { chave: "aaa", nome: "Mãe", qtd: 2, valor: 5980 }]);
  assert.deepEqual(r.categoria.map((g) => g.nome), ["Sem categoria", "Família"]);
  assert.deepEqual(r.personalizacao.map((g) => [g.nome, g.qtd]), [["Como na foto", 3], ["Personalizada", 2]]);
  assert.deepEqual(r.estado.map((g) => [g.nome, g.qtd]), [["MT", 4], ["SP", 1]]);
  const agora = new Date("2026-12-29T12:00:00");
  for (const [dias, quantos] of [[7, 7], [30, 30], [90, 13], [365, 12], [0, 6]]) {
    const lista = pedacosDoPeriodo(dias, r.vendas, agora);
    assert.equal(lista.length, quantos);
    assert.equal(lista.reduce((s, f) => s + f.pedidos, 0), dias === 7 ? 1 : 2);
    assert.ok(lista.every((f, i) => !i || +f.ini === +lista[i - 1].fim), "um pedaço começa onde o outro termina");
  }
});
