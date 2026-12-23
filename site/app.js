import { PADRAO, PREDEFINICOES, pixelsDaArte, planoFolha, formatarCm, medidaValida } from "./lib/medidas.js";
import { montarPromptArte, montarPromptLado, montarPromptAjuste, montarPromptMockup } from "./lib/prompt.js";
import { criarRepositorio, urlPublica } from "./lib/github.js";
import {
  CAMINHO_CONFIG, CAMINHO_INDICE, normalizarConfig, indiceVazio, novoId, caminhosDoItem,
  adicionarItem, alterarItem, removerItem, filtrarItens, contarPorCategoria,
} from "./lib/acervo.js";
import {
  blobParaBase64, base64ParaBlob, prepararInspiracao, metadesDaArte, miniatura, baixar,
} from "./lib/imagem.js";
import { abrirImpressao, imprimirTeste, ligarImpressao } from "./impressao.js";
import {
  NOMES, projeto, alvo, camadaAtiva, temArte, limparProjeto, adicionarVersao, comporArte, renderEditor, ligarEditor,
} from "./editor.js";
import { areaDoAlvo, imagemAtual } from "./lib/composicao.js";

const FUNCAO = "https://ssbesxgaijknwsjbsbcz.supabase.co/functions/v1/caneca-studio";
const CHAVE_PUBLICA = "sb_publishable_tFXHtH0HCXZepVtwgKElIg_DxS76Gu8";
const MAX_INSPIRACOES = 4;

const $ = (s) => document.querySelector(s);
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const gravar = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const estado = {
  token: localStorage.getItem("caneca.token") || "",
  repo: null,
  config: normalizarConfig(null),
  indice: indiceVazio(),
  marcados: new Set(ler("caneca.marcados", [])),
  mockup: null, // { blob, url }
  salvo: true,
  filtro: { busca: "", categoria: "" },
  cache: new Map(), // caminho -> objectURL de arquivos salvos nesta sessão
};
estado.repo = criarRepositorio({ token: estado.token });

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

function precisaToken() {
  if (estado.token) return false;
  aviso("Cole seu token do GitHub em Ajustes primeiro.", true);
  irPara("ajustes");
  return true;
}

function irPara(aba) {
  for (const b of document.querySelectorAll("[data-aba]")) b.setAttribute("aria-selected", String(b.dataset.aba === aba));
  for (const s of document.querySelectorAll(".aba")) s.hidden = s.id !== `aba-${aba}`;
  if (location.hash !== `#${aba}`) history.replaceState(null, "", `#${aba}`);
  if (aba === "vitrine") renderVitrine();
}

async function chamarFuncao(corpo) {
  let resposta;
  try {
    resposta = await fetch(FUNCAO, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: CHAVE_PUBLICA, "x-github-token": estado.token },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new Error("Sem conexão com o gerador. Verifique a internet e tente de novo.");
  }
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(dados.erro || `O gerador respondeu ${resposta.status}.`);
  return dados;
}

const urlArquivo = (caminho, versao) => estado.cache.get(caminho) || urlPublica(caminho, versao);

async function blobArquivo(caminho, versao) {
  const r = await fetch(urlArquivo(caminho, versao));
  if (!r.ok) throw new Error("Não consegui baixar o arquivo do acervo. Tente de novo em instantes.");
  return r.blob();
}

// ---------- dados ----------
async function carregarDados() {
  try {
    const [config, indice] = await Promise.all([
      estado.repo.lerJson(CAMINHO_CONFIG, null),
      estado.repo.lerJson(CAMINHO_INDICE, indiceVazio()),
    ]);
    estado.config = normalizarConfig(config);
    estado.indice = indice?.itens ? indice : indiceVazio();
  } catch (erro) {
    aviso("Não consegui carregar o acervo: " + erro.message, true);
  }
  renderTudo();
}

