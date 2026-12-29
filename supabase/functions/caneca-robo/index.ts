// Robô de artes: de hora em hora cria uma caneca sozinho. Fica à parte das outras funções: se parar, o site segue normal.
// 0. planejar: a IA analisa cada tema da equipe e traça uma estratégia para cada arte pedida.
// 1. criar: o relógio do banco chama; pega a próxima estratégia; a IA propõe, escolhe a melhor proposta, desenha (ideias.js). A arte pronta já aparece na loja: o dono tira, no admin, a que não gostar.
// À parte: modelos para a página de empresas, poucos por dia (empresas.js e loja/modelos-empresas.js).
// 2. pendentes e concluir: o robô do GitHub (robo/acabar.mjs) faz as fotos e o vídeo da caneca e guarda tudo.

import { PADRAO, pixelsDaArte } from "../../../site/lib/medidas.js";
import { montarPromptArte } from "../../../site/lib/prompt.js";
import { normalizarConfig } from "../../../site/lib/acervo.js";
import { acelerado, andamento, empresasDevidas, normalizarOpcoes, proximaEstrategia, proximaIdeia, ritmo } from "../../../site/lib/robo.js";
import { Erro, atender, banco, bancoTudo, chaveOpenAI, env, guardarPublico, linksDasArtes } from "../_comum/base.ts";
import { crachaValido } from "../_comum/github.ts";
import { outrasCategorias } from "../../../site/lib/categorias.js";
import { acabamentoDe, letraNaMedida, comandosDaImagem, ideiaDaImagem, lerPlanoDaImagem, pedidoDaImagem, camposComLugar, categoriasDoRobo, encomendar, instrucoesDaArte, lerEstrategias, lerIdeia, pedidoDaIdeia, pedidoDasAreas, pedidoDasEstrategias, pedidoDasPropostas, visualDaIdeia, soLetra, LETRA_SEM_FALHA } from "./ideias.js";
import { arquivoDaArte } from "../../../loja/artes-prontas.js";
import { CIDADES_DOS_MODELOS, logoDoModelo, montarModelo, proximaPauta } from "../../../loja/modelos-empresas.js";
import { PIXELS, lerCidade, perguntaDaCidade, promptDaArte } from "../caneca-loja/artes.js";
import { TAMANHO_DA_LOGO, lerMarca, nomeCerto, pedidoDaLeitura, pedidoDaMarca, promptDaLogo } from "./empresas.js";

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
    signal: AbortSignal.timeout(caminho.startsWith("images/") ? 100_000 : 150_000), // a imagem sai em segundos: se empacar, dá tempo de anotar a falha,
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

const TEMAS = "caneca_facil_robo_ideias?select=*&order=criada_em,id";
/** Só o que decide de quem é a vez: com milhares de temas, os planos inteiros pesariam em cada chamada. */
const FILA = "caneca_facil_robo_ideias?select=id,quantas,ativa&order=criada_em,id";
const ARTES_DOS_TEMAS = "caneca_facil_robo?select=pedida,situacao,estrategia:sorteio->estrategia->>id&pedida=not.is.null&order=criado_em.desc,id";
const RECENTES = "caneca_facil_robo?select=id,situacao,sorteio,titulo:ideia->>titulo,desenho:ideia->>desenho&order=criado_em.desc&limit=80";

/** Link temporário da imagem de inspiração de um tema, para a IA ver. */
async function linkDaInspiracao(tema: Pedido): Promise<string | undefined> {
  if (!tema.imagem) return undefined;
  const link = (await linksDasArtes([tema.imagem as string]))[tema.imagem as string];
  if (!link) throw new Error("A imagem de inspiração não está mais guardada.");
  return link;
}

function categoriasDaLoja(ajustes?: Pedido): string[] {
  const categorias = categoriasDoRobo(normalizarConfig(ajustes?.dados).categorias);
  return categorias.length ? categorias : ["Frases"];
}

