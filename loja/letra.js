// A barra de cada linha de texto da caneca de empresas: letra, tamanho e cor. Faz parte da tela de marca.js.

import { el, recado } from "./base.js";
import { CORES, LETRAS, PONTOS, carregarLetra } from "./arte-empresa.js";

const familia = (id) => `font-family:"${LETRAS[id].familia}",sans-serif;font-weight:${LETRAS[id].peso}`;
let aberto = null; // só um painel aberto por vez
function abrir(painel, botao) {
  const era = aberto?.painel === painel;
  if (aberto) { aberto.painel.hidden = true; aberto.botao.setAttribute("aria-expanded", "false"); }
  aberto = era ? null : { painel, botao };
  if (aberto) { painel.hidden = false; botao.setAttribute("aria-expanded", "true"); }
  return Boolean(aberto);
}

/** Bolinhas de cor com “Outra” no fim. `lista`: [[cor, nome]]. `aoEscolher(cor)`. Devolve { caixa, marcar(cor) }. */
export function bolinhas(lista, aoEscolher) {
  const outra = el("input", { type: "color", "aria-label": "Outra cor", oninput: () => { aoEscolher(outra.value); marcar(outra.value); } });
  const botoes = lista.map(([cor, nome]) => el("button", { type: "button", value: cor, title: nome, "aria-label": nome, onclick: () => { aoEscolher(cor); marcar(cor); } }, cor ? el("i", { style: `background:${cor}` }) : nome));
  const marcar = (cor) => { for (const b of botoes) b.setAttribute("aria-pressed", b.value === cor); if (cor) outra.value = cor; };
  return { caixa: el("div", { class: "bolinhas" }, botoes, el("label", {}, outra, "Outra cor")), marcar };
}

/**
 * `campo`: a linha em d.estilos. `nome`: como ela é chamada, para quem ouve a tela. `mudar(estilo)`: guarda, desenha e devolve o tamanho em pontos que saiu.
 * `corDaLogo()`: a cor da logo ou null. `emTodas()`: usa esta letra e esta cor nas outras linhas. Devolve { caixa, atualizar(lugar) }.
 */
export function barraDeLetra({ d, campo, nome, mudar, corDaLogo = () => null, emTodas }) {
  let agora = null; // onde e como a linha saiu na arte
  const estilo = () => d.estilos[campo];
  const letra = el("button", { type: "button", class: "qual-letra", "aria-expanded": "false", "aria-label": `Letra: ${nome}`, onclick: () => {
    if (!abrir(letras, letra)) return;
    letras.replaceChildren(...Object.entries(LETRAS).map(([id, l]) => el("button", { type: "button", value: id, style: familia(id), "aria-pressed": id === estilo().letra, onclick: async (e) => {
      for (const b of letras.children) b.setAttribute("aria-pressed", b === e.currentTarget);
      await carregarLetra(id);
      mudar({ letra: id });
    } }, l.nome)));
    for (const id of Object.keys(LETRAS)) carregarLetra(id);
  } });
  const letras = el("div", { class: "letras", role: "group", "aria-label": "Escolha a letra", hidden: true });
  const tamanho = el("output", { "aria-label": `Tamanho: ${nome}` });
  function passo(quanto) {
    if (!agora) return;
    const antes = estilo().tam, era = Math.round(agora.pontos), novo = Math.min(PONTOS.maior, Math.max(PONTOS.menor, era + quanto * (era >= 36 ? 3 : 1)));
    if (quanto > 0 && mudar({ tam: novo }) < novo - 0.6) { mudar({ tam: antes }); recado("Este é o maior tamanho que cabe. Encurte o texto ou diminua outra linha."); }
    if (quanto < 0) mudar({ tam: novo });
  }
  const cor = el("button", { type: "button", class: "qual-cor", "aria-expanded": "false", "aria-label": `Cor: ${nome}`, onclick: () => {
    if (!abrir(cores, cor)) return;
    const daLogo = corDaLogo(), b = bolinhas([...(daLogo ? [[daLogo, "Cor da logo"]] : []), ...CORES.map((c, i) => [c, `Cor ${i + 1}`]).filter(([c]) => c !== daLogo)], (c) => mudar({ cor: c }));
    b.marcar(agora?.cor);
    cores.replaceChildren(b.caixa);
  } }, el("i"));
  const cores = el("div", { hidden: true });
  const caixa = el("div", { class: "barra-letra", role: "group", "aria-label": `Letra, tamanho e cor: ${nome}`, hidden: true },
    el("div", { class: "botoes-letra" }, letra,
      el("span", { class: "passo" }, el("button", { type: "button", "aria-label": `Diminuir: ${nome}`, onclick: () => passo(-1) }, "−"), tamanho, el("button", { type: "button", "aria-label": `Aumentar: ${nome}`, onclick: () => passo(1) }, "+")),
      cor, emTodas && el("button", { type: "button", class: "simples", onclick: () => { emTodas(); recado("As outras linhas ficaram com esta letra e esta cor."); } }, "Usar em todas")),
    letras, cores);
  return { caixa, atualizar: (lugar) => {
    agora = lugar ?? null;
    caixa.hidden = !lugar;
    if (!lugar) return;
    letra.textContent = LETRAS[estilo().letra].nome;
    letra.style.cssText = familia(estilo().letra);
    tamanho.textContent = Math.round(lugar.pontos);
    cor.firstChild.style.background = lugar.cor;
  } };
}
