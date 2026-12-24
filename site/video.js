// Vídeo girando: cria, mostra, baixa, compartilha e guarda junto da arte.

import { criarVideo, criarVideoEmSegundoPlano } from "./lib/giro.js";
import { baixar, blobParaBase64 } from "./lib/imagem.js";
import { chamar } from "./lib/nuvem.js";
import { ocupado } from "./ui.js";

const $ = (s) => document.querySelector(s);
let atual = null; // { arquivo, url }

export const gerarVideo = (carregar) => ocupado("Criando o vídeo. Deixe esta tela aberta.", async (dizer) =>
  criarVideo({ ...await carregar(), progresso: (p) => dizer(`${Math.round(p * 100)}%`) }));

/** Guarda o vídeo na arte do acervo ("acervo") ou do catálogo ("gerada") e devolve o caminho dele. */
export async function guardarVideo(onde, id, blob) {
  const { video } = await chamar({ acao: "video", onde, id, video: await blobParaBase64(blob) });
  return video;
}

// ---------- vídeos em segundo plano: um de cada vez, sem travar a tela ----------
const fila = [];
let andando = false;
let mostrarFila = () => {};

/**
 * Põe um vídeo na fila. `dados`: o que criarVideo pede, ou `blob` se ele já existe e só falta guardar.
 * `pronto(blob)` guarda o vídeo; `falhou(erro)` avisa. Quem chama pode mudar `id` (arte da Vitrine) no caminho.
 */
export function videoNaFila(tarefa) {
  Object.assign(tarefa, { parte: 0, controle: new AbortController() });
  fila.push(tarefa);
  mostrarFila(fila);
  andar();
  return tarefa;
}

export function cancelarVideo(tarefa) {
  tarefa.controle.abort();
}

export const videoDaArte = (id) => fila.find((t) => t.id === id);
export const temVideoNaFila = () => fila.length > 0;

async function andar() {
  if (andando) return;
  andando = true;
  while (fila.length) {
    const t = fila[0];
    try {
      t.blob ??= await criarVideoEmSegundoPlano({
        ...t.dados, sinal: t.controle.signal, progresso: (p) => { t.parte = p; mostrarFila(fila); },
      });
      t.parte = 1;
      mostrarFila(fila);
      await t.pronto(t.blob);
    } catch (erro) {
      if (!t.controle.signal.aborted) { console.error(erro); t.falhou(erro); }
    }
    fila.shift();
    mostrarFila(fila);
  }
  andando = false;
}

export function situacaoDoVideo(texto) {
  $("#video-situacao").textContent = texto;
}

export function mostrarVideo(blob, nome, situacao = "") {
  fechar();
  const arquivo = new File([blob], `${nome}-girando.mp4`, { type: "video/mp4" });
  atual = { arquivo, url: URL.createObjectURL(blob) };
  $("#video-tela").src = atual.url;
  $("#video-tela").play().catch(() => {}); // sem reprodução automática, ficam os controles
  $("#video-enviar").hidden = !navigator.canShare?.({ files: [arquivo] });
  situacaoDoVideo(situacao);
  $("#video").showModal();
}

function fechar() {
  if (!atual) return;
  $("#video-tela").removeAttribute("src");
  $("#video-tela").load();
  URL.revokeObjectURL(atual.url);
  atual = null;
}

export function ligarVideo(aoMudarFila) {
  mostrarFila = aoMudarFila;
  $("#video").addEventListener("close", fechar);
  $("#video-baixar").addEventListener("click", () => baixar(atual.arquivo, atual.arquivo.name));
  $("#video-enviar").addEventListener("click", async () => {
    try { await navigator.share({ files: [atual.arquivo] }); }
    catch (erro) { if (erro.name !== "AbortError") situacaoDoVideo("Não consegui abrir o compartilhamento. Use Baixar vídeo."); }
  });
}