/** Pensa as estratégias que faltam a um tema e guarda. Devolve o tema como ficou. */
async function planejarTema(id: string, opcoes: ReturnType<typeof normalizarOpcoes>, artes: Pedido[], recentes: Pedido[]) {
  const ler = async () => andamento(await banco(`${TEMAS}&id=eq.${id}`), artes)[0];
  const tema = await ler();
  if (!tema?.planejar) return tema;
  const daImagem = async () => {
    const [ajustes] = await banco("caneca_facil_ajustes?select=dados&id=eq.1");
    const plano = { quantas: tema.planejar, detalhes: tema.detalhes ?? {}, opcoes, ja: tema.estrategias, categorias: categoriasDaLoja(ajustes) };
    return lerPlanoDaImagem((await perguntar(pedidoDaImagem(plano), { inspiracao: await linkDaInspiracao(tema) })).dados, plano);
  };
  const doTema = async () => lerEstrategias((await perguntar(pedidoDasEstrategias({ tema: tema.texto, orientacoes: tema.orientacoes, troca: tema.detalhes?.troca, quantas: tema.planejar, opcoes, ja: tema.estrategias, recentes: recentes.map((r) => r.sorteio).filter(Boolean) }), { esforco: "high" })).dados, tema.planejar);
  const { estrategias, ...leitura } = await (tema.imagem ? daImagem() : doTema());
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
    const [temas, artes, recentes] = await Promise.all([bancoTudo(TEMAS), bancoTudo(ARTES_DOS_TEMAS), banco(RECENTES)]);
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
    const [todas, [ajustes], artes, ideias, pedidas, pedidos] = await Promise.all([
      banco(RECENTES),
      banco("caneca_facil_ajustes?select=dados&id=eq.1"),
      banco("caneca_facil_artes?select=id,titulo,modelo,excluida_em&order=criado_em.desc&limit=200"),
      bancoTudo(FILA),
      bancoTudo(ARTES_DOS_TEMAS),
      banco("caneca_facil_pedidos?select=itens&teste=is.false&order=criado_em.desc&limit=100"),
    ]);
    const recentes = todas.filter((r: Pedido) => r.id !== id);
    const config = normalizarConfig(ajustes?.dados);
    const categorias = categoriasDaLoja(ajustes);
    const daVez = proximaIdeia(ideias, pedidas);
    let pedida = daVez && andamento(await banco(`${TEMAS}&id=eq.${daVez.id}`), pedidas)[0];
    if (!pedida) throw new Error("A lista de temas está vazia.");
    if (!proximaEstrategia(pedida)) pedida = await planejarTema(pedida.id, opcoes, pedidas, recentes);
    const estrategia = pedida && proximaEstrategia(pedida);
    if (!estrategia) throw new Error("O tema mudou enquanto o robô pensava.");
    // as que falharam também contam como já tentadas, para não insistir na mesma cena
    const irmas: Pedido[] = await banco(`caneca_facil_robo?select=id,situacao,ideia&pedida=eq.${pedida.id}&order=criado_em.desc&limit=60`);
    const sorteio = encomendar({ pedida, estrategia, recentes: recentes.map((r: Pedido) => r.sorteio) });
    const titulos = [...new Set([...recentes.filter((r: Pedido) => r.titulo).map((r: Pedido) => `${r.titulo}: ${String(r.desenho).slice(0, 90)}`), ...artes.filter((a: Pedido) => !a.excluida_em).slice(0, 80).map((a: Pedido) => a.titulo)])] as string[];
    await anotar({ sorteio, pedida: pedida.id });

    // o gosto da loja: o que vendeu e o que o dono mostrou ou jogou fora.
    const doRobo = new Set(recentes.map((r: Pedido) => r.id));
    const vendidos = pedidos.flatMap((p: { itens: Pedido[] }) => (p.itens ?? []).map((i) => i.titulo));
    const nomesDe = (filtro: (a: Pedido) => unknown) => artes.filter((a: Pedido) => doRobo.has(a.id) && filtro(a)).map((a: Pedido) => a.titulo).slice(0, 15);
    const gosto = {
      sim: [...new Set([...vendidos, ...nomesDe((a) => a.modelo && !a.excluida_em)])].filter(Boolean).slice(0, 20),
      nao: nomesDe((a) => a.excluida_em),
    };
    const boas = (l: Pedido[]) => l.filter((i) => i.situacao === "pronta" || i.situacao === "gerada");
    // para a IA olhar: as artes da mesma ideia e as últimas da loja
    const vitrine = [...new Set([...boas(irmas).slice(0, 4), ...boas(recentes)].map((i) => i.id))].slice(0, 6)
      .map((outra) => `${env("SUPABASE_URL")}/storage/v1/object/public/caneca-facil/${outra}/arte.webp`);
    const doDono = { sorteio, opcoes, irmas: irmas.map((i: Pedido) => i.ideia).filter((i: Pedido) => i?.titulo) };

    const inspiracao = sorteio.fiel && soLetra(sorteio.fiel) ? undefined : await linkDaInspiracao(pedida);
    let ideia, visual;
    if (sorteio.fiel) {
      ideia = ideiaDaImagem(sorteio, categorias);
      const { outras: _o, fiel, ...resto } = sorteio;
      visual = { ...resto, padrao: fiel.padrao || false, arrumada: fiel.arrumada === true, cores: fiel.cores, letras: fiel.letras, comandos: comandosDaImagem(fiel) };
    } else {
      const criador = await perguntar(pedidoDasPropostas({ ...doDono, titulos, recentes }));
      uso.push({ etapa: "propostas", ...criador.uso });
      const propostas = criador.dados.propostas ?? [];
      if (!propostas.length) throw new Error("O criador não trouxe propostas.");
      const diretor = await perguntar(pedidoDaIdeia({ ...doDono, categorias, propostas, naVitrine: vitrine.length, gosto }), { outras: vitrine, esforco: "high" });
      uso.push({ etapa: "escolha", propostas, notas: diretor.dados.notas, escolhida: diretor.dados.escolhida, ...diretor.uso });
      ideia = lerIdeia(diretor.dados, { sorteio, categorias });
      visual = visualDaIdeia(diretor.dados, sorteio);
    }
    await anotar({ ideia, sorteio: visual });

    const medidas = { ...PADRAO.arte, ...config.arte };
    const pixels = pixelsDaArte(medidas.largura, medidas.altura);
    const padrao = sorteio.fiel?.padrao || false; // true: miúda; "faixa": cheia
    const estampa = Boolean(padrao);
    const pedidoDaArte = {
      ...IMAGEM, prompt: montarPromptArte({ comandos: visual.comandos, extra: instrucoesDaArte(ideia, estampa || sorteio.fiel?.arrumada === true), arte: medidas, pixels, solta: padrao === "faixa" ? "faixa" : estampa ? "padrao" : "base", textoLivre: !ideia.textos.length || Boolean(sorteio.fiel?.letreiro), ...(inspiracao ? { inspiracoes: 1, usar: "fiel" } : {}) }) + "\n\n" + letraNaMedida(ideia.textos, ideia.campos.find((c: Pedido) => c.tipo === "nome")?.atual as string, Boolean(inspiracao), sorteio.fiel?.letreiro) + "\n\n" + acabamentoDe(padrao, sorteio.fiel?.arrumada === true, ideia.textos.length > 0) + (ideia.textos.length ? "\n\n" + LETRA_SEM_FALHA : ""),
      size: pixels.tamanho, output_format: "webp", output_compression: 95, background: "opaque", n: 1,
    };
    const r = inspiracao ? await openai("images/edits", await comInspiracao(pedidoDaArte, inspiracao)) : await openai("images/generations", pedidoDaArte);
    uso.push({ etapa: "arte", ...r.usage });
    const imagem = r.data?.[0]?.b64_json;
    if (!imagem) throw new Error("A OpenAI não devolveu a imagem");
    await guardarPublico(`${id}/arte.webp`, emBytes(imagem));

    let areas = [];
    if (ideia.campos.length) try { // sem o lugar, a personalização ainda funciona: a arte não se perde por isso
      const achou = await perguntar(pedidoDasAreas(ideia.campos), { imagem });
      uso.push({ etapa: "áreas", ...achou.uso });
      areas = achou.dados.areas;
    } catch (erro) { console.error("[caneca-robo] áreas", id, erro); }
    await anotar({ situacao: "gerada", ideia: { ...ideia, medidas, campos: camposComLugar(ideia.campos, areas) } });
  } catch (erro) {
    console.error("[caneca-robo]", id, erro);
    await anotar({ situacao: "falhou", motivo: erro instanceof Error ? erro.message.slice(0, 200) : "Erro inesperado" }).catch(() => {});
  }
}

