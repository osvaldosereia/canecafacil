// Ajustes (medidas, comandos, categorias) e busca no acervo.

import { categoriasDe } from "./categorias.js";
import { PADRAO } from "./medidas.js";
import { GRUPOS, MEUS } from "./comandos.js";
import { semAcento } from "./texto.js";

// Lista fixa das primeiras versões: serve para separar, em ajustes antigos, o que a equipe criou.
const COMANDOS_ANTIGOS = new Set([
  "Fundo branco limpo, deixando o branco da caneca aparecer",
  "Fundo colorido cobrindo toda a faixa, de ponta a ponta",
  "Cores vivas e saturadas, alto contraste",
  "Estilo aquarela suave",
  "Estilo cartoon fofo, traços limpos e contorno marcado",
  "Ilustração realista e detalhada",
  "Mesmo desenho principal nos dois lados da caneca",
  "Desenho de um lado e frase do outro lado",
  "Sem nenhum texto na arte",
  "Composição minimalista, poucos elementos e muito respiro",
]);

export const CATEGORIAS_INICIAIS = ["Datas comemorativas", "Profissões", "Times e esportes", "Frases", "Infantil", "Religiosas"];

export function configPadrao() {
  return {
    papel: { ...PADRAO.papel },
    arte: { ...PADRAO.arte },
    espelhar: PADRAO.espelhar,
    comandosProprios: [],
    comandosOcultos: [],
    gruposNomes: {},
    categorias: [...CATEGORIAS_INICIAIS],
  };
}

const limpo = (v) => (typeof v === "string" ? v.trim() : "");

function comandosProprios(c) {
  const antigos = Array.isArray(c.comandos) ? c.comandos.filter((x) => !COMANDOS_ANTIGOS.has(limpo(x?.texto))) : [];
  const porId = new Map();
  for (const x of [...(Array.isArray(c.comandosProprios) ? c.comandosProprios : []), ...antigos]) {
    const texto = limpo(x?.texto);
    if (!texto) continue;
    const comando = { id: String(x.id), nome: limpo(x.nome), texto, grupo: limpo(x.grupo) || MEUS };
    if (limpo(x.base)) comando.base = limpo(x.base);
    porId.set(comando.id, comando);
  }
  return [...porId.values()];
}

/** Completa uma config salva com os valores padrão. */
export function normalizarConfig(c) {
  const base = configPadrao();
  if (!c || typeof c !== "object") return base;
  const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  return {
    papel: { largura: num(c.papel?.largura, base.papel.largura), altura: num(c.papel?.altura, base.papel.altura) },
    arte: { largura: num(c.arte?.largura, base.arte.largura), altura: num(c.arte?.altura, base.arte.altura) },
    espelhar: typeof c.espelhar === "boolean" ? c.espelhar : base.espelhar,
    comandosProprios: comandosProprios(c),
    comandosOcultos: Array.isArray(c.comandosOcultos) ? [...new Set(c.comandosOcultos.map(String))] : [],
    gruposNomes: Object.fromEntries(GRUPOS.map((g) => [g, limpo(c.gruposNomes?.[g])]).filter(([g, nome]) => nome && nome !== g)),
    categorias: Array.isArray(c.categorias) ? [...new Set(c.categorias.map((x) => String(x).trim()).filter(Boolean))] : base.categorias,
  };
}

/** Busca por palavras (título, categoria, tags, comandos e texto extra), sem ligar para acentos. */
export function filtrarItens(itens, { busca = "", categoria = "", tag = "", modelos = false } = {}) {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  return (itens || []).filter((item) => {
    if (categoria === "Sem categoria" ? item.categoria : categoria && !categoriasDe(item).includes(categoria)) return false;
    if (tag && !item.tags?.includes(tag)) return false;
    if (modelos && !item.modelo) return false;
    if (!palavras.length) return true;
    const alvo = semAcento([item.titulo, ...categoriasDe(item), ...(item.tags || []), ...(item.comandos || []), item.extra].join(" "));
    return palavras.every((p) => alvo.includes(p));
  });
}

/** Tags em uso, da mais usada para a menos usada: [["natal", 3], …]. */
export function contarTags(itens) {
  const contagem = new Map();
  for (const item of itens || []) for (const t of item.tags || []) contagem.set(t, (contagem.get(t) || 0) + 1);
  return [...contagem].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function contarPorCategoria(itens) {
  const contagem = {};
  for (const item of itens || []) {
    const c = item.categoria || "Sem categoria";
    contagem[c] = (contagem[c] || 0) + 1;
  }
  return contagem;
}
