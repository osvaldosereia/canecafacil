import { PADRAO, PREDEFINICOES, pixelsDaArte, planoFolha, formatarCm, medidaValida, ladoDaArte } from "./lib/medidas.js";
import { montarPromptArte, montarPromptLado, montarPromptAjuste, montarPromptArea, montarPromptMockup } from "./lib/prompt.js";
import { chamar, urlArquivo } from "./lib/nuvem.js";
import { MEUS, listarComandos, agruparComandos, ordemDosGrupos, regrasDosComandos, avisosDeCombinacao, secaoDoGrupo, NOMES_SECOES, SECAO_MEUS, renomearGrupo, excluirGrupo } from "./lib/comandos.js";
import {
  normalizarConfig, filtrarItens, contarPorCategoria, contarTags,
} from "./lib/acervo.js";
import {
  blobParaBase64, base64ParaBlob, prepararInspiracao, rascunhoEspelhado, metadesDaArte, miniatura, marcarArea, baixarJpg, baixarParte,
} from "./lib/imagem.js";
import { abrirImpressao, imprimirTeste, ligarImpressao } from "./impressao.js";
import { ligarCatalogo, carregarCatalogo, guardarNoCatalogo, videoNoCatalogo, nomeNoCatalogo } from "./catalogo.js";
import { guardarVideo, ligarVideo, mostrarVideo, videoNaFila, cancelarVideo, temVideoNaFila, porcento, avisarVideoVindo, rotuloDoVideo, criarVideoDaGuardada } from "./video.js";
import {
  NOMES, projeto, usarFerramenta, geradaAtual, alvo, camadaAtiva, temArte, limparProjeto, adicionarVersao, comporArte, renderEditor, ligarEditor, marcaAtual, tirarMarca,
} from "./editor.js";
import { areaDoAlvo, imagemAtual, temConteudo } from "./lib/composicao.js";
import { semAcento } from "./lib/texto.js";
import { normalizarTags } from "./lib/modelo.js";
import { abrirModelo, ligarModelo } from "./modelo.js";
import { fotosDaCaneca, fotosDeVitrine } from "./lib/giro.js";
import { barraDeRolagem, el, icone, aviso, ocupado, perguntar, escolherParte, ligarJanelas } from "./ui.js";
import { marcarMenu, montarMenu } from "./menu.js";

const MAX_INSPIRACOES = 4;

const $ = (s) => document.querySelector(s);
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const gravar = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const estado = {
  config: normalizarConfig(null),
  itens: [],
  carregado: false,
  marcados: new Set(ler("caneca.marcados", [])),
  grupo: ler("caneca.grupo", null), // categoria de comandos aberta
  gerenciar: false, // mostra os botões de editar e apagar comandos
  fotos: { "3d": {}, ia: {} }, // de cada tipo: { esq: { blob, url }, dir: { blob, url } }; só os lados com foto
  tipoFoto: "3d", // o que aparece no mockup; um lado sem foto da IA mostra a 3D
  video: null, // vídeo girando da arte em edição (Blob)
  videoVindo: null, // o mesmo vídeo, ainda sendo criado em segundo plano
  salvo: true,
  filtro: { busca: "", categoria: "", tag: "", modelos: false },
};

// ---------- navegação ----------
const ABAS = ["criar", "vitrine", "ajustes"];
function irPara(aba) {
  marcarMenu(aba);
  for (const s of document.querySelectorAll(".aba")) s.hidden = s.id !== `aba-${aba}`;
  if (location.hash !== `#${aba}`) history.replaceState(null, "", `#${aba}`);
  if (aba === "vitrine") renderVitrine();
  window.scrollTo(0, 0);
}

/** No celular a aba Criar tem duas etapas ("pedido" e "arte"); no computador as duas ficam à vista. */
function irPasso(passo) {
  $("#aba-criar").dataset.passo = passo;
  for (const b of document.querySelectorAll("[data-ir-passo]")) b.setAttribute("aria-pressed", String(b.dataset.irPasso === passo));
}

const semMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const mostrar = (seletor) => $(seletor).scrollIntoView({ behavior: semMovimento() ? "auto" : "smooth", block: "start" });

function mostrarArte() {
  irPasso("arte");
  usarFerramenta("corrigir");
  mostrar("#resultado");
}

async function blobArquivo(caminho) {
  const r = await fetch(urlArquivo(caminho));
  if (!r.ok) throw new Error("Não consegui baixar o arquivo do acervo. Tente de novo em instantes.");
  return r.blob();
}

// ---------- dados ----------
async function carregarDados() {
  try {
    const { config, itens } = await chamar({ acao: "dados" });
    estado.config = normalizarConfig(config);
    estado.itens = itens || [];
    estado.carregado = true;
  } catch (erro) {
    estado.carregado = true;
    aviso("Não consegui carregar o acervo: " + erro.message, true);
  }
  renderTudo();
  prepararLoja();
}

let preparo = Promise.resolve();
/** Fotos prontas das canecas que estão no site, uma por vez. Sem elas, a loja monta o 3D no aparelho do cliente, que é lento. */
function prepararLoja() {
  preparo = preparo.then(async () => {
    for (const { id } of estado.itens.filter((i) => i.modelo && !i.fotosLoja?.length)) {
      try {
        const { arquivos, medidas } = estado.itens.find((i) => i.id === id);
        const m = medidas || estado.config.arte;
        const fotos = await fotosDeVitrine({ arte: await blobArquivo(arquivos.arte), largura: m.largura, altura: m.altura, lado: ladoDaArte(m) });
        const r = await chamar({ acao: "fotos_loja", id, fotos: await Promise.all(fotos.map(blobParaBase64)) });
        estado.itens = estado.itens.map((i) => (i.id === id ? { ...i, fotosLoja: r.fotos } : i));
      } catch (erro) { console.warn("Foto da loja:", erro); } // a loja ainda sabe fazer a foto
    }
  });
  return preparo;
}

async function salvarConfig(alterar) {
  const anterior = estado.config;
  estado.config = normalizarConfig(alterar(structuredClone(anterior)));
  renderTudo();
  try {
    // parte do que está salvo agora, para não apagar mudança de um colega
    const atual = await chamar({ acao: "dados" });
    const config = normalizarConfig(alterar(normalizarConfig(atual.config)));
    await chamar({ acao: "config", config });
    estado.config = config;
    estado.itens = atual.itens || [];
    renderTudo();
    return true;
  } catch (erro) {
    estado.config = anterior;
    renderTudo();
    aviso("Não salvou: " + erro.message, true);
    return false;
  }
}

// ---------- criar: inspiração (uma lista por camada) ----------
async function adicionarInspiracoes(arquivos) {
  const imagens = [...arquivos].filter((a) => a.type.startsWith("image/"));
  if (!imagens.length) return;
  const lista = camadaAtiva().inspiracoes;
  for (const arquivo of imagens) {
    if (lista.length >= MAX_INSPIRACOES) { aviso(`No máximo ${MAX_INSPIRACOES} imagens de inspiração.`); break; }
    try {
      const blob = await prepararInspiracao(arquivo);
      lista.push({ blob, url: URL.createObjectURL(blob) });
    } catch {
      aviso("Não consegui abrir essa imagem.", true);
    }
  }
  renderInspiracoes();
}

function renderInspiracoes() {
  const lista = camadaAtiva().inspiracoes;
  $("#inspiracoes").replaceChildren(...lista.map((insp, i) => el("figure", {},
    el("img", { src: insp.url, alt: `Inspiração ${i + 1}` }),
    el("button", { class: "x", title: "Remover", "aria-label": `Remover inspiração ${i + 1}`, onclick: () => {
      URL.revokeObjectURL(insp.url);
      lista.splice(i, 1);
      renderInspiracoes();
    } }, icone("fechar")),
  )));
  renderPrevia();
}

