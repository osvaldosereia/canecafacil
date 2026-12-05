// Medidas da arte e do papel (em milímetros) e o tamanho em pixels pedido ao gerador.

// Caneca de cerâmica 325–350 ml: ~9,5–9,7 cm de altura, ~8,2 cm de diâmetro.
// A área de impressão padrão de mercado é 21 × 9,5 cm (folha A4 serve).
export const PADRAO = Object.freeze({
  papel: { largura: 210, altura: 297 },
  arte: { largura: 210, altura: 95 },
  espelhar: true,
});

export const PREDEFINICOES = [
  { nome: "A4 (21 × 29,7 cm)", papel: { largura: 210, altura: 297 } },
  { nome: "Meia A4 (21 × 14,85 cm)", papel: { largura: 210, altura: 148.5 } },
  { nome: "Faixa 10,6 × 24,7 cm", papel: { largura: 106, altura: 247 } },
  { nome: "Carta (21,6 × 27,9 cm)", papel: { largura: 215.9, altura: 279.4 } },
];

const DPI_ALVO = 300;
const MAX_LADO = 3840;
const MAX_TOTAL = 2560 * 1440; // acima disso o gerador fica instável
const MIN_TOTAL = 655_360;
const MAX_PROPORCAO = 3;

const multiplo16 = (v) => Math.max(16, Math.round(v / 16) * 16);

export function medidaValida(mm) {
  return Number.isFinite(mm) && mm >= 20 && mm <= 1000;
}

/** Tamanho em pixels (múltiplos de 16) para a arte de largura × altura mm. */
export function pixelsDaArte(larguraMm, alturaMm) {
  if (!medidaValida(larguraMm) || !medidaValida(alturaMm)) throw new Error("Medida da arte inválida.");
  let proporcao = larguraMm / alturaMm;
  let ajustada = false;
  if (proporcao > MAX_PROPORCAO) { proporcao = MAX_PROPORCAO; ajustada = true; }
  if (proporcao < 1 / MAX_PROPORCAO) { proporcao = 1 / MAX_PROPORCAO; ajustada = true; }
  const largura = (larguraMm / 25.4) * DPI_ALVO;
  const altura = largura / proporcao;
  let escala = Math.min(1, MAX_LADO / Math.max(largura, altura), Math.sqrt(MAX_TOTAL / (largura * altura)));
  if (largura * altura * escala * escala < MIN_TOTAL) escala = Math.sqrt(MIN_TOTAL / (largura * altura));
  let l = multiplo16(largura * escala);
  let a;
  const ajustar = () => { a = multiplo16(l / proporcao); if (l / a > MAX_PROPORCAO) a += 16; if (a / l > MAX_PROPORCAO) l += 16; };
  ajustar();
  while (l * a > MAX_TOTAL) { l -= 16; ajustar(); }
  return { largura: l, altura: a, tamanho: `${l}x${a}`, dpi: Math.round(l / (larguraMm / 25.4)), ajustada };
}

/** Como a arte entra na folha: centralizada, girada 90° só se precisar. */
export function planoImpressao(papel, arte) {
  const cabeNormal = arte.largura <= papel.largura && arte.altura <= papel.altura;
  const cabeGirada = arte.altura <= papel.largura && arte.largura <= papel.altura;
  const girar = !cabeNormal && cabeGirada;
  const caixa = girar
    ? { largura: arte.altura, altura: arte.largura }
    : { largura: arte.largura, altura: arte.altura };
  return {
    cabe: cabeNormal || cabeGirada,
    girar,
    caixa,
    x: (papel.largura - caixa.largura) / 2,
    y: (papel.altura - caixa.altura) / 2,
  };
}

export function formatarCm(mm) {
  return (Math.round(mm) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}
