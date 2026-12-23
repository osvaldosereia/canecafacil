// Caneca Fácil — gerador de artes e mockups.
// Só o dono do repositório osvaldosereia/canecafacil usa: cada chamada leva um
// token do GitHub, conferido em api.github.com. O resto (comandos, acervo,
// impressão) fica no site e no próprio repositório.

const IMAGE_MODEL = "gpt-image-2.5-flare";
const IMAGE_QUALITY = "low";
const OWNER = "osvaldosereia";
const MAX_LADO = 3840;
const MAX_TOTAL = 8_294_400;
const MAX_IMAGENS = 4;
const MAX_BYTES_IMAGEM = 8 * 1024 * 1024;
const MAX_PROMPT = 12_000;

const ORIGENS = new Set([
  "https://canecafacil.com.br",
  "https://www.canecafacil.com.br",
  "https://osvaldosereia.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

type Imagem = { base64: string; tipo: string };
type Pedido = {
  acao?: string;
  prompt?: string;
  tamanho?: string;
  imagens?: Imagem[];
};

class ErroPedido extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function cabecalhos(origem: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": ORIGENS.has(origem) ? origem : "https://canecafacil.com.br",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-github-token",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(origem: string, status: number, corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...cabecalhos(origem), "Content-Type": "application/json" },
  });
}

// ---- acesso: token do GitHub do dono ----
const tokensValidos = new Map<string, number>();

async function hash(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function conferirAcesso(token: string): Promise<void> {
  if (!token || token.length > 400) throw new ErroPedido(401, "Informe o token do GitHub em Ajustes.");
  const chave = await hash(token);
  const validade = tokensValidos.get(chave);
  if (validade && validade > Date.now()) return;
  const resposta = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "User-Agent": "caneca-studio",
    },
  });
  if (!resposta.ok) throw new ErroPedido(401, "Token do GitHub inválido ou expirado.");
  const usuario = await resposta.json().catch(() => ({})) as { login?: string };
  if ((usuario.login || "").toLowerCase() !== OWNER) {
    throw new ErroPedido(403, "Este token não é da conta dona do repositório.");
  }
  tokensValidos.set(chave, Date.now() + 10 * 60 * 1000);
}

// ---- validação ----
function validarTamanho(tamanho: unknown): string {
  const m = typeof tamanho === "string" ? /^(\d{2,4})x(\d{2,4})$/.exec(tamanho) : null;
  if (!m) throw new ErroPedido(400, "Tamanho inválido.");
  const l = Number(m[1]);
  const a = Number(m[2]);
  if (l % 16 || a % 16 || l > MAX_LADO || a > MAX_LADO || l * a > MAX_TOTAL) {
    throw new ErroPedido(400, "Tamanho fora dos limites do gerador.");
  }
  return tamanho as string;
}

function validarPrompt(prompt: unknown): string {
  if (typeof prompt !== "string" || !prompt.trim()) throw new ErroPedido(400, "Prompt vazio.");
  if (prompt.length > MAX_PROMPT) throw new ErroPedido(400, "Prompt grande demais.");
  return prompt;
}

function decodificar(imagens: unknown, minimo: number): File[] {
  const lista = Array.isArray(imagens) ? imagens as Imagem[] : [];
  if (lista.length < minimo || lista.length > MAX_IMAGENS) throw new ErroPedido(400, "Quantidade de imagens inválida.");
  return lista.map((img, i) => {
    if (!img || typeof img.base64 !== "string" || !/^image\/(png|jpeg|webp)$/.test(img.tipo)) {
      throw new ErroPedido(400, "Imagem inválida.");
    }
    const binario = atob(img.base64);
    if (binario.length > MAX_BYTES_IMAGEM) throw new ErroPedido(400, "Imagem grande demais.");
    const bytes = new Uint8Array(binario.length);
    for (let j = 0; j < binario.length; j++) bytes[j] = binario.charCodeAt(j);
    const ext = img.tipo.split("/")[1];
    return new File([bytes], `imagem-${i + 1}.${ext}`, { type: img.tipo });
  });
}

