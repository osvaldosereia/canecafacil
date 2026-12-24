// Caneca Fácil — gerador de artes e mockups, e o acervo da equipe.
// Sem login: quem abrir o site usa. O que protege a conta é o limite diário de
// imagens (LIMITE_DIARIO) e o fato de "excluir" apenas esconder a arte.

const IMAGE_MODEL = "gpt-image-2.6-flare";
const IMAGE_QUALITY = "low";
const MOCKUP = { tamanho: "1536x1536", qualidade: "high" }; // foto de um lado da caneca
const LIMITE_DIARIO = 60; // imagens geradas por dia; 0 = sem limite
const BUCKET = "caneca-facil";
const MAX_LADO = 3840;
const MAX_TOTAL = 8_294_400;
const MAX_IMAGENS = 4;
const MAX_BYTES_IMAGEM = 8 * 1024 * 1024;
const MAX_PROMPT = 12_000;
const MAX_BYTES_VIDEO = 8 * 1024 * 1024; // o mesmo limite do bucket
const MAX_POSTS_DIA = 10; // o site é aberto: segura um uso indevido do Instagram
const POR_PAGINA = 24; // catálogo de artes geradas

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
  config?: unknown;
  id?: unknown;
  titulo?: unknown;
  categoria?: unknown;
  medidas?: unknown;
  comandos?: unknown;
  extra?: unknown;
  arte?: string;
  mockup?: string;
  mockup_dir?: string;
  lado?: unknown;
  miniatura?: string;
  info?: { lado?: unknown; comandos?: unknown; extra?: unknown; ajuste?: unknown };
  antes?: unknown;
  onde?: unknown;
  video?: unknown;
  legenda?: unknown;
  ia?: unknown;
  paginas?: unknown;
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
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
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

// ---- banco e arquivos (REST do Supabase, com a chave de serviço) ----
function servico(): { url: string; chave: string } {
  const url = Deno.env.get("SUPABASE_URL")?.trim() || "";
  const chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() || "";
  if (!url || !chave) throw new ErroPedido(500, "Supabase não configurado.");
  return { url, chave };
}

async function supabase(caminho: string, opcoes: RequestInit & { headers?: Record<string, string> } = {}): Promise<unknown> {
  const { url, chave } = servico();
  const resposta = await fetch(url + caminho, {
    ...opcoes,
    headers: { apikey: chave, Authorization: "Bearer " + chave, "Content-Type": "application/json", ...opcoes.headers },
  });
  if (!resposta.ok) {
    console.error("[caneca-studio] supabase", resposta.status, caminho.split("?")[0]);
    throw new ErroPedido(502, "Não consegui acessar o acervo. Tente de novo.");
  }
  const texto = await resposta.text();
  return texto ? JSON.parse(texto) : null;
}

type Linha = {
  id: string; titulo: string; categoria: string; criado_em: string;
  medidas: unknown; comandos: unknown; extra: string; video?: string | null; mockup_dir?: boolean; instagram?: string | null;
};

const item = (l: Linha) => ({
  id: l.id, titulo: l.titulo, categoria: l.categoria, criadoEm: l.criado_em,
  medidas: l.medidas, comandos: l.comandos, extra: l.extra, instagram: l.instagram ?? null,
  arquivos: {
    arte: `${l.id}/arte.webp`, miniatura: `${l.id}/miniatura.webp`, video: l.video ?? null,
    mockup: `${l.id}/mockup.webp`, mockupDir: l.mockup_dir ? `${l.id}/mockup-dir.webp` : null,
  },
});

const texto = (v: unknown, maximo: number) => (typeof v === "string" ? v.trim().slice(0, maximo) : "");

const listaDeComandos = (v: unknown) => (Array.isArray(v) ? v.slice(0, 40).map((c) => texto(c, 300)) : []);
const novoId = () => Date.now().toString(36) + "-" + crypto.randomUUID().slice(0, 8);

async function enviarArquivo(caminho: string, arquivo: File) {
  await supabase(`/storage/v1/object/${BUCKET}/${caminho}`, {
    method: "POST",
    headers: { "Content-Type": arquivo.type, "cache-control": "max-age=31536000" },
    body: arquivo,
  });
}

function validarId(id: unknown): string {
  if (typeof id !== "string" || !/^[0-9a-z-]{8,40}$/.test(id)) throw new ErroPedido(400, "Arte inválida.");
  return id;
}

