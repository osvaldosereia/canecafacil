import { PADRAO, PREDEFINICOES, pixelsDaArte, planoFolha, formatarCm, medidaValida } from "./lib/medidas.js";
import { montarPromptArte, montarPromptLado, montarPromptAjuste, montarPromptArea, montarPromptMockup } from "./lib/prompt.js";
import { chamar, urlArquivo } from "./lib/nuvem.js";
import { GRUPOS, MEUS, listarComandos, agruparComandos } from "./lib/comandos.js";
import {
  normalizarConfig, filtrarItens, contarPorCategoria,
} from "./lib/acervo.js";
import {
  blobParaBase64, base64ParaBlob, prepararInspiracao, metadesDaArte, miniatura, marcarArea, baixarJpg,
} from "./lib/imagem.js";
import { abrirImpressao, imprimirTeste, ligarImpressao } from "./impressao.js";
import { ligarCatalogo, carregarCatalogo, guardarNoCatalogo } from "./catalogo.js";
import {
  NOMES, projeto, alvo, camadaAtiva, temArte, limparProjeto, adicionarVersao, comporArte, renderEditor, ligarEditor, marcaAtual, tirarMarca,
} from "./editor.js";
import { areaDoAlvo, imagemAtual } from "./lib/composicao.js";

const MAX_INSPIRACOES = 4;

const $ = (s) => document.querySelector(s);
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const gravar = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const estado = {
  config: normalizarConfig(null),
  itens: [],
  marcados: new Set(ler("caneca.marcados", [])),
  gruposAbertos: new Set(ler("caneca.grupos", [])),
  gerenciar: false, // mostra os botões de editar e apagar comandos
  mockup: null, // { blob, url }
  salvo: true,
  filtro: { busca: "", categoria: "" },
};

// ---------- utilidades de interface ----------
function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k === "class") n.className = v;
    else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) n.append(f);
  return n;
}

let tempoAviso;
function aviso(texto, erro = false) {
  const t = $("#aviso");
  t.textContent = texto;
  t.className = "toast" + (erro ? " erro" : "");
  t.hidden = false;
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => { t.hidden = true; }, erro ? 7000 : 3500);
}

async function ocupado(texto, fn) {
  $("#ocupado-texto").textContent = texto;
  $("#ocupado").hidden = false;
  try { return await fn(); }
  catch (erro) { console.error(erro); aviso(erro.message || "Algo deu errado.", true); return undefined; }
  finally { $("#ocupado").hidden = true; }
}

function irPara(aba) {
  for (const b of document.querySelectorAll("[data-aba]")) b.setAttribute("aria-selected", String(b.dataset.aba === aba));
  for (const s of document.querySelectorAll(".aba")) s.hidden = s.id !== `aba-${aba}`;
  if (location.hash !== `#${aba}`) history.replaceState(null, "", `#${aba}`);
  if (aba === "vitrine") renderVitrine();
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
  } catch (erro) {
    aviso("Não consegui carregar o acervo: " + erro.message, true);
  }
  renderTudo();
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
    el("button", { class: "x", title: "Remover", onclick: () => {
      URL.revokeObjectURL(insp.url);
      lista.splice(i, 1);
      renderInspiracoes();
    } }, "×"),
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
    el("button", { type: "button", title: "Editar", "aria-label": `Editar ${rotulo(c)}`, onclick: () => editarComando(c) }, "✎"),
    el("button", { type: "button", title: "Apagar", "aria-label": `Apagar ${rotulo(c)}`, onclick: () => apagarComando(c) }, "🗑"));
}

function renderGrupo({ grupo, itens }, buscando) {
  const marcados = itens.filter((c) => estado.marcados.has(c.id)).length;
  const caixa = el("details", { class: "grupo", open: buscando || estado.gruposAbertos.has(grupo) },
    el("summary", { onclick: () => {
      if (buscando) return;
      // o clique acontece antes de abrir ou fechar
      if (caixa.open) estado.gruposAbertos.delete(grupo); else estado.gruposAbertos.add(grupo);
      gravar("caneca.grupos", [...estado.gruposAbertos]);
    } }, grupo, el("span", { class: marcados ? "conta marcados" : "conta" }, marcados ? `${marcados} de ${itens.length}` : String(itens.length))),
    el("div", { class: "chips" }, ...itens.map(chipComando)));
  return caixa;
}

