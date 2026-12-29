import test from "node:test";
import assert from "node:assert/strict";
import { comFreteGratis, lerCotacao } from "../loja/frete.js";

test("frete: só entram serviços com preço, do mais barato para o mais caro, em centavos", () => {
  const opcoes = lerCotacao([
    { id: 2, name: "SEDEX", company: { name: "Correios" }, price: "30.00", custom_price: "28.51", custom_delivery_time: 3 },
    { id: 3, name: ".Package", company: { name: "Jadlog" }, error: "Não atende este trecho." },
    { id: 12, name: "éFácil", company: { name: "LATAM Cargo" }, price: "9.90" },
    { id: 1, name: "PAC", company: { name: "Correios" }, price: "19.90", delivery_time: 8 },
  ]);
  assert.deepEqual(opcoes, [{ id: 1, nome: "Correios PAC", preco: 1990, prazo: 8 }, { id: 2, nome: "Correios SEDEX", preco: 2851, prazo: 3 }]);
  assert.deepEqual(lerCotacao({ message: "Unauthenticated." }), []);
});

test("frete grátis zera só a opção mais barata", () => {
  const opcoes = [{ id: 1, preco: 1990 }, { id: 2, preco: 2851 }];
  assert.deepEqual(comFreteGratis(opcoes, true).map((o) => o.valor), [0, 2851]);
  assert.deepEqual(comFreteGratis(opcoes, false).map((o) => o.valor), [1990, 2851]);
});