/** Troca de modo ou de lado: cada um tem sua inspiração, instrução e edição. */
function renderAlvo() {
  $("#extra").value = camadaAtiva().extra;
  $("#gerar").textContent = projeto.modo === "unica" ? "Gerar arte com IA" : `Gerar ${NOMES[alvo()]} com IA`;
  renderInspiracoes();
  renderEditor();
}

// ---------- criar: comandos ----------
const NOVA_CATEGORIA = "__nova";
const rotulo = (c) => c.nome || c.texto;

function comandosMarcados() {
  return listarComandos(estado.config).filter((c) => estado.marcados.has(c.id));
}

function gravarMarcados() {
  gravar("caneca.marcados", [...estado.marcados]);
}

function alternarComando(id) {
  if (!estado.marcados.delete(id)) estado.marcados.add(id);
  gravarMarcados();
  renderComandos();
  document.querySelector(`#comandos [data-comando="${id}"]`)?.focus({ preventScroll: true });
}

function chipComando(c) {
  const marcado = estado.marcados.has(c.id);
  const chip = el("button", {
    type: "button", class: marcado ? "ativo" : "", title: c.texto, "data-comando": c.id,
    "aria-pressed": String(marcado), onclick: () => alternarComando(c.id),
  }, rotulo(c));
  if (!estado.gerenciar) return chip;
  return el("span", { class: "chip-acoes" }, chip,
    el("button", { type: "button", title: "Editar", "aria-label": `Editar o comando ${rotulo(c)}`, onclick: () => editarComando(c) }, icone("corrigir")),
    el("button", { type: "button", title: "Excluir", "aria-label": `Excluir o comando ${rotulo(c)}`, onclick: () => apagarComando(c) }, icone("lixo")));
}

function abrirGrupo(grupo) {
  estado.grupo = grupo;
  gravar("caneca.grupo", grupo);
  renderComandos();
}

const contarMarcados = (itens) => itens.filter((c) => estado.marcados.has(c.id)).length;
const ultimoDaSecao = {}; // ao voltar a uma seção, reabre a categoria em que estava

function botaoSecao(secao, grupos) {
  const aberta = secao === secaoDoGrupo(estado.config, estado.grupo);
  const marcados = grupos.reduce((n, g) => n + contarMarcados(g.itens), 0);
  return el("button", {
    type: "button", class: aberta ? "ativo" : "", "aria-pressed": String(aberta), "data-secao": secao,
    onclick: () => {
      if (aberta) return;
      ultimoDaSecao[secaoDoGrupo(estado.config, estado.grupo)] = estado.grupo;
      abrirGrupo((grupos.find((g) => g.grupo === ultimoDaSecao[secao]) ?? grupos[0]).grupo);
      $("#grupos").scrollLeft = 0;
      document.querySelector(`[data-secao="${secao}"]`)?.focus({ preventScroll: true });
    },
  }, secao, marcados ? el("span", { class: "conta" }, String(marcados)) : null);
}

function botaoGrupo({ grupo, itens }) {
  const marcados = contarMarcados(itens);
  const aberto = grupo === estado.grupo;
  return el("button", {
    type: "button", class: aberto ? "ativo" : "", "aria-pressed": String(aberto), "data-grupo": grupo,
    onclick: () => { abrirGrupo(grupo); document.querySelector(`[data-grupo="${CSS.escape(grupo)}"]`)?.focus({ preventScroll: true }); },
  }, grupo, marcados ? el("span", { class: "conta" }, String(marcados)) : null);
}

let categoriaNova = ""; // digitada no campo, ainda sem comando
const comandosAgrupados = (busca) => agruparComandos(listarComandos(estado.config), busca, ordemDosGrupos(estado.config));
const nomesDosGrupos = () => [...new Set([MEUS, ...comandosAgrupados().map((g) => g.grupo)])];

function renderGruposSelect() {
  const select = $("#grupo-comando");
  const grupos = nomesDosGrupos();
  const atual = grupos.includes(select.value) || select.value === categoriaNova ? select.value : MEUS;
  if (!grupos.includes(atual)) grupos.push(atual);
  select.replaceChildren(...grupos.map((g) => el("option", { value: g, selected: g === atual }, g)),
    el("option", { value: NOVA_CATEGORIA }, "+ Nova categoria…"));
}

function renderComandos() {
  const busca = $("#busca-comando").value.trim();
  const grupos = comandosAgrupados(busca);
  if (!busca && !grupos.some((g) => g.grupo === estado.grupo)) estado.grupo = grupos[0]?.grupo ?? null;
  const rolagem = $("#grupos").scrollLeft;
  $("#grupos").hidden = Boolean(busca);
  const porSecao = [...NOMES_SECOES, SECAO_MEUS]
    .map((s) => [s, grupos.filter((g) => secaoDoGrupo(estado.config, g.grupo) === s)]).filter(([, lista]) => lista.length);
  $("#secoes").hidden = Boolean(busca);
  $("#secoes").replaceChildren(...porSecao.map(([s, lista]) => botaoSecao(s, lista)));
  const secaoAberta = secaoDoGrupo(estado.config, estado.grupo);
  $("#grupos").replaceChildren(...(porSecao.find(([s]) => s === secaoAberta)?.[1] ?? []).map(botaoGrupo));
  $("#grupos").scrollLeft = rolagem;
  const visiveis = busca ? grupos : grupos.filter((g) => g.grupo === estado.grupo);
  $("#comandos").replaceChildren(...visiveis.flatMap(({ grupo, itens }) => [
    busca ? el("h3", {}, grupo) : null,
    el("div", { class: "chips" }, ...itens.map(chipComando)),
  ]).filter(Boolean));
  if (!grupos.length) $("#comandos").append(el("p", { class: "mini" }, "Nenhum comando encontrado."));
  const marcados = comandosMarcados();
  $("#resumo-marcados").hidden = !marcados.length;
  $("#qtd-marcados").textContent = `${marcados.length} marcado${marcados.length > 1 ? "s" : ""}`;
  $("#marcados").replaceChildren(...marcados.map((c) => el("button", {
    type: "button", title: `Desmarcar: ${c.texto}`, "aria-label": `Desmarcar ${rotulo(c)}`, onclick: () => alternarComando(c.id),
  }, el("span", {}, rotulo(c)), icone("fechar"))));
  const avisos = avisosDeCombinacao(marcados);
  $("#combinacao").hidden = !avisos.length;
  $("#combinacao").replaceChildren(...avisos.map((a) => el("li", {}, a)));
  $("#editar-grupo").hidden = !estado.gerenciar || Boolean(busca) || !estado.grupo;
  $("#editar-grupo").replaceChildren(el("strong", {}, `Categoria: ${estado.grupo}`),
    el("button", { type: "button", onclick: () => renomearCategoria(estado.grupo) }, icone("corrigir"), "Renomear"),
    el("button", { type: "button", onclick: () => excluirCategoria(estado.grupo) }, icone("lixo"), "Excluir"));
  $("#gerenciar").textContent = estado.gerenciar ? "Concluir edição" : "Editar ou excluir comandos e categorias";
  $("#gerenciar").setAttribute("aria-pressed", String(estado.gerenciar));
  const apagados = estado.config.comandosOcultos.length;
  $("#restaurar").hidden = !estado.gerenciar || !apagados;
  $("#restaurar").textContent = `Restaurar os prontos apagados (${apagados})`;
  renderGruposSelect();
  renderPrevia();
}

const novoId = () => "c" + Date.now().toString(36);

