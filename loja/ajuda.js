// Avaliações, páginas de ajuda, orçamento para empresas e rodapé.
import { $, aparelho, el, pedir } from "./base.js";
import { PAGINAS, lerPagina, textoDaPagina } from "./paginas.js";
import { urlArquivo } from "./lib/nuvem.js";
import { loja } from "./sacola.js";

export const estrelas = (n) => el("span", { class: "estrelas", role: "img", "aria-label": `${String(n).replace(".", ",")} de 5 estrelas` }, "★★★★★".slice(0, Math.round(n)), el("i", {}, "★★★★★".slice(Math.round(n))));
export function notaDa(modelo) {
  const notas = loja.avaliacoes.filter((a) => a.modelo === modelo);
  return notas.length ? { quantas: notas.length, media: Math.round(notas.reduce((s, a) => s + a.nota, 0) / notas.length * 10) / 10 } : null;
}
const cartaoDaAvaliacao = (a, comTitulo) => el("figure", { class: "avaliacao" }, a.foto && el("img", { src: urlArquivo(a.foto), alt: `Foto de ${a.nome}`, loading: "lazy" }),
  el("figcaption", {}, estrelas(a.nota), a.texto && el("p", {}, a.texto), el("small", {}, `${a.nome}, ${new Date(a.em).toLocaleDateString("pt-BR")}`), comTitulo && el("a", { href: `#modelo/${a.modelo}` }, a.titulo)));

export function avaliacoesDa(modelo) {
  const lista = loja.avaliacoes.filter((a) => a.modelo === modelo);
  const nota = notaDa(modelo);
  return lista.length ? el("section", { class: "parecidas" }, el("h2", {}, "Quem comprou contou"), el("p", { class: "media" }, estrelas(nota.media), ` ${String(nota.media).replace(".", ",")} de 5, ${nota.quantas === 1 ? "1 avaliação" : `${nota.quantas} avaliações`}`),
    el("div", { class: "avaliacoes" }, lista.slice(0, 12).map((a) => cartaoDaAvaliacao(a)))) : "";
}
export function renderAvaliacoesDoInicio() {
  const boas = loja.avaliacoes.slice(0, 6);
  $("#avaliacoes").hidden = !boas.length;
  $("#lista-avaliacoes").replaceChildren(...boas.map((a) => cartaoDaAvaliacao(a, true)));
}

// ---------- rodapé e páginas ----------
const documento = (d) => (d.length === 14 ? `CNPJ ${d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")}` : d.length === 11 ? `CPF ${d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")}` : "");
function contato() {
  const c = loja.contato;
  if (!c) return [];
  return [c.telefone && el("a", { href: `https://wa.me/55${c.telefone.replace(/^55(?=\d{10,11}$)/, "")}`, target: "_blank", rel: "noopener" }, "Fale no WhatsApp"), c.email && el("a", { href: `mailto:${c.email}` }, c.email)].filter(Boolean);
}
export function renderRodape() {
  const c = loja.contato;
  $("#empresa").replaceChildren(...(c ? [el("p", {}, [c.nome, documento(c.documento)].filter(Boolean).join(", ")), el("p", {}, c.endereco)] : []));
  $("#contato").replaceChildren(...contato());
  for (const a of document.querySelectorAll('a[href="#orcamento"]')) a.hidden = loja.vendas.empresas === null;
}

// ---------- tela "Mais", no celular ----------
let convite = null; // o navegador oferece instalar a loja
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); convite = e; const b = $("#instalar"); if (b) b.hidden = false; });
addEventListener("appinstalled", () => { convite = null; const b = $("#instalar"); if (b) b.hidden = true; });

