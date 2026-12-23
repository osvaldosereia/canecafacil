// A arte é montada em camadas: uma para a arte única, ou uma para cada lado da caneca.
// Cada camada tem fundo, imagem (com zoom e posição) e um texto.

export const FONTES = [
  { nome: "Montserrat", peso: 800 },
  { nome: "Bebas Neue", peso: 400 },
  { nome: "Playfair Display", peso: 700 },
  { nome: "Fredoka", peso: 600 },
  { nome: "Pacifico", peso: 400 },
  { nome: "Dancing Script", peso: 700 },
];

export function camadaVazia() {
  return {
    versoes: [], atual: -1, inspiracoes: [], extra: "",
    zoom: 1, dx: 0, dy: 0, encaixe: "preencher", fundo: "#ffffff",
    texto: "", fonte: FONTES[0].nome, tamanho: 0.14, cor: "#1f1c19", contorno: true, tx: 0, ty: 0.3,
  };
}

export const imagemAtual = (camada) => camada.versoes[camada.atual] || null;

export const temConteudo = (camada) => Boolean(imagemAtual(camada) || camada.texto.trim());

/** Retângulo que a camada ocupa numa arte de largura × altura. */
export function areaDoAlvo(alvo, largura, altura) {
  if (alvo === "unica") return { x: 0, y: 0, w: largura, h: altura };
  const meio = Math.round(largura / 2);
  return alvo === "esq" ? { x: 0, y: 0, w: meio, h: altura } : { x: meio, y: 0, w: largura - meio, h: altura };
}

/** Onde a imagem (bw × bh) é desenhada: nunca esticada; dx e dy são frações da área. */
export function posicaoImagem({ encaixe, zoom, dx, dy }, area, bw, bh) {
  const escala = (encaixe === "preencher" ? Math.max : Math.min)(area.w / bw, area.h / bh) * zoom;
  const w = bw * escala;
  const h = bh * escala;
  return { x: area.x + (area.w - w) / 2 + dx * area.w, y: area.y + (area.h - h) / 2 + dy * area.h, w, h };
}

function corClara(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}

/** Desenha a camada na área e devolve o retângulo ocupado pelo texto (ou null). */
export function desenharCamada(ctx, camada, area) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.w, area.h);
  ctx.clip();
  ctx.fillStyle = camada.fundo;
  ctx.fillRect(area.x, area.y, area.w, area.h);
  const imagem = imagemAtual(camada);
  if (imagem) {
    const p = posicaoImagem(camada, area, imagem.bitmap.width, imagem.bitmap.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(imagem.bitmap, p.x, p.y, p.w, p.h);
  }
  let caixa = null;
  const linhas = camada.texto.split("\n").map((l) => l.trim()).filter(Boolean);
  if (linhas.length) {
    const fonte = FONTES.find((f) => f.nome === camada.fonte) || FONTES[0];
    let tamanho = camada.tamanho * area.h;
    const aplicar = () => { ctx.font = `${fonte.peso} ${tamanho}px "${fonte.nome}", sans-serif`; };
    aplicar();
    const maior = () => Math.max(...linhas.map((l) => ctx.measureText(l).width));
    const limite = area.w * 0.92;
    if (maior() > limite) { tamanho *= limite / maior(); aplicar(); }
    const passo = tamanho * 1.2;
    const cx = area.x + area.w * (0.5 + camada.tx);
    const cy = area.y + area.h * (0.5 + camada.ty);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = tamanho * 0.14;
    ctx.strokeStyle = corClara(camada.cor) ? "#1f1c19" : "#ffffff";
    ctx.fillStyle = camada.cor;
    linhas.forEach((linha, i) => {
      const y = cy + (i - (linhas.length - 1) / 2) * passo;
      if (camada.contorno) ctx.strokeText(linha, cx, y);
      ctx.fillText(linha, cx, y);
    });
    const w = maior();
    const h = passo * linhas.length;
    caixa = { x: cx - w / 2, y: cy - h / 2, w, h };
  }
  ctx.restore();
  return caixa;
}
