// Robô de artes: de hora em hora cria uma caneca sozinho. Fica à parte das outras funções: se parar, o site segue normal.
// 0. planejar: a IA analisa cada tema da equipe e traça uma estratégia para cada arte pedida.
// 1. criar: o relógio do banco chama; pega a próxima estratégia; a IA propõe, escolhe a melhor proposta, desenha e revisa (ideias.js).
// 2. pendentes e concluir: o robô do GitHub (robo/acabar.mjs) faz as fotos e o vídeo da caneca e guarda tudo.

import { PADRAO, pixelsDaArte } from "../../../site/lib/medidas.js";
import { montarPromptArte } from "../../../site/lib/prompt.js";
import { normalizarConfig } from "../../../site/lib/acervo.js";
import { acelerado, andamento, normalizarOpcoes, proximaEstrategia, proximaIdeia, ritmo } from "../../../site/lib/robo.js";
import { Erro, atender, banco, chaveOpenAI, env, guardarArte, guardarPublico, linksDasArtes, sortear } from "../_comum/base.ts";
import { crachaValido } from "../_comum/github.ts";
import { ACABAMENTO, LETRA_FIEL, comandosFieis, pedidoDoPlanoFiel, tamanhoDoTexto, camposComLugar, categoriasDoRobo, encomendar, instrucoesDaArte, lerEstrategias, lerIdeia, motivoDaRecusa, pedidoDaIdeia, pedidoDaRevisao, pedidoDasEstrategias, pedidoDasPropostas, pedidoDasVariacoes, visualDaIdeia } from "./ideias.js";

const IMAGEM = { model: "gpt-image-2.6-flare", quality: "low" };
const CABECA = "gpt-6-luna";
const TENTATIVAS = 4; // de fazer as fotos e o vídeo
const MAX_BYTES = 8 * 1024 * 1024;

type Pedido = Record<string, unknown>;
type Pergunta = { texto: string; esquema: unknown };
const emBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function openai(caminho: string, corpo: unknown) {
  const r = await fetch("https://api.openai.com/v1/" + caminho, {
    method: "POST", headers: { Authorization: "Bearer " + await chaveOpenAI(), ...(corpo instanceof FormData ? {} : { "Content-Type": "application/json" }) }, body: corpo instanceof FormData ? corpo : JSON.stringify(corpo),
    signal: AbortSignal.timeout(150_000),
  });
  const dados = await r.json().catch(() => ({}));
  if (r.ok) return dados;
  console.error("[caneca-robo] openai", caminho, r.status, r.headers.get("x-request-id"), dados.error?.code, dados.error?.message);
  throw new Error(dados.error?.code === "moderation_blocked" ? "O filtro da OpenAI recusou a ideia" : `A OpenAI falhou (${r.status})`);
}

/** Pergunta à IA de texto e recebe um objeto no formato pedido. */
async function perguntar({ texto, esquema }: Pergunta, { imagem, inspiracao, outras = [], esforco = "medium" }: { imagem?: string; inspiracao?: string; outras?: string[]; esforco?: string } = {}) {
  const r = await openai("responses", {
    model: CABECA, store: false, reasoning: { effort: esforco },
    input: [{ role: "user", content: [{ type: "input_text", text: texto }, ...(imagem ? [{ type: "input_image", image_url: "data:image/webp;base64," + imagem, detail: "high" }] : []),
      ...(inspiracao ? [{ type: "input_image", image_url: inspiracao, detail: "high" }] : []),
      ...outras.map((image_url) => ({ type: "input_image", image_url, detail: "low" }))] }],
    text: { format: { type: "json_schema", name: "resposta", strict: true, schema: esquema } },
  });
  const saida = (r.output ?? []).flatMap((o: { content?: Array<{ type: string; text?: string }> }) => o.content ?? []).find((c: { type: string }) => c.type === "output_text")?.text;
  if (!saida) throw new Error("A IA não respondeu");
  return { dados: JSON.parse(saida), uso: r.usage };
}

