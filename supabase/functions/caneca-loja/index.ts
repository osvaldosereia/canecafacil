// Loja pública do Caneca Fácil: mostra os modelos e personaliza a arte.
// O pedido para a IA é montado aqui, com os campos que o admin assinalou: o site só manda as respostas e as imagens.
// modelo.js e texto.js são cópias de site/lib (um teste confere que são iguais).

import { erroNasRespostas, montarPersonalizacao, normalizarCampos } from "./modelo.js";

const MODELO_IA = "gpt-image-2.6-flare";
const LIMITES = { aparelho: 3, conexao: 9, loja: 60 }; // personalizações por dia
const MAX_BYTES_IMAGEM = 8 * 1024 * 1024;
const MAX_PIXELS = 3_000_000;
const ORIGENS = new Set([
  "https://canecafacil.com.br",
  "https://www.canecafacil.com.br",
  "https://caneca-facil-loja.juniorsereia.workers.dev",
  "http://localhost:8090",
]);

const campo = (tipo: string, rotulo: string, atual: string, [x, y, w, h]: number[], instrucao: string, obrigatorio = true) =>
  ({ id: tipo + rotulo.length, tipo, rotulo, atual, instrucao, obrigatorio, area: { x, y, w, h } });
const FOTO = "Envie uma foto de rosto, de frente e bem iluminada, ou descreva.";
const exemplo = (id: string, titulo: string, categoria: string, tags: string[], personalizar: unknown[]) =>
  ({ id, titulo, categoria, tags, personalizar, medidas: { largura: 210, altura: 95 }, arte: `geradas/${id}.webp`, miniatura: null });

/** Aparecem só enquanto nenhuma arte da Vitrine estiver marcada como modelo. */
const EXEMPLOS = [
  exemplo("my0wbzbd-3739c91d", "Te amo, pet", "Pets", ["cachorro", "gato"], [
    campo("frase", "Frase", "Te amo, Thor", [0.47, 0.2, 0.48, 0.66], "Curta fica melhor, como: Te amo, Thor."),
    campo("personagem", "Seu pet", "vira-lata caramelo de coleira azul", [0.09, 0.04, 0.35, 0.96], "Envie uma foto bem iluminada do seu pet ou descreva.")]),
  exemplo("my0wb42x-17cb59cf", "Mãe com flores", "Família", ["mãe", "filha", "dia das mães"], [
    campo("nome", "Nome do filho ou da filha", "Alice", [0.51, 0.58, 0.44, 0.4], "Vai depois de “Mãe da”."),
    campo("personagem", "Mãe e filha", "mãe abraçando a filha", [0.04, 0, 0.42, 1], FOTO, false)]),
  exemplo("my0wb41d-9d3ebee8", "Professora nota 10", "Profissões", ["professora", "escola"], [
    campo("nome", "Nome", "Camila", [0.43, 0.47, 0.48, 0.34], "Vai depois de “Profe”."),
    campo("personagem", "Professora ou professor", "professora de óculos e casaco amarelo", [0.02, 0, 0.3, 1], FOTO, false)]),
  exemplo("my0wb45c-f3f4f8cc", "Festa dos dinossauros", "Infantil", ["aniversário", "criança"], [
    campo("nome", "Nome", "Davi", [0.27, 0.34, 0.51, 0.52], "Nomes curtos ficam maiores.")]),
  exemplo("my0wb4p8-477b6055", "Rei do churrasco", "Família", ["avô", "pai", "dia dos pais"], [
    campo("nome", "Nome", "Zeca", [0.38, 0.33, 0.47, 0.42], "Vai depois de “Vô”."),
    campo("personagem", "Churrasqueiro", "senhor de bigode branco, chapéu e avental vermelho", [0, 0, 0.38, 1], FOTO, false)]),
];

type Modelo = { id: string; titulo: string; categoria: string; tags: string[]; personalizar: unknown; medidas: { largura: number; altura: number }; arte: string; miniatura: string | null };

