// Preços e filtros da loja. A equipe muda tudo no admin; a loja, o servidor e o admin usam as mesmas regras.

import { categoriasDe } from "./categorias.js";
import { aceitaFoto } from "./modelo.js";

/** Em centavos. Conta quantos tipos de personalização a caneca tem: dois nomes são um tipo só; nome e foto do pet, dois. */
export const PRECO_INICIAL = { sem: 1990, um: 2490, dois: 2990, promocao: 1990 };
export const TIPOS_DE_PRECO = { sem: "Sem personalização", um: "1 tipo de personalização", dois: "2 tipos ou mais", promocao: "Promoção" };
/** `valor`: o que a equipe preenche além do nome do filtro. */
export const REGRAS = {
  personalizavel: { titulo: "Canecas que o cliente personaliza" },
  nome: { titulo: "Canecas com nome para trocar" },
  foto: { titulo: "Canecas que aceitam foto" },
  pronta: { titulo: "Canecas de arte pronta" },
  preco: { titulo: "Um preço exato", valor: "preco" },
  preco_ate: { titulo: "Até um preço", valor: "preco" },
  novas: { titulo: "As mais novas", valor: "quantas" },
  vendidas: { titulo: "As mais vendidas", valor: "quantas" },
  categoria: { titulo: "Uma categoria", valor: "categoria" },
  tag: { titulo: "Uma tag", valor: "tag" },
  escolhidas: { titulo: "Canecas escolhidas à mão", valor: "canecas" },
};
export const MAX_FILTROS = 20;
const MAX_ESCOLHIDAS = 500;
const QUANTAS = 40;
const PRECO_MIN = 100;
const PRECO_MAX = 100000;

