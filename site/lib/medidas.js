// Medidas da arte e do papel (em milímetros) e o tamanho em pixels pedido ao gerador.

// Caneca de cerâmica 325–350 ml: ~9,5–9,7 cm de altura, ~8,2 cm de diâmetro.
// Papel usado: faixas já cortadas de 10 × 24,7 cm. A arte pode ocupar o papel inteiro.
export const PADRAO = Object.freeze({
  papel: { largura: 100, altura: 247 },
  arte: { largura: 230, altura: 95 }, // a volta da caneca tem ~257 mm: sobra o vão da alça
  espelhar: true,
});

export const PREDEFINICOES = [
  { nome: "Faixa 10 × 24,7 cm", papel: { largura: 100, altura: 247 } },
];

const DPI_ALVO = 300;
const MAX_LADO = 3840;
export const MAX_TOTAL = 2560 * 1440; // acima disso o gerador fica instável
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

// Folga nas bordas quando sobra papel; sem sobra, a arte pode ir até a beirada.
export const MARGEM_FOLHA = 5;
export const VAO_ENTRE_ARTES = 4;

/**
 * Quantas artes cabem na folha e onde cada uma entra (até o tamanho total do papel).
 * Gira 90° quando assim cabem mais (ou só assim cabe). O conjunto fica centralizado.
 */
export function planoFolha(papel, arte) {
  const quantos = (sobra, lado) => Math.max(0, Math.floor((sobra + VAO_ENTRE_ARTES) / (lado + VAO_ENTRE_ARTES) + 1e-9));
  for (const margem of [MARGEM_FOLHA, 0]) {
    const opcoes = [false, true].map((girar) => {
      const caixa = girar
        ? { largura: arte.altura, altura: arte.largura }
        : { largura: arte.largura, altura: arte.altura };
      const colunas = quantos(papel.largura - 2 * margem, caixa.largura);
      const linhas = quantos(papel.altura - 2 * margem, caixa.altura);
      return { girar, caixa, colunas, linhas, maximo: colunas * linhas };
    });
    const melhor = opcoes[1].maximo > opcoes[0].maximo ? opcoes[1] : opcoes[0];
    if (!melhor.maximo) continue;
    const { caixa, colunas, linhas } = melhor;
    const x0 = (papel.largura - colunas * caixa.largura - (colunas - 1) * VAO_ENTRE_ARTES) / 2;
    const y0 = (papel.altura - linhas * caixa.altura - (linhas - 1) * VAO_ENTRE_ARTES) / 2;
    const posicoes = [];
    for (let l = 0; l < linhas; l++) {
      for (let c = 0; c < colunas; c++) {
        posicoes.push({ x: x0 + c * (caixa.largura + VAO_ENTRE_ARTES), y: y0 + l * (caixa.altura + VAO_ENTRE_ARTES) });
      }
    }
    return { cabe: true, girar: melhor.girar, margem, caixa, posicoes, maximo: melhor.maximo };
  }
  return { cabe: false, girar: false, margem: 0, caixa: { ...arte }, posicoes: [], maximo: 0 };
}

/** Arte de um lado só (como a marca de uma empresa) ou da caneca inteira, para a caneca 3D. */
export const ladoDaArte = (medidas) => (medidas.largura < 210 * 0.75 ? "dir" : "unica");

/** Quanto ampliar a arte para ela passar `sangria` mm de todas as bordas do papel. */
export function escalaParaCobrir(papel, caixa, sangria = 2) {
  return Math.max((papel.largura + 2 * sangria) / caixa.largura, (papel.altura + 2 * sangria) / caixa.altura);
}

export function formatarCm(mm) {
  return (Math.round(mm) / 10).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}
