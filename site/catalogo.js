// Catálogo das artes geradas pela IA (guardadas automaticamente), no fim da aba Criar.

import { chamar, urlArquivo } from "./lib/nuvem.js";
import { miniatura, blobParaBase64, baixarJpg } from "./lib/imagem.js";
import { el, icone, aviso, ocupado, perguntar } from "./ui.js";

const $ = (s) => document.querySelector(s);
const LADOS = { unica: "Arte única", esq: "Lado esquerdo", dir: "Lado direito" };

const estado = { itens: [], mais: false, carregado: false, erro: false };
let app; // funções da tela principal

const quando = (item) => new Date(item.criadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const descricao = (item) => (item.ajuste ? `Ajuste: ${item.ajuste}` : [item.extra, ...(item.comandos || [])].filter(Boolean).join(" · "));

function render() {
  $("#catalogo-info").textContent = estado.erro
    ? "Não consegui carregar as artes criadas. Recarregue a página."
    : !estado.carregado ? "Carregando…" : !estado.itens.length ? "Nenhuma arte criada ainda." : "";
  $("#catalogo").replaceChildren(...estado.itens.map((item) => el("button", { type: "button", class: "card", onclick: () => abrir(item) },
    el("img", { src: urlArquivo(item.arquivos.miniatura || item.arquivos.arte), alt: descricao(item) || LADOS[item.lado], loading: "lazy" }),
    el("div", { class: "info" },
      el("b", {}, descricao(item) || LADOS[item.lado]),
      el("span", {}, `${LADOS[item.lado]} · ${quando(item)}`)))));
  $("#catalogo-mais").hidden = !estado.mais;
}

export async function carregarCatalogo() {
  try {
    const antes = estado.itens.at(-1)?.criadoEm;
    const { itens, mais } = await chamar({ acao: "geradas", antes });
    const tidos = new Set(estado.itens.map((i) => i.id));
    estado.itens.push(...itens.filter((i) => !tidos.has(i.id)));
    Object.assign(estado, { mais, carregado: true, erro: false });
  } catch (erro) {
    console.error(erro);
    if (estado.carregado) aviso("Não consegui carregar mais artes: " + erro.message, true);
    else estado.erro = true;
  }
  render();
}

/** A arte já está salva no servidor; aqui ela aparece na tela e ganha a miniatura. */
export async function guardarNoCatalogo(item, blob) {
  estado.itens.unshift(item);
  Object.assign(estado, { carregado: true, erro: false });
  render();
  try {
    await chamar({ acao: "miniatura", id: item.id, miniatura: await blobParaBase64(await miniatura(blob)) });
  } catch (erro) {
    console.error(erro); // sem miniatura o catálogo mostra a arte inteira
  }
}

async function excluir(item) {
  if (!await perguntar({ titulo: "Excluir esta arte?", texto: "Ela sai de Artes criadas para toda a equipe.", ok: "Excluir", perigo: true })) return;
  await ocupado("Excluindo…", async () => {
    await chamar({ acao: "excluir_gerada", id: item.id });
    estado.itens = estado.itens.filter((i) => i.id !== item.id);
    $("#detalhe").close();
    render();
  });
}

function abrir(item) {
  const com = (fn) => () => ocupado("Abrindo…", async () => fn(await app.blobArquivo(item.arquivos.arte)));
  const acao = (rotulo, fn, cls = "", desenho) => el("button", { type: "button", class: cls, onclick: fn }, desenho && icone(desenho), rotulo);
  $("#detalhe-conteudo").replaceChildren(
    el("h2", {}, LADOS[item.lado]),
    el("img", { src: urlArquivo(item.arquivos.arte), alt: "Arte gerada" }),
    el("div", { class: "botoes acoes" },
      acao("Abrir no editor", com((blob) => app.usar(item, blob)), "primario"),
      acao("Imprimir", com((blob) => app.imprimir(item, blob)), "", "imprimir"),
      acao("Baixar JPG", com((blob) => baixarJpg(blob, `arte-${item.id}`, app.larguraMm(item.lado))), "", "baixar")),
    el("p", { class: "mini" }, `Criada em ${quando(item)}`),
    item.ajuste ? el("p", { class: "mini" }, `Observações do ajuste: ${item.ajuste}`) : null,
    item.comandos?.length || item.extra
      ? el("details", { class: "dobra" }, el("summary", {}, "Comandos usados"),
        el("ul", {}, ...(item.comandos || []).map((c) => el("li", {}, c)), item.extra ? el("li", {}, item.extra) : null))
      : null,
    acao("Excluir", () => excluir(item), "texto-perigo", "lixo"),
  );
  $("#detalhe").showModal();
  $("#detalhe").scrollTop = 0;
}

export function ligarCatalogo(funcoes) {
  app = funcoes;
  render();
  $("#catalogo-mais").addEventListener("click", carregarCatalogo);
}
