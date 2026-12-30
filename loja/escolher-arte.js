// O botão que cria a arte da IA do lado direito da caneca de empresas, com o andamento e as artes já feitas. Faz parte da tela de marca.js.

import { aparelho, el, pedir, recado } from "./base.js";
import { ESCRITO, arteDe, comArte, prepararArte, textoMudou } from "./arte-empresa.js";
import { ARTES_POR_DIA, arquivoDaArte } from "./artes-prontas.js";
import { clarearFundo } from "./lib/branco.js";
import { blobParaBase64 } from "./lib/imagem.js";
import { SUPABASE, urlArquivo } from "./lib/nuvem.js";

const miniatura = (id) => `${SUPABASE}/storage/v1/render/image/public/caneca-facil/${arquivoDaArte(id)}?width=280&quality=70`;
const abertas = new Map(); // id → arte preparada
const PASSOS = [[0, "Entendendo o seu pedido…"], [4, "Escolhendo o que vai na arte…"], [9, "Criando a arte…"], [20, "Conferindo as letras…"], [30, "Caprichando nos detalhes…"]]; // em segundos

/** A barra que anda no ritmo de costume enquanto a IA trabalha; só enche quando a arte chega. `passos`: [[segundos, texto]]. */
export function andamento(passos) {
  const barra = el("i"), passo = el("span"), caixa = el("div", { class: "criando", hidden: true, role: "status" }, passo, el("div", { class: "barra" }, barra), el("small", {}, "Leva menos de um minuto."));
  let relogio;
  return {
    caixa,
    comecar() {
      const inicio = Date.now(), andar = () => {
        const s = (Date.now() - inicio) / 1000, agora = passos.findLast(([quando]) => s >= quando)[1];
        barra.style.width = `${95 * (1 - Math.exp(-s / 10))}%`;
        if (passo.textContent !== agora) passo.textContent = agora;
      };
      caixa.hidden = false;
      andar();
      relogio = setInterval(andar, 300);
    },
    parar() { clearInterval(relogio); caixa.hidden = true; barra.style.width = "0"; },
  };
}

async function abrirArte(id) {
  if (abertas.has(id)) return abertas.get(id);
  const r = await fetch(urlArquivo(arquivoDaArte(id))).catch(() => null);
  if (!r?.ok) throw new Error("Não consegui abrir essa arte. Confira a internet ou crie outra.");
  const bitmap = await createImageBitmap(await r.blob());
  const c = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height }), ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  const dados = ctx.getImageData(0, 0, c.width, c.height);
  clarearFundo(dados.data);
  ctx.putImageData(dados, 0, 0);
  abertas.set(id, prepararArte(c));
  return abertas.get(id);
}

/**
 * `qual`: a opção do lado direito, que guarda a arte em d[qual]. `preparar()`: devolve { corpo, imagem } ou { campo, erro }, com o que falta preencher.
 * `mudar(mudancas)`: guarda e desenha. `trocou()`: a arte escolhida é outra. `vale()`: a tela ainda está aberta.
 * Devolve { caixa, criar, conferir(), arte(), mostrar(), esquecer() }.
 */
export function criadorDeArte({ d, qual, preparar, mudar, virar, vale, trocou = () => {} }) {
  let arte = null, criando = false, assunto = 0;
  const galeria = el("div", { class: "artes-prontas", role: "radiogroup", "aria-label": "Artes já criadas" }), titulo = el("p", { class: "tit-artes" }, "As que você já criou");
  const progresso = andamento(PASSOS);
  const erro = el("p", { class: "erro", role: "alert", hidden: true }), criar = el("button", { type: "button", class: "forte", onclick: gerar });
  const antigo = el("p", { class: "alerta", role: "status", hidden: true });
  /** Avisa quando a pessoa mexeu no texto depois da arte pronta. */
  const conferir = () => { antigo.hidden = !textoMudou(d, qual); if (!antigo.hidden) antigo.textContent = `Esta arte está com “${arteDe(d[qual]).escrito}”. Para usar o texto novo, toque em “Gerar outra arte”.`; };
  const reclamar = (texto) => { erro.textContent = texto; erro.hidden = !texto; };

  function mostrar() {
    const { feitas, arteId } = d[qual];
    criar.textContent = arteId ? "Gerar outra arte" : "Gerar a arte";
    galeria.hidden = titulo.hidden = feitas.length < 2;
    galeria.replaceChildren(...feitas.map((x, i) => el("label", {}, el("input", { type: "radio", name: `arte_${qual}`, checked: x.id === arteId, "aria-label": `Arte ${feitas.length - i}`, onchange: () => { mudar({ [qual]: { ...d[qual], arteId: x.id, ...comTextoDe(x) } }); usar(); trocou(); } }),
      el("img", { src: miniatura(x.id), alt: "", width: 140, height: 106, loading: "lazy", decoding: "async", onerror: (e) => { const direto = urlArquivo(arquivoDaArte(x.id)); if (e.target.src !== direto) e.target.src = direto; } }))));
    conferir();
    if (arteId && !arte) usar();
  }
  /** Voltar a uma arte volta também o texto dela. A frase que a IA escreveu não entra no campo da pessoa. */
  const comTextoDe = (x) => (ESCRITO[qual] ? { [ESCRITO[qual]]: x.frases.length ? "" : x.escrito } : {});
  async function usar() {
    const id = d[qual].arteId;
    virar();
    try {
      const nova = await abrirArte(id);
      if (!vale() || d[qual].arteId !== id) return;
      arte = nova;
      mudar({});
    } catch (falha) { if (vale() && d[qual].arteId === id) { arte = null; mudar({ [qual]: { ...d[qual], arteId: "", feitas: d[qual].feitas.filter((x) => x.id !== id) } }); mostrar(); recado(falha.message); } }
  }
  async function gerar() {
    if (criando) return;
    const { corpo, imagem, campo, erro: falta } = preparar();
    reclamar(falta ?? "");
    if (falta) { campo?.focus(); return; }
    criando = criar.disabled = true;
    progresso.comecar();
    virar();
    const meu = assunto;
    try {
      const imagens = imagem ? [await blobParaBase64(await imagem())] : [];
      const { arte: nova } = await pedir({ acao: "arte_de_empresa", tipo: qual, area: d.area, ...corpo, imagens, aparelho });
      if (!vale() || meu !== assunto) return; // trocou a foto ou a cidade no meio
      mudar({ [qual]: comArte(d[qual], nova) });
      await usar();
      mostrar();
      trocou();
      recado(nova.aviso || "A arte ficou pronta e já está na caneca.");
    } catch (falha) { if (vale()) { reclamar(falha.message); } } finally {
      progresso.parar();
      criando = criar.disabled = false;
    }
  }
  /** O assunto mudou (outra foto, outra cidade): as artes feitas não servem mais. */
  function esquecer(mais = {}) {
    assunto++;
    arte = null;
    mudar({ [qual]: { ...d[qual], arteId: "", feitas: [], ...mais } });
    mostrar();
    trocou();
  }
  const caixa = el("div", { class: "campo escolher-arte" }, el("div", { class: "criar-arte" }, criar, el("small", {}, `Até ${ARTES_POR_DIA} artes por dia, sem custo.`)), progresso.caixa, antigo, erro, titulo, galeria);
  return { caixa, criar, conferir, arte: () => (d[qual].arteId ? arte : null), mostrar, esquecer };
}