async function editarComando(c) {
  const janela = $("#comando");
  $("#comando-nome").value = c.nome;
  $("#comando-texto").value = c.texto;
  $("#comando-grupo").replaceChildren(...nomesDosGrupos().map((g) => el("option", { value: g, selected: g === c.grupo }, g)));
  janela.returnValue = "";
  janela.showModal();
  await new Promise((ok) => janela.addEventListener("close", ok, { once: true }));
  const novo = { nome: $("#comando-nome").value.trim(), texto: $("#comando-texto").value.trim(), grupo: $("#comando-grupo").value };
  if (janela.returnValue !== "sim" || !novo.texto || Object.keys(novo).every((k) => novo[k] === c[k])) return;
  if (c.proprio) {
    await salvarConfig((cfg) => ({ ...cfg, comandosProprios: cfg.comandosProprios.map((x) => (x.id === c.id ? { ...x, ...novo } : x)) }));
    return;
  }
  // um comando pronto alterado vira um da equipe e esconde o original
  const copia = { id: novoId(), base: c.id, ...novo };
  if (estado.marcados.delete(c.id)) estado.marcados.add(copia.id);
  gravarMarcados();
  await salvarConfig((cfg) => ({ ...cfg, comandosProprios: [...cfg.comandosProprios, copia] }));
}

async function renomearCategoria(grupo) {
  const nome = await perguntar({ titulo: "Renomear categoria", texto: "Se já existir uma com o nome novo, as duas se juntam.", ok: "Salvar", campo: grupo, maximo: 40 });
  if (!nome || nome === grupo) return;
  const comando = listarComandos(estado.config).find((c) => c.grupo === grupo);
  if (!await salvarConfig((cfg) => renomearGrupo(cfg, grupo, nome))) return;
  abrirGrupo(listarComandos(estado.config).find((c) => c.id === comando.id)?.grupo ?? nome); // continua na mesma categoria
}

async function excluirCategoria(grupo) {
  const saem = listarComandos(estado.config).filter((c) => c.grupo === grupo);
  const proprios = saem.filter((c) => c.proprio && !c.base).length;
  const texto = `${saem.length} comando${saem.length > 1 ? "s saem" : " sai"} da lista para toda a equipe.${proprios ? ` ${proprios} criado${proprios > 1 ? "s" : ""} por vocês não volta${proprios > 1 ? "m" : ""}; os que vieram prontos podem ser restaurados.` : " Dá para restaurar depois."}`;
  if (!await perguntar({ titulo: `Excluir a categoria "${grupo}"?`, texto, ok: "Excluir", perigo: true })) return;
  for (const c of saem) estado.marcados.delete(c.id);
  gravarMarcados();
  await salvarConfig((cfg) => excluirGrupo(cfg, grupo));
}

async function apagarComando(c) {
  if (!await perguntar({ titulo: `Excluir "${rotulo(c)}"?`, texto: "O comando some para toda a equipe.", ok: "Excluir", perigo: true })) return;
  estado.marcados.delete(c.id);
  gravarMarcados();
  const pronto = c.proprio ? c.base : c.id; // o que passa a contar como apagado
  await salvarConfig((cfg) => ({
    ...cfg,
    comandosProprios: cfg.comandosProprios.filter((x) => x.id !== c.id),
    comandosOcultos: pronto ? [...cfg.comandosOcultos, pronto] : cfg.comandosOcultos,
  }));
}

async function criarComando(evento) {
  evento.preventDefault();
  const texto = $("#texto-comando").value.trim();
  if (!texto) return;
  const comando = { id: novoId(), nome: "", texto, grupo: $("#grupo-comando").value };
  $("#texto-comando").value = "";
  estado.marcados.add(comando.id);
  estado.grupo = comando.grupo;
  gravarMarcados();
  await salvarConfig((cfg) => ({ ...cfg, comandosProprios: [...cfg.comandosProprios, comando] }));
}

async function escolherGrupo(evento) {
  const select = evento.target;
  if (select.value !== NOVA_CATEGORIA) return;
  select.value = MEUS;
  const nome = await perguntar({ titulo: "Nome da nova categoria", ok: "Criar", campo: "", maximo: 40 });
  if (!nome) return;
  categoriaNova = nome;
  select.prepend(el("option", { value: nome }, nome));
  select.value = nome;
}

/** Medida (mm) e prompt do que será gerado agora: a arte toda ou um lado. */
function pedidoAtual() {
  const { arte } = estado.config;
  const camada = camadaAtiva();
  const parte = areaDoAlvo(alvo(), arte.largura, arte.altura);
  const area = { largura: parte.w, altura: parte.h };
  const pixels = pixelsDaArte(area.largura, area.altura);
  const dados = {
    comandos: comandosMarcados().map((c) => c.texto),
    extra: camada.extra.trim(),
    pixels,
    inspiracoes: camada.inspiracoes.length,
    ...regrasDosComandos(comandosMarcados()),
  };
  const prompt = projeto.modo === "unica" ? montarPromptArte({ ...dados, arte }) : montarPromptLado({ ...dados, area });
  return { area, pixels, prompt };
}

function renderPrevia() {
  $("#info-medidas").classList.remove("erro");
  try {
    const { prompt, area, pixels } = pedidoAtual();
    $("#previa-prompt").textContent = prompt;
    $("#info-medidas").textContent =
      `${projeto.modo === "unica" ? "Arte" : "Cada lado"}: ${formatarCm(area.largura)} × ${formatarCm(area.altura)} cm, leva de 30 a 60 s` +
      (pixels.ajustada ? " · proporção limitada a 3:1 pelo gerador" : "");
  } catch (erro) {
    $("#info-medidas").textContent = erro.message;
    $("#info-medidas").classList.add("erro");
  }
}

// ---------- criar: gerar arte e mockup ----------
async function pedirImagem(chave, prompt, tamanho, obterBlobs, texto, info) {
  return ocupado(texto, async () => {
    const blobs = await obterBlobs();
    const imagens = await Promise.all(blobs.map(async (b) => ({ base64: await blobParaBase64(b), tipo: b.type })));
    const r = await chamar({ acao: "arte", prompt, tamanho, imagens, info: { lado: chave, ...info } });
    const blob = base64ParaBlob(r.imagem, r.tipo);
    if (r.gerada) guardarNoCatalogo(r.gerada, blob); // sem esperar: só falta a miniatura
    else if (r.gerada === null) aviso("A arte foi gerada, mas não entrou no catálogo. Baixe-a para não perder.", true);
    await adicionarVersao(chave, blob, r.gerada?.id);
    return true;
  });
}

async function gerarArte() {
  const camada = camadaAtiva();
  if (!camada.inspiracoes.length && !camada.extra.trim() && !comandosMarcados().length) {
    aviso("Diga o que você quer: anexe uma imagem, escreva ou marque um comando.", true);
    $("#extra").focus();
    return;
  }
  const { prompt, pixels } = pedidoAtual();
  const { releitura } = regrasDosComandos(comandosMarcados());
  const feito = await pedirImagem(alvo(), prompt, pixels.tamanho,
    () => Promise.all(camada.inspiracoes.map((i) => (releitura ? rascunhoEspelhado(i.blob) : i.blob))),
    `Gerando ${NOMES[alvo()]}. Leva de 30 a 60 s.`,
    { comandos: comandosMarcados().map((c) => c.texto), extra: camada.extra.trim() });
  if (feito) mostrarArte();
}

async function ajustarComIA(evento) {
  evento.preventDefault();
  const pedido = $("#pedido-ajuste").value.trim();
  const imagem = imagemAtual(camadaAtiva());
  if (!imagem) return;
  if (!pedido) { aviso("Escreva o que deve mudar na arte.", true); $("#pedido-ajuste").focus(); return; }
  const { pixels } = pedidoAtual();
  const area = marcaAtual(); // com área marcada, só ela é refeita
  const feito = await pedirImagem(alvo(), area ? montarPromptArea(pedido) : montarPromptAjuste(pedido), pixels.tamanho,
    async () => [area ? await marcarArea(imagem.blob, area) : await prepararInspiracao(imagem.blob, 2048)],
    "Gerando a nova versão. Leva de 30 a 60 s.", { ajuste: area ? `(área marcada) ${pedido}` : pedido });
  if (!feito) return; // se falhar, o que foi escrito e marcado fica
  $("#pedido-ajuste").value = "";
  tirarMarca();
  mostrarArte();
}