const TEMAS = "caneca_facil_robo_ideias?select=*&order=criada_em";
const ARTES_DOS_TEMAS = "caneca_facil_robo?select=id,pedida,situacao,sorteio,ideia,estrategia:sorteio->estrategia->>id&pedida=not.is.null&order=criado_em.desc&limit=1000";
const RECENTES = "caneca_facil_robo?select=id,situacao,sorteio,titulo:ideia->>titulo,desenho:ideia->>desenho&order=criado_em.desc&limit=80";

/** Link temporário da imagem de inspiração de um tema, para a IA ver. */
async function linkDaInspiracao(tema: Pedido): Promise<string | undefined> {
  if (!tema.imagem) return undefined;
  const link = (await linksDasArtes([tema.imagem as string]))[tema.imagem as string];
  if (!link) throw new Error("A imagem de inspiração não está mais guardada.");
  return link;
}

/** Pensa as estratégias que faltam a um tema e guarda. Devolve o tema como ficou. */
async function planejarTema(id: string, opcoes: ReturnType<typeof normalizarOpcoes>, artes: Pedido[], recentes: Pedido[]) {
  const ler = async () => andamento(await banco(`${TEMAS}&id=eq.${id}`), artes)[0];
  const tema = await ler();
  if (!tema?.planejar) return tema;
  const { dados } = tema.imagem ? await perguntar(pedidoDasVariacoes({ quantas: tema.planejar, opcoes, ja: tema.estrategias }), { inspiracao: await linkDaInspiracao(tema), esforco: "high" }) : await perguntar(pedidoDasEstrategias({ tema: tema.texto, orientacoes: tema.orientacoes, troca: tema.detalhes?.troca, quantas: tema.planejar, opcoes, ja: tema.estrategias, recentes: recentes.map((r) => r.sorteio).filter(Boolean) }), { esforco: "high" });
  const { estrategias, ...leitura } = lerEstrategias(dados, tema.planejar);
  // enquanto a IA pensava, alguém pode ter mudado o tema ou planejado antes
  const agora = await ler();
  if (!agora || agora.texto !== tema.texto || agora.orientacoes !== tema.orientacoes || agora.estrategias.length !== tema.estrategias.length) return agora;
  const guardar = [...tema.estrategias.map(({ feita: _f, tentadas: _t, ...e }: Pedido) => e), ...estrategias];
  return andamento(await banco(`caneca_facil_robo_ideias?id=eq.${id}`, { ...leitura, estrategias: guardar }, "PATCH"), artes)[0];
}

/** O admin chama quando um tema entra ou muda, para as estratégias aparecerem logo. O que falhar aqui, o `criar` planeja na hora. */
async function planejar(_: Pedido, req: Request) {
  const opcoes = normalizarOpcoes((await comChave(req)).opcoes);
  await emSegundoPlano((async () => {
    const [temas, artes, recentes] = await Promise.all([TEMAS, ARTES_DOS_TEMAS, RECENTES].map((c) => banco(c)));
    const faltam = andamento(temas, artes).filter((t) => t.planejar && ["na fila", "pausada"].includes(t.situacao));
    // em turnos, dentro do tempo da função; o que sobrar é planejado na hora de criar
    const inicio = Date.now();
    for (let i = 0; i < faltam.length && Date.now() - inicio < 200e3; i += 10) await Promise.all(faltam.slice(i, i + 10).map((t) => planejarTema(t.id, opcoes, artes, recentes).catch((erro) => console.error("[caneca-robo] planejar", t.id, erro))));
  })());
  return { ok: true };
}

/** O pedido da arte com a imagem de inspiração anexada. */
async function comInspiracao(pedido: Pedido, link: string) {
  const foto = await fetch(link);
  if (!foto.ok) throw new Error("Não deu para abrir a imagem de inspiração.");
  const form = new FormData();
  for (const [nome, valor] of Object.entries(pedido)) form.set(nome, String(valor));
  form.append("image[]", new File([await foto.arrayBuffer()], "inspiracao.jpg", { type: "image/jpeg" }));
  return form;
}