async function lerDados() {
  const [ajustes, artes] = await Promise.all([
    supabase("/rest/v1/caneca_facil_ajustes?select=dados&id=eq.1"),
    supabase("/rest/v1/caneca_facil_artes?select=*&excluida_em=is.null&order=criado_em.desc&limit=1000"),
  ]) as [Array<{ dados: unknown }>, Linha[]];
  return { config: ajustes[0]?.dados ?? null, itens: artes.map(item), instagram: Boolean(contaInstagram()) };
}

async function salvarAjustes(config: unknown) {
  if (!config || typeof config !== "object" || Array.isArray(config) || JSON.stringify(config).length > 50_000) {
    throw new ErroPedido(400, "Ajustes inválidos.");
  }
  await supabase("/rest/v1/caneca_facil_ajustes", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ id: 1, dados: config }),
  });
}

async function salvarArte(pedido: Pedido) {
  const titulo = texto(pedido.titulo, 120);
  if (!titulo) throw new ErroPedido(400, "Informe o título.");
  // mockup: a foto do lado esquerdo (ou do único lado); mockup_dir: a do lado direito
  const nomes = (["arte", "mockup", "miniatura", "mockup_dir"] as const).filter((n) => n !== "mockup_dir" || pedido.mockup_dir);
  const arquivos = nomes.map((nome) => decodificar([{ base64: pedido[nome] as string, tipo: "image/webp" }], 1)[0]);
  const id = novoId();
  for (const [i, nome] of nomes.entries()) await enviarArquivo(`${id}/${nome.replace("_", "-")}.webp`, arquivos[i]);
  const linhas = await supabase("/rest/v1/caneca_facil_artes", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      id, titulo,
      categoria: texto(pedido.categoria, 40),
      medidas: pedido.medidas ?? null,
      comandos: listaDeComandos(pedido.comandos),
      extra: texto(pedido.extra, 3000),
      mockup_dir: Boolean(pedido.mockup_dir),
    }),
  }) as Linha[];
  return item(linhas[0]);
}

async function mudarArte(id: string, mudancas: Record<string, unknown>) {
  await supabase(`/rest/v1/caneca_facil_artes?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(mudancas) });
}

// ---- catálogo: toda imagem gerada fica guardada ----
type Gerada = {
  id: string; criado_em: string; lado: string; tamanho: string;
  comandos: unknown; extra: string; ajuste: string; miniatura: boolean; video?: string | null;
};

const gerada = (g: Gerada) => ({
  id: g.id, criadoEm: g.criado_em, lado: g.lado, tamanho: g.tamanho,
  comandos: g.comandos, extra: g.extra, ajuste: g.ajuste,
  arquivos: { arte: `geradas/${g.id}.webp`, miniatura: g.miniatura ? `geradas/${g.id}-mini.webp` : null, video: g.video ?? null },
});

/** Guarda a imagem recém-gerada. Se falhar, a imagem ainda é entregue (devolve null). */
async function guardarGerada(base64: string, tamanho: string, info: Pedido["info"]) {
  try {
    const id = novoId();
    const [arquivo] = decodificar([{ base64, tipo: "image/webp" }], 1);
    await enviarArquivo(`geradas/${id}.webp`, arquivo);
    const linhas = await supabase("/rest/v1/caneca_facil_geradas", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        id, tamanho,
        lado: info?.lado === "esq" || info?.lado === "dir" ? info.lado : "unica",
        comandos: listaDeComandos(info?.comandos),
        extra: texto(info?.extra, 3000),
        ajuste: texto(info?.ajuste, 1500),
      }),
    }) as Gerada[];
    return gerada(linhas[0]);
  } catch (erro) {
    console.error("[caneca-studio] não guardou a arte", erro instanceof Error ? erro.message : erro);
    return null;
  }
}

async function lerGeradas(antes: unknown) {
  const corte = typeof antes === "string" && /^[0-9T:.+\-Z]{10,40}$/.test(antes)
    ? `&criado_em=lt.${encodeURIComponent(antes)}` : "";
  const linhas = await supabase(
    `/rest/v1/caneca_facil_geradas?select=*&excluida_em=is.null${corte}&order=criado_em.desc&limit=${POR_PAGINA + 1}`,
  ) as Gerada[];
  return { itens: linhas.slice(0, POR_PAGINA).map(gerada), mais: linhas.length > POR_PAGINA };
}

/** A miniatura é feita no navegador, depois que a arte já está guardada. */
async function guardarMiniatura(id: string, base64: unknown) {
  const [arquivo] = decodificar([{ base64, tipo: "image/webp" }], 1);
  const linhas = await supabase(`/rest/v1/caneca_facil_geradas?select=id&id=eq.${id}`) as unknown[];
  if (!linhas.length) throw new ErroPedido(400, "Arte inválida.");
  await enviarArquivo(`geradas/${id}-mini.webp`, arquivo);
  await supabase(`/rest/v1/caneca_facil_geradas?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ miniatura: true }) });
}