// ---------- modelos para empresas ----------
const MODELOS = "caneca_facil_empresas_modelos";

/** Desenha e devolve o WebP em base64. */
async function desenhar(prompt: string, size: string, uso: unknown[], etapa: string): Promise<string> {
  const r = await openai("images/generations", { ...IMAGEM, prompt, size, output_format: "webp", output_compression: 95, background: "opaque", n: 1 });
  uso.push({ etapa, ...r.usage });
  if (!r.data?.[0]?.b64_json) throw new Error("A OpenAI não devolveu a imagem");
  return r.data[0].b64_json;
}

/** O que existe de verdade na cidade: guardado na primeira vez, e o mesmo que a loja usa (caneca-loja). */
async function conhecerCidade(chave: string, uso: unknown[]) {
  const [, nome, uf] = CIDADES_DOS_MODELOS.find(([c]) => c === chave)!;
  const [guardada] = await banco(`caneca_facil_cidades?select=dados&chave=eq.${chave}`);
  if (guardada) return { nome, uf, ...lerCidade(guardada.dados) };
  const r = await perguntar(perguntaDaCidade(nome, uf), { esforco: "low" });
  uso.push({ etapa: "cidade", ...r.uso });
  const dados = lerCidade(r.dados);
  await banco("caneca_facil_cidades", { chave, dados }).catch(() => {});
  return { nome, uf, ...dados };
}