function trocarVideo(blob) {
  if (estado.videoVindo && !blob) cancelarVideo(estado.videoVindo);
  estado.video = blob;
  estado.videoVindo = null;
  renderBotaoVideo();
}

function renderBotaoVideo() {
  $("#video-atual span").textContent = estado.video ? "Ver vídeo" : estado.videoVindo ? "Criando vídeo…" : "Vídeo girando";
}

/** Situação dos vídeos em segundo plano, no topo da página. */
function renderFilaDeVideos(fila) {
  $("#fila-video").hidden = !fila.length;
  if (!fila.length) return;
  $("#fila-video span").textContent = (fila[0].blob ? "Guardando vídeo" : `Vídeo ${porcento(fila[0])}`) + (fila.length > 1 ? ` +${fila.length - 1}` : "");
}

/** Vídeo da arte em edição, ao aprovar ou pelo botão: é criado e guardado enquanto a pessoa segue trabalhando. */
function criarVideoDaEdicao(arte) {
  if (estado.video || estado.videoVindo || !globalThis.VideoEncoder) return;
  const gerada = geradaAtual();
  const dados = { arte, ...estado.config.arte };
  estado.videoVindo = videoNaFila({
    gerada,
    dados: () => dados,
    async pronto(blob) {
      if (this.id) { await guardarNaVitrine(this.id, blob); return; }
      if (estado.videoVindo === this) trocarVideo(blob);
      aviso("Vídeo pronto. Toque em Ver vídeo.");
      if (gerada) videoNoCatalogo(gerada, await guardarVideo("gerada", gerada, blob));
    },
    falhou() {
      if (estado.videoVindo === this) trocarVideo(null);
      aviso(this.id ? `O vídeo de "${this.nome}" não foi guardado. Crie-o pelo Acervo de artes.`
        : this.blob ? "O vídeo não foi guardado em Artes criadas. Ele será guardado quando você salvar no acervo."
          : "O vídeo não foi criado. Tente de novo pelo botão Vídeo girando.", true);
    },
  });
  renderBotaoVideo();
}

async function guardarNaVitrine(id, blob) {
  videoNoAcervo(id, await guardarVideo("acervo", id, blob));
}

async function videoAtual() {
  if (!temArte()) return;
  if (estado.video) { mostrarVideo(estado.video, "caneca"); return; }
  if (estado.videoVindo) { avisarVideoVindo(estado.videoVindo); return; }
  if (!globalThis.VideoEncoder) { aviso("Este navegador não cria vídeos. Atualize-o ou use o Chrome ou o Edge.", true); return; }
  criarVideoDaEdicao(await comporArte());
  aviso("Criando o vídeo. Pode continuar trabalhando.");
}

/** Vídeo de uma arte do acervo: abre o que existe ou cria e guarda. */
async function videoDoItem({ id }, medidas, lado) {
  const item = estado.itens.find((i) => i.id === id); // o vídeo pode ter chegado com a janela aberta
  const nome = nomeArquivo(item, "caneca");
  if (item.arquivos.video) {
    const blob = await ocupado("Abrindo…", () => blobArquivo(item.arquivos.video));
    if (blob) mostrarVideo(blob, nome);
    return;
  }
  criarVideoDaGuardada({
    chave: "id", id, nome: item.titulo,
    dados: async () => ({ arte: await blobArquivo(item.arquivos.arte), ...medidas, lado }),
    guardar: (blob) => guardarNaVitrine(id, blob),
  });
}

function videoNoAcervo(id, caminho) {
  estado.itens = estado.itens.map((i) => (i.id === id ? { ...i, arquivos: { ...i.arquivos, video: caminho } } : i));
  if (!$("#aba-vitrine").hidden) renderVitrine();
}

const fotoDoLado = (lado) => estado.fotos[estado.tipoFoto][lado] ?? estado.fotos["3d"][lado];
const temMockup = () => Object.values(estado.fotos).some((f) => f.esq || f.dir);

function guardarFoto(tipo, lado, blob) {
  if (estado.fotos[tipo][lado]) URL.revokeObjectURL(estado.fotos[tipo][lado].url);
  estado.fotos[tipo][lado] = { blob, url: URL.createObjectURL(blob) };
}

function limparMockup() {
  for (const fotos of Object.values(estado.fotos)) for (const foto of Object.values(fotos)) URL.revokeObjectURL(foto.url);
  estado.fotos = { "3d": {}, ia: {} };
  estado.tipoFoto = "3d";
}

/** A arte mudou: o mockup antigo não vale mais. */
function arteMudou() {
  if (temMockup()) { limparMockup(); renderMockup(); }
  trocarVideo(null);
  estado.salvo = false;
}

/** Lados que têm arte: os dois na arte única; em "dois lados", só os preenchidos. */
const ladosComArte = () => ["esq", "dir"].filter((l) => projeto.modo === "unica" || temConteudo(projeto.camadas[l]));

function renderMockup() {
  const pronto = temMockup();
  const ia = estado.tipoFoto === "ia";
  $("#mockup-cartao").hidden = !pronto;
  $("#foto-3d").classList.toggle("ativo", !ia);
  $("#foto-ia").classList.toggle("ativo", ia);
  $("#foto-3d").setAttribute("aria-pressed", String(!ia));
  $("#foto-ia").setAttribute("aria-pressed", String(ia));
  $("#foto-recado").textContent = ia
    ? "Feita pela OpenAI: cada foto é uma imagem paga. O acervo guarda as fotos que estão aparecendo."
    : "Feita neste aparelho, com a arte exata. A realista usa a OpenAI e é paga.";
  $("#mockup-fotos").replaceChildren(...ladosComArte().filter(() => pronto).map((lado) => {
    const foto = fotoDoLado(lado);
    const nome = lado === "esq" ? "esquerdo" : "direito";
    return el("figure", {},
      foto ? el("img", { src: foto.url, alt: `Foto do ${NOMES[lado]} da caneca` }) : el("p", { class: "mini" }, `A foto do ${NOMES[lado]} falhou.`),
      foto ? el("button", { type: "button", "aria-label": `Baixar foto do ${NOMES[lado]}`, onclick: () => baixarJpg(foto.blob, `caneca-mockup-${nome}`) }, icone("baixar"), "Baixar") : null,
      ia ? el("button", { type: "button", "aria-label": `Refazer com IA a foto do ${NOMES[lado]}`, onclick: () => fotografarComIA([lado]) }, "Refazer") : null);
  }));
  $("#aprovar").textContent = pronto ? "Ver mockup e salvar" : "Aprovar e ver mockup";
}

function mostrarMockup(tipo) {
  estado.tipoFoto = tipo;
  renderMockup();
  renderCategoriasSelect($("#categoria"), $("#categoria").value);
  $("#titulo").value ||= nomeNoCatalogo(geradaAtual());
}

/** Fotos da caneca 3D, feitas no aparelho: não usam a OpenAI. */
async function fotografarEm3D() {
  if (!temArte()) return;
  const lados = ladosComArte();
  if (lados.some((l) => !estado.fotos["3d"][l])) {
    const feito = await ocupado("Fotografando a caneca. Leva alguns segundos.", async () => {
      try {
        const arte = await comporArte();
        const fotos = await fotosDaCaneca({ arte, ...estado.config.arte }, lados, { mesa: true });
        lados.forEach((lado, i) => guardarFoto("3d", lado, fotos[i]));
        criarVideoDaEdicao(arte);
        return "sim";
      } catch (erro) { console.error(erro); return "sem 3d"; }
    });
    if (feito === "sem 3d" && !await perguntar({ titulo: "Este aparelho não fez a foto 3D", texto: "Tente em outro aparelho ou faça as fotos com a OpenAI, que são pagas.", ok: "Fazer com IA" })) return;
    if (feito === "sem 3d") { await fotografarComIA(); return; }
    if (!feito) return;
  }
  mostrarMockup("3d");
  mostrar("#mockup-cartao");
}