/** Vídeo da caneca girando, feito no navegador. Cada arte tem um: o novo toma o lugar do anterior. */
async function guardarVideo(onde: unknown, id: string, base64: unknown) {
  if (onde !== "acervo" && onde !== "gerada") throw new ErroPedido(400, "Vídeo inválido.");
  if (typeof base64 !== "string" || base64.length > MAX_BYTES_VIDEO * 1.4) throw new ErroPedido(400, "Vídeo grande demais.");
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)); }
  catch { throw new ErroPedido(400, "Vídeo inválido."); }
  // todo MP4 começa com uma caixa "ftyp"
  if (String.fromCharCode(...bytes.slice(4, 8)) !== "ftyp") throw new ErroPedido(400, "Vídeo inválido.");
  if (bytes.length > MAX_BYTES_VIDEO) throw new ErroPedido(400, "Vídeo grande demais.");
  const tabela = onde === "acervo" ? "caneca_facil_artes" : "caneca_facil_geradas";
  const linhas = await supabase(`/rest/v1/${tabela}?select=video&id=eq.${id}&excluida_em=is.null`) as Array<{ video: string | null }>;
  if (!linhas.length) throw new ErroPedido(400, "Arte inválida.");
  const final = `video-${crypto.randomUUID().slice(0, 8)}.mp4`; // nome novo: o navegador guarda os arquivos por um ano
  const caminho = onde === "acervo" ? `${id}/${final}` : `geradas/${id}-${final}`;
  await enviarArquivo(caminho, new File([bytes as BlobPart], final, { type: "video/mp4" }));
  await supabase(`/rest/v1/${tabela}?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ video: caminho }) });
  const anterior = linhas[0].video;
  if (anterior) await supabase(`/storage/v1/object/${BUCKET}/${anterior}`, { method: "DELETE" }).catch(() => {});
  return caminho;
}

// ---- Instagram ----
/** A conta que publica vem dos segredos da função; sem eles, o botão nem aparece no site. */
function contaInstagram() {
  const ler = (nome: string) => Deno.env.get(nome)?.trim() || "";
  const token = ler("INSTAGRAM_TOKEN");
  const conta = ler("INSTAGRAM_CONTA");
  const api = ler("INSTAGRAM_API") || "https://graph.facebook.com";
  return token && conta ? { token, conta, api } : null;
}

async function instagram(caminho: string, campos?: Record<string, string>): Promise<Record<string, string>> {
  const { token, api } = contaInstagram()!;
  const resposta = await fetch(`${api}/${caminho}`, {
    method: campos ? "POST" : "GET",
    headers: { Authorization: "Bearer " + token },
    body: campos ? new URLSearchParams(campos) : undefined,
  });
  const corpo = await resposta.json().catch(() => ({}));
  if (!resposta.ok || corpo.error) {
    const e = corpo.error ?? {};
    console.error("[caneca-studio] instagram", resposta.status, e.code, e.error_subcode, e.message);
    throw new ErroPedido(502, e.code === 190
      ? "A autorização do Instagram venceu. É preciso renovar a chave."
      : "O Instagram recusou o pedido" + (e.error_user_msg ? ": " + e.error_user_msg : ". Tente de novo."));
  }
  return corpo;
}

/** Espera o Instagram terminar de baixar e converter a mídia. */
async function esperarInstagram(id: string, ate: number) {
  for (;;) {
    const { status_code } = await instagram(`${id}?fields=status_code`);
    if (status_code === "FINISHED") return;
    if (status_code === "ERROR" || status_code === "EXPIRED") throw new ErroPedido(502, "O Instagram não aceitou uma das páginas. Nada foi publicado.");
    if (Date.now() > ate) throw new ErroPedido(504, "O Instagram demorou demais para receber as páginas. Nada foi publicado, tente de novo.");
    await new Promise((ok) => setTimeout(ok, 3000));
  }
}

/** Carrossel: o vídeo guardado na arte e depois as fotos, na ordem em que chegam. */
async function publicarInstagram(pedido: Pedido) {
  const conta = contaInstagram();
  if (!conta) throw new ErroPedido(400, "O Instagram ainda não foi conectado.");
  const id = validarId(pedido.id);
  const paginas = Array.isArray(pedido.paginas) ? pedido.paginas : [];
  const fotos = decodificar(paginas.map((base64) => ({ base64, tipo: "image/jpeg" })), 1);
  const [linha] = await supabase(`/rest/v1/caneca_facil_artes?select=video&id=eq.${id}&excluida_em=is.null`) as Array<{ video: string | null }>;
  if (!linha?.video) throw new ErroPedido(400, "Crie o vídeo desta arte antes de publicar.");
  const hoje = new Date(Date.now() - 86_400_000).toISOString();
  const recentes = await supabase(`/rest/v1/caneca_facil_artes?select=id&instagram_em=gte.${encodeURIComponent(hoje)}`) as unknown[];
  if (recentes.length >= MAX_POSTS_DIA) throw new ErroPedido(429, `Limite de ${MAX_POSTS_DIA} artes publicadas em 24 horas atingido.`);

  const ate = Date.now() + 100_000; // a função tem cerca de 150 s para responder
  const publico = (caminho: string) => `${servico().url}/storage/v1/object/public/${BUCKET}/${caminho}`;
  const lote = crypto.randomUUID().slice(0, 8);
  const caminhos = fotos.map((_, i) => `${id}/insta-${lote}-${i + 1}.jpg`);
  await Promise.all(fotos.map((foto, i) => enviarArquivo(caminhos[i], foto)));
  const filhos = await Promise.all([
    instagram(`${conta.conta}/media`, { media_type: "VIDEO", video_url: publico(linha.video), is_carousel_item: "true" }),
    ...caminhos.map((c) => instagram(`${conta.conta}/media`, { image_url: publico(c), is_carousel_item: "true" })),
  ]);
  await Promise.all(filhos.map((f) => esperarInstagram(f.id, ate)));
  const carrossel = await instagram(`${conta.conta}/media`, {
    media_type: "CAROUSEL", children: filhos.map((f) => f.id).join(","), caption: texto(pedido.legenda, 2200),
    ...(pedido.ia ? { is_ai_generated: "true" } : {}),
  });
  await esperarInstagram(carrossel.id, ate);
  const post = await instagram(`${conta.conta}/media_publish`, { creation_id: carrossel.id });
  // já está no ar: daqui em diante nenhuma falha pode parecer que não publicou
  const link = await instagram(`${post.id}?fields=permalink`).then((p) => p.permalink).catch(() => null) || "publicado";
  await mudarArte(id, { instagram: link, instagram_em: new Date().toISOString() }).catch(() => {});
  return link;
}

/** Cada imagem gerada custa dinheiro: sem a contagem, não gera. */
async function contarImagem() {
  if (!LIMITE_DIARIO) return;
  const pode = await supabase("/rest/v1/rpc/caneca_facil_contar_imagem", {
    method: "POST",
    body: JSON.stringify({ p_limite: LIMITE_DIARIO }),
  });
  if (pode !== true) throw new ErroPedido(429, `Limite de ${LIMITE_DIARIO} imagens por dia atingido. Volte amanhã.`);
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

async function gerarImagem(prompt: string, tamanho: string, imagens: File[], compressao: number, qualidade = IMAGE_QUALITY): Promise<string> {
  const apiKey = await chaveOpenAI();
  if (!apiKey) throw new ErroPedido(500, "Chave da OpenAI não configurada no Supabase.");
  let resposta: Response;
  if (imagens.length) {
    const form = new FormData();
    form.set("model", IMAGE_MODEL);
    form.set("prompt", prompt);
    form.set("size", tamanho);
    form.set("quality", qualidade);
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
        quality: qualidade,
        output_format: "webp",
        output_compression: compressao,
        background: "opaque",
        n: 1,
      }),
    });
  }
  const corpo = await resposta.json().catch(() => ({})) as {
    data?: Array<{ b64_json?: string }>;
    usage?: unknown;
    error?: { message?: string; code?: string };
  };
  if (!resposta.ok) {
    console.error("[caneca-studio] openai", resposta.status, resposta.headers.get("x-request-id"), corpo.error?.code);
    const motivo = corpo.error?.code === "moderation_blocked"
      ? "O gerador recusou o pedido (filtro de conteúdo). Mude os comandos ou a inspiração."
      : "O gerador de imagens falhou (" + resposta.status + "). Tente de novo.";
    throw new ErroPedido(502, motivo);
  }
  // tokens de cada imagem, para saber quanto custa (aparece nos logs da função)
  console.log("[caneca-studio] uso", IMAGE_MODEL, qualidade, tamanho, imagens.length, JSON.stringify(corpo.usage ?? null));
  const b64 = corpo.data?.[0]?.b64_json;
  if (!b64) throw new ErroPedido(502, "O gerador não devolveu imagem. Tente de novo.");
  return b64;
}

Deno.serve(async (req) => {
  const origem = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return new Response("ok", { headers: cabecalhos(origem) });
  if (req.method !== "POST") return json(origem, 405, { erro: "Use POST." });
  // barra o uso por outros sites (não substitui um login)
  if (!ORIGENS.has(origem)) return json(origem, 403, { erro: "Origem não permitida." });
  try {
    const pedido = await req.json().catch(() => ({})) as Pedido;
    if (pedido.acao === "dados") return json(origem, 200, await lerDados());
    if (pedido.acao === "config") {
      await salvarAjustes(pedido.config);
      return json(origem, 200, { ok: true });
    }
    if (pedido.acao === "geradas") return json(origem, 200, await lerGeradas(pedido.antes));
    if (pedido.acao === "miniatura") {
      await guardarMiniatura(validarId(pedido.id), pedido.miniatura);
      return json(origem, 200, { ok: true });
    }
    if (pedido.acao === "video") {
      return json(origem, 200, { video: await guardarVideo(pedido.onde, validarId(pedido.id), pedido.video) });
    }
    if (pedido.acao === "instagram") return json(origem, 200, { link: await publicarInstagram(pedido) });
    if (pedido.acao === "excluir_gerada") {
      await supabase(`/rest/v1/caneca_facil_geradas?id=eq.${validarId(pedido.id)}`, {
        method: "PATCH", body: JSON.stringify({ excluida_em: new Date().toISOString() }),
      });
      return json(origem, 200, { ok: true });
    }
    if (pedido.acao === "salvar") return json(origem, 200, { item: await salvarArte(pedido) });
    if (pedido.acao === "editar") {
      const titulo = texto(pedido.titulo, 120);
      if (!titulo) throw new ErroPedido(400, "Informe o título.");
      await mudarArte(validarId(pedido.id), { titulo, categoria: texto(pedido.categoria, 40) });
      return json(origem, 200, { ok: true });
    }
    if (pedido.acao === "excluir") {
      await mudarArte(validarId(pedido.id), { excluida_em: new Date().toISOString() });
      return json(origem, 200, { ok: true });
    }
    if (pedido.acao === "arte") {
      const prompt = validarPrompt(pedido.prompt);
      const tamanho = validarTamanho(pedido.tamanho);
      const imagens = decodificar(pedido.imagens ?? [], 0);
      await contarImagem();
      const imagem = await gerarImagem(prompt, tamanho, imagens, 95);
      const item = await guardarGerada(imagem, tamanho, pedido.info);
      return json(origem, 200, { imagem, tipo: "image/webp", gerada: item });
    }
    if (pedido.acao === "mockup") {
      const prompt = validarPrompt(pedido.prompt);
      const imagens = decodificar(pedido.imagens, 1);
      await contarImagem();
      const imagem = pedido.lado
        ? await gerarImagem(prompt, MOCKUP.tamanho, imagens, 92, MOCKUP.qualidade)
        : await gerarImagem(prompt, "1024x1024", imagens, 88); // abas abertas antes da foto por lado
      return json(origem, 200, { imagem, tipo: "image/webp" });
    }
    throw new ErroPedido(400, "Ação desconhecida.");
  } catch (erro) {
    if (erro instanceof ErroPedido) return json(origem, erro.status, { erro: erro.message });
    console.error("[caneca-studio] erro", erro);
    return json(origem, 500, { erro: "Erro inesperado. Tente de novo." });
  }
});
