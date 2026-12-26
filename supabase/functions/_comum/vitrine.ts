// Preços e filtros da loja, lidos do banco.
import { contarVendas, normalizarVitrine } from "../../../site/lib/vitrine.js";
import { banco, bancoTudo } from "./base.ts";

export async function lerVitrine() {
  const [linha] = await banco("caneca_facil_vitrine?select=dados&id=eq.1");
  return normalizarVitrine(linha?.dados);
}

/** Só pedidos de verdade contam. */
export const lerVendas = async (): Promise<[string, number][]> =>
  contarVendas(await bancoTudo("caneca_facil_pedidos?select=itens,situacao&teste=eq.false&order=criado_em,id"));
export const lerVendidas = async () => (await lerVendas()).map(([id]) => id);
