// A arte da IA em um lado da caneca de empresas. O cliente escreve como imagina a arte, com as palavras dele; o robô dos modelos usa também a profissão e os enfeites.
// A IA desenha uma vez, sem nenhuma letra e com um lugar vazio. O nome da cidade, da pessoa ou a frase entra depois, em letra de verdade (arte-empresa.js):
// sai sempre escrito certo, dá para mudar na hora e não gasta outra arte. O pedido para a IA fica no servidor (caneca-loja/artes.js).

import { AREAS } from "./temas-empresas.js";

export const AREA_DA_ARTE = { largura: 105, altura: 80 }; // em mm
export const MIN_IDEIA = 3;
export const MAX_IDEIA = 500;
export const ARTES_POR_DIA = 5; // por aparelho

export const TRACOS = { aquarela: "Aquarela", colorida: "Colorida", linha: "Traço fino", cordel: "Cordel", quadrinhos: "Quadrinhos" };
/** Enfeites em volta do nome, nos modelos do robô. */
export const ENFEITES = { cafe: "Café", flores: "Flores", folhagem: "Folhagem", festa: "Comemoração", tropical: "Tropical", coracoes: "Corações", geometrico: "Moderno", conquista: "Conquista", natal: "Natal" };
/** `livre` é o que o cliente escreveu; os outros vêm nos modelos do robô. */
export const TIPOS_DE_ARTE = { enfeite: "Enfeite em volta", cidade: "Cidade", area: "Profissão", livre: "Ideia do cliente" };

/** Confere o que o site pediu: { ideia, traco, area, nomes } ou null. */
export function lerPedidoDeArte(p) {
  const ideia = typeof p?.ideia === "string" ? p.ideia.replace(/\s+/g, " ").trim().slice(0, MAX_IDEIA) : "";
  if (!Object.hasOwn(TRACOS, p?.traco ?? "") || ideia.length < MIN_IDEIA) return null;
  return { ideia, traco: p.traco, area: AREAS.find((a) => a.id === p.area)?.nome ?? "", nomes: p.nomes === true };
}
/** Onde o arquivo da arte fica, a partir do código dela. */
export const idDeArte = (v) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "");
export const arquivoDaArte = (id) => `empresas/${id}.webp`;
