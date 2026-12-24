// Vídeo girando: cria, mostra, baixa, compartilha e guarda junto da arte.

import { criarVideo } from "./lib/giro.js";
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

export function ligarVideo() {
  $("#video").addEventListener("close", fechar);
  $("#video-baixar").addEventListener("click", () => baixar(atual.arquivo, atual.arquivo.name));
  $("#video-enviar").addEventListener("click", async () => {
    try { await navigator.share({ files: [atual.arquivo] }); }
    catch (erro) { if (erro.name !== "AbortError") situacaoDoVideo("Não consegui abrir o compartilhamento. Use Baixar vídeo."); }
  });
}
