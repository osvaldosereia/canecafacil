// Entende a arte que o cliente de empresa imaginou, pesquisando na internet quando precisa. Usado pela loja (o cliente escreve) e pelo robô (a cidade dos modelos).

import { chaveDoTema, lerTema, perguntaDoTema } from "../caneca-loja/artes.js";
import { banco, chaveOpenAI } from "./base.ts";

const MODELO = "gpt-6-luna";
type Tema = ReturnType<typeof lerTema>;

async function perguntar(texto: string, esquema: unknown, pesquisar: boolean, espera: number) {
  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST", headers: { Authorization: "Bearer " + await chaveOpenAI(), "Content-Type": "application/json" }, signal: AbortSignal.timeout(espera),
    body: JSON.stringify({
      model: MODELO, store: false, reasoning: { effort: "low" }, input: texto,
      ...(pesquisar && { tools: [{ type: "web_search", search_context_size: "low", user_location: { type: "approximate", country: "BR" } }], max_tool_calls: 3 }),
      text: { format: { type: "json_schema", name: "tema", strict: true, schema: esquema } },
    }),
  });
  const corpo = await r.json();
  if (!r.ok) throw new Error(`${r.status} ${corpo.error?.code} ${corpo.error?.message}`);
  const buscas = (corpo.output ?? []).filter((o: { type?: string }) => o.type === "web_search_call").length;
  console.log(`[caneca] tema entendido com ${buscas} busca(s) na internet`);
  const saida = (corpo.output ?? []).flatMap((o: { content?: Array<{ type: string; text?: string }> }) => o.content ?? []).find((c: { type: string }) => c.type === "output_text")?.text;
  return lerTema(JSON.parse(saida));
}

/** O que desenhar e o que escrever. Lugar pesquisado fica guardado: a próxima pessoa da mesma cidade não espera a pesquisa. */
export async function entenderTema(p: { ideia: string; area: string; nomes: boolean }): Promise<Tema> {
  const chave = chaveDoTema(p.ideia);
  const [guardado] = chave ? await banco(`caneca_facil_cidades?select=dados&chave=eq.${encodeURIComponent(chave)}`) : [];
  if (guardado) return lerTema(guardado.dados);
  const { texto, esquema } = perguntaDoTema(p);
  let tema: Tema;
  try { tema = await perguntar(texto, esquema, true, 40_000); }
  catch (erro) { // sem a pesquisa, vale o que a IA já sabe
    console.error("[caneca] pesquisa do tema", (erro as Error).message);
    return await perguntar(texto, esquema, false, 20_000);
  }
  if (chave && tema.lugar) await banco("caneca_facil_cidades", { chave, dados: tema }).catch(() => {}); // dois pedidos juntos: vale o primeiro
  return tema;
}