function renderGruposSelect() {
  const select = $("#grupo-comando");
  const atual = select.value || MEUS;
  const grupos = [...new Set([MEUS, ...GRUPOS, ...estado.config.comandosProprios.map((c) => c.grupo), atual])]
    .filter((g) => g !== NOVA_CATEGORIA);
  select.replaceChildren(...grupos.map((g) => el("option", { value: g, selected: g === atual }, g)),
    el("option", { value: NOVA_CATEGORIA }, "+ Nova categoria…"));
}

function renderComandos() {
  const busca = $("#busca-comando").value.trim();
  const grupos = agruparComandos(listarComandos(estado.config), busca);
  $("#comandos").replaceChildren(...grupos.map((g) => renderGrupo(g, Boolean(busca))));
  if (!grupos.length) $("#comandos").append(el("p", { class: "mini" }, "Nenhum comando encontrado."));
  const marcados = comandosMarcados();
  $("#qtd-marcados").textContent = marcados.length;
  $("#marcados").replaceChildren(...marcados.map((c) => el("button", {
    type: "button", class: "ativo", title: `Desmarcar: ${c.texto}`, onclick: () => alternarComando(c.id),
  }, `${rotulo(c)} ×`)));
  $("#gerenciar").textContent = estado.gerenciar ? "Concluir edição" : "Editar ou apagar comandos";
  const apagados = estado.config.comandosOcultos.length;
  $("#restaurar").hidden = !estado.gerenciar || !apagados;
  $("#restaurar").textContent = `Restaurar os prontos apagados (${apagados})`;
  renderGruposSelect();
  renderPrevia();
}

const novoId = () => "c" + Date.now().toString(36);

async function editarComando(c) {
  const texto = window.prompt("Editar comando:", c.texto)?.trim().slice(0, 300);
  if (!texto || texto === c.texto) return;
  if (c.proprio) {
    await salvarConfig((cfg) => ({
      ...cfg, comandosProprios: cfg.comandosProprios.map((x) => (x.id === c.id ? { ...x, texto } : x)),
    }));
    return;
  }
  // um comando pronto alterado vira um da equipe, no mesmo lugar
  const copia = { id: novoId(), base: c.id, nome: c.nome, grupo: c.grupo, texto };
  if (estado.marcados.delete(c.id)) estado.marcados.add(copia.id);
  gravarMarcados();
  await salvarConfig((cfg) => ({ ...cfg, comandosProprios: [...cfg.comandosProprios, copia] }));
}

async function apagarComando(c) {
  if (!window.confirm(`Apagar o comando "${rotulo(c)}" para toda a equipe?`)) return;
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
  estado.gruposAbertos.add(comando.grupo);
  gravarMarcados();
  await salvarConfig((cfg) => ({ ...cfg, comandosProprios: [...cfg.comandosProprios, comando] }));
}

function escolherGrupo(evento) {
  if (evento.target.value !== NOVA_CATEGORIA) return;
  const nome = window.prompt("Nome da nova categoria de comandos:")?.trim().slice(0, 40) || MEUS;
  evento.target.prepend(el("option", { value: nome }, nome));
  evento.target.value = nome;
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
  };
  const prompt = projeto.modo === "unica" ? montarPromptArte({ ...dados, arte }) : montarPromptLado({ ...dados, area });
  return { area, pixels, prompt };
}

function renderPrevia() {
  try {
    const { prompt, area, pixels } = pedidoAtual();
    $("#previa-prompt").textContent = prompt;
    $("#info-medidas").textContent =
      `${projeto.modo === "unica" ? "Arte" : "Cada lado"}: ${formatarCm(area.largura)} × ${formatarCm(area.altura)} cm (${pixels.dpi} DPI)` +
      (pixels.ajustada ? " · proporção limitada a 3:1 pelo gerador" : "");
  } catch (erro) {
    $("#info-medidas").textContent = erro.message;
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
    await adicionarVersao(chave, blob);
    return true;
  });
}