/** Fotos realistas da OpenAI (pagas). As já feitas são reaproveitadas ao trocar de tipo. */
async function fotografarComIA(lados = ladosComArte()) {
  if (!temArte()) return;
  const feito = await ocupado(lados.length > 1 ? "Fotografando os dois lados com IA. Leva cerca de 1 minuto." : "Fotografando a caneca com IA. Leva cerca de 1 minuto.", async () => {
    const arte = await comporArte();
    const partes = await metadesDaArte(arte);
    // a caneca 3D mostra à IA onde fica cada parte da arte; sem 3D no aparelho, vai só a arte
    const bases = await fotosDaCaneca({ arte, ...estado.config.arte }, lados).catch((erro) => { console.warn(erro); return null; });
    const pedidos = await Promise.allSettled(lados.map(async (lado, i) => {
      const blobs = [bases?.[i], partes[lado === "esq" ? 0 : 1]].filter(Boolean);
      const imagens = await Promise.all(blobs.map(async (b) => ({ base64: await blobParaBase64(b), tipo: "image/png" })));
      const r = await chamar({ acao: "mockup", lado, prompt: montarPromptMockup(lado, Boolean(bases)), imagens });
      guardarFoto("ia", lado, base64ParaBlob(r.imagem, r.tipo));
    }));
    // uma foto que falhou não joga fora a que deu certo
    const falha = pedidos.find((p) => p.status === "rejected")?.reason;
    if (falha && !estado.fotos.ia.esq && !estado.fotos.ia.dir) throw falha;
    mostrarMockup("ia");
    if (falha) aviso(`Uma das fotos falhou: ${falha.message}`, true);
    return true;
  });
  if (feito) mostrar("#mockup-cartao");
}

/** Mostra as fotos da IA; só pede (e paga) as que ainda não existem. */
function verFotosDaIA() {
  const faltam = ladosComArte().filter((l) => !estado.fotos.ia[l]);
  if (faltam.length) return fotografarComIA(faltam);
  mostrarMockup("ia");
}

async function salvarNoAcervo(evento) {
  evento.preventDefault();
  if (!temArte() || !temMockup()) return;
  if (ladosComArte().some((l) => !fotoDoLado(l))) { aviso("Falta a foto de um lado. Toque em Refazer nela ou use a foto 3D.", true); return; }
  const titulo = $("#titulo").value.trim();
  if (!titulo) return;
  const categoria = $("#categoria").value;
  await ocupado("Salvando no acervo…", async () => {
    const arte = await comporArte();
    const [foto, outra] = ladosComArte().map((l) => fotoDoLado(l).blob);
    const mini = await miniatura(foto);
    const lados = projeto.modo === "unica" ? ["unica"] : ["esq", "dir"];
    const { item } = await chamar({
      acao: "salvar", titulo, categoria, tags: normalizarTags($("#tags").value),
      medidas: { ...estado.config.arte },
      comandos: comandosMarcados().map((c) => c.texto),
      extra: lados.map((l) => projeto.camadas[l].extra.trim()).filter(Boolean).join(" · "),
      arte: await blobParaBase64(arte),
      mockup: await blobParaBase64(foto),
      ...(outra && { mockup_dir: await blobParaBase64(outra) }),
      miniatura: await blobParaBase64(mini),
    });
    estado.itens = [item, ...estado.itens];
    let recado = `"${titulo}" salvo no acervo.`;
    if (estado.videoVindo) {
      // o vídeo ainda está sendo criado: ele vai para esta arte quando ficar pronto
      Object.assign(estado.videoVindo, { id: item.id, nome: titulo });
      estado.videoVindo = null;
      recado += " O vídeo entra nela quando ficar pronto.";
    } else if (estado.video) {
      videoNaFila({
        id: item.id, blob: estado.video,
        pronto: (blob) => guardarNaVitrine(item.id, blob),
        falhou: () => aviso(`"${titulo}" foi salvo, mas sem o vídeo. Crie-o de novo pelo Acervo de artes.`, true),
      });
    }
    novaCriacao();
    aviso(recado);
    irPara("vitrine");
  });
}

function novaCriacao() {
  limparProjeto();
  limparMockup();
  trocarVideo(null);
  estado.salvo = true;
  irPasso("pedido");
  $("#titulo").value = "";
  $("#tags").value = "";
  $("#pedido-ajuste").value = "";
  renderMockup();
  renderAlvo();
}

/** Abre uma arte salva com um lado em cada camada, para trocar ou ajustar. */
async function editarLados(blob) {
  if (!estado.salvo && temArte() && !await perguntar({ titulo: "Descartar a arte em edição?", texto: "O que foi gerado continua em Artes criadas.", ok: "Descartar", perigo: true })) return;
  const lados = await metadesDaArte(blob);
  novaCriacao();
  projeto.modo = "lados";
  projeto.lado = "esq";
  await adicionarVersao("esq", lados[0]);
  await adicionarVersao("dir", lados[1]);
  $("#detalhe").close();
  irPara("criar");
  renderAlvo();
  irPasso("arte");
}

/** Traz uma arte do catálogo para o editor, como mais uma versão. */
async function usarGerada(item, blob) {
  projeto.modo = item.lado === "unica" ? "unica" : "lados";
  if (item.lado !== "unica") projeto.lado = item.lado;
  await adicionarVersao(item.lado, blob, item.id); // sem id quando veio do acervo
  $("#detalhe").close();
  irPara("criar");
  renderAlvo();
  mostrarArte();
}

/** Imprime uma arte do catálogo no tamanho em que foi criada (arte toda ou um lado). */
function imprimirGerada(item, blob) {
  const { arte } = estado.config;
  const { w, h } = areaDoAlvo(item.lado, arte.largura, arte.altura);
  imprimir({ nome: "caneca", carregar: async () => blob }, { largura: w, altura: h });
}

// ---------- impressão ----------
function imprimir(arte, medidas) {
  const config = estado.config;
  const tamanho = medidas || config.arte;
  const acervo = estado.itens.map((item) => ({
    id: item.id, nome: item.titulo, carregar: () => blobArquivo(item.arquivos.arte),
  }));
  if (!abrirImpressao({ arte, medidas: tamanho, papel: config.papel, espelhar: config.espelhar, acervo })) {
    aviso(`A arte (${formatarCm(tamanho.largura)} × ${formatarCm(tamanho.altura)} cm) é maior que o papel. Ajuste em Ajustes.`, true);
  }
}

async function imprimirAtual() {
  if (!temArte()) return;
  const arte = await comporArte();
  imprimir({ nome: "caneca", carregar: async () => arte });
}

async function baixarArte() {
  if (!temArte()) return;
  const parte = await escolherParte();
  if (parte) await ocupado("Preparando o arquivo…", async () => baixarParte(await comporArte(), parte, "caneca-arte", estado.config.arte.largura));
}

function imprimirPronta(arquivo) {
  if (!arquivo?.type.startsWith("image/")) return;
  const nome = arquivo.name.replace(/\.[^.]+$/, "") || "caneca";
  imprimir({ nome, rotulo: arquivo.name, carregar: async () => arquivo });
}

