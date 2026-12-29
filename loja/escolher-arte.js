// Lado 2 da caneca de empresas: a pessoa escreve como imagina a arte, a IA pesquisa, desenha e sugere frases. Faz parte da tela de marca.js.

import { aparelho, el, lembrar, pedir, recado } from "./base.js";
import { prepararArte } from "./arte-empresa.js";
import { ARTES_POR_DIA, MAX_IDEIA, MIN_IDEIA, TRACOS, arquivoDaArte } from "./artes-prontas.js";
import { clarearFundo } from "./lib/branco.js";
import { SUPABASE, urlArquivo } from "./lib/nuvem.js";

const miniatura = (id) => `${SUPABASE}/storage/v1/render/image/public/caneca-facil/${arquivoDaArte(id)}?width=280&quality=70`;
const abertas = new Map(); // id → arte preparada
const lerMinhas = () => { try { const v = JSON.parse(lembrar("caneca-marca-artes")); return Array.isArray(v) ? v : []; } catch { return []; } };
/** Pontos de partida: [nome, o começo do texto, o que mais muda]. A pessoa reescreve à vontade. */
const IDEIAS = [
  ["A minha cidade", "Ex.: O nome da minha cidade, Cuiabá, com o rio, a viola de cocho, o caju e as festas de lá", { escrita: "frase" }],
  ["Frase motivacional", "A frase “Juntos a gente vai mais longe” com folhas, café e estrelas em volta", { escrita: "frase" }],
  ["Colaborador em quadrinhos", "Uma mulher de cabelo cacheado e uniforme azul, sorrindo, atendendo no balcão", { escrita: "nomes", traco: "quadrinhos" }],
];
const PASSOS = [[0, "Pesquisando o que você pediu…"], [5, "Escolhendo o que não pode faltar…"], [9, "Desenhando…"], [22, "Caprichando nos detalhes…"]]; // em segundos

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
 * `d`: o rascunho. `mudar(mudancas)`: guarda e desenha. `trocou()`: a arte é de outro tema. `vale()`: a tela ainda está aberta.
 * Devolve { caixa, campos, arte(), mostrar() }.
 */
