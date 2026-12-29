import test from "node:test";
import assert from "node:assert/strict";
import { ETAPAS, NA_OFICINA, SITUACOES, aRefazer, diasDoPrazo, diasQueFaltam, paraCliente, prazoEscrito, proxima } from "../loja/pedido.js";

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
