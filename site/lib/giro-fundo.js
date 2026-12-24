// Cria o vídeo num processo à parte do navegador (Web Worker): a tela continua livre.

import { criarVideo } from "./giro.js";

addEventListener("message", async ({ data }) => {
  try {
    const video = await criarVideo({ ...data, folga: 10, progresso: (p) => postMessage({ progresso: p }) });
    postMessage({ video });
  } catch (erro) {
    postMessage({ erro: erro.message });
  }
});