async function criarArte(id: string, opcoes: ReturnType<typeof normalizarOpcoes>) {
  const uso: unknown[] = [];
  const anotar = (mudancas: Pedido) => banco(`caneca_facil_robo?id=eq.${id}`, { ...mudancas, uso }, "PATCH");
  try {
    const [todas, [ajustes], artes, ideias, pedidas, [robo], pedidos] = await Promise.all([
      banco(RECENTES),
      banco("caneca_facil_ajustes?select=dados&id=eq.1"),
      banco("caneca_facil_artes?select=id,titulo,modelo,excluida_em&order=criado_em.desc&limit=200"),
      banco(TEMAS),
      banco(ARTES_DOS_TEMAS),
      banco("caneca_facil_robo_ajustes?select=publicar&id=eq.1"),
      banco("caneca_facil_pedidos?select=itens&teste=is.false&order=criado_em.desc&limit=100"),
    ]);
    const recentes = todas.filter((r: Pedido) => r.id !== id);
    const config = normalizarConfig(ajustes?.dados);
    const categorias = categoriasDoRobo(config.categorias);
    if (!categorias.length) categorias.push("Frases");
    let pedida = proximaIdeia(ideias, pedidas);
    if (!pedida) throw new Error("A lista de temas está vazia.");
    if (!proximaEstrategia(pedida)) pedida = await planejarTema(pedida.id, opcoes, pedidas, recentes);
    const estrategia = pedida && proximaEstrategia(pedida);
    if (!estrategia) throw new Error("O tema mudou enquanto o robô pensava.");
    // as reprovadas também contam como já tentadas, para não insistir na mesma cena
    const irmas = pedidas.filter((p: Pedido) => p.pedida === pedida.id);
    const sorteio = encomendar({ pedida, estrategia, recentes: recentes.map((r: Pedido) => r.sorteio) });
    const titulos = [...new Set([...recentes.filter((r: Pedido) => r.titulo).map((r: Pedido) => `${r.titulo}: ${String(r.desenho).slice(0, 90)}`), ...artes.filter((a: Pedido) => !a.excluida_em).slice(0, 80).map((a: Pedido) => a.titulo)])] as string[];
    await anotar({ sorteio, pedida: pedida.id });

    // o gosto da loja: o que vendeu e o que o dono mostrou ou jogou fora. Com o robô publicando sozinho, estar no site não quer dizer nada.
    const doRobo = new Set(recentes.map((r: Pedido) => r.id));
    const vendidos = pedidos.flatMap((p: { itens: Pedido[] }) => (p.itens ?? []).map((i) => i.titulo));
    const nomesDe = (filtro: (a: Pedido) => unknown) => artes.filter((a: Pedido) => doRobo.has(a.id) && filtro(a)).map((a: Pedido) => a.titulo).slice(0, 15);
    const gosto = {
      sim: [...new Set([...vendidos, ...(robo?.publicar ? [] : nomesDe((a) => a.modelo && !a.excluida_em))])].filter(Boolean).slice(0, 20),
      nao: nomesDe((a) => a.excluida_em),
    };
    const boas = (l: Pedido[]) => l.filter((i) => i.situacao === "pronta" || i.situacao === "gerada");
    // para a IA olhar: as artes da mesma ideia e as últimas da loja
    const vitrine = [...new Set([...boas(irmas).slice(0, 4), ...boas(recentes)].map((i) => i.id))].slice(0, 6)
      .map((outra) => `${env("SUPABASE_URL")}/storage/v1/object/public/caneca-facil/${outra}/arte.webp`);
    const doDono = { sorteio, opcoes, irmas: irmas.map((i: Pedido) => i.ideia).filter((i: Pedido) => i?.titulo) };

    const inspiracao = await linkDaInspiracao(pedida);
    const criador = await perguntar(pedidoDasPropostas({ ...doDono, titulos, recentes }), { inspiracao });
    uso.push({ etapa: "propostas", ...criador.uso });
    const propostas = criador.dados.propostas ?? [];
    if (!propostas.length) throw new Error("O criador não trouxe propostas.");
    const diretor = await perguntar(pedidoDaIdeia({ ...doDono, categorias, propostas, naVitrine: vitrine.length, gosto }), { inspiracao, outras: vitrine, esforco: "high" });
    uso.push({ etapa: "escolha", propostas, notas: diretor.dados.notas, escolhida: diretor.dados.escolhida, ...diretor.uso });
    const ideia = lerIdeia(diretor.dados, { sorteio, categorias });
    const visual = visualDaIdeia(diretor.dados, sorteio);
    await anotar({ ideia, sorteio: visual });

    const medidas = { ...PADRAO.arte, ...config.arte };
    const pixels = pixelsDaArte(medidas.largura, medidas.altura);
    const pedidoDaArte = {
      ...IMAGEM, prompt: montarPromptArte({ comandos: visual.comandos, extra: instrucoesDaArte(ideia), arte: medidas, pixels, solta: "base", ...(inspiracao ? { inspiracoes: 1, usar: "perto" } : {}) }) + "\n\n" + tamanhoDoTexto(visual) + "\n\n" + ACABAMENTO,
      size: pixels.tamanho, output_format: "webp", output_compression: 95, background: "opaque", n: 1,
    };
    const r = inspiracao ? await openai("images/edits", await comInspiracao(pedidoDaArte, inspiracao)) : await openai("images/generations", pedidoDaArte);
    uso.push({ etapa: "arte", ...r.usage });
    const imagem = r.data?.[0]?.b64_json;
    if (!imagem) throw new Error("A OpenAI não devolveu a imagem");
    await guardarPublico(`${id}/arte.webp`, emBytes(imagem));

    const revisao = await perguntar(pedidoDaRevisao(ideia, vitrine.length, sorteio), { imagem, inspiracao, outras: vitrine });
    uso.push({ etapa: "revisão", nota: revisao.dados.nota, interesse: revisao.dados.interesse, problemas: revisao.dados.problemas, ...revisao.uso });
    const motivo = motivoDaRecusa(ideia, revisao.dados, opcoes.nota);
    await anotar({ motivo, situacao: motivo ? "reprovada" : "gerada", ideia: { ...ideia, medidas, campos: camposComLugar(ideia.campos, revisao.dados.areas) } });
  } catch (erro) {
    console.error("[caneca-robo]", id, erro);
    await anotar({ situacao: "falhou", motivo: erro instanceof Error ? erro.message.slice(0, 200) : "Erro inesperado" }).catch(() => {});
  }
}

