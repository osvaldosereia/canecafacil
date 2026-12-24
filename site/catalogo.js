// Catálogo das artes geradas pela IA (guardadas automaticamente), no fim da aba Criar.

import { chamar, urlArquivo } from "./lib/nuvem.js";
import { miniatura, blobParaBase64, baixarParte } from "./lib/imagem.js";
import { gerarVideo, guardarVideo, mostrarVideo, situacaoDoVideo } from "./video.js";
import { el, icone, aviso, ocupado, perguntar, escolherParte } from "./ui.js";

const $ = (s) => document.querySelector(s);
const LADOS = { unica: "Arte única", esq: "Lado esquerdo", dir: "Lado direito" };

const estado = { itens: [], mais: false, carregado: false, erro: false };
let app; // funções da tela principal

const quando = (item) => new Date(item.criadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const descricao = (item) => item.titulo || (item.ajuste ? `Ajuste: ${item.ajuste}` : [item.extra, ...(item.comandos || [])].filter(Boolean).join(" · "));

function render() {
  $("#catalogo-info").textContent = estado.erro
    ? "Não consegui carregar as artes criadas. Recarregue a página."
    : !estado.carregado ? "Carregando…" : !estado.itens.length ? "Nenhuma arte criada ainda." : "";
  $("#catalogo").replaceChildren(...estado.itens.map((item) => el("button", { type: "button", class: "card", onclick: () => abrir(item) },
    el("img", { src: urlArquivo(item.arquivos.miniatura || item.arquivos.arte), alt: descricao(item) || LADOS[item.lado], loading: "lazy" }),
    item.arquivos.video ? el("span", { class: "tem-video" }, icone("video"), "Vídeo") : null,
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

/** Um vídeo novo passou a fazer parte da arte `id`. */
export function videoNoCatalogo(id, caminho) {
  estado.itens = estado.itens.map((i) => (i.id === id ? { ...i, arquivos: { ...i.arquivos, video: caminho } } : i));
  render();
}

async function verVideo(item) {
  const nome = `caneca-${item.id}`;
  if (item.arquivos.video) {
    const blob = await ocupado("Abrindo…", () => app.blobArquivo(item.arquivos.video));
    if (blob) mostrarVideo(blob, nome);
    return;
  }
  const blob = await gerarVideo(async () => ({
    arte: await app.blobArquivo(item.arquivos.arte), ...app.medidasMm(item.lado), lado: item.lado,
  }));
  if (!blob) return;
  $("#detalhe").close();
  mostrarVideo(blob, nome, "Guardando em Artes criadas…");
  try {
    videoNoCatalogo(item.id, await guardarVideo("gerada", item.id, blob));
    situacaoDoVideo("Guardado em Artes criadas, junto da arte.");
  } catch (erro) {
    situacaoDoVideo(`O vídeo não foi guardado: ${erro.message} Baixe-o para não perder.`);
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

async function nomear(item) {
  const titulo = await perguntar({ titulo: "Nome desta arte", ok: "Salvar", campo: item.titulo || "", maximo: 120 });
  if (titulo === null || titulo === (item.titulo || "")) return;
  await ocupado("Salvando…", async () => {
    await chamar({ acao: "editar_gerada", id: item.id, titulo });
    const novo = { ...item, titulo };
    estado.itens = estado.itens.map((i) => (i.id === item.id ? novo : i));
    $("#detalhe").close();
    render();
    abrir(novo);
  });
}

/** Nome dado à arte `id`, se ela tiver um. */
export const nomeNoCatalogo = (id) => estado.itens.find((i) => i.id === id)?.titulo || "";

async function baixarArte(item) {
  const parte = item.lado === "unica" ? await escolherParte() : "unica"; // arte de um lado só não se divide
  if (!parte) return;
  await ocupado("Abrindo…", async () =>
    baixarParte(await app.blobArquivo(item.arquivos.arte), parte, `arte-${item.id}`, app.medidasMm(item.lado).largura));
}

function abrir(item) {
  const com = (fn) => () => ocupado("Abrindo…", async () => fn(await app.blobArquivo(item.arquivos.arte)));
  const acao = (rotulo, fn, cls = "", desenho) => el("button", { type: "button", class: cls, onclick: fn }, desenho && icone(desenho), rotulo);
  $("#detalhe-conteudo").replaceChildren(
    el("h2", {}, item.titulo || LADOS[item.lado]),
    el("img", { src: urlArquivo(item.arquivos.arte), alt: "Arte gerada" }),
    el("div", { class: "botoes acoes" },
      acao("Abrir no editor", com((blob) => app.usar(item, blob)), "primario"),
      acao("Imprimir", com((blob) => app.imprimir(item, blob)), "", "imprimir"),
      acao("Baixar JPG", () => baixarArte(item), "", "baixar"),
      acao(item.arquivos.video ? "Ver vídeo" : "Vídeo girando", () => verVideo(item), "", "video"),
      acao(item.titulo ? "Mudar nome" : "Dar nome", () => nomear(item), "", "corrigir")),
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
