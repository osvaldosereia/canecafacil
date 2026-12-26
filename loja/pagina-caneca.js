// Página própria de uma caneca: confere o preço de hoje e já deixa a loja pronta no aparelho.
import { $, lembrar, pedir } from "./base.js";
import { emReais } from "./carrinho.js";
import { contarVisita } from "./medir.js";

const { id } = $("[data-caneca]").dataset;
contarVisita(id);
pedir({ acao: "modelos" }).then((r) => {
  lembrar("caneca-loja", JSON.stringify(r));
  const m = r.modelos.find((x) => x.id === id);
  if (m) { $("#preco").textContent = emReais(m.preco); return; }
  $("#preco").textContent = "Esta caneca saiu da loja";
  $("#comprar").textContent = "Ver outras canecas";
  $("#comprar").href = "/#modelos";
}).catch(() => {}); // fica o preço da última atualização da página