async function gerarArte() {
  const camada = camadaAtiva();
  if (!camada.inspiracoes.length && !window.confirm("Nenhuma imagem de inspiração anexada. Gerar mesmo assim?")) return;
  const { prompt, pixels } = pedidoAtual();
  await pedirImagem(alvo(), prompt, pixels.tamanho, async () => camada.inspiracoes.map((i) => i.blob),
    `Gerando ${NOMES[alvo()]}… (cerca de 30 a 60 s)`,
    { comandos: comandosMarcados().map((c) => c.texto), extra: camada.extra.trim() });
}

async function ajustarComIA(evento) {
  evento.preventDefault();
  const pedido = $("#pedido-ajuste").value.trim();
  const imagem = imagemAtual(camadaAtiva());
  if (!pedido || !imagem) return;
  const { pixels } = pedidoAtual();
  const area = marcaAtual(); // com área marcada, só ela é refeita
  const feito = await pedirImagem(alvo(), area ? montarPromptArea(pedido) : montarPromptAjuste(pedido), pixels.tamanho,
    async () => [area ? await marcarArea(imagem.blob, area) : await prepararInspiracao(imagem.blob, 2048)],
    "Gerando a nova versão… (cerca de 30 a 60 s)", { ajuste: area ? `(área marcada) ${pedido}` : pedido });
  if (!feito) return; // se falhar, o que foi escrito e marcado fica
  $("#pedido-ajuste").value = "";
  tirarMarca();
}

function limparMockup() {
  if (estado.mockup) URL.revokeObjectURL(estado.mockup.url);
  estado.mockup = null;
}

/** A arte mudou: o mockup antigo não vale mais. */
function arteMudou() {
  if (estado.mockup) { limparMockup(); renderMockup(); }
  estado.salvo = false;
}

function renderMockup() {
  const temMockup = Boolean(estado.mockup);
  $("#mockup-cartao").hidden = !temMockup;
  $("#mockup-espera").hidden = temMockup;
  $("#mockup-img").hidden = !temMockup;
  $("#salvar").hidden = !temMockup;
  if (temMockup) $("#mockup-img").src = estado.mockup.url;
  $("#aprovar").textContent = temMockup ? "Mockup pronto ↓" : "Aprovar e gerar mockup";
  $("#aprovar").disabled = temMockup;
}

async function gerarMockup() {
  if (!temArte()) return;
  await ocupado("Gerando o mockup ultra realista…", async () => {
    const lados = await metadesDaArte(await comporArte());
    const imagens = await Promise.all(lados.map(async (b) => ({ base64: await blobParaBase64(b), tipo: "image/png" })));
    const r = await chamar({ acao: "mockup", prompt: montarPromptMockup(), imagens });
    limparMockup();
    const blob = base64ParaBlob(r.imagem, r.tipo);
    estado.mockup = { blob, url: URL.createObjectURL(blob) };
    renderMockup();
    renderCategoriasSelect($("#categoria"), $("#categoria").value);
    $("#mockup-cartao").scrollIntoView({ behavior: "smooth", block: "start" });
    $("#titulo").focus({ preventScroll: true });
  });
}

async function salvarNoAcervo(evento) {
  evento.preventDefault();
  if (!temArte() || !estado.mockup) return;
  const titulo = $("#titulo").value.trim();
  if (!titulo) return;
  const categoria = $("#categoria").value;
  await ocupado("Salvando no acervo…", async () => {
    const arte = await comporArte();
    const mini = await miniatura(estado.mockup.blob);
    const lados = projeto.modo === "unica" ? ["unica"] : ["esq", "dir"];
    const { item } = await chamar({
      acao: "salvar", titulo, categoria,
      medidas: { ...estado.config.arte },
      comandos: comandosMarcados().map((c) => c.texto),
      extra: lados.map((l) => projeto.camadas[l].extra.trim()).filter(Boolean).join(" · "),
      arte: await blobParaBase64(arte),
      mockup: await blobParaBase64(estado.mockup.blob),
      miniatura: await blobParaBase64(mini),
    });
    estado.itens = [item, ...estado.itens];
    novaCriacao();
    aviso(`"${titulo}" salvo no acervo.`);
    irPara("vitrine");
  });
}

