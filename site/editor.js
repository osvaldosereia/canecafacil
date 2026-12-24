// Editor da arte: prévia, camadas (arte única ou dois lados), imagem e texto.

import { FONTES, camadaVazia, areaDoAlvo, desenharCamada, imagemAtual, posicaoImagem, temConteudo } from "./lib/composicao.js";
import { pixelsDaArte } from "./lib/medidas.js";
import { reduzirImagem, canvasParaWebp } from "./lib/imagem.js";
import { areaNaImagem, areaNaTela } from "./lib/marca.js";

const $ = (s) => document.querySelector(s);
const LARGURA_PREVIA = 1240;

export const NOMES = { unica: "arte única", esq: "lado esquerdo", dir: "lado direito" };
export const projeto = { modo: "unica", lado: "esq", camadas: novasCamadas() };

function novasCamadas() {
  return { unica: camadaVazia(), esq: camadaVazia(), dir: camadaVazia() };
}

export const alvo = () => (projeto.modo === "unica" ? "unica" : projeto.lado);
export const camadaAtiva = () => projeto.camadas[alvo()];
const alvosDoModo = () => (projeto.modo === "unica" ? ["unica"] : ["esq", "dir"]);
export const temArte = () => alvosDoModo().some((a) => temConteudo(projeto.camadas[a]));

let opcoes = { medidas: () => ({ largura: 210, altura: 94 }), mudou() {}, trocouAlvo() {} };
let caixasTexto = {};
// correção de uma área: `marca` vale só para a imagem em que foi desenhada
const marcacao = { ativa: false, marca: null, rascunho: null };

// só no toque: a prévia deixa a página rolar, a não ser em "Imagem", "Texto" ou marcando uma área
let ferramenta = "imagem";

export function usarFerramenta(nome) {
  ferramenta = nome;
  if (nome !== "corrigir") marcacao.ativa = false;
  renderEditor();
}

export const marcaAtual = () => (marcacao.marca?.imagem === imagemAtual(camadaAtiva()) ? marcacao.marca?.area : null) || null;

export function tirarMarca() {
  Object.assign(marcacao, { ativa: false, marca: null, rascunho: null });
  renderEditor();
}

function posicaoNaPrevia(canvas) {
  const camada = camadaAtiva();
  const imagem = imagemAtual(camada);
  return posicaoImagem(camada, areaDoAlvo(alvo(), canvas.width, canvas.height), imagem.bitmap.width, imagem.bitmap.height);
}

export function limparProjeto() {
  for (const c of Object.values(projeto.camadas)) {
    for (const v of [...c.versoes, ...c.inspiracoes]) URL.revokeObjectURL(v.url);
  }
  projeto.camadas = novasCamadas();
}

/** Acrescenta uma imagem à camada e passa a mostrá-la, centralizada. gerada: id no catálogo, se ela veio de lá. */
export async function adicionarVersao(chave, blob, gerada = null) {
  const menor = await reduzirImagem(blob);
  const camada = projeto.camadas[chave];
  camada.versoes.push({ gerada, url: URL.createObjectURL(menor), blob: menor, bitmap: await createImageBitmap(menor) });
  Object.assign(camada, { atual: camada.versoes.length - 1, zoom: 1, dx: 0, dy: 0 });
  opcoes.mudou();
  renderEditor();
}

const carregarFontes = () => Promise.all(FONTES.map((f) => document.fonts.load(`${f.peso} 40px "${f.nome}"`).catch(() => null)));

/** Arte do catálogo de que a montagem atual saiu (nos dois lados, a do primeiro lado que tiver). */
export const geradaAtual = () => alvosDoModo().map((a) => imagemAtual(projeto.camadas[a])?.gerada).find(Boolean) || null;

function tamanhoEmPixels() {
  const { largura, altura } = opcoes.medidas();
  return pixelsDaArte(largura, altura);
}

/** A arte final, no tamanho de impressão. */
export async function comporArte() {
  await carregarFontes();
  const px = tamanhoEmPixels();
  const canvas = document.createElement("canvas");
  canvas.width = px.largura;
  canvas.height = px.altura;
  const ctx = canvas.getContext("2d");
  for (const a of alvosDoModo()) desenharCamada(ctx, projeto.camadas[a], areaDoAlvo(a, canvas.width, canvas.height));
  return canvasParaWebp(canvas, 0.95);
}

