// Utilidades de imagem no navegador (canvas).

import { planoFolha } from "./medidas.js";
import { jpgComDpi } from "./jpg.js";
import { clarearFundo } from "./branco.js";
import { encaixar } from "./trava.js";

export function blobParaBase64(blob) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result).split(",")[1]);
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(blob);
  });
}

export function base64ParaBlob(base64, tipo) {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new Blob([bytes], { type: tipo });
}

function canvasParaBlob(canvas, tipo = "image/webp", qualidade = 0.9) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao gerar imagem."))), tipo, qualidade));
}

export function canvasParaWebp(canvas, qualidade = 0.9) {
  return canvasParaBlob(canvas, "image/webp", qualidade);
}

/** Limita o maior lado a `maximo` px, mantendo a transparência. */
export async function reduzirImagem(blob, maximo = 2480) {
  const bmp = await createImageBitmap(blob);
  if (Math.max(bmp.width, bmp.height) <= maximo) return blob;
  const escala = maximo / Math.max(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvasParaBlob(canvas, "image/webp", 0.95);
}

export async function carregarBitmap(origem) {
  const blob = origem instanceof Blob ? origem : await (await fetch(origem, { cache: "force-cache" })).blob();
  return createImageBitmap(blob);
}

/** Reduz a inspiração para no máximo `maximo` px no maior lado (JPEG). */
export async function prepararInspiracao(arquivo, maximo = 1536) {
  const bmp = await createImageBitmap(arquivo);
  const escala = Math.min(1, maximo / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvasParaBlob(canvas, "image/jpeg", 0.9);
}

/** Referência só para o clima: pequena e espelhada, para a IA não copiar o arranjo. */
export async function rascunhoEspelhado(blob, maximo = 512) {
  const bmp = await createImageBitmap(blob);
  const escala = Math.min(1, maximo / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  const ctx = canvas.getContext("2d");
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvasParaBlob(canvas, "image/jpeg", 0.85);
}

/** Cópia da imagem (JPEG) com cada área coberta por uma cor chapada: [{ area, cor }]. */
export async function marcarAreas(blob, marcas, maximo = 2048) {
  const bmp = await createImageBitmap(blob);
  const escala = Math.min(1, maximo / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  for (const { area, cor } of marcas) {
    ctx.fillStyle = cor;
    ctx.fillRect(area.x * canvas.width, area.y * canvas.height, area.w * canvas.width, area.h * canvas.height);
  }
  return canvasParaBlob(canvas, "image/jpeg", 0.92);
}

/** A arte original com as trocas da IA encaixadas só nas `areas`. O Safari não cria WebP: lá sai em JPEG. */
export async function travarResto(original, nova, areas) {
  const [antes, depois] = await Promise.all([original, nova].map((b) => createImageBitmap(b)));
  const { width: w, height: h } = depois;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const pixels = (bmp) => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h); return ctx.getImageData(0, 0, w, h); };
  const [a, b] = [pixels(antes), pixels(depois)];
  a.data.set(encaixar(a.data, b.data, w, h, areas));
  ctx.putImageData(a, 0, 0);
  const webp = await canvasParaBlob(canvas, "image/webp", 0.95);
  return webp.type === "image/webp" ? webp : canvasParaBlob(canvas, "image/jpeg", 0.95);
}

/** Uma área só, em magenta: a que a IA deve refazer. */
export const marcarArea = (blob, area) => marcarAreas(blob, [{ area, cor: "#ff00ff" }]);

/** Separa a arte em metade esquerda e direita (cada lado da caneca). */
export async function metadesDaArte(blobArte) {
  const bmp = await createImageBitmap(blobArte);
  const metade = Math.floor(bmp.width / 2);
  const lados = [];
  for (const x of [0, bmp.width - metade]) {
    const canvas = document.createElement("canvas");
    canvas.width = metade;
    canvas.height = bmp.height;
    canvas.getContext("2d").drawImage(bmp, x, 0, metade, bmp.height, 0, 0, metade, bmp.height);
    lados.push(await canvasParaBlob(canvas, "image/png"));
  }
  return lados;
}

export async function miniatura(blob, largura = 480) {
  const bmp = await createImageBitmap(blob);
  const escala = largura / bmp.width;
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = Math.round(bmp.height * escala);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvasParaBlob(canvas, "image/webp", 0.82);
}

const pixels = (mm, dpi) => Math.round((mm / 25.4) * dpi);

function fundoBranco(canvas, ctx) {
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  clarearFundo(pixels.data);
  ctx.putImageData(pixels, 0, 0);
}

function folhaEmBranco(papel, dpi) {
  const canvas = document.createElement("canvas");
  canvas.width = pixels(papel.largura, dpi);
  canvas.height = pixels(papel.altura, dpi);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

/** Risquinhos nos quatro cantos, por fora da arte, para guiar o corte. */
function marcasDeCorte(ctx, { x, y }, caixa, dpi) {
  const px = (mm) => (mm / 25.4) * dpi;
  const [perto, longe] = [0.3, 2];
  ctx.strokeStyle = "#555";
  ctx.lineWidth = Math.max(1, px(0.2));
  ctx.beginPath();
  for (const [cx, sx] of [[x, -1], [x + caixa.largura, 1]]) {
    for (const [cy, sy] of [[y, -1], [y + caixa.altura, 1]]) {
      ctx.moveTo(px(cx + sx * perto), px(cy));
      ctx.lineTo(px(cx + sx * longe), px(cy));
      ctx.moveTo(px(cx), px(cy + sy * perto));
      ctx.lineTo(px(cx), px(cy + sy * longe));
    }
  }
  ctx.stroke();
}

/**
 * Folha pronta para imprimir. `imagens[i]` é o ImageBitmap da posição i (ou null = vazia).
 * ajuste: "inteira" mostra a imagem toda; "preencher" cobre a área e corta as sobras.
 * A imagem nunca é esticada.
 */
export function montarFolha(imagens, { papel, arte, espelhar, ajuste = "inteira", zoom = 1, dx = 0, dy = 0 }, dpi = 300) {
  const plano = planoFolha(papel, arte);
  const { canvas, ctx } = folhaEmBranco(papel, dpi);
  const px = (mm) => pixels(mm, dpi);
  plano.posicoes.forEach((posicao, i) => {
    const bmp = imagens[i];
    if (!bmp) return;
    const largura = px(arte.largura);
    const altura = px(arte.altura);
    const escala = (ajuste === "preencher" ? Math.max : Math.min)(largura / bmp.width, altura / bmp.height);
    ctx.save();
    // zoom e deslocamento (mm, como se vê na prévia): o que passa da folha é cortado
    ctx.translate(px(posicao.x + plano.caixa.largura / 2 + dx), px(posicao.y + plano.caixa.altura / 2 + dy));
    ctx.scale(zoom, zoom);
    if (espelhar) ctx.scale(-1, 1);
    if (plano.girar) ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.rect(-largura / 2, -altura / 2, largura, altura);
    ctx.clip();
    ctx.drawImage(bmp, (-bmp.width * escala) / 2, (-bmp.height * escala) / 2, bmp.width * escala, bmp.height * escala);
    ctx.restore();
    const cortado = papel.largura - plano.caixa.largura <= 10; // papel já na largura da arte
    if (!cortado) marcasDeCorte(ctx, posicao, plano.caixa, dpi);
  });
  fundoBranco(canvas, ctx);
  return canvas;
}

/** Folha para conferir medida, margem, cores e sentido da impressão antes de gastar caneca. */
export function montarFolhaTeste({ papel, espelhar }, dpi = 300) {
  const { canvas, ctx } = folhaEmBranco(papel, dpi);
  const px = (mm) => (mm / 25.4) * dpi;
  const texto = (t, x, y, mm = 3.5, peso = "") => {
    ctx.fillStyle = "#000";
    ctx.font = `${peso} ${px(mm)}px sans-serif`;
    ctx.fillText(t, px(x), px(y), px(papel.largura - x - 6));
  };
  ctx.strokeStyle = "#000";
  ctx.lineWidth = px(0.25);
  // contornos a 1, 2 e 3 mm da borda: mostram até onde a impressora chega de verdade
  for (const mm of [1, 2, 3]) ctx.strokeRect(px(mm), px(mm), px(papel.largura - 2 * mm), px(papel.altura - 2 * mm));

  texto("Folha de teste — Caneca Fácil", 12, 16, 6, "bold");
  texto("1. Há 3 contornos (a 1, 2 e 3 mm da borda). Veja quais saíram inteiros.", 12, 24);
  texto("2. Meça as duas réguas: cada uma deve ter o tamanho indicado.", 12, 30);

  const regua = Math.max(30, Math.min(100, Math.floor((papel.largura - 30) / 10) * 10));
  const risco = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(px(x1), px(y1)); ctx.lineTo(px(x2), px(y2)); ctx.stroke(); };
  risco(15, 45, 15 + regua, 45);
  risco(15, 52, 15, 52 + regua);
  for (let mm = 0; mm <= regua; mm += 5) {
    const t = mm % 10 ? 1.5 : 3;
    risco(15 + mm, 45 - t, 15 + mm, 45);
    risco(15, 52 + mm, 15 + t, 52 + mm);
  }
  texto(`${regua / 10} cm`, 17 + regua, 46);
  texto(`${regua / 10} cm`, 12, 57 + regua);

  const topo = 66 + regua;
  texto("3. Prense este bloco numa caneca de teste: cores e leitura do texto.", 12, topo);
  const cores = ["#00aeef", "#ec008c", "#fff200", "#000000", "#e30613", "#009640", "#1d2088", "#f28c28",
    "#8d5524", "#c68642", "#e0ac69", "#ffdbac", "#404040", "#808080", "#bfbfbf"];
  const lado = (papel.largura - 24) / cores.length;
  cores.forEach((cor, i) => {
    ctx.fillStyle = cor;
    ctx.fillRect(px(12 + i * lado), px(topo + 5), px(lado), px(14));
  });
  ctx.save();
  ctx.translate(px(papel.largura / 2), px(topo + 30));
  if (espelhar) ctx.scale(-1, 1);
  ctx.textAlign = "center";
  ctx.fillStyle = "#000";
  ctx.font = `bold ${px(6)}px sans-serif`;
  ctx.fillText("NA CANECA, ESTA FRASE LÊ CERTO", 0, 0, px(papel.largura - 30));
  ctx.restore();
  return canvas;
}

export function canvasParaPng(canvas) {
  return canvasParaBlob(canvas, "image/png");
}

/** Baixa como JPG (fundo branco). Com a largura em mm, o arquivo leva a resolução certa. */
export async function baixarJpg(blob, nome, larguraMm) {
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0);
  fundoBranco(canvas, ctx);
  let bytes = new Uint8Array(await (await canvasParaBlob(canvas, "image/jpeg", 0.95)).arrayBuffer());
  if (larguraMm) bytes = jpgComDpi(bytes, bmp.width / (larguraMm / 25.4));
  baixar(new Blob([bytes], { type: "image/jpeg" }), `${nome}.jpg`);
}

/** Baixa a arte inteira ("unica") ou só a metade de um lado da caneca. */
export async function baixarParte(blob, parte, nome, larguraMm) {
  if (parte === "unica") return baixarJpg(blob, nome, larguraMm);
  const lados = await metadesDaArte(blob);
  return baixarJpg(lados[parte === "esq" ? 0 : 1], `${nome}-lado-${parte === "esq" ? "esquerdo" : "direito"}`, larguraMm / 2);
}

export function baixar(blob, nome) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