function novaCriacao() {
  limparProjeto();
  limparMockup();
  estado.salvo = true;
  $("#titulo").value = "";
  $("#pedido-ajuste").value = "";
  renderMockup();
  renderAlvo();
}

/** Abre uma arte salva com um lado em cada camada, para trocar ou ajustar. */
async function editarLados(blob) {
  if (!estado.salvo && temArte() && !window.confirm("Descartar a arte que está em edição?")) return;
  const lados = await metadesDaArte(blob);
  novaCriacao();
  projeto.modo = "lados";
  projeto.lado = "esq";
  await adicionarVersao("esq", lados[0]);
  await adicionarVersao("dir", lados[1]);
  $("#detalhe").close();
  irPara("criar");
  renderAlvo();
}

/** Traz uma arte do catálogo para o editor, como mais uma versão. */
async function usarGerada(item, blob) {
  projeto.modo = item.lado === "unica" ? "unica" : "lados";
  if (item.lado !== "unica") projeto.lado = item.lado;
  await adicionarVersao(item.lado, blob);
  $("#detalhe").close();
  irPara("criar");
  renderAlvo();
  $("#resultado").scrollIntoView({ behavior: "smooth", block: "start" });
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
  if (temArte()) await baixarJpg(await comporArte(), "caneca-arte", estado.config.arte.largura);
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
  const chip = (rotulo, valor) => el("button", {
    class: estado.filtro.categoria === valor ? "ativo" : "",
    onclick: () => { estado.filtro.categoria = valor; renderVitrine(); },
  }, rotulo);
  $("#chips-categorias").replaceChildren(
    chip(`Todas (${itens.length})`, ""),
    ...categorias.map((c) => chip(`${c} (${contagem[c]})`, c)),
  );
  const filtrados = filtrarItens(itens, estado.filtro);
  $("#vitrine-info").textContent = itens.length
    ? `${filtrados.length} de ${itens.length} arte${itens.length > 1 ? "s" : ""}`
    : "Nenhuma arte salva ainda. Crie a primeira na aba Criar.";
  $("#vitrine").replaceChildren(...filtrados.map((item) => {
    const img = el("img", { src: urlArquivo(item.arquivos.miniatura), alt: item.titulo, loading: "lazy" });
    img.addEventListener("error", () => { img.src = urlArquivo(item.arquivos.mockup); }, { once: true });
    return el("button", { class: "card", onclick: () => abrirDetalhe(item) },
      img,
      el("div", { class: "info" },
        el("b", {}, item.titulo),
        el("span", {}, `${item.categoria || "Sem categoria"} · ${new Date(item.criadoEm).toLocaleDateString("pt-BR")}`)));
  }));
}

function nomeArquivo(item, sufixo) {
  const base = item.titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return `${base || "caneca"}-${sufixo}`;
}