function desenharPrevia() {
  const canvas = $("#previa-arte");
  const { largura, altura } = opcoes.medidas();
  canvas.width = LARGURA_PREVIA;
  canvas.height = Math.round((LARGURA_PREVIA * altura) / largura);
  const ctx = canvas.getContext("2d");
  caixasTexto = {};
  for (const a of alvosDoModo()) {
    const area = areaDoAlvo(a, canvas.width, canvas.height);
    caixasTexto[a] = desenharCamada(ctx, projeto.camadas[a], area);
    if (!temConteudo(projeto.camadas[a])) {
      ctx.fillStyle = "#6d665e";
      ctx.font = "500 44px Figtree, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(projeto.modo === "unica" ? "Sua arte aparece aqui" : NOMES[a], area.x + area.w / 2, area.y + area.h / 2, area.w - 20);
    }
  }
  if (projeto.modo === "lados") {
    // só na tela: divisão dos lados e destaque de qual está sendo editado
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#888";
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();
    ctx.setLineDash([]);
    const area = areaDoAlvo(projeto.lado, canvas.width, canvas.height);
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#c2410c";
    ctx.strokeRect(area.x + 4, area.y + 4, area.w - 8, area.h - 8);
  }
  const area = marcaAtual();
  const caixa = marcacao.rascunho || (area && areaNaTela(area, posicaoNaPrevia(canvas)));
  if (caixa) {
    ctx.fillStyle = "rgba(255, 0, 255, 0.22)";
    ctx.fillRect(caixa.x, caixa.y, caixa.w, caixa.h);
    ctx.setLineDash([12, 8]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#c000c0";
    ctx.strokeRect(caixa.x, caixa.y, caixa.w, caixa.h);
    ctx.setLineDash([]);
  }
}

function poucosPixels(camada) {
  const imagem = imagemAtual(camada);
  if (!imagem) return false;
  const px = tamanhoEmPixels();
  const area = areaDoAlvo(alvo(), px.largura, px.altura);
  const { w } = posicaoImagem(camada, area, imagem.bitmap.width, imagem.bitmap.height);
  return (imagem.bitmap.width / w) * px.dpi < 180;
}

export function renderEditor() {
  const camada = camadaAtiva();
  for (const b of document.querySelectorAll("[data-modo]")) b.classList.toggle("ativo", b.dataset.modo === projeto.modo);
  for (const b of document.querySelectorAll("[data-lado]")) b.classList.toggle("ativo", b.dataset.lado === projeto.lado);
  $("#lados").hidden = projeto.modo !== "lados";
  for (const b of document.querySelectorAll("[data-ferramenta]")) b.setAttribute("aria-selected", String(b.dataset.ferramenta === ferramenta));
  for (const d of document.querySelectorAll("[data-painel]")) d.hidden = d.dataset.painel !== ferramenta;
  $(".escolha-lado").hidden = projeto.modo === "unica";
  const temImagem = Boolean(imagemAtual(camada));
  $("#tirar-imagem").disabled = $("#centralizar").disabled = !temImagem;
  $("#zoom").disabled = $("#encaixe").disabled = !temImagem;
  $("#form-ajuste").hidden = !temImagem;
  $("#sem-correcao").hidden = temImagem;
  $("#ajustar").textContent = projeto.modo === "unica" ? "Gerar nova versão" : `Ajustar o ${NOMES[alvo()]}`;
  if (!temImagem) marcacao.ativa = false;
  $("#marcar-area").classList.toggle("ativo", marcacao.ativa);
  $("#rotulo-marcar").textContent = marcacao.ativa ? "Agora arraste sobre o erro" : marcaAtual() ? "Área marcada. Marcar de novo" : "Marcar a área a corrigir";
  $("#tirar-marca").hidden = !marcacao.ativa && !marcaAtual();
  $("#previa-arte").classList.toggle("marcando", marcacao.ativa);
  $("#previa-arte").classList.toggle("arrastavel", marcacao.ativa || (ferramenta !== "corrigir" && temConteudo(camada)));
  $("#dica-palco").textContent = marcacao.ativa ? "Arraste o dedo ou o mouse em volta do erro"
    : ferramenta !== "corrigir" && temConteudo(camada) ? "Arraste a imagem ou o texto para posicionar" : "";
  $("#rotulo-versoes").hidden = camada.versoes.length < 2;
  for (const b of document.querySelectorAll(".setas button")) b.disabled = !temImagem;
  rotuloPosicao(camada);
  $("#zoom").value = camada.zoom;
  $("#encaixe").value = camada.encaixe;
  $("#fundo").value = camada.fundo;
  if ($("#texto").value !== camada.texto) $("#texto").value = camada.texto;
  $("#fonte").value = camada.fonte;
  $("#tamanho").value = camada.tamanho;
  $("#cor").value = camada.cor;
  $("#contorno").checked = camada.contorno;
  $("#aviso-pixels").hidden = !poucosPixels(camada);
  $("#variacoes").replaceChildren(...(camada.versoes.length > 1 ? camada.versoes.map((v, i) => {
    const img = document.createElement("img");
    img.src = v.url;
    img.alt = `Versão ${i + 1}`;
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = i === camada.atual ? "versao ativa" : "versao";
    botao.append(img);
    botao.addEventListener("click", () => { camada.atual = i; opcoes.mudou(); renderEditor(); });
    return botao;
  }) : []));
  $("#acoes-arte").hidden = !temArte();
  desenharPrevia();
}

/** Medidas (mm) da parte em edição: a arte toda ou um lado. */
function areaEmMm() {
  const { largura, altura } = opcoes.medidas();
  const { w, h } = areaDoAlvo(alvo(), largura, altura);
  return { w, h };
}

function rotuloPosicao(camada) {
  const { w, h } = areaEmMm();
  const parte = (mm, menos, mais) => {
    const v = Math.round(Math.abs(mm) * 10) / 10;
    return v ? `${v.toLocaleString("pt-BR")} mm para ${mm < 0 ? menos : mais}` : "";
  };
  $("#mover-valor").textContent = [parte(camada.dx * w, "a esquerda", "a direita"), parte(camada.dy * h, "cima", "baixo")].filter(Boolean).join(", ") || "No centro";
  $("#zoom-valor").textContent = `${Math.round(camada.zoom * 100)}%`;
}

function mover(x, y) {
  const camada = camadaAtiva();
  if (!imagemAtual(camada)) return;
  const { w, h } = areaEmMm();
  mudar({ dx: camada.dx + x / w, dy: camada.dy + y / h });
}

/** Setas: um toque move 1 mm; segurando, repete. */
function ligarSetas() {
  let espera, repete, segurou = false;
  const parar = () => { clearTimeout(espera); clearInterval(repete); };
  for (const b of document.querySelectorAll("[data-mover]")) {
    const [x, y] = b.dataset.mover.split(",").map(Number);
    b.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      parar();
      segurou = false;
      espera = setTimeout(() => { segurou = true; repete = setInterval(() => mover(x, y), 60); }, 350);
    });
    for (const fim of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(fim, parar);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.addEventListener("click", (e) => {
      if (segurou && e.detail) { segurou = false; return; } // o clique que encerra o "segurar" não conta
      mover(x, y);
    });
  }
  window.addEventListener("blur", parar);
  $("#mover-centro").addEventListener("click", () => mudar({ dx: 0, dy: 0 }));
}