/** Uma marca inventada com a logo dela e o outro lado da caneca. As fotos vêm depois, no GitHub. */
async function criarModeloDeEmpresa(id: string) {
  const uso: unknown[] = [];
  const anotar = (mudancas: Pedido) => banco(`${MODELOS}?id=eq.${id}`, { ...mudancas, uso }, "PATCH");
  try {
    const feitos: Pedido[] = await banco(`${MODELOS}?select=pauta,titulo&id=neq.${id}&situacao=neq.falhou&order=criado_em.desc&limit=200`);
    const pauta = proximaPauta(feitos.map((f) => f.pauta));
    await anotar({ pauta });
    const pergunta = await perguntar(pedidoDaMarca(pauta, feitos.map((f) => f.titulo as string).filter(Boolean).slice(0, 60)));
    uso.push({ etapa: "marca", ...pergunta.uso });
    const marca = lerMarca(pergunta.dados, pauta);
    await anotar({ titulo: marca.nome });

    // a logo com o nome escrito; se a IA errar uma letra, fica só o símbolo e o nome entra em letra de verdade
    const daLogo = async () => {
      const comNome = await desenhar(promptDaLogo(marca, true), TAMANHO_DA_LOGO, uso, "logo");
      const lida = await perguntar(pedidoDaLeitura, { imagem: comNome, esforco: "low" });
      uso.push({ etapa: "leitura da logo", lido: lida.dados.escrito, ...lida.uso });
      if (nomeCerto(marca.nome, lida.dados.escrito)) return { logo: comNome, logoComNome: true };
      return { logo: await desenhar(promptDaLogo(marca, false), TAMANHO_DA_LOGO, uso, "símbolo"), logoComNome: false };
    };
    const doLado2 = async () => {
      if (!pauta.arte) return "";
      const pedido = { tipo: pauta.arte, chave: pauta.chave, traco: pauta.traco, ideia: "" };
      const imagem = await desenhar(promptDaArte(pedido, pauta.arte === "cidade" ? await conhecerCidade(pauta.chave, uso) : undefined), PIXELS.tamanho, uso, "arte");
      const arteId = crypto.randomUUID();
      await guardarPublico(arquivoDaArte(arteId), emBytes(imagem));
      await banco("caneca_facil_empresas_artes", { id: arteId, tipo: pedido.tipo, chave: pedido.chave, traco: pedido.traco }); // serve também a quem monta a caneca do zero
      return arteId;
    };
    const [{ logo, logoComNome }, arteId] = await Promise.all([daLogo(), doLado2()]);
    await guardarPublico(logoDoModelo(id), emBytes(logo));
    await anotar({ situacao: "gerada", dados: montarModelo(id, pauta, marca, { arteId, logoComNome }) });
  } catch (erro) {
    console.error("[caneca-robo] empresa", id, erro);
    await anotar({ situacao: "falhou", motivo: erro instanceof Error ? erro.message.slice(0, 200) : "Erro inesperado" }).catch(() => {});
  }
}

/** Abre a vez de um modelo de empresa, se um já deveria ter saído hoje. As que falham são refeitas, até o dobro do combinado. */
async function vezDaEmpresa(porDia: number, agora = false): Promise<string | null> {
  await banco(`${MODELOS}?situacao=eq.criando&criado_em=lt.${new Date(Date.now() - 15 * 60e3).toISOString()}`, { situacao: "falhou", motivo: "Demorou demais e foi interrompido" }, "PATCH");
  return banco("rpc/caneca_facil_empresas_vez", { p_devidos: agora ? 1000 : empresasDevidas(porDia), p_limite: agora ? 40 : porDia * 2 });
}