// ---------- vitrine ----------
function renderVitrine() {
  const itens = estado.itens;
  const contagem = contarPorCategoria(itens);
  const categorias = [...new Set([...estado.config.categorias, ...Object.keys(contagem)])].filter((c) => contagem[c]);
  const modelos = itens.filter((i) => i.modelo).length;
  const tags = contarTags(itens);
  if (!modelos) estado.filtro.modelos = false;
  if (!tags.some(([t]) => t === estado.filtro.tag)) estado.filtro.tag = "";
  $("#tags-usadas").replaceChildren(...tags.map(([t]) => el("option", { value: t })));
  const { filtro } = estado;
  if (filtro.categoria && !contagem[filtro.categoria]) filtro.categoria = "";
  const lista = (rotulo, opcoes, valor, mudar) => el("select", { "aria-label": rotulo, onchange: (e) => { mudar(e.target.value); renderVitrine(); $(`#filtros-acervo [aria-label="${rotulo}"]`).focus(); } },
    opcoes.map(([v, t]) => el("option", { value: v, selected: v === valor }, t)));
  const filtrando = filtro.categoria || filtro.tag || filtro.modelos || filtro.busca;
  $("#filtros-acervo").hidden = !itens.length;
  $("#filtros-acervo").replaceChildren(
    lista("Categoria", [["", "Todas as categorias"], ...categorias.sort((a, b) => a.localeCompare(b)).map((c) => [c, `${c} (${contagem[c]})`])], filtro.categoria, (v) => { filtro.categoria = v; }),
    lista("Tag", [["", "Todas as tags"], ...tags.map(([t, n]) => [t, `${t} (${n})`])], filtro.tag, (v) => { filtro.tag = v; }),
    lista("Onde aparece", [["", "No site e fora dele"], ["site", `Só no site (${modelos})`]], filtro.modelos ? "site" : "", (v) => { filtro.modelos = Boolean(v); }),
    ...(filtrando ? [el("button", { type: "button", class: "link", onclick: () => { Object.assign(filtro, { categoria: "", tag: "", modelos: false, busca: "" }); $("#busca").value = ""; renderVitrine(); } }, "Limpar filtros")] : []));
  const filtrados = filtrarItens(itens, estado.filtro);
  $("#vitrine-info").textContent = !itens.length
    ? (estado.carregado ? "Nenhuma arte salva ainda. Crie a primeira em Criar arte." : "Carregando…")
    : !filtrados.length ? "Nenhuma arte com essa busca."
      : filtrados.length < itens.length ? `${filtrados.length} de ${itens.length} artes` : "";
  $("#vitrine").replaceChildren(...filtrados.map((item) => {
    const img = el("img", { src: urlArquivo(item.arquivos.miniatura), alt: item.titulo, loading: "lazy" });
    img.addEventListener("error", () => { img.src = urlArquivo(item.arquivos.mockup); }, { once: true });
    return el("div", { class: "card-vitrine" }, el("button", { type: "button", class: "card", onclick: () => abrirDetalhe(item) },
      img,
      item.arquivos.video ? el("span", { class: "tem-video" }, icone("video"), "Vídeo") : null,
      item.modelo ? el("span", { class: "selo-modelo" }, "No site") : null,
      el("div", { class: "info" },
        el("b", {}, item.titulo),
        el("span", {}, `${item.categoria || "Sem categoria"} · ${new Date(item.criadoEm).toLocaleDateString("pt-BR")}`))), botaoDoSite(item, () => $(`[data-no-site="${item.id}"]`)?.focus()));
  }));
}

/** Botão que mostra a caneca no site público ou a esconde. */
function botaoDoSite(item, depois) {
  return el("button", { type: "button", class: "no-site", "data-no-site": item.id, "aria-label": `${item.modelo ? "Esconder do site" : "Mostrar no site"}: ${item.titulo}`, onclick: async () => {
    if (await mostrarNoSite(item.id, !item.modelo)) depois();
  } }, icone(item.modelo ? "esconder" : "olho"), item.modelo ? "Esconder do site" : "Mostrar no site");
}

function mostrarNoSite(id, modelo) {
  return ocupado("Salvando…", async () => {
    const { titulo, categoria, personalizar } = estado.itens.find((i) => i.id === id);
    await chamar({ acao: "editar", id, titulo, categoria, modelo });
    estado.itens = estado.itens.map((i) => (i.id === id ? { ...i, modelo } : i));
    renderVitrine();
    prepararLoja();
    aviso(modelo
      ? `"${titulo}" está no site${personalizar?.length ? "." : ", como arte pronta. Para o cliente trocar algo, abra a arte e use Personalização."}`
      : estado.itens.some((i) => i.modelo) ? `"${titulo}" saiu do site.` : `"${titulo}" saiu do site. Sem nenhuma caneca sua, ele mostra as de exemplo.`);
    return true;
  });
}

function nomeArquivo(item, sufixo) {
  const base = item.titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return `${base || "caneca"}-${sufixo}`;
}

function abrirDetalhe(item) {
  const titulo = el("input", { value: item.titulo, maxlength: 120 });
  const categoria = el("select");
  renderCategoriasSelect(categoria, item.categoria);
  const tags = el("input", { value: (item.tags || []).join(", "), maxlength: 300, list: "tags-usadas", placeholder: "Ex.: natal, academia, amigas" });
  const arte = () => blobArquivo(item.arquivos.arte);
  const acao = (rotulo, fn, { cls = "", desenho, video } = {}) => el("button", { type: "button", class: cls, "data-video": video, onclick: fn }, desenho && icone(desenho), rotulo);
  const abrindo = (fn) => () => ocupado("Abrindo…", fn);
  const m = item.medidas || estado.config.arte;
  const umLado = m.largura < estado.config.arte.largura * 0.75; // ex.: a marca da empresa
  const { mockup, mockupDir } = item.arquivos;
  const fotos = mockupDir // artes antigas têm uma foto só, com os dois lados
    ? [["mockup-esquerdo", mockup, "Mockup, lado esquerdo"], ["mockup-direito", mockupDir, "Mockup, lado direito"]]
    : [["mockup", mockup, "Mockup"]];
  const noLado = (lado) => acao(`Colocar no ${NOMES[lado]}`, abrindo(async () => usarGerada({ lado }, await arte())));
  const salvar = acao("Salvar alterações", () => salvarDetalhe(item, titulo.value, categoria.value, normalizarTags(tags.value)));
  const conferir = () => { salvar.hidden = titulo.value.trim() === item.titulo && categoria.value === (item.categoria || "") && normalizarTags(tags.value).join() === (item.tags || []).join(); };
  titulo.addEventListener("input", conferir);
  tags.addEventListener("input", conferir);
  ligarNovaCategoria(categoria, conferir);
  conferir();
  $("#detalhe-conteudo").replaceChildren(
    el("h2", {}, item.titulo),
    el("div", { class: "detalhe-grade" },
      el("div", { class: "detalhe-fotos" },
        ...fotos.map(([, caminho, rotulo]) => el("img", { src: urlArquivo(caminho), alt: rotulo })),
        el("img", { src: urlArquivo(item.arquivos.arte), alt: "Arte para impressão" })),
      el("div", {},
        el("div", { class: "botoes acoes" },
          acao("Imprimir", () => imprimir({ id: item.id, nome: nomeArquivo(item, "arte").replace(/-arte$/, ""), rotulo: item.titulo, carregar: arte }, item.medidas), { cls: "primario", desenho: "imprimir" }),
          acao(rotuloDoVideo(item), () => videoDoItem(item, m, umLado ? "dir" : "unica"), { desenho: "video", video: item.id })),
        el("h3", {}, "Site público"),
        el("p", { class: "mini" }, item.modelo ? "Aparece no site. " : "Não aparece no site. ", item.personalizar?.length
          ? `O cliente pode trocar: ${item.personalizar.map((c) => c.rotulo).join(", ")}.`
          : "É vendida como está. Em Personalização você escolhe o que o cliente pode trocar."),
        el("div", { class: "botoes" }, botaoDoSite(item, () => {
          abrirDetalhe(estado.itens.find((i) => i.id === item.id));
          $("#detalhe .no-site").focus();
        }), acao("Personalização", () => {
          $("#detalhe").close();
          abrirModelo({ item, medidas: m, lado: umLado ? "dir" : "unica" });
        }, { desenho: "marcar" })),
        el("h3", {}, "Usar de novo"),
        el("div", { class: "botoes" },
          ...(umLado ? [noLado("esq"), noLado("dir")] : [acao("Editar lados", async () => {
            const blob = await ocupado("Abrindo…", arte);
            if (blob) await editarLados(blob);
          })]),
          acao("Usar como inspiração", abrindo(async () => {
            const blob = await arte();
            $("#detalhe").close();
            irPara("criar");
            irPasso("pedido");
            await adicionarInspiracoes([new File([blob], "arte.webp", { type: blob.type || "image/webp" })]);
          }))),
        el("h3", {}, "Baixar em JPG"),
        el("div", { class: "botoes" },
          ...(umLado ? [["unica", "Arte"]] : [["unica", "Arte inteira"], ["esq", "Arte, lado esquerdo"], ["dir", "Arte, lado direito"]]).map(([parte, rotulo]) =>
            acao(rotulo, abrindo(async () => baixarParte(await arte(), parte, nomeArquivo(item, "arte"), m.largura)), { desenho: "baixar" })),
          ...fotos.map(([sufixo, caminho, rotulo]) =>
            acao(rotulo, abrindo(async () => baixarJpg(await blobArquivo(caminho), nomeArquivo(item, sufixo))), { desenho: "baixar" }))),
        el("h3", {}, "Título, categoria e tags"),
        el("label", { class: "campo" }, "Título", titulo),
        el("label", { class: "campo" }, "Categoria", categoria),
        el("label", { class: "campo" }, "Tags, separadas por vírgula", tags),
        el("div", { class: "botoes" }, salvar),
        el("p", { class: "mini" },
          `Arte ${formatarCm(m.largura)} × ${formatarCm(m.altura)} cm · criada em ${new Date(item.criadoEm).toLocaleString("pt-BR")}`),
        item.comandos?.length || item.extra
          ? el("details", { class: "dobra" }, el("summary", {}, "Comandos usados"),
            el("ul", {}, ...(item.comandos || []).map((c) => el("li", {}, c)), item.extra ? el("li", {}, item.extra) : null))
          : null,
        acao("Excluir do acervo", () => excluirItem(item), { cls: "texto-perigo", desenho: "lixo" }),
      ),
    ),
  );
  $("#detalhe").showModal();
  $("#detalhe").scrollTop = 0;
}