class Erro extends Error {
  status: number;
  constructor(status: number, mensagem: string) { super(mensagem); this.status = status; }
}

function responder(origem: string, status: number, corpo: unknown): Response {
  return new Response(corpo === null ? "ok" : JSON.stringify(corpo), {
    status,
    headers: {
      "Access-Control-Allow-Origin": ORIGENS.has(origem) ? origem : "https://www.canecafacil.com.br",
      "Access-Control-Allow-Headers": "apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
      "Content-Type": "application/json",
    },
  });
}

const env = (nome: string) => Deno.env.get(nome)?.trim() || "";

async function banco(caminho: string, corpo?: unknown) {
  const chave = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(env("SUPABASE_URL") + "/rest/v1/" + caminho, {
    method: corpo ? "POST" : "GET",
    headers: { apikey: chave, Authorization: "Bearer " + chave, "Content-Type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) {
    console.error("[caneca-loja] banco", r.status, caminho.split("?")[0]);
    throw new Erro(502, "A loja está fora do ar por um instante. Tente de novo.");
  }
  const texto = await r.text();
  return texto ? JSON.parse(texto) : null;
}

async function lerModelos(): Promise<Modelo[]> {
  const linhas = await banco("caneca_facil_artes?select=id,titulo,categoria,tags,personalizar,medidas&modelo=is.true&excluida_em=is.null&order=criado_em.desc&limit=500");
  if (!linhas.length) return EXEMPLOS;
  return linhas
    .filter((l: Modelo) => normalizarCampos(l.personalizar).length)
    .map((l: Modelo) => ({ ...l, medidas: l.medidas ?? { largura: 210, altura: 95 }, arte: `${l.id}/arte.webp`, miniatura: `${l.id}/miniatura.webp` }));
}

/** O que o cliente precisa ver de cada modelo. */
const publico = (m: Modelo) => ({ ...m, personalizar: normalizarCampos(m.personalizar) });

async function chavesDeUso(req: Request, aparelho: unknown) {
  if (typeof aparelho !== "string" || !/^[0-9a-f-]{36}$/.test(aparelho)) throw new Erro(400, "Atualize a página e tente de novo.");
  // o endereço da conexão entra embaralhado: não guardamos o IP
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "sem-ip";
  const resumo = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + env("SUPABASE_SERVICE_ROLE_KEY")));
  const conexao = [...new Uint8Array(resumo).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return ["ap:" + aparelho, "ip:" + conexao, "loja"];
}

const contar = (chaves: string[], passo: number) => banco("rpc/caneca_facil_loja_contar", {
  p_chaves: chaves, p_limites: [LIMITES.aparelho, LIMITES.conexao, LIMITES.loja], p_passo: passo,
});

async function restantes([aparelho]: string[]) {
  const dia = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const [linha] = await banco(`caneca_facil_loja_uso?select=total&dia=eq.${dia}&chave=eq.${aparelho}`);
  return Math.max(0, LIMITES.aparelho - (linha?.total ?? 0));
}

function lerImagens(lista: unknown, quantas: number): File[] {
  if (!Array.isArray(lista) || lista.length !== quantas) throw new Erro(400, "Faltou uma imagem. Atualize a página e tente de novo.");
  return lista.map((base64, i) => {
    if (typeof base64 !== "string" || base64.length > MAX_BYTES_IMAGEM * 1.4) throw new Erro(400, "Foto grande demais.");
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)); } catch { throw new Erro(400, "Foto inválida."); }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Erro(400, "Foto inválida."); // o site sempre manda JPEG
    return new File([bytes as BlobPart], `imagem-${i + 1}.jpg`, { type: "image/jpeg" });
  });
}

function lerTamanho(tamanho: unknown): string {
  const m = typeof tamanho === "string" && /^(\d{3,4})x(\d{3,4})$/.exec(tamanho);
  if (!m || +m[1] % 16 || +m[2] % 16 || +m[1] * +m[2] > MAX_PIXELS) throw new Erro(400, "Tamanho inválido.");
  return m[0];
}