function mudar(mudancas) {
  Object.assign(camadaAtiva(), mudancas);
  opcoes.mudou();
  renderEditor();
}

function ligarArraste() {
  const canvas = $("#previa-arte");
  let arraste = null;
  const ponto = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * canvas.width) / r.width, y: ((e.clientY - r.top) * canvas.height) / r.height };
  };
  canvas.addEventListener("pointerdown", (e) => {
    const p = ponto(e);
    const lado = p.x < canvas.width / 2 ? "esq" : "dir";
    if (projeto.modo === "lados" && lado !== projeto.lado) {
      projeto.lado = lado;
      opcoes.trocouAlvo();
    }
    const camada = camadaAtiva();
    if (e.pointerType === "touch" && !canvas.classList.contains("arrastavel")) return;
    if (marcacao.ativa) {
      if (!imagemAtual(camada)) return;
      marcacao.inicio = p;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    const c = caixasTexto[alvo()];
    const noTexto = c && p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h;
    if (!noTexto && !imagemAtual(camada)) return;
    const [ex, ey] = noTexto ? ["tx", "ty"] : ["dx", "dy"];
    arraste = { inicio: p, camada, ex, ey, x: camada[ex], y: camada[ey], area: areaDoAlvo(alvo(), canvas.width, canvas.height) };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (marcacao.inicio) {
      const a = marcacao.inicio, b = ponto(e);
      marcacao.rascunho = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
      desenharPrevia();
      return;
    }
    if (!arraste) return;
    const p = ponto(e);
    const { camada, ex, ey, area, inicio } = arraste;
    if (p.x === inicio.x && p.y === inicio.y) return;
    camada[ex] = arraste.x + (p.x - inicio.x) / area.w;
    camada[ey] = arraste.y + (p.y - inicio.y) / area.h;
    opcoes.mudou();
    rotuloPosicao(camada);
    desenharPrevia();
  });
  const soltar = (e) => {
    arraste = null;
    if (!marcacao.inicio) return;
    const area = e.type === "pointerup" ? areaNaImagem(marcacao.inicio, ponto(e), posicaoNaPrevia(canvas)) : null;
    marcacao.inicio = marcacao.rascunho = null;
    if (area) Object.assign(marcacao, { ativa: false, marca: { imagem: imagemAtual(camadaAtiva()), area } });
    renderEditor();
  };
  canvas.addEventListener("pointerup", soltar);
  canvas.addEventListener("pointercancel", soltar);
  $("#marcar-area").addEventListener("click", () => {
    Object.assign(marcacao, { ativa: !marcacao.ativa, marca: null });
    renderEditor();
    if (marcacao.ativa) canvas.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  $("#tirar-marca").addEventListener("click", tirarMarca);
}

export function ligarEditor(novas) {
  opcoes = { ...opcoes, ...novas };
  $("#fonte").replaceChildren(...FONTES.map((f) => {
    const o = document.createElement("option");
    o.value = o.textContent = f.nome;
    return o;
  }));
  for (const b of document.querySelectorAll("[data-modo]")) {
    b.addEventListener("click", () => {
      if (projeto.modo === b.dataset.modo) return;
      projeto.modo = b.dataset.modo;
      opcoes.mudou();
      opcoes.trocouAlvo();
    });
  }
  for (const b of document.querySelectorAll("[data-ferramenta]")) b.addEventListener("click", () => usarFerramenta(b.dataset.ferramenta));
  for (const b of document.querySelectorAll("[data-lado]")) {
    b.addEventListener("click", () => { projeto.lado = b.dataset.lado; opcoes.trocouAlvo(); });
  }
  $("#zoom").addEventListener("input", (e) => mudar({ zoom: Number(e.target.value) }));
  $("#encaixe").addEventListener("change", (e) => mudar({ encaixe: e.target.value, zoom: 1, dx: 0, dy: 0 }));
  $("#centralizar").addEventListener("click", () => mudar({ zoom: 1, dx: 0, dy: 0 }));
  $("#tirar-imagem").addEventListener("click", () => mudar({ atual: -1 }));
  $("#fundo").addEventListener("input", (e) => mudar({ fundo: e.target.value }));
  $("#texto").addEventListener("input", (e) => mudar({ texto: e.target.value }));
  $("#fonte").addEventListener("change", async (e) => { await carregarFontes(); mudar({ fonte: e.target.value }); });
  $("#tamanho").addEventListener("input", (e) => mudar({ tamanho: Number(e.target.value) }));
  $("#cor").addEventListener("input", (e) => mudar({ cor: e.target.value }));
  $("#contorno").addEventListener("change", (e) => mudar({ contorno: e.target.checked }));
  $("#enviar-imagem").addEventListener("click", () => $("#arquivo-lado").click());
  $("#arquivo-lado").addEventListener("change", async (e) => {
    const arquivo = e.target.files[0];
    e.target.value = "";
    if (!arquivo?.type.startsWith("image/")) return;
    try { await adicionarVersao(alvo(), arquivo); } catch { $("#aviso-pixels").hidden = false; }
  });
  ligarArraste();
  ligarSetas();
  carregarFontes().then(renderEditor);
}