async function salvarConfig(mensagem, alterar) {
  if (precisaToken()) return false;
  const anterior = estado.config;
  estado.config = normalizarConfig(alterar(structuredClone(anterior)));
  renderTudo();
  try {
    const r = await estado.repo.salvar(mensagem, [], {
      [CAMINHO_CONFIG]: { padrao: null, alterar: (atual) => alterar(normalizarConfig(atual)) },
    });
    estado.config = normalizarConfig(r.json[CAMINHO_CONFIG]);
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
function comandosMarcados() {
  return estado.config.comandos.filter((c) => estado.marcados.has(c.id));
}

function renderComandos() {
  const lista = estado.config.comandos.map((c) => {
    const marcado = estado.marcados.has(c.id);
    return el("li", { class: marcado ? "marcado" : "" },
      el("label", {},
        el("input", { type: "checkbox", checked: marcado, onchange: (e) => {
          if (e.target.checked) estado.marcados.add(c.id); else estado.marcados.delete(c.id);
          gravar("caneca.marcados", [...estado.marcados]);
          renderComandos();
        } }),
        el("span", {}, c.texto)),
      el("span", { class: "acoes" },
        el("button", { title: "Editar", onclick: () => editarComando(c) }, "✎"),
        el("button", { title: "Apagar", onclick: () => apagarComando(c) }, "🗑")),
    );
  });
  $("#comandos").replaceChildren(...lista);
  if (!lista.length) $("#comandos").append(el("li", { class: "mini" }, "Nenhum comando salvo ainda."));
  $("#qtd-marcados").textContent = comandosMarcados().length;
  renderPrevia();
}

async function editarComando(c) {
  const texto = window.prompt("Editar comando:", c.texto)?.trim();
  if (!texto || texto === c.texto) return;
  await salvarConfig("Edita comando", (cfg) => ({
    ...cfg, comandos: cfg.comandos.map((x) => (x.id === c.id ? { ...x, texto } : x)),
  }));
}

async function apagarComando(c) {
  if (!window.confirm(`Apagar o comando "${c.texto}"?`)) return;
  estado.marcados.delete(c.id);
  gravar("caneca.marcados", [...estado.marcados]);
  await salvarConfig("Apaga comando", (cfg) => ({ ...cfg, comandos: cfg.comandos.filter((x) => x.id !== c.id) }));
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
async function pedirImagem(chave, prompt, tamanho, obterBlobs, texto) {
  await ocupado(texto, async () => {
    const blobs = await obterBlobs();
    const imagens = await Promise.all(blobs.map(async (b) => ({ base64: await blobParaBase64(b), tipo: b.type })));
    const r = await chamarFuncao({ acao: "arte", prompt, tamanho, imagens });
    await adicionarVersao(chave, base64ParaBlob(r.imagem, r.tipo));
  });
}

async function gerarArte() {
  if (precisaToken()) return;
  const camada = camadaAtiva();
  if (!camada.inspiracoes.length && !window.confirm("Nenhuma imagem de inspiração anexada. Gerar mesmo assim?")) return;
  const { prompt, pixels } = pedidoAtual();
  await pedirImagem(alvo(), prompt, pixels.tamanho, async () => camada.inspiracoes.map((i) => i.blob),
    `Gerando ${NOMES[alvo()]}… (cerca de 30 a 60 s)`);
}

async function ajustarComIA(evento) {
  evento.preventDefault();
  const pedido = $("#pedido-ajuste").value.trim();
  const imagem = imagemAtual(camadaAtiva());
  if (!pedido || !imagem || precisaToken()) return;
  const { pixels } = pedidoAtual();
  await pedirImagem(alvo(), montarPromptAjuste(pedido), pixels.tamanho,
    async () => [await prepararInspiracao(imagem.blob, 2048)], "Ajustando com IA…");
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
  if (!temArte() || precisaToken()) return;
  await ocupado("Gerando o mockup ultra realista…", async () => {
    const lados = await metadesDaArte(await comporArte());
    const imagens = await Promise.all(lados.map(async (b) => ({ base64: await blobParaBase64(b), tipo: "image/png" })));
    const r = await chamarFuncao({ acao: "mockup", prompt: montarPromptMockup(), imagens });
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
  if (!temArte() || !estado.mockup || precisaToken()) return;
  const titulo = $("#titulo").value.trim();
  if (!titulo) return;
  const categoria = $("#categoria").value;
  await ocupado("Salvando no acervo (GitHub)…", async () => {
    const arte = await comporArte();
    const id = novoId();
    const caminhos = caminhosDoItem(id);
    const mini = await miniatura(estado.mockup.blob);
    const lados = projeto.modo === "unica" ? ["unica"] : ["esq", "dir"];
    const item = {
      id, titulo, categoria,
      criadoEm: new Date().toISOString(),
      arquivos: caminhos,
      medidas: { ...estado.config.arte },
      comandos: comandosMarcados().map((c) => c.texto),
      extra: lados.map((l) => projeto.camadas[l].extra.trim()).filter(Boolean).join(" · "),
    };
    const r = await estado.repo.salvar(`Acervo: ${titulo}`, [
      { caminho: caminhos.arte, base64: await blobParaBase64(arte) },
      { caminho: caminhos.mockup, base64: await blobParaBase64(estado.mockup.blob) },
      { caminho: caminhos.miniatura, base64: await blobParaBase64(mini) },
    ], { [CAMINHO_INDICE]: { padrao: indiceVazio(), alterar: (indice) => adicionarItem(indice, item) } });
    estado.indice = r.json[CAMINHO_INDICE];
    estado.cache.set(caminhos.arte, URL.createObjectURL(arte));
    estado.cache.set(caminhos.mockup, URL.createObjectURL(estado.mockup.blob));
    estado.cache.set(caminhos.miniatura, URL.createObjectURL(mini));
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

// ---------- impressão ----------
function imprimir(arte, medidas) {
  const config = estado.config;
  const tamanho = medidas || config.arte;
  const acervo = (estado.indice.itens || []).map((item) => ({
    id: item.id, nome: item.titulo, carregar: () => blobArquivo(item.arquivos.arte, item.criadoEm),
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
  if (temArte()) baixar(await comporArte(), "caneca-arte.webp");
}

function imprimirPronta(arquivo) {
  if (!arquivo?.type.startsWith("image/")) return;
  const nome = arquivo.name.replace(/\.[^.]+$/, "") || "caneca";
  imprimir({ nome, rotulo: arquivo.name, carregar: async () => arquivo });
}

// ---------- vitrine ----------
function renderVitrine() {
  const itens = estado.indice.itens || [];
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
    const img = el("img", { src: urlArquivo(item.arquivos.miniatura, item.criadoEm), alt: item.titulo, loading: "lazy" });
    img.addEventListener("error", () => { img.src = urlArquivo(item.arquivos.mockup, item.criadoEm); }, { once: true });
    return el("button", { class: "card", onclick: () => abrirDetalhe(item) },
      img,
      el("div", { class: "info" },
        el("b", {}, item.titulo),
        el("span", {}, `${item.categoria || "Sem categoria"} · ${new Date(item.criadoEm).toLocaleDateString("pt-BR")}`)));
  }));
}

function nomeArquivo(item, sufixo, ext) {
  const base = item.titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  return `${base || "caneca"}-${sufixo}.${ext}`;
}

function abrirDetalhe(item) {
  const versao = item.criadoEm;
  const titulo = el("input", { value: item.titulo, maxlength: 120 });
  const categoria = el("select");
  renderCategoriasSelect(categoria, item.categoria);
  const arte = () => blobArquivo(item.arquivos.arte, versao);
  const acao = (rotulo, fn, cls = "") => el("button", { class: cls, onclick: fn }, rotulo);
  const m = item.medidas || estado.config.arte;
  $("#detalhe-conteudo").replaceChildren(
    el("div", { class: "detalhe-grade" },
      el("div", {},
        el("img", { src: urlArquivo(item.arquivos.mockup, versao), alt: "Mockup" }),
        el("img", { class: "arte-grande", src: urlArquivo(item.arquivos.arte, versao), alt: "Arte para impressão" })),
      el("div", {},
        el("label", { class: "campo" }, "Título", titulo),
        el("label", { class: "campo" }, "Categoria", categoria),
        el("div", { class: "botoes" },
          acao("🖨 Imprimir", () => imprimir({ id: item.id, nome: nomeArquivo(item, "arte", "webp").replace(/-arte\.webp$/, ""), rotulo: item.titulo, carregar: arte }, item.medidas), "primario"),
          acao("Salvar alterações", () => salvarDetalhe(item, titulo.value, categoria.value))),
        el("div", { class: "botoes" },
          acao("Baixar arte", async () => baixar(await arte(), nomeArquivo(item, "arte", "webp"))),
          acao("Baixar mockup", async () => baixar(await blobArquivo(item.arquivos.mockup, versao), nomeArquivo(item, "mockup", "webp")))),
        el("div", { class: "botoes" },
          acao("Usar como inspiração", async () => {
            const blob = await arte();
            $("#detalhe").close();
            irPara("criar");
            await adicionarInspiracoes([new File([blob], "arte.webp", { type: blob.type || "image/webp" })]);
          }),
          acao("Editar lados", async () => editarLados(await arte())),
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
  if (precisaToken()) return;
  await ocupado("Salvando…", async () => {
    const r = await estado.repo.salvar(`Acervo: edita ${titulo}`, [], {
      [CAMINHO_INDICE]: { padrao: indiceVazio(), alterar: (i) => alterarItem(i, item.id, { titulo, categoria }) },
    });
    estado.indice = r.json[CAMINHO_INDICE];
    $("#detalhe").close();
    renderVitrine();
    aviso("Alterações salvas.");
  });
}

async function excluirItem(item) {
  if (precisaToken() || !window.confirm(`Excluir "${item.titulo}" do acervo? A arte e o mockup serão apagados.`)) return;
  await ocupado("Excluindo…", async () => {
    const r = await estado.repo.salvar(`Acervo: exclui ${item.titulo}`,
      Object.values(item.arquivos).map((caminho) => ({ caminho, apagar: true })),
      { [CAMINHO_INDICE]: { padrao: indiceVazio(), alterar: (i) => removerItem(i, item.id) } });
    estado.indice = r.json[CAMINHO_INDICE];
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
      await salvarConfig("Remove categoria", (cfg) => ({ ...cfg, categorias: cfg.categorias.filter((x) => x !== c) }));
    } }, "remover"))));
}

async function salvarToken(evento) {
  evento.preventDefault();
  const token = $("#token").value.trim();
  estado.token = token;
  if (token) localStorage.setItem("caneca.token", token); else localStorage.removeItem("caneca.token");
  estado.repo = criarRepositorio({ token });
  $("#aviso-token").hidden = Boolean(token);
  if (!token) { $("#token-status").textContent = "Token removido deste navegador."; return; }
  $("#token-status").textContent = "Testando…";
  try {
    await chamarFuncao({ acao: "verificar" });
    $("#token-status").textContent = "✅ Token válido. Pode gerar e salvar.";
    await carregarDados();
  } catch (erro) {
    $("#token-status").textContent = "❌ " + erro.message;
  }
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

  $("#novo-comando").addEventListener("submit", async (e) => {
    e.preventDefault();
    const texto = $("#texto-comando").value.trim();
    if (!texto) return;
    const id = "c" + Date.now().toString(36);
    $("#texto-comando").value = "";
    estado.marcados.add(id);
    gravar("caneca.marcados", [...estado.marcados]);
    await salvarConfig("Novo comando", (cfg) => ({ ...cfg, comandos: [...cfg.comandos, { id, texto }] }));
  });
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
    if (await salvarConfig("Ajusta medidas", (cfg) => ({ ...cfg, ...m }))) aviso("Medidas salvas.");
  });
  $("#nova-categoria").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = $("#texto-categoria").value.trim();
    if (!nome) return;
    if (estado.config.categorias.includes(nome)) { aviso("Essa categoria já existe."); return; }
    $("#texto-categoria").value = "";
    await salvarConfig("Nova categoria", (cfg) => ({ ...cfg, categorias: [...cfg.categorias, nome] }));
  });
  $("#form-token").addEventListener("submit", salvarToken);

  window.addEventListener("beforeunload", (e) => {
    if (!estado.salvo && temArte()) e.preventDefault();
  });
}

ligarEventos();
$("#token").value = estado.token;
$("#aviso-token").hidden = Boolean(estado.token);
irPara(["criar", "vitrine", "ajustes"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "criar");
renderAlvo();
renderTudo();
carregarDados();
