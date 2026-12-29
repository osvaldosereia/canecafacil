// Artes criadas e carrinho, guardados só no aparelho do cliente (IndexedDB).
// Cada registro é uma arte; ela está no carrinho quando `qtd` é maior que zero.
// { id, modelo, titulo, resumo, medidas, criada, qtd, preco, arte: Blob, foto: Blob | null, nomes?: { base: Blob, lugar, lista } }

const PRECO = 2990; // em centavos, para a conta não ter erro de arredondamento; vale até a loja dizer o preço de cada caneca
/** A caneca que empresas e profissionais montam em #empresas: não é um modelo da vitrine. */
export const SUA_MARCA = { modelo: "sua-marca", titulo: "Caneca com a sua marca" };
const MAX_QTD = 99;
const DIAS_RASCUNHO = 7; // arte criada e não comprada some depois disso

export const emReais = (centavos) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const ajustarQtd = (n) => Math.min(MAX_QTD, Math.max(1, Math.round(n) || 1));

export function resumir(itens) {
  const quantas = itens.reduce((s, i) => s + i.qtd, 0);
  const total = itens.reduce((s, i) => s + i.qtd * (i.preco ?? PRECO), 0);
  return { quantas, total };
}

export const venceu = (r, agora = Date.now()) => !r.qtd && agora - r.criada > DIAS_RASCUNHO * 864e5;

const registros = new Map();
let banco = null; // sem banco (navegação privada), vale só enquanto a página estiver aberta

const esperar = (pedido) => new Promise((ok, falha) => {
  pedido.onsuccess = () => ok(pedido.result);
  pedido.onerror = () => falha(pedido.error);
});
const loja = (modo) => banco.transaction("artes", modo).objectStore("artes");

export const guardaNoAparelho = () => Boolean(banco);

export async function abrirCarrinho() {
  try {
    const pedido = indexedDB.open("caneca-facil", 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore("artes", { keyPath: "id" });
    banco = await esperar(pedido);
    for (const r of await esperar(loja("readonly").getAll())) {
      if (venceu(r)) loja("readwrite").delete(r.id);
      else registros.set(r.id, r);
    }
  } catch { banco = null; }
}

/** O preço é sempre o de hoje na loja, e não o de quando a arte entrou no carrinho. */
export function darPrecos(precoDoModelo) {
  for (const r of registros.values()) r.preco = precoDoModelo(r.modelo);
}

const porData = (a, b) => a.criada - b.criada;
export const itensDoCarrinho = () => [...registros.values()].filter((r) => r.qtd).sort(porData);
export const artesDoModelo = (modelo) => [...registros.values()].filter((r) => r.modelo === modelo).sort(porData);

export async function guardar(registro) {
  registros.set(registro.id, registro);
  try { if (banco) await esperar(loja("readwrite").put(registro)); } catch { banco = null; } // aparelho sem espaço
}