/** Ensaio do modo fiel com uma imagem da fila. Não mexe na fila, no acervo nem na loja: a arte fica no balde privado. */
async function ensaiar(pedido: Pedido, req: Request) {
  const opcoes = normalizarOpcoes((await comChave(req)).opcoes);
  if (!/^[0-9a-f-]{36}$/.test(String(pedido.tema))) throw new Erro(400, "Falta o tema.");
  const [tema] = await banco(`${TEMAS}&id=eq.${pedido.tema}`);
  const inspiracao = tema && await linkDaInspiracao(tema);
  if (!inspiracao) throw new Erro(404, "Este tema não tem imagem.");
  const { dados: plano } = await perguntar(pedidoDoPlanoFiel({ opcoes }), { inspiracao, esforco: "medium" });
  const arte = plano.artes[0];
  const pixels = pixelsDaArte(PADRAO.arte.largura, PADRAO.arte.altura);
  const prompt = [montarPromptArte({ comandos: comandosFieis(plano, arte), arte: PADRAO.arte, pixels, solta: "base", inspiracoes: 1, usar: "fiel" }), plano.textos.length > 0 && LETRA_FIEL, ACABAMENTO].filter(Boolean).join("\n\n");
  const r = await openai("images/edits", await comInspiracao({ ...IMAGEM, prompt, size: pixels.tamanho, output_format: "webp", output_compression: 95, background: "opaque", n: 1 }, inspiracao));
  const imagem = r.data?.[0]?.b64_json;
  if (!imagem) throw new Error("A OpenAI não devolveu a imagem");
  const caminho = `robo/ensaio-${sortear()}.webp`;
  await guardarArte(caminho, emBytes(imagem));
  const ideia = { titulo: arte.titulo, desenho: arte.desenho, textos: plano.textos, campos: [] };
  const { dados: revisao } = await perguntar(pedidoDaRevisao(ideia, 0, { imagem: tema.imagem, jeito: "letras como na inspiração" }), { imagem, inspiracao });
  return { plano, motivo: motivoDaRecusa(ideia, revisao, opcoes.nota), revisao, caminho, inspiracao, arte: (await linksDasArtes([caminho]))[caminho] };
}

