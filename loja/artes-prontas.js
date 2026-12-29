// O que dá para pedir de arte bonita para um lado da caneca de empresas: a cidade, a profissão, um enfeite ou uma ideia do cliente.
// A IA desenha uma vez, sem nenhuma letra e com um lugar vazio. O nome de cada pessoa entra depois, em letra de verdade (arte-empresa.js):
// sai sempre escrito certo, na hora e sem gastar outra arte. O pedido para a IA fica no servidor (caneca-loja/artes.js).

import { AREAS } from "./temas-empresas.js";

export const AREA_DA_ARTE = { largura: 105, altura: 80 }; // em mm
export const MAX_IDEIA = 200;
export const ARTES_POR_DIA = 5; // por aparelho

export const TRACOS = { aquarela: "Aquarela", colorida: "Colorida", linha: "Traço fino", cordel: "Cordel" };
/** Enfeites em volta do nome. */
export const ENFEITES = { cafe: "Café", flores: "Flores", folhagem: "Folhagem", festa: "Comemoração", tropical: "Tropical", coracoes: "Corações", geometrico: "Moderno", natal: "Natal" };
export const TIPOS_DE_ARTE = { enfeite: "Enfeite em volta", cidade: "A sua cidade", area: "A sua profissão", livre: "Uma ideia sua" };

const texto = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

/** Confere o que o site pediu: { tipo, chave, traco, ideia } ou null. `cidades`: Map com o código de cada cidade. */
export function lerPedidoDeArte(p, cidades) {
  const traco = Object.hasOwn(TRACOS, p?.traco ?? "") ? p.traco : null;
  if (!traco) return null;
  if (p.tipo === "livre") { const ideia = texto(p.ideia, MAX_IDEIA); return ideia.length >= 4 ? { tipo: "livre", chave: null, traco, ideia } : null; }
  const chave = lerChave(p.tipo, p.chave, cidades);
  return chave && { tipo: p.tipo, chave, traco, ideia: "" };
}
export function lerChave(tipo, chave, cidades) {
  const existe = { cidade: () => cidades.has(chave), area: () => AREAS.some((a) => a.id === chave), enfeite: () => Object.hasOwn(ENFEITES, chave) };
  return typeof chave === "string" && Object.hasOwn(existe, tipo ?? "") && existe[tipo]() ? chave : null;
}
/** Onde o arquivo da arte fica, a partir do código dela. */
export const idDeArte = (v) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "");
export const arquivoDaArte = (id) => `empresas/${id}.webp`;
