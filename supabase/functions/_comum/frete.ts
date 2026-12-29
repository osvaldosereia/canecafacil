// Cotação no Melhor Envio. Só liga com o segredo MELHORENVIO_TOKEN e com o CEP e o e-mail em "Dados da loja".
import { CANECA_EMBALADA, POR_CAIXA, caixas, entregaPropria, lerCotacao } from "../../../loja/frete.js";

type Remetente = { cep: string; email: string };

/** Onde a loja entrega, só a entrega própria. Fora dali, o Melhor Envio. null: frete automático desligado. Lista vazia: nenhuma transportadora atende, ou o serviço falhou. */
export async function cotar(cep: string, quantas: number, valorDaCaneca: number, loja: Remetente) {
  const propria = entregaPropria(cep);
  if (propria) return [propria];
  const token = Deno.env.get("MELHORENVIO_TOKEN");
  if (!token || loja.cep.length !== 8 || !loja.email) return null;
  const base = Deno.env.get("MELHORENVIO_URL") || "https://melhorenvio.com.br"; // para testar: https://sandbox.melhorenvio.com.br
  try {
    const r = await fetch(`${base}/api/v2/me/shipment/calculate`, {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token.trim()}`, "User-Agent": `Caneca Facil (${loja.email})` },
      body: JSON.stringify({ from: { postal_code: loja.cep }, to: { postal_code: cep }, ...(quantas < POR_CAIXA
        ? { products: [{ id: "caneca", ...CANECA_EMBALADA, insurance_value: valorDaCaneca / 100, quantity: quantas }] }
        : { volumes: caixas(quantas).map(({ canecas, ...c }) => ({ ...c, insurance: canecas * valorDaCaneca / 100 })) }) }),
    });
    if (!r.ok) throw new Error(`resposta ${r.status}`);
    return lerCotacao(await r.json());
  } catch (erro) {
    console.error("[frete]", (erro as Error).message);
    return [];
  }
}