async function comChave(req: Request) {
  const [ajustes] = await banco("caneca_facil_robo_ajustes?select=chave,opcoes,acelerado_ate&id=eq.1");
  if (!ajustes || req.headers.get("x-robo") !== ajustes.chave) throw new Erro(403, "Só o relógio pode chamar.");
  return ajustes;
}

/** Responde já e continua em segundo plano: a arte leva uns 2 minutos. */
async function emSegundoPlano(trabalho: Promise<unknown>) {
  const fundo = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (fundo) fundo.waitUntil(trabalho); else await trabalho;
}

/** O relógio chama toda hora; `agora` é o botão do admin, que não espera o intervalo. */
async function criar(pedido: Pedido, req: Request) {
  const ajustes = await comChave(req);
  const opcoes = normalizarOpcoes(ajustes.opcoes);
  const { minutos, porDia } = ritmo(opcoes, ajustes.acelerado_ate);
  if (pedido.agora !== true) {
    // a folga cobre um atraso do relógio, que bate a cada 20 minutos
    const desde = new Date(Date.now() - (minutos - Math.min(15, minutos / 4)) * 60e3).toISOString();
    if ((await banco(`caneca_facil_robo?select=id&criado_em=gt.${desde}&limit=1`)).length) return { id: null };
  }
  const [ideias, artes] = await Promise.all([banco(TEMAS), banco(ARTES_DOS_TEMAS)]);
  if (!proximaIdeia(ideias, artes)) {
    if (pedido.agora === true) throw new Erro(409, "Não há tema na fila. Inclua um tema ou aumente a quantidade de artes.");
    return { id: null }; // sem tema, o robô espera
  }
  const id = await banco("rpc/caneca_facil_robo_vez", { p_limite: porDia });
  if (!id) throw new Erro(429, "O limite de hoje acabou.");
  await emSegundoPlano(criarArte(id, opcoes));
  return { id };
}

const comCracha = (fn: (pedido: Pedido) => Promise<unknown>) => async (pedido: Pedido) => {
  if (!await crachaValido(pedido.cracha, "caneca-robo")) throw new Erro(403, "Só o robô do GitHub pode chamar.");
  return fn(pedido);
};

async function pendentes() {
  const linhas = await banco(`caneca_facil_robo?select=id,tentativas,medidas:ideia->medidas&situacao=eq.gerada&tentativas=lt.${TENTATIVAS}&order=criado_em&limit=3`);
  for (const l of linhas) await banco(`caneca_facil_robo?id=eq.${l.id}`, { tentativas: l.tentativas + 1 }, "PATCH");
  const [ajustes] = await banco("caneca_facil_robo_ajustes?select=ligado,acelerado_ate&id=eq.1");
  return { esperar: Boolean(ajustes?.ligado) && acelerado(ajustes.acelerado_ate), itens: linhas.map(({ id, medidas }: Pedido) => ({ id, medidas, arte: `${id}/arte.webp` })) };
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

atender({ ensaiar, criar, planejar, pendentes: comCracha(pendentes), concluir: comCracha(concluir) });