async function chaveOpenAI(): Promise<string> {
  const chave = env("OPENAI_API_KEY") || await banco("rpc/get_conversation_worker_provider_secret_v1", {});
  if (typeof chave !== "string" || !chave.trim()) throw new Erro(500, "A personalização está fora do ar.");
  return chave.trim();
}

async function desenhar(prompt: string, tamanho: string, imagens: File[]): Promise<string> {
  const form = new FormData();
  const opcoes = { model: MODELO_IA, prompt, size: tamanho, quality: "low", output_format: "webp", output_compression: "95", background: "opaque", n: "1" };
  for (const [nome, valor] of Object.entries(opcoes)) form.set(nome, valor);
  for (const img of imagens) form.append("image[]", img);
  const r = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: "Bearer " + await chaveOpenAI() }, body: form });
  const corpo = await r.json().catch(() => ({}));
  const imagem = corpo.data?.[0]?.b64_json;
  if (r.ok && imagem) return imagem;
  console.error("[caneca-loja] openai", r.status, r.headers.get("x-request-id"), corpo.error?.code);
  throw new Erro(502, corpo.error?.code === "moderation_blocked"
    ? "Não podemos criar essa arte. Mude o texto ou a foto."
    : "Não deu certo desta vez, e a tentativa não foi gasta. Tente de novo.");
}

async function personalizar(req: Request, pedido: Record<string, unknown>) {
  const modelo = (await lerModelos()).find((m) => m.id === pedido.modelo);
  if (!modelo) throw new Erro(404, "Este modelo saiu da loja.");
  const campos = normalizarCampos(modelo.personalizar);
  const respostas = Object.fromEntries(campos.map((c: { id: string }) => {
    const r = (pedido.respostas as Record<string, { texto?: unknown; foto?: unknown }> | undefined)?.[c.id];
    return [c.id, { texto: typeof r?.texto === "string" ? r.texto : "", foto: r?.foto === true }];
  }));
  const problema = erroNasRespostas(campos, respostas);
  if (problema) throw new Erro(400, problema);
  const { prompt, fotos, original } = montarPersonalizacao(campos, respostas);
  const imagens = lerImagens(pedido.imagens, 1 + fotos.length + (original ? 1 : 0));
  const tamanho = lerTamanho(pedido.tamanho);
  const chaves = await chavesDeUso(req, pedido.aparelho);
  const cheia = await contar(chaves, 1);
  if (cheia) throw new Erro(429, cheia === "loja" ? "A loja chegou ao limite de personalizações de hoje. Volte amanhã." : "Você usou as tentativas de hoje. Amanhã tem mais.");
  try {
    const imagem = await desenhar(prompt, tamanho, imagens);
    return { imagem, tipo: "image/webp", restantes: await restantes(chaves).catch(() => null) };
  } catch (erro) {
    await contar(chaves, -1).catch(() => {}); // sem arte, a tentativa volta
    throw erro;
  }
}

Deno.serve(async (req) => {
  const origem = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return responder(origem, 200, null);
  if (req.method !== "POST") return responder(origem, 405, { erro: "Use POST." });
  if (!ORIGENS.has(origem)) return responder(origem, 403, { erro: "Origem não permitida." });
  try {
    const pedido = await req.json().catch(() => null) ?? {};
    if (pedido.acao === "modelos") return responder(origem, 200, { modelos: (await lerModelos()).map(publico) });
    if (pedido.acao === "restantes") return responder(origem, 200, { restantes: await restantes(await chavesDeUso(req, pedido.aparelho)) });
    if (pedido.acao === "personalizar") return responder(origem, 200, await personalizar(req, pedido));
    throw new Erro(400, "Ação desconhecida.");
  } catch (erro) {
    if (erro instanceof Erro) return responder(origem, erro.status, { erro: erro.message });
    console.error("[caneca-loja] erro", erro);
    return responder(origem, 500, { erro: "Erro inesperado. Tente de novo." });
  }
});