function abrirDetalhe(item) {
  const titulo = el("input", { value: item.titulo, maxlength: 120 });
  const categoria = el("select");
  renderCategoriasSelect(categoria, item.categoria);
  const arte = () => blobArquivo(item.arquivos.arte);
  const acao = (rotulo, fn, cls = "") => el("button", { class: cls, onclick: fn }, rotulo);
  const m = item.medidas || estado.config.arte;
  const umLado = m.largura < estado.config.arte.largura * 0.75; // ex.: a marca da empresa
  const noLado = (lado) => acao(`Colocar no ${NOMES[lado]}`, async () => usarGerada({ lado }, await arte()));
  $("#detalhe-conteudo").replaceChildren(
    el("div", { class: "detalhe-grade" },
      el("div", {},
        el("img", { src: urlArquivo(item.arquivos.mockup), alt: "Mockup" }),
        el("img", { class: "arte-grande", src: urlArquivo(item.arquivos.arte), alt: "Arte para impressão" })),
      el("div", {},
        el("label", { class: "campo" }, "Título", titulo),
        el("label", { class: "campo" }, "Categoria", categoria),
        el("div", { class: "botoes" },
          acao("🖨 Imprimir", () => imprimir({ id: item.id, nome: nomeArquivo(item, "arte").replace(/-arte$/, ""), rotulo: item.titulo, carregar: arte }, item.medidas), "primario"),
          acao("Salvar alterações", () => salvarDetalhe(item, titulo.value, categoria.value))),
        el("div", { class: "botoes" },
          acao("Baixar arte", async () => baixarJpg(await arte(), nomeArquivo(item, "arte"), m.largura)),
          acao("Baixar mockup", async () => baixarJpg(await blobArquivo(item.arquivos.mockup), nomeArquivo(item, "mockup")))),
        el("div", { class: "botoes" },
          acao("Usar como inspiração", async () => {
            const blob = await arte();
            $("#detalhe").close();
            irPara("criar");
            await adicionarInspiracoes([new File([blob], "arte.webp", { type: blob.type || "image/webp" })]);
          }),
          ...(umLado ? [noLado("esq"), noLado("dir")] : [acao("Editar lados", async () => editarLados(await arte()))]),
          acao("Excluir", () => excluirItem(item), "perigo")),
        el("p", { class: "mini" },
          `Arte ${formatarCm(m.largura)} × ${formatarCm(m.altura)} cm · criada em ${new Date(item.criadoEm).toLocaleString("pt-BR")}`),
        item.comandos?.length || item.extra
          ? el("details", { class: "mini" }, el("summary", {}, "Comandos usados"),
            el("ul", {}, ...(item.comandos || []).map((c) => el("li", {}, c)), item.extra ? el("li", {}, item.extra) : null))
          : null,
      ),
    ),
  );
  $("#detalhe").showModal();
}

async function salvarDetalhe(item, titulo, categoria) {
  titulo = titulo.trim();
  if (!titulo) { aviso("O título não pode ficar vazio.", true); return; }
  await ocupado("Salvando…", async () => {
    await chamar({ acao: "editar", id: item.id, titulo, categoria });
    estado.itens = estado.itens.map((x) => (x.id === item.id ? { ...x, titulo, categoria } : x));
    $("#detalhe").close();
    renderVitrine();
    aviso("Alterações salvas.");
  });
}

async function excluirItem(item) {
  if (!window.confirm(`Excluir "${item.titulo}" do acervo?`)) return;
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
  select.replaceChildren(el("option", { value: "" }, "Sem categoria"), ...opcoes.map((c) => el("option", { value: c, selected: c === valor }, c)));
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

function renderCategoriasAjustes() {
  $("#lista-categorias").replaceChildren(...estado.config.categorias.map((c) => el("li", {},
    el("span", {}, c),
    el("button", { class: "link perigo", onclick: async () => {
      if (!window.confirm(`Remover a categoria "${c}"? As artes dela continuam salvas.`)) return;
      await salvarConfig((cfg) => ({ ...cfg, categorias: cfg.categorias.filter((x) => x !== c) }));
    } }, "remover"))));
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
  for (const b of document.querySelectorAll("[data-aba]")) b.addEventListener("click", () => irPara(b.dataset.aba));
  for (const a of document.querySelectorAll("[data-ir]")) a.addEventListener("click", (e) => { e.preventDefault(); irPara(a.dataset.ir); });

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
  $("#recomecar").addEventListener("click", () => {
    if (!temArte() || window.confirm("Limpar a arte em edição?")) novaCriacao();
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
  $("#aprovar").addEventListener("click", gerarMockup);
  $("#refazer-mockup").addEventListener("click", gerarMockup);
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
    if (!estado.salvo && temArte()) e.preventDefault();
  });
}

ligarEventos();
ligarCatalogo({
  el, aviso, ocupado, blobArquivo, usar: usarGerada, imprimir: imprimirGerada,
  larguraMm: (lado) => areaDoAlvo(lado, estado.config.arte.largura, estado.config.arte.altura).w,
});
localStorage.removeItem("caneca.token"); // o token antigo do GitHub não é mais usado
irPara(["criar", "vitrine", "ajustes"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "criar");
renderAlvo();
renderTudo();
carregarDados();
carregarCatalogo();
