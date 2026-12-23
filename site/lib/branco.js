// O gerador entrega fundos "quase brancos" (253, 254…): na impressão eles viram branco puro,
// para a impressora não soltar tinta onde o fundo deve ficar limpo.

const DE = 240; // até aqui a cor fica como está
const ATE = 248; // daqui para cima é branco; no meio, passagem suave

/** Recebe os pixels RGBA de um canvas e clareia os quase brancos, no próprio vetor. */
export function clarearFundo(dados) {
  for (let i = 0; i < dados.length; i += 4) {
    const menor = Math.min(dados[i], dados[i + 1], dados[i + 2]);
    if (menor <= DE) continue;
    const t = Math.min(1, (menor - DE) / (ATE - DE));
    for (let c = 0; c < 3; c++) dados[i + c] += (255 - dados[i + c]) * t;
  }
  return dados;
}