const texto = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const lista = (v, n, tamanho) => [...new Set((Array.isArray(v) ? v : []).map((x) => texto(x, tamanho)).filter(Boolean))].slice(0, n);
export const emPreco = (centavos) => `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
export const precoValido = (v) => Number.isInteger(v) && v >= PRECO_MIN && v <= PRECO_MAX;
/** "24,90" vira 2490; fora do razoável, null. */
export function lerPreco(v) {
  const limpo = String(v ?? "").replace(/[R$\s]/g, "");
  if (!/^\d+([.,]\d{1,2})?$/.test(limpo)) return null;
  const centavos = Math.round(Number(limpo.replace(",", ".")) * 100);
  return precoValido(centavos) ? centavos : null;
}

const FILTROS_INICIAIS = [
  { id: "personalizaveis", nome: "Personalizáveis", regra: "personalizavel" },
  { id: "novas", nome: "Novas", regra: "novas", valor: QUANTAS },
  { id: "vendidas", nome: "Mais vendidas", regra: "vendidas", valor: QUANTAS },
  { id: "destaques", nome: "Destaques", regra: "escolhidas", valor: [] },
  { id: "foto", nome: "Com foto", regra: "foto" },
  { id: "nome", nome: "Com nome", regra: "nome" },
  { id: "presentes", nome: "Presentes", regra: "tag", valor: "presente" },
  ...["sem", "um", "dois"].map((t) => ({ id: `preco-${t}`, nome: emPreco(PRECO_INICIAL[t]), regra: "preco", valor: PRECO_INICIAL[t] })),
];

function lerValor(regra, v) {
  switch (REGRAS[regra].valor) {
    case "preco": return precoValido(v) ? v : null;
    case "quantas": return Math.min(200, Math.max(1, Math.round(Number(v)) || QUANTAS));
    case "categoria": return texto(v, 60) || null;
    case "tag": return texto(v, 40).toLowerCase() || null;
    case "canecas": return lista(v, MAX_ESCOLHIDAS, 60);
    default: return undefined;
  }
}

/** Deixa no formato certo o que veio do banco ou da tela. Nada gravado ainda: valem os preços e filtros iniciais. */
export function normalizarVitrine(v) {
  const p = v?.precos ?? {};
  const vistos = new Set();
  return {
    precos: Object.fromEntries(Object.entries(PRECO_INICIAL).map(([t, inicial]) => [t, precoValido(p[t]) ? p[t] : inicial])),
    promocao: { categorias: lista(v?.promocao?.categorias, 60, 60), canecas: lista(v?.promocao?.canecas, MAX_ESCOLHIDAS, 60) },
    filtros: (Array.isArray(v?.filtros) ? v.filtros : FILTROS_INICIAIS).map((f) => {
      if (!f || !Object.hasOwn(REGRAS, f.regra ?? "")) return null;
      const id = texto(f.id, 40);
      const nome = texto(f.nome, 40);
      const valor = lerValor(f.regra, f.valor);
      if (!id || !nome || valor === null || vistos.has(id)) return null;
      vistos.add(id);
      return { id, nome, regra: f.regra, ...(valor !== undefined && { valor }), ativo: f.ativo !== false };
    }).filter(Boolean).slice(0, MAX_FILTROS),
  };
}

/** Troca os preços; os filtros que mostravam o preço antigo acompanham. */
export function comPrecos(vitrine, novos) {
  const mudou = new Map(Object.keys(PRECO_INICIAL).reverse().filter((t) => novos[t] !== vitrine.precos[t]).map((t) => [vitrine.precos[t], novos[t]]));
  return normalizarVitrine({ ...vitrine, precos: novos, filtros: vitrine.filtros.map((f) => {
    const novo = REGRAS[f.regra].valor === "preco" && mudou.get(f.valor);
    return novo ? { ...f, valor: novo, nome: f.nome.replace(emPreco(f.valor), emPreco(novo)) } : f;
  }) });
}

/** `preco_proprio`: o que a equipe deu só para esta caneca. Sem ele, vale o número de personalizações. */
export function precoDe(m, { precos, promocao }) {
  const tipos = new Set(m.personalizar.map((c) => c.tipo)).size;
  const normal = m.preco_proprio ?? [precos.sem, precos.um][tipos] ?? precos.dois;
  const naPromocao = promocao.canecas.includes(m.id) || categoriasDe(m).some((c) => promocao.categorias.includes(c));
  return naPromocao ? Math.min(normal, precos.promocao) : normal; // promoção nunca encarece
}

/** As canecas de um filtro. `modelos` vem do mais novo para o mais antigo, já com `preco`; `vendidas`, da mais vendida para a menos. */
export function doFiltro(modelos, { regra, valor }, vendidas = []) {
  const passa = {
    personalizavel: (m) => m.personalizar.length > 0,
    pronta: (m) => !m.personalizar.length,
    nome: (m) => m.personalizar.some((c) => c.tipo === "nome"),
    foto: (m) => m.personalizar.some(aceitaFoto),
    preco: (m) => m.preco === valor,
    preco_ate: (m) => m.preco <= valor,
    categoria: (m) => categoriasDe(m).includes(valor),
    tag: (m) => (m.tags || []).some((t) => ` ${t.toLowerCase()} `.includes(` ${valor} `)),
  }[regra];
  if (passa) return modelos.filter(passa);
  if (regra === "novas") return modelos.slice(0, valor);
  const ids = regra === "vendidas" ? vendidas : valor;
  const porId = new Map(modelos.map((m) => [m.id, m]));
  const achadas = ids.map((id) => porId.get(id)).filter(Boolean);
  return regra === "vendidas" ? achadas.slice(0, valor) : achadas;
}

/** Filtros que a loja mostra: os ligados que têm alguma caneca. */
export const filtrosComCaneca = (modelos, filtros, vendidas) => filtros.filter((f) => f.ativo !== false && doFiltro(modelos, f, vendidas).length)
  // dois preços iguais (um e dois tipos de personalização) viram um botão só
  .filter((f, i, todos) => REGRAS[f.regra].valor !== "preco" || todos.findIndex((o) => o.regra === f.regra && o.valor === f.valor) === i);

/** Canecas que passam em todos os filtros marcados. A ordem é a do primeiro filtro que tem ordem própria. */
export function filtrarVitrine(modelos, marcados, vendidas) {
  if (!marcados.length) return modelos;
  const listas = marcados.map((f) => doFiltro(modelos, f, vendidas));
  const comOrdem = marcados.findIndex((f) => f.regra === "vendidas" || f.regra === "escolhidas");
  const base = listas[Math.max(0, comOrdem)];
  const conjuntos = listas.map((l) => new Set(l));
  return base.filter((m) => conjuntos.every((c) => c.has(m)));
}

/** Marca ou desmarca. Dois filtros de preço juntos não fariam sentido: o novo toma o lugar do outro. */
export function marcar(marcados, filtro) {
  if (marcados.some((f) => f.id === filtro.id)) return marcados.filter((f) => f.id !== filtro.id);
  const dePreco = (f) => REGRAS[f.regra].valor === "preco";
  return [...marcados.filter((f) => !(dePreco(f) && dePreco(filtro))), filtro];
}

/** Quantas unidades de cada caneca: [[id, quantas], …], da mais vendida para a menos. */
export function contarVendas(pedidos) {
  const conta = new Map();
  for (const p of pedidos) if (p.situacao !== "cancelado") for (const i of p.itens ?? []) if (i.modelo) conta.set(i.modelo, (conta.get(i.modelo) || 0) + (i.qtd || 1));
  return [...conta].sort((a, b) => b[1] - a[1]);
}
export const maisVendidas = (pedidos) => contarVendas(pedidos).map(([id]) => id);
