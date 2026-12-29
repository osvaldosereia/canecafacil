// Preços e filtros da loja, lidos do banco.
import { normalizarVendas } from "../../../loja/ofertas.js";
import { normalizarLoja } from "../../../loja/pedido.js";
import { normalizarPropaganda } from "../../../loja/propaganda.js";
import { contarVendas, normalizarVitrine } from "../../../site/lib/vitrine.js";
import { banco, bancoTudo } from "./base.ts";

export async function lerVitrine() {
  const [linha] = await banco("caneca_facil_vitrine?select=dados&id=eq.1");
  return normalizarVitrine(linha?.dados);
}

/** Tudo o que o dono ajusta: preços e filtros, ofertas e dados da loja. */
export async function lerAjustes() {
  const [linha] = await banco("caneca_facil_vitrine?select=dados,vendas,loja,propaganda&id=eq.1");
  return { vitrine: normalizarVitrine(linha?.dados), vendas: normalizarVendas(linha?.vendas), loja: normalizarLoja(linha?.loja), propaganda: normalizarPropaganda(linha?.propaganda) };
}

/** Só pedidos de verdade contam. */
export const lerVendas = async (): Promise<[string, number][]> =>
  contarVendas(await bancoTudo("caneca_facil_pedidos?select=itens,situacao&teste=eq.false&order=criado_em,id"));
export const lerVendidas = async () => (await lerVendas()).map(([id]) => id);
