// Preços e filtros da loja, lidos do banco.
import { maisVendidas, normalizarVitrine } from "../../../site/lib/vitrine.js";
import { banco, bancoTudo } from "./base.ts";

export async function lerVitrine() {
  const [linha] = await banco("caneca_facil_vitrine?select=dados&id=eq.1");
  return normalizarVitrine(linha?.dados);
}

/** Só pedidos de verdade contam. */
export const lerVendidas = async (): Promise<string[]> =>
  maisVendidas(await bancoTudo("caneca_facil_pedidos?select=itens,situacao&teste=eq.false&order=criado_em,id"));
