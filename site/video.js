// Vídeo girando: cria, mostra, baixa, compartilha e guarda junto da arte.

import { criarVideoEmSegundoPlano } from "./lib/giro.js";
import { baixar, blobParaBase64 } from "./lib/imagem.js";
import { chamar } from "./lib/nuvem.js";
import { aviso } from "./ui.js";

const $ = (s) => document.querySelector(s);
let atual = null; // { arquivo, url }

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
 * Põe um vídeo na fila. `dados()`: devolve o que criarVideo pede; ou `blob`, se ele já existe e só falta guardar.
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

/** O vídeo que está na fila para esta arte, da Vitrine (`id`) ou de Artes criadas (`gerada`). */
export const videoDaArte = (id) => fila.find((t) => t.id === id || t.gerada === id);

export const porcento = (tarefa) => `${Math.round(tarefa.parte * 100)}%`;
export const avisarVideoVindo = (tarefa) => aviso(`O vídeo está sendo criado (${porcento(tarefa)}). Pode continuar trabalhando.`);
export const rotuloDoVideo = (item) => (item.arquivos.video ? "Ver vídeo" : videoDaArte(item.id) ? "Criando vídeo…" : "Vídeo girando");

/** Botão de uma arte guardada: cria o vídeo em segundo plano. `dados` como em videoNaFila; `guardar(blob)`. */
export function criarVideoDaGuardada({ chave, id, nome, dados, guardar }) {
  if (videoDaArte(id)) { avisarVideoVindo(videoDaArte(id)); return; }
  if (!globalThis.VideoEncoder) { aviso("Este navegador não cria vídeos. Atualize-o ou use o Chrome ou o Edge.", true); return; }
  const rotular = (texto) => { // a janela da arte pode continuar aberta
    const rotulo = $(`[data-video="${id}"]`)?.lastChild;
    if (rotulo) rotulo.textContent = texto;
  };
  videoNaFila({
    [chave]: id, dados,
    async pronto(blob) {
      await guardar(blob);
      rotular("Ver vídeo");
      aviso(`O vídeo de "${nome}" ficou pronto.`);
    },
    falhou(erro) {
      rotular("Vídeo girando");
      aviso(`O vídeo de "${nome}" não deu certo: ${erro.message}`, true);
    },
  });
  rotular("Criando vídeo…");
  aviso("Criando o vídeo. Pode continuar trabalhando.");
}
export const temVideoNaFila = () => fila.length > 0;

async function andar() {
  if (andando) return;
  andando = true;
  while (fila.length) {
    const t = fila[0];
    try {
      t.blob ??= await criarVideoEmSegundoPlano({
        ...await t.dados(), sinal: t.controle.signal, progresso: (p) => { t.parte = p; mostrarFila(fila); },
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
