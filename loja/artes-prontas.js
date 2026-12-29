// A arte da IA em cada lado da caneca de empresas. O cliente diz o que quer e a IA desenha uma vez, sem nenhuma letra e com um lugar vazio.
// A logo, o contato, o nome e a frase entram depois, iguais ao que foi enviado (arte-empresa.js): saem sempre certos, dá para mudar na hora e não gasta outra arte.
// O pedido para a IA fica no servidor (caneca-loja/artes.js).

import { AREAS } from "./temas-empresas.js";

export const AREA_DA_ARTE = { largura: 105, altura: 80 }; // em mm
export const MAX_IDEIA = 500;
export const ARTES_POR_DIA = 10; // por aparelho, contando os dois lados

const texto = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n).trim() : "");
/** Os tipos de arte. `imagem`: se leva uma imagem do cliente ("pode": só se ele tiver). `falta(p)`: o que impede de criar. */
export const TIPOS_DE_ARTE = {
  marca: { imagem: "pode", falta: (p) => !p.imagens && !p.nome },
  pessoa: { imagem: true, falta: (p) => p.pedido.length < 3 },
  cidade: { imagem: false, falta: (p) => !/^[\p{L}][\p{L}' .-]+, [A-Z]{2}$/u.test(p.cidade) },
  frase: { imagem: false, falta: (p) => p.frase.length < 3 && p.tema.length < 3 },
  imagem: { imagem: true, falta: () => false },
};
/** Confere o que o site pediu; null se falta alguma coisa. */
export function lerPedidoDeArte(p) {
  if (!Object.hasOwn(TIPOS_DE_ARTE, p?.tipo ?? "")) return null;
  const { imagem, falta } = TIPOS_DE_ARTE[p.tipo], imagens = Array.isArray(p.imagens) ? p.imagens.length : 0;
  const lido = { tipo: p.tipo, area: AREAS.find((a) => a.id === p.area)?.nome ?? "", imagens, nome: texto(p.nome, 50), faz: texto(p.faz, 60), pedido: texto(p.pedido, MAX_IDEIA), cidade: texto(p.cidade, 60), frase: texto(p.frase, 90), tema: texto(p.tema, 160) };
  return (imagem === true && imagens !== 1) || (imagem === false && imagens) || imagens > 1 || falta(lido) ? null : lido;
}
/** Onde o arquivo da arte fica, a partir do código dela. */
export const idDeArte = (v) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "");
export const arquivoDaArte = (id) => `empresas/${id}.webp`;
