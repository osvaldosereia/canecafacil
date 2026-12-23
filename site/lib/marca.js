// Área marcada para correção, guardada em frações da imagem (acompanha zoom e arraste).

const limitar = (v) => Math.min(1, Math.max(0, v));

/** Retângulo entre dois pontos da tela → frações da imagem desenhada em `posicao`. */
export function areaNaImagem(a, b, posicao) {
  const fx = (p) => limitar((p.x - posicao.x) / posicao.w);
  const fy = (p) => limitar((p.y - posicao.y) / posicao.h);
  const area = { x: Math.min(fx(a), fx(b)), y: Math.min(fy(a), fy(b)), w: Math.abs(fx(a) - fx(b)), h: Math.abs(fy(a) - fy(b)) };
  return area.w > 0.01 && area.h > 0.01 ? area : null; // um toque sem arrastar não vale
}

export function areaNaTela(area, posicao) {
  return { x: posicao.x + area.x * posicao.w, y: posicao.y + area.y * posicao.h, w: area.w * posicao.w, h: area.h * posicao.h };
}
