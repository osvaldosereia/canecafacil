// Trava da personalização: da arte que a IA devolve, só entra o que o cliente trocou; o resto é a arte original.
// A IA redesenha tudo, e muda ou desloca coisas que não eram para mudar. Aqui as diferenças viram manchas, e cada mancha é julgada
// inteira: a que está mais dentro da área marcada é a troca (entra toda, mesmo se passar da área); as outras ficam como na original.
// Sem tela: recebe os pixels (RGBA) das duas imagens, do mesmo tamanho.

const CELULA = 4; // as contas são feitas em quadradinhos de 4 × 4 pixels
const FOLGA = { x: 0.012, y: 0.025 }; // em volta da área marcada, em fração da arte; é onde a emenda se desfaz
const ATE = { x: 0.12, y: 0.09 }; // até onde uma letra pode passar da área marcada
const MUDOU = 45;

const diferenca = (a, b, i) => Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

/** A IA às vezes devolve o fundo um tom diferente: quanto somar em cada cor para a emenda não aparecer. */
function acertoDaCor(original, nova, w, h, area) {
  const somas = [[], [], []];
  const dentro = (x, y, sobra) => x > (area.x - sobra) * w && x < (area.x + area.w + sobra) * w && y > (area.y - sobra) * h && y < (area.y + area.h + sobra) * h;
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
    if (!dentro(x, y, 0.04) || dentro(x, y, 0)) continue;
    const i = (y * w + x) * 4;
    if (diferenca(original, nova, i) < 30) for (let k = 0; k < 3; k++) somas[k].push(original[i + k] - nova[i + k]);
  }
  return somas.map((s) => (s.length < 50 ? 0 : s.sort((a, b) => a - b)[s.length >> 1]));
}

/** Quanto da imagem nova entra em cada quadradinho, de 0 a 1. */
function pesos(original, nova, w, h, area, cor) {
  const cw = Math.ceil(w / CELULA);
  const ch = Math.ceil(h / CELULA);
  const mudou = new Uint8Array(cw * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (Math.max(Math.abs(original[i] - nova[i] - cor[0]), Math.abs(original[i + 1] - nova[i + 1] - cor[1]), Math.abs(original[i + 2] - nova[i + 2] - cor[2])) > MUDOU) mudou[(y / CELULA | 0) * cw + (x / CELULA | 0)] = 1;
  }
  const [x1, y1, x2, y2] = [area.x * cw, area.y * ch, (area.x + area.w) * cw, (area.y + area.h) * ch];
  // 1 dentro da caixa, descendo até 0 na folga
  const rampa = (x, y, sx, sy, fx, fy) => limitar(Math.min((x - x1 + sx) / fx, (x2 + sx - x) / fx, (y - y1 + sy) / fy, (y2 + sy - y) / fy), 0, 1);
  const [fx, fy] = [FOLGA.x * cw, FOLGA.y * ch];
  const peso = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) peso[y * cw + x] = rampa(x + 0.5, y + 0.5, fx, fy, fx, fy);

  const visto = new Uint8Array(cw * ch);
  for (let inicio = 0; inicio < mudou.length; inicio++) {
    if (!mudou[inicio] || visto[inicio]) continue;
    const mancha = [inicio];
    visto[inicio] = 1;
    let dentro = 0;
    for (let n = 0; n < mancha.length; n++) {
      const x = mancha[n] % cw;
      const y = mancha[n] / cw | 0;
      if (x + 0.5 > x1 && x + 0.5 < x2 && y + 0.5 > y1 && y + 0.5 < y2) dentro++;
      for (let vy = Math.max(0, y - 1); vy <= Math.min(ch - 1, y + 1); vy++) for (let vx = Math.max(0, x - 1); vx <= Math.min(cw - 1, x + 1); vx++) {
        const v = vy * cw + vx;
        if (mudou[v] && !visto[v]) { visto[v] = 1; mancha.push(v); }
      }
    }
    if (!dentro) continue; // longe da troca: o peso ali já é zero, ou a folga
    const entra = dentro > mancha.length / 2;
    for (const c of mancha) {
      const x = c % cw;
      const y = c / cw | 0;
      for (let vy = Math.max(0, y - 1); vy <= Math.min(ch - 1, y + 1); vy++) for (let vx = Math.max(0, x - 1); vx <= Math.min(cw - 1, x + 1); vx++) {
        const v = vy * cw + vx;
        peso[v] = entra ? Math.max(peso[v], rampa(vx + 0.5, vy + 0.5, ATE.x * cw, ATE.y * ch, fx, fy)) : 0;
      }
    }
  }
  // na folga, o que mudou e não é da troca também fica como era
  for (let c = 0; c < mudou.length; c++) if (mudou[c] && peso[c] < 1 && peso[c] > 0 && peso[c] === rampa(c % cw + 0.5, (c / cw | 0) + 0.5, fx, fy, fx, fy)) peso[c] = 0;
  return { peso, cw, ch };
}

/** Põe as trocas dentro da arte original. Devolve os pixels da arte pronta. */
export function encaixar(original, nova, w, h, areas) {
  const saida = original.slice();
  for (const area of areas) {
    const cor = acertoDaCor(original, nova, w, h, area);
    const { peso, cw, ch } = pesos(original, nova, w, h, area, cor);
    const em = (x, y) => peso[limitar(y, 0, ch - 1) * cw + limitar(x, 0, cw - 1)];
    for (let y = 0; y < h; y++) {
      const py = (y + 0.5) / CELULA - 0.5;
      const cy = Math.floor(py);
      for (let x = 0; x < w; x++) {
        const px = (x + 0.5) / CELULA - 0.5;
        const cx = Math.floor(px);
        const p = (em(cx, cy) * (cx + 1 - px) + em(cx + 1, cy) * (px - cx)) * (cy + 1 - py) + (em(cx, cy + 1) * (cx + 1 - px) + em(cx + 1, cy + 1) * (px - cx)) * (py - cy);
        if (!p) continue;
        const i = (y * w + x) * 4;
        for (let k = 0; k < 3; k++) saida[i + k] += (limitar(nova[i + k] + cor[k], 0, 255) - saida[i + k]) * p;
      }
    }
  }
  return saida;
}