async function salvarDetalhe(item, titulo, categoria, tags) {
  titulo = titulo.trim();
  if (!titulo) { aviso("O título não pode ficar vazio.", true); return; }
  await ocupado("Salvando…", async () => {
    await chamar({ acao: "editar", id: item.id, titulo, categoria, tags });
    estado.itens = estado.itens.map((x) => (x.id === item.id ? { ...x, titulo, categoria, tags } : x));
    $("#detalhe").close();
    renderVitrine();
    aviso("Alterações salvas.");
  });
}

async function excluirItem(item) {
  if (!await perguntar({ titulo: `Excluir "${item.titulo}"?`, texto: "A arte sai do acervo e do site para toda a equipe.", ok: "Excluir", perigo: true })) return;
  await ocupado("Excluindo…", async () => {
    await chamar({ acao: "excluir", id: item.id });
    estado.itens = estado.itens.filter((x) => x.id !== item.id);
    $("#detalhe").close();
    renderVitrine();
    aviso("Excluída.");
  });
}

// ---------- ajustes ----------
function renderCategoriasSelect(select, valor = "") {
  const opcoes = [...new Set([...estado.config.categorias, valor].filter(Boolean))];
  select.replaceChildren(el("option", { value: "" }, "Sem categoria"), ...opcoes.map((c) => el("option", { value: c, selected: c === valor }, c)),
    el("option", { value: NOVA_CATEGORIA }, "+ Nova categoria…"));
}

/** "+ Nova categoria…" no próprio campo: cria, guarda nos ajustes e já escolhe. */
function ligarNovaCategoria(select, mudou = () => {}) {
  let anterior = select.value;
  select.addEventListener("focus", () => { if (select.value !== NOVA_CATEGORIA) anterior = select.value; });
  select.addEventListener("change", async () => {
    if (select.value === NOVA_CATEGORIA) {
      select.value = anterior;
      const digitado = await perguntar({ titulo: "Nome da nova categoria", ok: "Criar", campo: "", maximo: 40 });
      if (digitado) {
        const existente = estado.config.categorias.find((c) => semAcento(c) === semAcento(digitado));
        const nome = existente || digitado;
        if (existente || await salvarConfig((cfg) => ({ ...cfg, categorias: [...new Set([...cfg.categorias, nome])] }))) renderCategoriasSelect(select, nome);
      }
    }
    anterior = select.value;
    mudou();
  });
}

function lerMedidasForm() {
  const n = (id) => Number(String($(id).value).replace(",", "."));
  return {
    arte: { largura: n("#arte-l"), altura: n("#arte-a") },
    papel: { largura: n("#papel-l"), altura: n("#papel-a") },
    espelhar: $("#espelhar").checked,
  };
}

function preencherMedidas() {
  const c = estado.config;
  $("#arte-l").value = c.arte.largura;
  $("#arte-a").value = c.arte.altura;
  $("#papel-l").value = c.papel.largura;
  $("#papel-a").value = c.papel.altura;
  $("#espelhar").checked = c.espelhar;
  renderPreviaFolha();
}

function renderPreviaFolha() {
  const { arte, papel, espelhar } = lerMedidasForm();
  const svg = $("#previa-folha");
  const texto = $("#previa-texto");
  if (![arte.largura, arte.altura, papel.largura, papel.altura].every(medidaValida)) {
    svg.innerHTML = "";
    texto.textContent = "Medidas entre 20 e 1000 mm.";
    return;
  }
  const plano = planoFolha(papel, arte);
  svg.setAttribute("viewBox", `-4 -4 ${papel.largura + 8} ${papel.altura + 8}`);
  svg.innerHTML = `<rect width="${papel.largura}" height="${papel.altura}" fill="#fff" stroke="#999" stroke-width="1.5"/>` +
    plano.posicoes.map(({ x, y }) =>
      `<rect x="${x}" y="${y}" width="${plano.caixa.largura}" height="${plano.caixa.altura}" fill="#fdba74" stroke="#c2410c" stroke-width="1"/>`).join("");
  const px = pixelsDaArte(arte.largura, arte.altura);
  texto.textContent = plano.cabe
    ? `${plano.maximo === 1 ? "Cabe 1 arte" : `Cabem ${plano.maximo} artes`} por folha${plano.girar ? ", girada 90°" : ""}${espelhar ? ", espelhada" : ""}. Geradas em ${px.largura} × ${px.altura} px (${px.dpi} DPI).`
    : "A arte é maior que o papel.";
}

/** Troca o nome nos ajustes e em cada arte que usa a categoria. */
async function renomearCategoriaDaVitrine(antiga) {
  const digitado = await perguntar({ titulo: "Renomear categoria", texto: "O nome muda também nas artes salvas.", ok: "Salvar", campo: antiga, maximo: 40 });
  if (!digitado || digitado === antiga) return;
  const nome = estado.config.categorias.find((c) => c !== antiga && semAcento(c) === semAcento(digitado)) ?? digitado;
  if (!await salvarConfig((cfg) => ({ ...cfg, categorias: cfg.categorias.map((c) => (c === antiga ? nome : c)) }))) return;
  await ocupado("Atualizando as artes…", async () => {
    for (const { id, titulo, tags } of estado.itens.filter((x) => x.categoria === antiga)) {
      await chamar({ acao: "editar", id, titulo, categoria: nome, tags });
      estado.itens = estado.itens.map((x) => (x.id === id ? { ...x, categoria: nome } : x));
    }
    aviso("Categoria renomeada.");
  });
  renderVitrine();
}

