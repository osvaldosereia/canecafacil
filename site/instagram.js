// Publicar no Instagram: monta as páginas do carrossel, mostra a prévia e envia.

import { blobParaBase64, metadesDaArte, paginaQuadrada } from "./lib/imagem.js";
import { chamar } from "./lib/nuvem.js";
import { el, aviso, ocupado } from "./ui.js";

const $ = (s) => document.querySelector(s);
let atual = null; // { item, fotos: [Blob], urls: [string], publicado }

/** Páginas depois do vídeo: mockup esquerdo e direito, depois a arte aberta, esquerda e direita. */
async function montarFotos(item, umLado, abrir) {
  const { arte, mockup, mockupDir } = item.arquivos;
  const [aberta, ...mockups] = await Promise.all([arte, mockup, mockupDir].filter(Boolean).map(abrir));
  const lados = umLado ? [aberta] : await metadesDaArte(aberta);
  return Promise.all([
    ...mockups.map((b, i) => ({ b, nome: mockups.length > 1 ? `Mockup ${i ? "direito" : "esquerdo"}` : "Mockup" })),
    ...lados.map((b, i) => ({ b, nome: umLado ? "Arte" : `Arte ${i ? "direita" : "esquerda"}` })),
  ].map(async ({ b, nome }) => ({ nome, blob: await paginaQuadrada(b) })));
}

/** O vídeo já precisa estar guardado na arte. `publicado(id, link)` avisa a Vitrine. */
export async function abrirInstagram({ item, video, umLado, abrir, publicado }) {
  const fotos = await ocupado("Montando as páginas…", () => montarFotos(item, umLado, abrir));
  if (!fotos) return;
  limpar();
  const url = (blob) => { const u = URL.createObjectURL(blob); atual.urls.push(u); return u; };
  atual = { item, fotos: fotos.map((f) => f.blob), urls: [], publicado };
  const pagina = (n, nome, midia) => el("figure", {}, midia, el("figcaption", {}, `${n}. ${nome}`));
  const filme = el("video", { src: url(video), playsinline: "", "aria-label": "Vídeo da caneca girando" });
  Object.assign(filme, { muted: true, loop: true, autoplay: true });
  $("#insta-paginas").replaceChildren(
    pagina(1, "Vídeo", filme),
    ...fotos.map((f, i) => pagina(i + 2, f.nome, el("img", { src: url(f.blob), alt: f.nome }))),
  );
  $("#insta-legenda").value = "";
  $("#insta-repetida").hidden = !item.instagram;
  $("#instagram").showModal();
  $("#instagram").scrollTop = 0;
}

function limpar() {
  atual?.urls.forEach((u) => URL.revokeObjectURL(u));
  atual = null;
}

async function publicar(evento) {
  evento.preventDefault();
  if (!atual) return;
  const { item, fotos, publicado } = atual;
  const legenda = $("#insta-legenda").value.trim();
  const ia = $("#insta-ia").checked;
  await ocupado("Publicando no Instagram. Pode levar até 2 minutos, deixe esta tela aberta.", async () => {
    const paginas = await Promise.all(fotos.map(blobParaBase64));
    const { link } = await chamar({ acao: "instagram", id: item.id, legenda, ia, paginas });
    publicado(item.id, link);
    $("#instagram").close();
    aviso("Publicado no Instagram.");
  });
}

export function ligarInstagram() {
  $("#insta-form").addEventListener("submit", publicar);
  $("#instagram").addEventListener("close", () => { $("#insta-paginas").replaceChildren(); limpar(); });
}
