// Robô de artes: de hora em hora cria uma caneca sozinho. Fica à parte das outras funções: se parar, o site segue normal.
// 1. criar: o relógio do banco chama; sorteia o tema, a IA dá a ideia, desenha e revisa.
// 2. pendentes e concluir: o robô do GitHub (robo/acabar.mjs) faz as fotos e o vídeo da caneca e guarda tudo.

import { PADRAO, pixelsDaArte } from "../../../site/lib/medidas.js";
import { montarPromptArte } from "../../../site/lib/prompt.js";
import { normalizarConfig } from "../../../site/lib/acervo.js";
import { normalizarOpcoes, proximaIdeia } from "../../../site/lib/robo.js";
import { Erro, atender, banco, chaveOpenAI, env, guardarPublico } from "../_comum/base.ts";
import { crachaValido } from "../_comum/github.ts";
import { camposComLugar, categoriasDoRobo, instrucoesDaArte, lerIdeia, motivoDaRecusa, pedidoDaIdeia, pedidoDaRevisao, sortear } from "./ideias.js";

const IMAGEM = { model: "gpt-image-2.6-flare", quality: "low" };
const CABECA = "gpt-6-luna";
const TENTATIVAS = 4; // de fazer as fotos e o vídeo
const MAX_BYTES = 8 * 1024 * 1024;

type Pedido = Record<string, unknown>;
type Pergunta = { texto: string; esquema: unknown };
const emBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function openai(caminho: string, corpo: unknown) {
  const r = await fetch("https://api.openai.com/v1/" + caminho, {
    method: "POST", headers: { Authorization: "Bearer " + await chaveOpenAI(), "Content-Type": "application/json" }, body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(150_000),
  });
  const dados = await r.json().catch(() => ({}));
  if (r.ok) return dados;
  console.error("[caneca-robo] openai", caminho, r.status, r.headers.get("x-request-id"), dados.error?.code, dados.error?.message);
  throw new Error(dados.error?.code === "moderation_blocked" ? "O filtro da OpenAI recusou a ideia" : `A OpenAI falhou (${r.status})`);
}

/** Pergunta à IA de texto e recebe um objeto no formato pedido. */
async function perguntar({ texto, esquema }: Pergunta, imagem?: string, outras: string[] = []) {
  const r = await openai("responses", {
    model: CABECA, store: false,
    input: [{ role: "user", content: [{ type: "input_text", text: texto }, ...(imagem ? [{ type: "input_image", image_url: "data:image/webp;base64," + imagem, detail: "high" }] : []),
      ...outras.map((image_url) => ({ type: "input_image", image_url, detail: "low" }))] }],
    text: { format: { type: "json_schema", name: "resposta", strict: true, schema: esquema } },
  });
  const saida = (r.output ?? []).flatMap((o: { content?: Array<{ type: string; text?: string }> }) => o.content ?? []).find((c: { type: string }) => c.type === "output_text")?.text;
  if (!saida) throw new Error("A IA não respondeu");
  return { dados: JSON.parse(saida), uso: r.usage };
}

