// Utilidades de imagem no navegador (canvas).

import { planoImpressao } from "./medidas.js";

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

/** Folha pronta para imprimir: arte no tamanho exato, centralizada, girada e espelhada se preciso. */
export async function montarFolha(blobArte, config, dpi = 300) {
  const { papel, arte, espelhar } = config;
  const plano = planoImpressao(papel, arte);
  const px = (mm) => Math.round((mm / 25.4) * dpi);
  const canvas = document.createElement("canvas");
  canvas.width = px(papel.largura);
  canvas.height = px(papel.altura);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const bmp = await createImageBitmap(blobArte);
  ctx.save();
  ctx.translate(px(plano.x + plano.caixa.largura / 2), px(plano.y + plano.caixa.altura / 2));
  if (espelhar) ctx.scale(-1, 1);
  if (plano.girar) ctx.rotate(Math.PI / 2);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, -px(arte.largura) / 2, -px(arte.altura) / 2, px(arte.largura), px(arte.altura));
  ctx.restore();
  return { canvas, plano, blob: await canvasParaBlob(canvas, "image/png") };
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
