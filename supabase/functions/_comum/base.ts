// O que as funções da loja (caneca-loja) e do admin (caneca-admin) têm em comum.

export const ORIGENS = new Set([
  "https://canecafacil.com.br",
  "https://www.canecafacil.com.br",
  "https://caneca-facil-loja.juniorsereia.workers.dev",
  "http://localhost:8090",
]);
const BALDE = "caneca-pedidos"; // privado: as fotos só abrem por link que vence

export class Erro extends Error {
  status: number;
  constructor(status: number, mensagem: string) { super(mensagem); this.status = status; }
}

export const env = (nome: string) => Deno.env.get(nome)?.trim() || "";
export const texto = (v: unknown, maximo: number) => (typeof v === "string" ? v.trim().slice(0, maximo) : "");
export const sortear = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
export async function resumo(v: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** Identifica a conexão sem guardar o endereço dela. */
export async function conexao(req: Request) {
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "sem-ip";
  return (await resumo(ip + env("SUPABASE_SERVICE_ROLE_KEY"))).slice(0, 24);
}

async function supabase(caminho: string, metodo: string, corpo?: unknown, cabecalhos: Record<string, string> = {}) {
  const chave = env("SUPABASE_SERVICE_ROLE_KEY");
  const arquivo = corpo instanceof Uint8Array;
  const r = await fetch(env("SUPABASE_URL") + caminho, {
    method: metodo,
    headers: { apikey: chave, Authorization: "Bearer " + chave, "Content-Type": arquivo ? "image/webp" : "application/json", ...cabecalhos },
    body: arquivo ? corpo as BodyInit : corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (!r.ok) {
    console.error("[caneca] supabase", metodo, r.status, caminho.split("?")[0].slice(0, 60));
    throw new Erro(502, "O sistema está fora do ar por um instante. Tente de novo.");
  }
  const conteudo = await r.text();
  return conteudo ? JSON.parse(conteudo) : null;
}

/** Sem corpo, lê; com corpo, grava. Devolve as linhas. */
export const banco = (caminho: string, corpo?: unknown, metodo = corpo === undefined ? "GET" : "POST") =>
  supabase("/rest/v1/" + caminho, metodo, corpo, metodo === "GET" ? {} : { Prefer: "return=representation" });

/** Lê a lista inteira: o banco devolve no máximo mil linhas por vez. O caminho precisa dizer a ordem. */
export async function bancoTudo(caminho: string) {
  const tudo = [];
  for (;;) {
    const parte = await banco(`${caminho}&limit=1000&offset=${tudo.length}`);
    tudo.push(...parte);
    if (parte.length < 1000) return tudo;
  }
}

/** Onde o pedido está guardado. Os do Bendito3D (caneca-ponte) têm número em texto, "B3D-…"; os das canecas, número mesmo. */
export const doBendito = (p: { numero: unknown }) => typeof p.numero === "string";
export const tabelaDo = (p: { numero: unknown }) => (doBendito(p) ? "bendito3d_documentos" : "caneca_facil_pedidos");

/** Conta uma vez em cada chave (passo -1 devolve). Responde a chave que chegou ao limite, ou null. */
export const contar = (limites: Record<string, number>, passo = 1): Promise<string | null> =>
  banco("rpc/caneca_facil_loja_contar", { p_chaves: Object.keys(limites), p_limites: Object.values(limites), p_passo: passo });

/** Arquivo público, das artes que a equipe e a loja mostram. Gravar de novo troca o anterior. */
export const guardarPublico = (caminho: string, bytes: Uint8Array, tipo = "image/webp") => supabase(`/storage/v1/object/caneca-facil/${caminho}`, "POST", bytes,
  { "Content-Type": tipo, "x-upsert": "true", "cache-control": "max-age=31536000" });

/** A chave da OpenAI vem do segredo da função ou do cofre do projeto. */
export async function chaveOpenAI(): Promise<string> {
  const chave = env("OPENAI_API_KEY") || await banco("rpc/get_conversation_worker_provider_secret_v1", {});
  if (typeof chave !== "string" || !chave.trim()) throw new Erro(500, "A criação de artes está fora do ar.");
  return chave.trim();
}

export const apagarPublico = (caminho: string) => supabase("/storage/v1/object/caneca-facil", "DELETE", { prefixes: [caminho] });

export const guardarArte = (caminho: string, bytes: Uint8Array, tipo = "image/webp", trocar = false) =>
  supabase(`/storage/v1/object/${BALDE}/${caminho}`, "POST", bytes, { "Content-Type": tipo, ...(trocar && { "x-upsert": "true" }) });
export const apagarArte = (caminho: string) => supabase(`/storage/v1/object/${BALDE}`, "DELETE", { prefixes: [caminho] });

/** Links que valem uma hora: { caminho: endereço }. */
export async function linksDasArtes(caminhos: string[]): Promise<Record<string, string>> {
  if (!caminhos.length) return {};
  const lista = await supabase(`/storage/v1/object/sign/${BALDE}`, "POST", { expiresIn: 3600, paths: caminhos });
  return Object.fromEntries(lista.filter((l: { signedURL: string | null }) => l.signedURL)
    .map((l: { path: string; signedURL: string }) => [l.path, `${env("SUPABASE_URL")}/storage/v1${l.signedURL}`]));
}

type Tratar = (pedido: Record<string, unknown>, req: Request) => Promise<unknown>;

/** Atende só POST em JSON vindo dos nossos sites: { acao, … }. */
export function atender(acoes: Record<string, Tratar>) {
  Deno.serve(async (req) => {
    const origem = req.headers.get("origin") || "";
    const responder = (status: number, corpo: unknown) => new Response(corpo === null ? "ok" : JSON.stringify(corpo), {
      status,
      headers: {
        "Access-Control-Allow-Origin": ORIGENS.has(origem) ? origem : "https://www.canecafacil.com.br",
        "Access-Control-Allow-Headers": "apikey, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Vary": "Origin",
        "Cache-Control": "no-store",
        "Content-Type": "application/json",
      },
    });
    if (req.method === "OPTIONS") return responder(200, null);
    if (req.method !== "POST") return responder(405, { erro: "Use POST." });
    if (!ORIGENS.has(origem)) return responder(403, { erro: "Origem não permitida." });
    try {
      const pedido = await req.json().catch(() => null) ?? {};
      const acao = Object.hasOwn(acoes, String(pedido.acao)) && acoes[String(pedido.acao)];
      if (!acao) throw new Erro(400, "Ação desconhecida.");
      return responder(200, await acao(pedido, req));
    } catch (erro) {
      if (erro instanceof Erro) return responder(erro.status, { erro: erro.message });
      console.error("[caneca] erro", erro);
      return responder(500, { erro: "Erro inesperado. Tente de novo." });
    }
  });
}
