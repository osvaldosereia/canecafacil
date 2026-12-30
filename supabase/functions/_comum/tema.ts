// Entende a arte que o cliente de empresa quer, olhando a imagem dele e pesquisando na internet quando precisa.

import { chaveDaCidade, lerResposta, letrasCertas, perguntaDaArte, PERGUNTA_DAS_LETRAS } from "../caneca-loja/artes.js";
import type { lerPedidoDeArte } from "../../../loja/artes-prontas.js";
import { banco, chaveOpenAI } from "./base.ts";

const MODELO = "gpt-6-luna";
type Pedido = NonNullable<ReturnType<typeof lerPedidoDeArte>>;
type Resposta = ReturnType<typeof lerResposta>;

/** `imagem`: em base64, JPEG ou WebP. Devolve o JSON do `esquema`. */
async function perguntar(texto: string, esquema: unknown, imagem: string | null, pesquisar: boolean, espera: number, detalhe = "low"): Promise<unknown> {
  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST", headers: { Authorization: "Bearer " + await chaveOpenAI(), "Content-Type": "application/json" }, signal: AbortSignal.timeout(espera),
    body: JSON.stringify({
      model: MODELO, store: false, reasoning: { effort: "low" },
      input: [{ role: "user", content: [{ type: "input_text", text: texto }, ...(imagem ? [{ type: "input_image", image_url: `data:image/${imagem.startsWith("UklGR") ? "webp" : "jpeg"};base64,${imagem}`, detail: detalhe }] : [])] }],
      ...(pesquisar && { tools: [{ type: "web_search", search_context_size: "low", user_location: { type: "approximate", country: "BR" } }], max_tool_calls: 3 }),
      text: { format: { type: "json_schema", name: "arte", strict: true, schema: esquema } },
    }),
  });
  const corpo = await r.json();
  if (!r.ok) throw new Error(`${r.status} ${corpo.error?.code} ${corpo.error?.message}`);
  if (pesquisar) console.log(`[caneca] arte entendida com ${(corpo.output ?? []).filter((o: { type?: string }) => o.type === "web_search_call").length} busca(s) na internet`);
  const saida = (corpo.output ?? []).flatMap((o: { content?: Array<{ type: string; text?: string }> }) => o.content ?? []).find((c: { type: string }) => c.type === "output_text")?.text;
  return JSON.parse(saida);
}

/** O que desenhar e o que escrever. `imagem`: a do cliente, em JPEG base64. A cidade pesquisada fica guardada: a próxima pessoa de lá não espera a pesquisa. */
export async function entenderPedido(p: Pedido, imagem: string | null): Promise<Resposta> {
  const chave = chaveDaCidade(p);
  const [guardado] = chave ? await banco(`caneca_facil_cidades?select=dados&chave=eq.${encodeURIComponent(chave)}`) : [];
  if (guardado) return lerResposta(guardado.dados);
  const { texto, esquema, pesquisar } = perguntaDaArte(p);
  let resposta: Resposta;
  try { resposta = lerResposta(await perguntar(texto, esquema, imagem, pesquisar, pesquisar ? 40_000 : 25_000)); }
  catch (erro) { // sem a pesquisa, vale o que a IA já sabe
    console.error("[caneca] pedido de arte", (erro as Error).message);
    return lerResposta(await perguntar(texto, esquema, imagem, false, 20_000));
  }
  if (chave && !resposta.recusar) await banco("caneca_facil_cidades", { chave, dados: resposta }).catch(() => {}); // dois pedidos juntos: vale o primeiro
  return resposta;
}

/** Lê a arte pronta e diz se o texto saiu certo. Se a leitura falhar, vale como certo: o cliente ainda confere na tela. */
export async function textoSaiuCerto(arte: string, certo: string[]): Promise<boolean> {
  if (!certo.length) return true;
  try {
    const { textos } = await perguntar(PERGUNTA_DAS_LETRAS.texto, PERGUNTA_DAS_LETRAS.esquema, arte, false, 15_000, "high") as { textos: string[] };
    return letrasCertas(certo, textos);
  } catch (erro) { console.error("[caneca] leitura da arte", (erro as Error).message); return true; }
}
