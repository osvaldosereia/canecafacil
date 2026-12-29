// Menu lateral, o mesmo em todas as telas do admin: pedidos (admin/) e artes (admin/artes/).

import { el, icone } from "./ui.js";

const GRUPOS = [
  ["", [["inicio", "Início", "casa"]]],
  ["Vendas", [["pedidos", "Pedidos", "sacola"], ["clientes", "Clientes", "clientes"], ["orcamentos", "Orçamentos", "texto"], ["lembretes", "Lembretes", "conversa"], ["etiquetas", "Etiquetas", "etiqueta"], ["relatorios", "Relatórios", "grafico"]]],
  ["Catálogo", [["produtos", "Produtos", "caneca"], ["precos", "Preços e promoção", "preco", "dono"], ["filtros", "Filtros da loja", "filtro", "dono"]]],
  ["Marketing", [["ofertas", "Cupons e ofertas", "etiqueta", "dono"], ["avaliacoes", "Avaliações", "estrela"], ["propaganda", "Faixa dos e-mails", "imagem", "dono"], ["divulgar", "Google e Instagram", "enviar", "dono"]]],
  ["Artes", [["criar", "Criar arte", "criar"], ["vitrine", "Acervo de artes", "vitrine"], ["empresas", "Artes de empresas", "loja"], ["robo", "Robô", "robo"]]],
  ["Configurações", [["loja", "Dados da loja", "loja", "dono"], ["equipe", "Equipe", "chave", "dono"], ["ajustes", "Medidas e categorias", "ajustes"]]],
];
const DAS_ARTES = ["criar", "vitrine", "ajustes"];
const CHAVE = "caneca-dono"; // a tela de artes não pede login: lembra do último acesso deste aparelho

const $ = (s) => document.querySelector(s);

export function lembrarDono(dono) {
  try { localStorage.setItem(CHAVE, dono ? "1" : "0"); } catch { /* sem armazenamento, mostra tudo */ }
}
function ehDono() {
  try { return localStorage.getItem(CHAVE) !== "0"; } catch { return true; }
}

/** `nasArtes`: quem chama é a tela de artes. `sair`: o que fazer no botão Sair. */
export function montarMenu({ nasArtes = false, sair } = {}) {
  const dono = ehDono();
  const endereco = (nome) => (DAS_ARTES.includes(nome) === nasArtes ? `#${nome}` : nasArtes ? `../#${nome}` : `artes/#${nome}`);
  const icones = nasArtes ? "" : "../";
  const raiz = nasArtes ? "../../" : "../";
  $("#menu").replaceChildren(
    el("a", { class: "marca", href: nasArtes ? "../#inicio" : "#inicio" }, el("img", { src: `${icones}icone.svg`, alt: "", width: 30, height: 30 }), "Caneca Fácil"),
    ...GRUPOS.map(([titulo, itens]) => el("div", { class: "grupo-menu" }, titulo && el("p", {}, titulo),
      itens.filter(([, , , so]) => !so || dono).map(([nome, rotulo, desenho]) => el("a", { href: endereco(nome), "data-menu": nome }, icone(desenho), el("span", {}, rotulo))))),
    el("div", { class: "grupo-menu pe-menu" },
      el("a", { href: raiz, target: "_blank", rel: "noopener" }, icone("abrir"), el("span", {}, "Ver a loja")),
      sair && el("button", { type: "button", onclick: sair }, icone("sair"), "Sair")));
  document.body.classList.add("com-menu");
  $("#menu").hidden = $("#abrir-menu").hidden = false;
  montarAbas(endereco);
}

// no celular, o que se usa toda hora fica embaixo, ao alcance do polegar
const ABAS = [["inicio", "Início", "casa"], ["pedidos", "Pedidos", "sacola"], ["produtos", "Produtos", "caneca"], ["criar", "Criar arte", "criar"]];
function montarAbas(endereco) {
  $("#abas")?.remove();
  document.body.append(el("nav", { class: "abas", id: "abas", "aria-label": "Atalhos" },
    ABAS.map(([nome, rotulo, desenho]) => el("a", { href: endereco(nome), "data-aba": nome }, icone(desenho), el("span", {}, rotulo))),
    el("button", { type: "button", "data-aba": "menu", "aria-controls": "menu", onclick: abrir }, icone("menu"), el("span", {}, "Menu"))));
}

export function esconderMenu() {
  fechar();
  document.body.classList.remove("com-menu");
  $("#abas")?.remove();
  $("#menu").hidden = $("#abrir-menu").hidden = true;
}

export function marcarMenu(nome) {
  for (const a of document.querySelectorAll("#menu [data-menu]")) {
    if (a.dataset.menu === nome) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  // no celular, o que não tem atalho próprio fica em "Menu"
  const aba = ABAS.some(([n]) => n === nome) ? nome : "menu";
  for (const a of document.querySelectorAll("#abas [data-aba]")) if (a.dataset.aba === aba) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  fechar();
}

/** Número ao lado de um item: o que espera por alguém. */
export function contarNoMenu(nome, n) {
  const a = $(`#menu [data-menu="${nome}"]`);
  a?.querySelector("b")?.remove();
  if (n) a?.append(el("b", { "aria-label": `${n} esperando` }, String(n)));
  const aba = $(`#abas [data-aba="${nome}"]`);
  aba?.querySelector("b")?.remove();
  if (n) aba?.append(el("b", {}, String(n)));
  // o que espera em uma tela sem atalho aparece como um ponto no "Menu"
  $('#abas [data-aba="menu"]')?.classList.toggle("tem-aviso", [...document.querySelectorAll("#menu [data-menu] b")].some((b) => !ABAS.some(([x]) => x === b.parentNode.dataset.menu)));
}

// ---------- no celular, o menu abre por cima ----------
function fechar(devolverFoco = false) {
  if (!document.body.classList.contains("menu-aberto")) return;
  document.body.classList.remove("menu-aberto");
  $("#abrir-menu").setAttribute("aria-expanded", "false");
  $('#abas [data-aba="menu"]')?.setAttribute("aria-expanded", "false");
  if (devolverFoco) ($('#abas [data-aba="menu"]')?.offsetWidth ? $('#abas [data-aba="menu"]') : $("#abrir-menu")).focus();
}
function abrir() {
  $('#abas [data-aba="menu"]')?.setAttribute("aria-expanded", "true");
  document.body.classList.add("menu-aberto");
  $("#abrir-menu").setAttribute("aria-expanded", "true");
  $("#menu a").focus({ preventScroll: true });
}
$("#abrir-menu").addEventListener("click", abrir);
$("#fundo-menu").addEventListener("click", () => fechar());
$("#menu").addEventListener("click", (e) => { if (e.target.closest("a")) fechar(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(true); });
