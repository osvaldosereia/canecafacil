// Endereço próprio de cada caneca: /caneca/<nome>-<começo do código>/. As páginas são feitas por ferramentas/gerar-paginas.mjs.
import { semAcento } from "./lib/texto.js";

export const paginaDaCaneca = (m) => `caneca/${(semAcento(m.titulo).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "modelo").replace(/-$/, "")}-${m.id.slice(0, 8)}/`;
export function descricaoDa(m) {
  const campos = [...new Set(m.personalizar.map((c) => c.rotulo.replace(/\s*\(.*?\)/g, "").toLowerCase()))];
  return `Caneca de cerâmica de 350 ml "${m.titulo}". ${campos.length ? `Personalize do seu jeito (${campos.join(", ")}) e veja a caneca pronta antes de comprar.` : "Arte pronta: gire e veja a caneca inteira antes de comprar."}`;
}