export function escolhaDeArte({ d, opcoes, mudar, trocou, mudouTexto, virar, vale }) {
  const campos = {};
  let arte = null, criando = false;
  // a arte do modelo escolhido na abertura também dá para usar de novo
  const doModelo = d.exemplo?.arteId ? { id: d.exemplo.arteId, tema: "Arte do modelo", volta: { arte: d.arte, ideia: d.ideia, frase: d.frase, frasesDoTema: d.frasesDoTema } } : null;
  if (doModelo && d.arteId !== doModelo.id) doModelo.volta = null; // já trocou por uma dela, e o que era do modelo se perdeu

  // ---------- as que a pessoa já criou ----------
  const galeria = el("div", { class: "artes-prontas", role: "radiogroup", "aria-label": "As suas artes" }), tituloDaGaleria = el("p", { class: "tit-artes" }, "As suas artes");
  const minhas = () => [...(doModelo?.volta ? [doModelo] : []), ...lerMinhas()];
  function mostrarGaleria() {
    const lista = minhas();
    galeria.hidden = tituloDaGaleria.hidden = lista.length < 2 && !(lista.length && lista[0].id !== d.arteId);
    galeria.replaceChildren(...lista.map((x) => el("label", {}, el("input", { type: "radio", name: "arteId", value: x.id, checked: x.id === d.arteId, "aria-label": x.tema ?? "Sua arte", onchange: () => { virar(2); escolher(x); } }),
      el("img", { src: miniatura(x.id), alt: "", width: 140, height: 106, loading: "lazy", decoding: "async", onerror: (e) => { const direto = urlArquivo(arquivoDaArte(x.id)); if (e.target.src !== direto) e.target.src = direto; } }), el("small", {}, x.tema ?? ""))));
    campos.criar.textContent = d.arteId ? "Criar outra arte" : "Criar a arte";
    situacao.textContent = d.arteId && d.arteId === doModelo?.id ? "A arte de agora é a do modelo. Pode ficar com ela ou criar a sua." : "";
  }
  async function usar(id) {
    mudar({ arteId: id });
    for (const r of galeria.querySelectorAll("input")) r.checked = r.value === id;
    try {
      const nova = await abrirArte(id);
      if (!vale() || d.arteId !== id) return;
      arte = nova;
      mudar({});
    } catch (falha) { if (vale() && d.arteId === id) { arte = null; mudar({ arteId: "" }); mostrarGaleria(); recado(falha.message); } }
  }
  function escolher(x) {
    mudar(x.volta ?? { arte: "livre", ideia: x.tema ?? "", frasesDoTema: x.frases ?? [] });
    campos.ideia.value = d.ideia;
    trocou();
    usar(x.id);
    mostrarGaleria();
  }

  // ---------- o tema ----------
  campos.ideia = el("textarea", { name: "ideia", rows: 4, maxlength: MAX_IDEIA, placeholder: IDEIAS[0][1], onfocus: () => virar(2), oninput: () => mudar({ ideia: campos.ideia.value }) }, d.ideia);
  const ideias = el("div", { class: "frases", role: "group", "aria-label": "Para começar" }, IDEIAS.map(([nome, comeco, muda], i) => el("button", { type: "button", onclick: () => {
    campos.ideia.value = i ? comeco : ""; // a da cidade só aparece como exemplo: cada um tem a sua
    mudar({ ideia: campos.ideia.value, ...muda });
    for (const r of tracos.querySelectorAll("input")) r.checked = r.value === d.traco;
    mudouTexto();
    campos.ideia.focus();
  } }, nome)));
  const andamento = el("i"), passo = el("span", {}, ""), progresso = el("div", { class: "criando", hidden: true, role: "status" }, passo, el("div", { class: "barra" }, andamento), el("small", {}, "Leva menos de um minuto. Você pode continuar preenchendo."));
  const erro = el("p", { class: "erro", role: "alert", hidden: true }), situacao = el("p", { class: "tent", role: "status" });
  const tracos = opcoes("Estilo do desenho", "traco", TRACOS, d.traco, (traco) => mudar({ traco }));

  async function criar() {
    if (criando) return;
    const reclamar = (texto) => { erro.textContent = texto; erro.hidden = false; };
    erro.hidden = true;
    const tema = campos.ideia.value.trim();
    if (tema.length < MIN_IDEIA) { reclamar("Escreva como você imagina a arte. Pode ser só o nome da sua cidade."); campos.ideia.focus(); return; }
    criando = campos.criar.disabled = true;
    progresso.hidden = false;
    virar(2);
    const inicio = Date.now(), andar = () => { // a barra anda no ritmo de costume; só enche quando a arte chega
      const s = (Date.now() - inicio) / 1000;
      andamento.style.width = `${95 * (1 - Math.exp(-s / 10))}%`;
      const agora = PASSOS.findLast(([quando]) => s >= quando)[1];
      if (passo.textContent !== agora) passo.textContent = agora;
    }, relogio = setInterval(andar, 300);
    andar();
    try {
      const { arte: nova } = await pedir({ acao: "arte_de_empresa", ideia: tema, traco: d.traco, area: d.area, nomes: d.escrita === "nomes", aparelho });
      const minha = { id: nova.id, traco: nova.traco, tema, frases: nova.frases };
      lembrar("caneca-marca-artes", JSON.stringify([minha, ...lerMinhas()].slice(0, 12)));
      if (vale() && d.lado2 === "arte") { escolher(minha); recado(nova.aviso || "A arte ficou pronta e já está na caneca."); }
    } catch (falha) { if (vale()) reclamar(falha.message); } finally {
      clearInterval(relogio);
      criando = campos.criar.disabled = false;
      progresso.hidden = true;
      andamento.style.width = "0";
    }
  }
  campos.criar = el("button", { type: "button", class: "forte", onclick: criar }, "Criar a arte");

  const caixa = el("div", { class: "campo escolher-arte" },
    el("label", {}, "Como você imagina a arte deste lado?", el("small", {}, "Escreva do seu jeito, com poucas palavras ou todos os detalhes. A inteligência artificial pesquisa e desenha. Se você escrever só o nome da cidade, ela procura os lugares, a cultura e as tradições de lá."), campos.ideia), ideias, tracos,
    el("div", { class: "criar-arte" }, campos.criar, el("small", {}, `Até ${ARTES_POR_DIA} artes por dia, sem custo.`)), progresso, erro, situacao, tituloDaGaleria, galeria);
  function mostrar() {
    mostrarGaleria();
    if (d.arteId && !arte) usar(d.arteId);
  }
  return { caixa, campos, arte: () => (d.arteId ? arte : null), mostrar };
}
