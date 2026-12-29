// Canecas em lote, uma para cada pessoa: a lista de nomes e o lugar onde o nome entra na arte. A tela de empresas não cria mais, mas há carrinhos e pedidos assim. Usado na loja, no admin e no servidor.

const MAX_NOME = 30;
const MAX_CARGO = 40;
const MAX_CANECAS = 99; // por lote

const limpo = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n).trim() : "");

export const contarNomes = (lista) => lista.reduce((s, p) => s + p.qtd, 0);
const LETRAS = new Set(["elegante", "alegre", "manuscrita", "moderna", "classica", "forte", "amigavel"]);
const cor = (v) => (/^#[0-9a-f]{6}$/i.test(v ?? "") ? v : null);
const mm = (v, maximo) => Number.isFinite(v) && v >= 0 && v <= maximo;
/** Confere o lote que veio do navegador: { lugar, lista } ou null. O lugar é em milímetros, na arte aberta. */
export function normalizarNomes(v) {
  const l = v?.lugar;
  if (!l || ![[l.x, 400], [l.y, 400], [l.w, 400], [l.h, 400]].every(([n, m]) => mm(n, m)) || l.w < 10 || l.h < 5) return null;
  if (!LETRAS.has(l.letra) || !LETRAS.has(l.letra2) || !cor(l.cor) || !cor(l.cor2)) return null;
  const lista = (Array.isArray(v.lista) ? v.lista : []).slice(0, MAX_CANECAS).map((p) => ({ nome: limpo(p?.nome, MAX_NOME), cargo: limpo(p?.cargo, MAX_CARGO), qtd: Number.isInteger(p?.qtd) && p.qtd > 0 ? p.qtd : 1 })).filter((p) => p.nome);
  const total = contarNomes(lista);
  if (!total || total > MAX_CANECAS) return null;
  return { lugar: { x: l.x, y: l.y, w: l.w, h: l.h, letra: l.letra, letra2: l.letra2, cor: l.cor, cor2: l.cor2, frase: limpo(l.frase, 70) }, lista };
}
