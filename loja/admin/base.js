// O que as telas do admin têm em comum: sessão, chamadas ao servidor, botões e formatos.

import { chamar } from "../lib/nuvem.js";
import { emReais } from "../carrinho.js";
import { aviso, el, icone } from "./ui.js";
import { marcarMenu } from "./menu.js";

export const $ = (s, pai = document) => pai.querySelector(s);
const CHAVE = "caneca-sessao";
/** Quem está usando o admin. `aoSair` é o que fazer quando a sessão acaba. */
export const uso = { sessao: localStorage.getItem(CHAVE) || "", pessoa: null, aoSair: () => {} };

export function guardarSessao(nova) {
  uso.sessao = nova;
  if (nova) localStorage.setItem(CHAVE, nova); else localStorage.removeItem(CHAVE);
}

export async function pedir(corpo) {
  try { return await chamar({ ...corpo, sessao: uso.sessao }, undefined, "caneca-admin"); }
  catch (erro) {
    if (erro.status === 401 && corpo.acao !== "entrar") { guardarSessao(""); uso.aoSair(); }
    throw erro;
  }
}

/** Roda `fn` com o botão travado; se falhar, avisa. */
export async function comBotao(botao, fn) {
  botao.disabled = true;
  try { await fn(); } catch (erro) { aviso(erro.message, true); } finally { botao.disabled = false; }
}

/** Troca a tela. `nome` é o item do menu que fica marcado. */
export function mostrar(nome, titulo, ...partes) {
  marcarMenu(nome);
  document.title = `${titulo} | Caneca Fácil`;
  $("#tela").replaceChildren(...partes.flat().filter(Boolean));
}
export const cabeca = (titulo, ...acoes) => el("div", { class: "cabeca" }, el("h1", {}, titulo), acoes.some(Boolean) && el("div", { class: "botoes" }, acoes));
export const botao = (rotulo, fn, { classe = "", desenho, nome } = {}) =>
  el("button", { type: "button", class: classe, "aria-label": nome, onclick: (e) => comBotao(e.currentTarget, async () => fn(e)) }, desenho && icone(desenho), rotulo);
export const link = (rotulo, href, { classe = "", desenho, fora } = {}) =>
  el("a", { class: `botao ${classe}`, href, ...(fora && { target: "_blank", rel: "noopener" }) }, desenho && icone(desenho), rotulo);
export const campo = (rotulo, props) => el("label", { class: "campo" }, rotulo, el("input", { required: true, ...props }));
export const escolha = (rotulo, opcoes, valor, props = {}) => el("label", { class: "campo" }, rotulo,
  el("select", props, opcoes.map(([v, t]) => el("option", { value: v, selected: v === valor }, t))));
export const vazio = (titulo, texto, ...acoes) => el("div", { class: "cartao vazio" }, el("h2", {}, titulo), el("p", { class: "mini" }, texto), acoes.length > 0 && el("div", { class: "botoes" }, acoes));

/** Botão que só age no segundo toque. */
export function botaoComCerteza(rotulo, pergunta, agir) {
  let certeza = false;
  return el("button", { type: "button", onclick: (e) => {
    if (!certeza) { certeza = true; e.currentTarget.textContent = pergunta; return; }
    comBotao(e.currentTarget, agir);
  } }, rotulo);
}

/** Uma lista longa em partes, para a tela não travar com milhares de temas. */
export function aosPoucos(itens, desenhar, porVez = 50) {
  const caixa = el("div", { class: "aos-poucos" });
  const mais = el("button", { type: "button", onclick: () => mostrar() });
  const mostrar = () => {
    const vistos = caixa.querySelectorAll(":scope > :not(button)").length;
    mais.remove();
    caixa.append(...itens.slice(vistos, vistos + porVez).map(desenhar));
    const faltam = itens.length - vistos - porVez;
    if (faltam > 0) { mais.textContent = `Mostrar mais (faltam ${faltam})`; caixa.append(mais); }
  };
  mostrar();
  return caixa;
}

/** Baixa um texto como arquivo. */
export function baixarTexto(nome, texto) {
  const url = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
  el("a", { href: url, download: nome }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export const data = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export const dia = (iso) => new Date(iso).toLocaleDateString("pt-BR");
const mascara = (v, partes) => partes.reduce((s, [de, ate, sinal]) => s + v.slice(de, ate) + sinal, "");
export const cpf = (v) => mascara(v, [[0, 3, "."], [3, 6, "."], [6, 9, "-"], [9, 11, ""]]);
export const cep = (v) => mascara(v, [[0, 5, "-"], [5, 8, ""]]);
export const telefone = (v) => (v.length < 10 ? v : `(${v.slice(0, 2)}) ${v.slice(2, -4)}-${v.slice(-4)}`);
export const endereco = (e) => `${e.rua}, ${e.numero}${e.complemento ? `, ${e.complemento}` : ""}\n${e.bairro}, ${e.cidade}, ${e.uf}\nCEP ${cep(e.cep)}`;
export const freteEscrito = (f) => (f === null ? "a calcular" : f ? emReais(f) : "Grátis");
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Abre a janela grande. Devolve a função que fecha. */
export function abrirJanela(titulo, ...partes) {
  $("#janela-conteudo").replaceChildren(el("h2", {}, titulo), ...partes.flat().filter(Boolean));
  if (!$("#janela").open) $("#janela").showModal();
  $("#janela").scrollTop = 0;
  return () => $("#janela").close();
}

/** Lista com busca e filtros: redesenha só o resultado, sem tirar o foco de quem digita. */
export function comResultado(desenhar) {
  const lugar = el("div", { class: "resultado" });
  const atualizar = () => lugar.replaceChildren(...[desenhar()].flat().filter(Boolean));
  atualizar();
  return { lugar, atualizar };
}
export const campoDeBusca = (rotulo, valor, aoDigitar) => el("div", { class: "com-icone" }, icone("busca"),
  el("input", { type: "search", placeholder: rotulo, "aria-label": rotulo, value: valor, oninput: (e) => aoDigitar(e.target.value) }));