function renderCategoriasAjustes() {
  $("#lista-categorias").replaceChildren(...estado.config.categorias.map((c) => el("li", {},
    el("span", {}, c),
    el("button", { type: "button", class: "remover", title: "Renomear", "aria-label": `Renomear ${c}`, onclick: () => renomearCategoriaDaVitrine(c) }, icone("corrigir")),
    el("button", { type: "button", class: "remover", title: "Remover", "aria-label": `Remover ${c}`, onclick: async () => {
      if (!await perguntar({ titulo: `Remover a categoria "${c}"?`, texto: "As artes dela continuam salvas.", ok: "Remover", perigo: true })) return;
      await salvarConfig((cfg) => ({ ...cfg, categorias: cfg.categorias.filter((x) => x !== c) }));
    } }, icone("lixo")))));
}

// ---------- montagem ----------
function renderTudo() {
  renderEditor();
  renderComandos();
  renderCategoriasSelect($("#categoria"), $("#categoria").value);
  renderCategoriasAjustes();
  preencherMedidas();
  if (!$("#aba-vitrine").hidden) renderVitrine();
}

function ligarEventos() {
  montarMenu({ nasArtes: true });
  addEventListener("hashchange", () => { const aba = location.hash.slice(1); if (ABAS.includes(aba)) irPara(aba); });
  for (const b of document.querySelectorAll("[data-ir-passo]")) b.addEventListener("click", () => { irPasso(b.dataset.irPasso); window.scrollTo(0, 0); });
  ligarJanelas();

  const soltar = $("#soltar");
  $("#arquivo").addEventListener("change", (e) => { adicionarInspiracoes(e.target.files); e.target.value = ""; });
  soltar.addEventListener("dragover", (e) => { e.preventDefault(); soltar.classList.add("sobre"); });
  soltar.addEventListener("dragleave", () => soltar.classList.remove("sobre"));
  soltar.addEventListener("drop", (e) => { e.preventDefault(); soltar.classList.remove("sobre"); adicionarInspiracoes(e.dataTransfer.files); });
  soltar.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#arquivo").click(); } });
  document.addEventListener("paste", (e) => {
    if ($("#aba-criar").hidden) return;
    const arquivos = [...(e.clipboardData?.files || [])];
    if (arquivos.length) { e.preventDefault(); adicionarInspiracoes(arquivos); }
  });

  $("#novo-comando").addEventListener("submit", criarComando);
  $("#grupo-comando").addEventListener("change", escolherGrupo);
  $("#busca-comando").addEventListener("input", renderComandos);
  $("#gerenciar").addEventListener("click", () => { estado.gerenciar = !estado.gerenciar; renderComandos(); });
  $("#restaurar").addEventListener("click", () => salvarConfig((cfg) => ({ ...cfg, comandosOcultos: [] })));
  $("#marcar-nenhum").addEventListener("click", () => {
    estado.marcados.clear();
    gravar("caneca.marcados", []);
    renderComandos();
  });
  $("#extra").addEventListener("input", (e) => { camadaAtiva().extra = e.target.value; renderPrevia(); });
  $("#gerar").addEventListener("click", gerarArte);
  $("#form-ajuste").addEventListener("submit", ajustarComIA);
  $("#baixar-atual").addEventListener("click", baixarArte);
  $("#recomecar").addEventListener("click", async () => {
    if (!temArte() || await perguntar({ titulo: "Começar do zero?", texto: "Limpa a arte em edição. O que foi gerado continua em Artes criadas.", ok: "Limpar", perigo: true })) novaCriacao();
  });
  ligarEditor({ medidas: () => estado.config.arte, mudou: arteMudou, trocouAlvo: renderAlvo });
  $("#imprimir-atual").addEventListener("click", imprimirAtual);
  $("#arte-pronta").addEventListener("click", () => $("#arquivo-pronto").click());
  $("#arquivo-pronto").addEventListener("change", (e) => { imprimirPronta(e.target.files[0]); e.target.value = ""; });
  $("#folha-teste").addEventListener("click", async () => {
    const { papel, espelhar } = lerMedidasForm();
    if (![papel.largura, papel.altura].every(medidaValida)) { aviso("Confira as medidas do papel.", true); return; }
    await imprimirTeste({ papel, espelhar });
  });
  ligarImpressao();
  ligarVideo(renderFilaDeVideos);
  ligarNovaCategoria($("#categoria"));
  ligarModelo({
    blobArquivo, guardarNoCatalogo, usar: usarGerada,
    salvou: (id, mudancas) => { estado.itens = estado.itens.map((i) => (i.id === id ? { ...i, ...mudancas } : i)); renderVitrine(); prepararLoja(); },
  });
  $("#video-atual").addEventListener("click", videoAtual);
  $("#aprovar").addEventListener("click", () => (temMockup() ? mostrar("#mockup-cartao") : fotografarEm3D()));
  $("#foto-3d").addEventListener("click", fotografarEm3D);
  $("#foto-ia").addEventListener("click", verFotosDaIA);
  $("#salvar").addEventListener("submit", salvarNoAcervo);

  $("#busca").addEventListener("input", (e) => { estado.filtro.busca = e.target.value; renderVitrine(); });

  $("#predefinicoes").replaceChildren(...PREDEFINICOES.map((p) => el("button", { type: "button", onclick: () => {
    $("#papel-l").value = p.papel.largura;
    $("#papel-a").value = p.papel.altura;
    renderPreviaFolha();
  } }, p.nome)));
  $("#arte-inteira").addEventListener("click", () => {
    const { papel } = lerMedidasForm();
    $("#arte-l").value = Math.max(papel.largura, papel.altura);
    $("#arte-a").value = Math.min(papel.largura, papel.altura);
    renderPreviaFolha();
  });
  $("#arte-caneca").addEventListener("click", () => {
    $("#arte-l").value = PADRAO.arte.largura;
    $("#arte-a").value = PADRAO.arte.altura;
    renderPreviaFolha();
  });
  $("#form-medidas").addEventListener("input", renderPreviaFolha);
  $("#form-medidas").addEventListener("submit", async (e) => {
    e.preventDefault();
    const m = lerMedidasForm();
    if (![m.arte.largura, m.arte.altura, m.papel.largura, m.papel.altura].every(medidaValida)) {
      aviso("Use medidas entre 20 e 1000 mm.", true);
      return;
    }
    if (await salvarConfig((cfg) => ({ ...cfg, ...m }))) aviso("Medidas salvas.");
  });
  $("#nova-categoria").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = $("#texto-categoria").value.trim();
    if (!nome) return;
    if (estado.config.categorias.includes(nome)) { aviso("Essa categoria já existe."); return; }
    $("#texto-categoria").value = "";
    await salvarConfig((cfg) => ({ ...cfg, categorias: [...cfg.categorias, nome] }));
  });

  window.addEventListener("beforeunload", (e) => {
    if ((!estado.salvo && temArte()) || temVideoNaFila()) e.preventDefault();
  });
}

ligarEventos();
ligarCatalogo({
  blobArquivo, usar: usarGerada, imprimir: imprimirGerada,
  medidasMm: (lado) => {
    const { w, h } = areaDoAlvo(lado, estado.config.arte.largura, estado.config.arte.altura);
    return { largura: w, altura: h };
  },
});
localStorage.removeItem("caneca.token"); // o token antigo do GitHub não é mais usado
const pedida = /^#arte=([0-9a-z-]{8,40})$/.exec(location.hash)?.[1]; // link do admin para uma arte
irPara(pedida ? "vitrine" : ABAS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "criar");
document.querySelectorAll(".grupos").forEach(barraDeRolagem);
irPasso("pedido");
renderAlvo();
renderTudo();
carregarDados().then(() => {
  const item = pedida && estado.itens.find((i) => i.id === pedida);
  if (item) abrirDetalhe(item);
  else if (pedida) aviso("Esta arte não está mais no acervo.", true);
});
carregarCatalogo();
