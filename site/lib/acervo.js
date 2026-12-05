// Modelo do acervo: config (medidas, comandos, categorias) e índice das artes salvas.

import { PADRAO } from "./medidas.js";

export const CAMINHO_CONFIG = "acervo/config.json";
export const CAMINHO_INDICE = "acervo/indice.json";
export const PASTA_ITENS = "acervo/itens";

export const COMANDOS_INICIAIS = [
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
];

export const CATEGORIAS_INICIAIS = ["Datas comemorativas", "Profissões", "Times e esportes", "Frases", "Infantil", "Religiosas"];

let contador = 0;
export function novoId(agora = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  const data = `${agora.getFullYear()}${p(agora.getMonth() + 1)}${p(agora.getDate())}-${p(agora.getHours())}${p(agora.getMinutes())}${p(agora.getSeconds())}`;
  contador = (contador + 1) % 1296;
  const sufixo = (Math.floor(Math.random() * 1296) ^ contador).toString(36).padStart(2, "0");
  return `${data}-${sufixo}`;
}

export function configPadrao() {
  return {
    papel: { ...PADRAO.papel },
    arte: { ...PADRAO.arte },
    espelhar: PADRAO.espelhar,
    comandos: COMANDOS_INICIAIS.map((texto, i) => ({ id: `c${i + 1}`, texto })),
    categorias: [...CATEGORIAS_INICIAIS],
  };
}

/** Completa uma config lida do repositório com os valores padrão. */
export function normalizarConfig(c) {
  const base = configPadrao();
  if (!c || typeof c !== "object") return base;
  const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  return {
    papel: { largura: num(c.papel?.largura, base.papel.largura), altura: num(c.papel?.altura, base.papel.altura) },
    arte: { largura: num(c.arte?.largura, base.arte.largura), altura: num(c.arte?.altura, base.arte.altura) },
    espelhar: typeof c.espelhar === "boolean" ? c.espelhar : base.espelhar,
    comandos: Array.isArray(c.comandos)
      ? c.comandos.filter((x) => x && typeof x.texto === "string" && x.texto.trim()).map((x) => ({ id: String(x.id), texto: x.texto.trim() }))
      : base.comandos,
    categorias: Array.isArray(c.categorias) ? [...new Set(c.categorias.map((x) => String(x).trim()).filter(Boolean))] : base.categorias,
  };
}

export function indiceVazio() {
  return { itens: [] };
}

export function caminhosDoItem(id) {
  const pasta = `${PASTA_ITENS}/${id}`;
  return { arte: `${pasta}/arte.webp`, mockup: `${pasta}/mockup.webp`, miniatura: `${pasta}/miniatura.webp` };
}

export function adicionarItem(indice, item) {
  const itens = (indice?.itens || []).filter((x) => x.id !== item.id);
  return { itens: [item, ...itens].sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm))) };
}

export function alterarItem(indice, id, mudancas) {
  return { itens: (indice?.itens || []).map((x) => (x.id === id ? { ...x, ...mudancas, id } : x)) };
}

export function removerItem(indice, id) {
  return { itens: (indice?.itens || []).filter((x) => x.id !== id) };
}

const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Busca por palavras (título, categoria, comandos e texto extra), sem ligar para acentos. */
export function filtrarItens(itens, { busca = "", categoria = "" } = {}) {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  return (itens || []).filter((item) => {
    if (categoria === "Sem categoria" ? item.categoria : categoria && item.categoria !== categoria) return false;
    if (!palavras.length) return true;
    const alvo = semAcento([item.titulo, item.categoria, ...(item.comandos || []), item.extra].join(" "));
    return palavras.every((p) => alvo.includes(p));
  });
}

export function contarPorCategoria(itens) {
  const contagem = {};
  for (const item of itens || []) {
    const c = item.categoria || "Sem categoria";
    contagem[c] = (contagem[c] || 0) + 1;
  }
  return contagem;
}