/** O botão do admin: um modelo a mais, fora da conta do dia. */
async function criarEmpresa(_: Pedido, req: Request) {
  await comChave(req);
  const id = await vezDaEmpresa(0, true);
  if (!id) throw new Erro(429, "O limite de hoje acabou.");
  await emSegundoPlano(criarModeloDeEmpresa(id));
  return { id };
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
  // os modelos de empresa têm a conta deles: não esperam o intervalo nem tomam a vez das outras artes
  if (pedido.agora !== true) {
    const empresa = await vezDaEmpresa(opcoes.empresas).catch((erro) => { console.error("[caneca-robo] vez da empresa", erro); return null; });
    if (empresa) await emSegundoPlano(criarModeloDeEmpresa(empresa));
  }
  const { minutos, porDia } = ritmo(opcoes, ajustes.acelerado_ate);
  if (pedido.agora !== true) {
    // a folga cobre um atraso do relógio, que bate a cada 20 minutos
    const desde = new Date(Date.now() - (minutos - Math.min(15, minutos / 4)) * 60e3).toISOString();
    if ((await banco(`caneca_facil_robo?select=id&criado_em=gt.${desde}&limit=1`)).length) return { id: null };
  }
  // o servidor às vezes corta uma criação no meio: sem isto ela ficava "criando" para sempre, e o tema não voltava para a fila
  await banco(`caneca_facil_robo?situacao=eq.criando&criado_em=lt.${new Date(Date.now() - 15 * 60e3).toISOString()}`, { situacao: "falhou", motivo: "Demorou demais e foi interrompida" }, "PATCH");
  const [ideias, artes] = await Promise.all([bancoTudo(FILA), bancoTudo(ARTES_DOS_TEMAS)]);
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

async function pendentes(pedido: Pedido) {
  const linhas = await banco(`caneca_facil_robo?select=id,tentativas,medidas:ideia->medidas&situacao=eq.gerada&tentativas=lt.${TENTATIVAS}&order=criado_em&limit=3`);
  for (const l of linhas) await banco(`caneca_facil_robo?id=eq.${l.id}`, { tentativas: l.tentativas + 1 }, "PATCH");
  const [ajustes] = await banco("caneca_facil_robo_ajustes?select=acelerado_ate&id=eq.1");
  const empresas = pedido.empresas === true ? await banco(`${MODELOS}?select=id,tentativas,dados&situacao=eq.gerada&tentativas=lt.${TENTATIVAS}&order=criado_em&limit=4`) : [];
  for (const m of empresas) await banco(`${MODELOS}?id=eq.${m.id}`, { tentativas: m.tentativas + 1 }, "PATCH");
  // o plantão não depende de o robô estar ligado: uma pausa curta o derrubava, e ninguém o chamava de volta
  return { esperar: acelerado(ajustes?.acelerado_ate), empresas: empresas.map(({ id, dados }: Pedido) => ({ id, dados })), itens: linhas.map(({ id, medidas }: Pedido) => ({ id, medidas, arte: `${id}/arte.webp` })) };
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
  const [jaExiste] = await banco(`caneca_facil_artes?select=id&id=eq.${id}`);
  if (!jaExiste) {
    const [ajustes] = await banco("caneca_facil_ajustes?select=dados&id=eq.1");
    await banco("caneca_facil_artes", {
      outras_categorias: outrasCategorias(ideia, categoriasDaLoja(ajustes)),
      id, titulo: ideia.titulo, categoria: ideia.categoria, tags: ideia.tags, medidas: ideia.medidas, comandos: sorteio.comandos, extra: instrucoesDaArte(ideia, Boolean(sorteio.padrao || sorteio.arrumada)),
      personalizar: ideia.campos, mockup_dir: Boolean(pedido.mockup_dir), video, fotos_loja: caminhos, modelo: true, // o dono pediu: já nasce publicada, e ele tira do site a que não gostar
    });
  }
  await banco(`caneca_facil_robo?id=eq.${id}`, { situacao: "pronta" }, "PATCH");
  return { titulo: ideia.titulo };
}

/** As duas fotos da caneca, uma de cada lado: o modelo já aparece na página de empresas. */
async function concluirEmpresa(pedido: Pedido) {
  const id = typeof pedido.id === "string" && /^[0-9a-f-]{36}$/.test(pedido.id) ? pedido.id : "";
  const [linha] = id ? await banco(`${MODELOS}?select=id,titulo&id=eq.${id}&situacao=eq.gerada`) : [];
  if (!linha) throw new Erro(404, "Este modelo não está esperando.");
  const fotos = (Array.isArray(pedido.fotos) ? pedido.fotos : []).slice(0, 2).map((f) => arquivo(f));
  if (fotos.length !== 2) throw new Erro(400, "Faltam as fotos.");
  const nome = crypto.randomUUID().slice(0, 8), caminhos = fotos.map((_, i) => `empresas/modelos/${id}-${nome}-${i + 1}.webp`);
  for (const [i, f] of fotos.entries()) await guardarPublico(caminhos[i], f);
  await banco(`${MODELOS}?id=eq.${id}`, { situacao: "pronta", fotos: caminhos }, "PATCH");
  return { titulo: linha.titulo };
}

atender({ criar, criar_empresa: criarEmpresa, planejar, pendentes: comCracha(pendentes), concluir: comCracha(concluir), concluir_empresa: comCracha(concluirEmpresa) });