async function criarArte(id: string, opcoes: ReturnType<typeof normalizarOpcoes>) {
  const uso: unknown[] = [];
  const anotar = (mudancas: Pedido) => banco(`caneca_facil_robo?id=eq.${id}`, { ...mudancas, uso }, "PATCH");
  try {
    const [recentes, [ajustes], artes, ideias, pedidas] = await Promise.all([
      banco(`caneca_facil_robo?select=sorteio,titulo:ideia->>titulo,desenho:ideia->>desenho&id=neq.${id}&order=criado_em.desc&limit=80`),
      banco("caneca_facil_ajustes?select=dados&id=eq.1"),
      banco("caneca_facil_artes?select=titulo&excluida_em=is.null&order=criado_em.desc&limit=80"),
      banco("caneca_facil_robo_ideias?select=*&order=criada_em"),
      banco("caneca_facil_robo?select=id,pedida,situacao,sorteio,ideia&pedida=not.is.null&order=criado_em.desc&limit=1000"),
    ]);
    const config = normalizarConfig(ajustes?.dados);
    const categorias = categoriasDoRobo(config.categorias);
    if (!categorias.length) categorias.push("Frases");
    const pedida = proximaIdeia(ideias, pedidas);
    // as reprovadas também contam como já tentadas, para não insistir no mesmo caminho
    const irmas = pedida ? pedidas.filter((p: Pedido) => p.pedida === pedida.id) : [];
    const sorteio = sortear({ opcoes, pedida, irmas: irmas.map((i: Pedido) => i.sorteio), recentes: recentes.map((r: Pedido) => r.sorteio) });
    const titulos = [...new Set([...recentes.filter((r: Pedido) => r.titulo).map((r: Pedido) => `${r.titulo}: ${String(r.desenho).slice(0, 90)}`), ...artes.map((a: Pedido) => a.titulo)])] as string[];
    await anotar({ sorteio, pedida: pedida?.id ?? null });

    const criacao = await perguntar(pedidoDaIdeia({ sorteio, categorias, titulos, opcoes, irmas: irmas.map((i: Pedido) => i.ideia).filter((i: Pedido) => i.titulo) }));
    uso.push({ etapa: "ideia", ...criacao.uso });
    const ideia = lerIdeia(criacao.dados, { sorteio, categorias });
    if (ideia.estilo) Object.assign(sorteio, { estilo: ideia.estilo, comandos: [sorteio.comandos[0], ideia.estilo, sorteio.comandos[2]] });
    await anotar({ ideia, sorteio });

    const medidas = { ...PADRAO.arte, ...config.arte };
    const pixels = pixelsDaArte(medidas.largura, medidas.altura);
    const r = await openai("images/generations", {
      ...IMAGEM, prompt: montarPromptArte({ comandos: sorteio.comandos, extra: instrucoesDaArte(ideia), arte: medidas, pixels }),
      size: pixels.tamanho, output_format: "webp", output_compression: 95, background: "opaque", n: 1,
    });
    uso.push({ etapa: "arte", ...r.usage });
    const imagem = r.data?.[0]?.b64_json;
    if (!imagem) throw new Error("A OpenAI não devolveu a imagem");
    await guardarPublico(`${id}/arte.webp`, emBytes(imagem));

    const vizinhas = irmas.filter((i: Pedido) => i.situacao === "pronta" || i.situacao === "gerada").slice(0, 6)
      .map((i: Pedido) => `${env("SUPABASE_URL")}/storage/v1/object/public/caneca-facil/${i.id}/arte.webp`);
    const revisao = await perguntar(pedidoDaRevisao(ideia, vizinhas.length), imagem, vizinhas);
    uso.push({ etapa: "revisão", nota: revisao.dados.nota, problemas: revisao.dados.problemas, ...revisao.uso });
    const motivo = motivoDaRecusa(ideia, revisao.dados, opcoes.nota);
    await anotar({ motivo, situacao: motivo ? "reprovada" : "gerada", ideia: { ...ideia, medidas, campos: camposComLugar(ideia.campos, revisao.dados.areas) } });
  } catch (erro) {
    console.error("[caneca-robo]", id, erro);
    await anotar({ situacao: "falhou", motivo: erro instanceof Error ? erro.message.slice(0, 200) : "Erro inesperado" }).catch(() => {});
  }
}

/** O relógio chama toda hora; `agora` é o botão do admin, que não espera o intervalo. */
async function criar(pedido: Pedido, req: Request) {
  const [ajustes] = await banco("caneca_facil_robo_ajustes?select=chave,opcoes&id=eq.1");
  if (!ajustes || req.headers.get("x-robo") !== ajustes.chave) throw new Erro(403, "Só o relógio pode chamar.");
  const opcoes = normalizarOpcoes(ajustes.opcoes);
  if (pedido.agora !== true) {
    const desde = new Date(Date.now() - (opcoes.intervalo * 60 - 15) * 60e3).toISOString();
    if ((await banco(`caneca_facil_robo?select=id&criado_em=gt.${desde}&limit=1`)).length) return { id: null };
  }
  const id = await banco("rpc/caneca_facil_robo_vez", { p_limite: opcoes.limite });
  if (!id) throw new Erro(429, "O limite de hoje acabou.");
  const trabalho = criarArte(id, opcoes);
  // a arte leva cerca de um minuto: responde já e continua em segundo plano
  const fundo = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (fundo) fundo.waitUntil(trabalho); else await trabalho;
  return { id };
}

