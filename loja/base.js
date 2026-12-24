// Peças usadas por todas as telas da loja.

import { chamar } from "./lib/nuvem.js";

export const $ = (s, pai = document) => pai.querySelector(s);
export const pedir = (corpo) => chamar(corpo, undefined, "caneca-loja");

export function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...filhos.flat().filter((f) => f != null && f !== false));
  return n;
}

let tempoRecado;
export function recado(texto) {
  const r = $("#recado");
  r.textContent = texto;
  r.hidden = false;
  clearTimeout(tempoRecado);
  tempoRecado = setTimeout(() => { r.hidden = true; }, 3500);
}

/** Lê e grava no aparelho, sem quebrar na navegação privada. */
export const lembrar = (chave, valor) => {
  try {
    if (valor === undefined) return localStorage.getItem(chave);
    localStorage.setItem(chave, valor);
  } catch { /* vale só nesta visita */ }
  return valor ?? null;
};

// identifica o aparelho só para contar as tentativas do dia
export const aparelho = lembrar("caneca-aparelho") || lembrar("caneca-aparelho", crypto.randomUUID());
