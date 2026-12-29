// Canecas em lote, uma para cada pessoa: a lista de nomes e o lugar onde o nome entra na arte. Usado na loja, no admin e no servidor.

export const MAX_NOME = 30;
export const MAX_CARGO = 40;
export const MAX_CANECAS = 99; // por lote

const limpo = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n).trim() : "");

/**
 * Lê a lista como a pessoa colou: um nome por linha, com o cargo depois de vírgula, ponto e vírgula ou da coluna da planilha.
 * Uma linha só, com vírgulas, é uma lista de nomes. Nome repetido soma. Devolve [{ nome, cargo, qtd }].
 */
export function lerLista(escrito) {
  const linhas = String(escrito ?? "").split(/\r?\n/).map((l) => l.replace(/^\s*(?:\d{1,3}\s*[.)-]|[-•*])\s+/, "").trim()).filter(Boolean);
  const pessoas = linhas.length === 1 && !/[;\t]/.test(linhas[0]) ? linhas[0].split(",").map((n) => [n]) : linhas.map((l) => { const [nome, ...cargo] = l.split(/\t|;/.test(l) ? /[\t;]/ : /,/); return [nome, cargo.map((c) => c.trim()).filter(Boolean).join(", ")]; });
  const lista = new Map();
  for (const [n, c] of pessoas) {
    const nome = limpo(n, MAX_NOME), cargo = limpo(c, MAX_CARGO), chave = `${nome}\n${cargo}`;
    if (!nome) continue;
    if (lista.has(chave)) lista.get(chave).qtd++; else lista.set(chave, { nome, cargo, qtd: 1 });
  }
  return [...lista.values()];
}
export const contarNomes = (lista) => lista.reduce((s, p) => s + p.qtd, 0);
/** Nomes que não couberam no limite de letras, para avisar. */
export const nomesCortados = (escrito) => String(escrito ?? "").split(/\r?\n/).filter((l) => l.split(/[\t;,]/).some((p, i) => limpo(p, 200).length > (i ? MAX_CARGO : MAX_NOME))).length;

/** As linhas do resumo do pedido: a lista inteira, em pedaços que cabem. */
export function nomesNoResumo(lista) {
  const linhas = [];
  for (const { nome, cargo, qtd } of lista) {
    const um = `${nome}${cargo ? ` (${cargo})` : ""}${qtd > 1 ? ` × ${qtd}` : ""}`;
    if (linhas.length && linhas.at(-1).length + um.length < 380) linhas[linhas.length - 1] += `, ${um}`; else linhas.push(um);
  }
  if (linhas.length) linhas[0] = `Nomes: ${linhas[0]}`;
  return linhas;
}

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