const comCracha = (fn: (pedido: Pedido) => Promise<unknown>) => async (pedido: Pedido) => {
  if (!await crachaValido(pedido.cracha, "caneca-robo")) throw new Erro(403, "Só o robô do GitHub pode chamar.");
  return fn(pedido);
};

async function pendentes() {
  const linhas = await banco(`caneca_facil_robo?select=id,tentativas,medidas:ideia->medidas&situacao=eq.gerada&tentativas=lt.${TENTATIVAS}&order=criado_em&limit=3`);
  for (const l of linhas) await banco(`caneca_facil_robo?id=eq.${l.id}`, { tentativas: l.tentativas + 1 }, "PATCH");
  return { itens: linhas.map(({ id, medidas }: Pedido) => ({ id, medidas, arte: `${id}/arte.webp` })) };
}

function arquivo(b64: unknown, eVideo = false): Uint8Array {
  if (typeof b64 !== "string" || b64.length > MAX_BYTES * 1.4) throw new Erro(400, "Arquivo inválido.");
  const bytes = emBytes(b64);
  const marca = String.fromCharCode(...bytes.slice(eVideo ? 4 : 8, eVideo ? 8 : 12));
  if (marca !== (eVideo ? "ftyp" : "WEBP")) throw new Erro(400, "Arquivo inválido.");
  return bytes;
}

async function concluir(pedido: Pedido) {
  const id = typeof pedido.id === "string" && /^[0-9a-f-]{36}$/.test(pedido.id) ? pedido.id : "";
  const [linha] = id ? await banco(`caneca_facil_robo?select=*&id=eq.${id}&situacao=eq.gerada`) : [];
  if (!linha) throw new Erro(404, "Esta arte não está esperando.");
  const fotos = (Array.isArray(pedido.fotos) ? pedido.fotos : []).slice(0, 2).map((f) => arquivo(f));
  const nome = crypto.randomUUID().slice(0, 8); // nome novo: o navegador guarda os arquivos por um ano
  const video = `${id}/video-${nome}.mp4`;
  const caminhos = fotos.map((_, i) => `${id}/loja-${nome}-${i + 1}.webp`);
  const enviar: Array<[string, Uint8Array, string?]> = [
    [`${id}/mockup.webp`, arquivo(pedido.mockup)], [`${id}/miniatura.webp`, arquivo(pedido.miniatura)], [video, arquivo(pedido.video, true), "video/mp4"],
    ...fotos.map((f, i): [string, Uint8Array] => [caminhos[i], f]),
    ...(pedido.mockup_dir ? [[`${id}/mockup-dir.webp`, arquivo(pedido.mockup_dir)] as [string, Uint8Array]] : []),
  ];
  for (const e of enviar) await guardarPublico(...e);
  const { ideia, sorteio } = linha;
  const [[ajustes], [jaExiste]] = await Promise.all([banco("caneca_facil_robo_ajustes?select=publicar&id=eq.1"), banco(`caneca_facil_artes?select=id&id=eq.${id}`)]);
  if (!jaExiste) {
    await banco("caneca_facil_artes", {
      id, titulo: ideia.titulo, categoria: ideia.categoria, tags: ideia.tags, medidas: ideia.medidas, comandos: sorteio.comandos, extra: instrucoesDaArte(ideia),
      personalizar: ideia.campos, mockup_dir: Boolean(pedido.mockup_dir), video, fotos_loja: caminhos, modelo: ajustes?.publicar === true,
    });
  }
  await banco(`caneca_facil_robo?id=eq.${id}`, { situacao: "pronta" }, "PATCH");
  return { titulo: ideia.titulo };
}

atender({ criar, pendentes: comCracha(pendentes), concluir: comCracha(concluir) });