// ---- OpenAI ----
// A chave vem do segredo OPENAI_API_KEY; sem ele, do cofre (Vault) do projeto,
// como as outras funções deste Supabase.
async function chaveOpenAI(): Promise<string> {
  const direta = Deno.env.get("OPENAI_API_KEY")?.trim();
  if (direta) return direta;
  const url = Deno.env.get("SUPABASE_URL")?.trim();
  const servico = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (!url || !servico) return "";
  const resposta = await fetch(url + "/rest/v1/rpc/get_conversation_worker_provider_secret_v1", {
    method: "POST",
    headers: { apikey: servico, Authorization: "Bearer " + servico, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!resposta.ok) return "";
  const chave = await resposta.json().catch(() => "");
  return typeof chave === "string" ? chave.trim() : "";
}

async function gerarImagem(prompt: string, tamanho: string, imagens: File[], compressao: number): Promise<string> {
  const apiKey = await chaveOpenAI();
  if (!apiKey) throw new ErroPedido(500, "Chave da OpenAI não configurada no Supabase.");
  let resposta: Response;
  if (imagens.length) {
    const form = new FormData();
    form.set("model", IMAGE_MODEL);
    form.set("prompt", prompt);
    form.set("size", tamanho);
    form.set("quality", IMAGE_QUALITY);
    form.set("output_format", "webp");
    form.set("output_compression", String(compressao));
    form.set("background", "opaque");
    form.set("n", "1");
    for (const img of imagens) form.append("image[]", img);
    resposta = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey },
      body: form,
    });
  } else {
    resposta = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        prompt,
        size: tamanho,
        quality: IMAGE_QUALITY,
        output_format: "webp",
        output_compression: compressao,
        background: "opaque",
        n: 1,
      }),
    });
  }
  const corpo = await resposta.json().catch(() => ({})) as {
    data?: Array<{ b64_json?: string }>;
    error?: { message?: string; code?: string };
  };
  if (!resposta.ok) {
    console.error("[caneca-studio] openai", resposta.status, resposta.headers.get("x-request-id"), corpo.error?.code);
    const motivo = corpo.error?.code === "moderation_blocked"
      ? "O gerador recusou o pedido (filtro de conteúdo). Mude os comandos ou a inspiração."
      : "O gerador de imagens falhou (" + resposta.status + "). Tente de novo.";
    throw new ErroPedido(502, motivo);
  }
  const b64 = corpo.data?.[0]?.b64_json;
  if (!b64) throw new ErroPedido(502, "O gerador não devolveu imagem. Tente de novo.");
  return b64;
}

Deno.serve(async (req) => {
  const origem = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return new Response("ok", { headers: cabecalhos(origem) });
  if (req.method !== "POST") return json(origem, 405, { erro: "Use POST." });
  try {
    await conferirAcesso(req.headers.get("x-github-token")?.trim() || "");
    const pedido = await req.json().catch(() => ({})) as Pedido;
    if (pedido.acao === "verificar") return json(origem, 200, { ok: true });
    const prompt = validarPrompt(pedido.prompt);
    if (pedido.acao === "arte") {
      const imagens = decodificar(pedido.imagens ?? [], 0);
      const imagem = await gerarImagem(prompt, validarTamanho(pedido.tamanho), imagens, 95);
      return json(origem, 200, { imagem, tipo: "image/webp" });
    }
    if (pedido.acao === "mockup") {
      const imagens = decodificar(pedido.imagens, 1);
      const imagem = await gerarImagem(prompt, "1024x1024", imagens, 88);
      return json(origem, 200, { imagem, tipo: "image/webp" });
    }
    throw new ErroPedido(400, "Ação desconhecida.");
  } catch (erro) {
    if (erro instanceof ErroPedido) return json(origem, erro.status, { erro: erro.message });
    console.error("[caneca-studio] erro", erro);
    return json(origem, 500, { erro: "Erro inesperado. Tente de novo." });
  }
});
