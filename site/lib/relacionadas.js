// Canecas parecidas com a que está aberta.

import { semAcento } from "./texto.js";

const palavras = (m) => new Set(semAcento(m.titulo).split(/[^a-z0-9]+/).filter((p) => p.length > 3));

/**
 * As `quantas` canecas mais parecidas com `modelo`: pesam as tags em comum, depois a categoria e as palavras do título.
 * Se faltar, completa com as outras, na ordem da vitrine.
 */
export function relacionadas(modelos, modelo, quantas = 4) {
  const tags = new Set((modelo.tags ?? []).map(semAcento));
  const titulo = palavras(modelo);
  const pontos = (m) => 3 * (m.tags ?? []).filter((t) => tags.has(semAcento(t))).length
    + (modelo.categoria && m.categoria === modelo.categoria ? 2 : 0)
    + [...palavras(m)].filter((p) => titulo.has(p)).length;
  return modelos.filter((m) => m.id !== modelo.id)
    .map((m) => ({ m, p: pontos(m) }))
    .sort((a, b) => b.p - a.p) // a ordem da vitrine vale no empate
    .slice(0, quantas).map(({ m }) => m);
}