export function telaMais(tela) {
  const c = loja.contato;
  const item = (href, texto) => el("a", { class: "linha-mais", href }, texto);
  const instalada = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);
  tela.replaceChildren(el("div", { class: "sec mais-tela" }, el("h1", { tabindex: "-1" }, "Mais"),
    el("nav", { class: "lista-mais", "aria-label": "Ajuda" }, item("#como", "Como funciona"), item("#duvidas", "Dúvidas comuns"), item("#empresas", "Para a sua empresa"), loja.vendas.empresas !== null && item("#orcamento", "Orçamento para muitas canecas"),
      Object.entries(PAGINAS).map(([n, t]) => item(`#${n}`, t))),
    contato().length > 0 && el("p", { class: "contatos" }, contato()),
    !instalada && el("div", { class: "instalar" },
      el("button", { type: "button", id: "instalar", class: "forte largo", hidden: !convite, onclick: async () => { const c = convite; convite = null; $("#instalar").hidden = true; await c?.prompt(); } }, "Instalar a loja no celular"),
      iphone && el("p", { class: "tent" }, "Para ter a loja na tela inicial: toque em Compartilhar e depois em Adicionar à Tela de Início.")),
    c && el("p", { class: "tent" }, [c.nome, documento(c.documento), c.endereco].filter(Boolean).join(", ")),
    el("a", { class: "linha-mais", href: "admin/" }, "Área da equipe")));
}

export function telaPagina(tela, nome) {
  const linhas = contato();
  tela.replaceChildren(el("div", { class: "sec texto" }, el("h1", { tabindex: "-1" }, PAGINAS[nome]), lerPagina(textoDaPagina(nome, loja.vendas)).map(([tag, t]) => el(tag, {}, t)),
    el("h2", {}, "Contato"), linhas.length ? el("p", { class: "contatos" }, linhas) : el("p", {}, "O contato aparece aqui em breve."),
    el("nav", { class: "outras", "aria-label": "Outras páginas" }, Object.entries(PAGINAS).filter(([n]) => n !== nome).map(([n, t]) => el("a", { href: `#${n}` }, t)))));
}

// ---------- orçamento ----------
export function telaEmpresas(tela) {
  const minimo = loja.vendas.empresas;
  if (minimo === null) { location.replace("#modelos"); return; }
  const campo = (nome, rotulo, props = {}) => el("label", {}, rotulo, el("input", { name: nome, maxlength: 120, ...props }));
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const botao = el("button", { class: "forte largo", type: "submit" }, "Pedir orçamento");
  const amanha = new Date(Date.now() + 864e5).toLocaleDateString("en-CA");
  const form = el("form", { class: "resumo", onsubmit: async (e) => {
    e.preventDefault();
    botao.disabled = true;
    erro.hidden = true;
    try {
      const d = Object.fromEntries(new FormData(form));
      await pedir({ acao: "orcamento", aparelho, ...d, quantidade: Number(d.quantidade) });
      tela.replaceChildren(el("div", { class: "sec vazio" }, el("h1", { tabindex: "-1" }, "Pedido de orçamento enviado"), el("p", {}, "Vamos responder pelo WhatsApp que você deixou."), el("a", { class: "bt forte", href: "#modelos" }, "Ver modelos")));
      $("h1", tela).focus();
    } catch (falha) { erro.hidden = false; erro.textContent = falha.message; botao.disabled = false; }
  } }, campo("nome", "Seu nome", { required: true, autocomplete: "name" }), campo("empresa", "Empresa ou evento (opcional)", { autocomplete: "organization" }),
  campo("whatsapp", "WhatsApp, com DDD", { required: true, type: "tel", autocomplete: "tel-national", maxlength: 20 }), campo("email", "E-mail (opcional)", { type: "email", autocomplete: "email" }),
  el("div", { class: "g2" }, campo("quantidade", "Quantas canecas", { required: true, type: "number", min: minimo, max: 100000, value: minimo }), campo("para_quando", "Para quando (opcional)", { type: "date", min: amanha })),
  el("label", {}, "O que você imagina", el("textarea", { name: "mensagem", rows: 4, maxlength: 1500, placeholder: "Ex.: logo da empresa de um lado e o nome de cada pessoa do outro" })),
  erro, botao, el("p", { class: "tent" }, "Usamos os seus dados só para responder ao orçamento."));
  tela.replaceChildren(el("div", { class: "duas" }, el("div", {}, el("h1", { tabindex: "-1" }, "Orçamento para muitas canecas"),
    el("p", { class: "chamada" }, `Para pedidos a partir de ${minimo} canecas, com a sua marca, os nomes da equipe ou o tema da festa.`),
    el("ol", { class: "passos" }, ["Conte o que você precisa.", "Respondemos com o preço e o prazo.", "Você aprova a arte antes da produção."].map((t) => el("li", {}, t)))), form));
}
