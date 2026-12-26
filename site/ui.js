// Peças de interface usadas por todas as telas: elementos, ícones, avisos, espera e perguntas.

const $ = (s) => document.querySelector(s);

export function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k === "class") n.className = v;
    else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) n.append(f);
  return n;
}

/** Ícone do desenho #i-<nome> que está no início do index.html. */
export function icone(nome) {
  const molde = document.createElement("template");
  molde.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${nome}"/></svg>`;
  return molde.content.firstChild;
}

let tempoAviso;
export function aviso(texto, erro = false) {
  const t = $("#aviso");
  t.textContent = texto;
  t.className = "toast" + (erro ? " erro" : "");
  // reabrir põe o aviso por cima de qualquer janela aberta
  t.hidePopover?.();
  t.showPopover?.();
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => t.hidePopover?.(), erro ? 7000 : 3500);
}

/** Mostra a espera enquanto `fn(dizer)` roda (dizer(texto) = andamento); se falhar, avisa e devolve undefined. */
export async function ocupado(texto, fn) {
  const janela = $("#ocupado");
  const inicio = Date.now();
  $("#aviso").hidePopover?.(); // o aviso anterior já não vale
  $("#ocupado-texto").textContent = texto;
  $("#ocupado-tempo").textContent = "";
  let andamento = "";
  const dizer = (t) => { andamento = t; $("#ocupado-tempo").textContent = t; };
  const relogio = setInterval(() => {
    if (andamento) return;
    const s = Math.round((Date.now() - inicio) / 1000);
    if (s >= 3) $("#ocupado-tempo").textContent = `${s} s`;
  }, 1000);
  if (!janela.open) janela.showModal();
  try { return await fn(dizer); }
  catch (erro) { console.error(erro); aviso(erro.message || "Algo deu errado.", true); return undefined; }
  finally { clearInterval(relogio); janela.close(); }
}

/**
 * Pergunta numa janela do próprio site. Sem `campo`, devolve true ou false;
 * com `campo` (texto inicial), devolve o que foi escrito, ou null se cancelar.
 */
export function perguntar({ titulo, texto = "", ok = "Confirmar", perigo = false, campo, maximo = 300 }) {
  const janela = $("#pergunta");
  const entrada = $("#pergunta-campo");
  const comCampo = campo !== undefined;
  $("#pergunta-titulo").textContent = titulo;
  $("#pergunta-texto").textContent = texto;
  $("#pergunta-texto").hidden = !texto;
  $("#pergunta-ok").textContent = ok;
  $("#pergunta-ok").className = perigo ? "primario perigo" : "primario";
  entrada.hidden = !comCampo;
  entrada.value = campo ?? "";
  entrada.maxLength = maximo;
  janela.returnValue = "";
  janela.showModal();
  if (comCampo) entrada.focus(); else $("#pergunta-ok").focus();
  return new Promise((resolver) => {
    janela.addEventListener("close", () => {
      const sim = janela.returnValue === "sim";
      resolver(comCampo ? (sim ? entrada.value.trim() : null) : sim);
    }, { once: true });
  });
}

/** Pergunta qual parte da arte baixar: "unica", "esq", "dir" ou "" (nada). */
export function escolherParte() {
  const janela = document.querySelector("#baixar");
  janela.returnValue = "";
  janela.showModal();
  return new Promise((ok) => janela.addEventListener("close", () => ok(janela.returnValue), { once: true }));
}

export function ligarJanelas() {
  $("#ocupado")?.addEventListener("cancel", (e) => e.preventDefault());
  // clicar fora fecha
  for (const janela of document.querySelectorAll("dialog.janela, dialog.pergunta")) {
    let fora = false; // o clique precisa começar e terminar fora (arrastar um controle não fecha)
    janela.addEventListener("pointerdown", (e) => { fora = e.target === janela; });
    janela.addEventListener("click", (e) => { if (fora && e.target === janela) janela.close(); });
  }
}

/** Barra de rolagem sempre à vista embaixo de uma lista que rola para o lado: o celular esconde a dele. Dá para arrastar. */
export function barraDeRolagem(lista) {
  const polegar = el("i");
  const barra = el("div", { class: "barra-rolagem", "aria-hidden": "true", hidden: true }, polegar);
  lista.after(barra);
  const atualizar = () => {
    const sobra = lista.scrollWidth - lista.clientWidth;
    barra.hidden = lista.hidden || sobra < 2;
    if (barra.hidden) return;
    const parte = lista.clientWidth / lista.scrollWidth;
    polegar.style.width = `${parte * 100}%`;
    polegar.style.left = `${(lista.scrollLeft / sobra) * (1 - parte) * 100}%`;
  };
  const levar = (e) => {
    const { left, width } = barra.getBoundingClientRect();
    const meia = polegar.offsetWidth / 2;
    lista.scrollLeft = ((e.clientX - left - meia) / (width - 2 * meia)) * (lista.scrollWidth - lista.clientWidth);
  };
  barra.addEventListener("pointerdown", (e) => { barra.setPointerCapture(e.pointerId); levar(e); });
  barra.addEventListener("pointermove", (e) => { if (barra.hasPointerCapture(e.pointerId)) levar(e); });
  lista.addEventListener("scroll", atualizar, { passive: true });
  new ResizeObserver(atualizar).observe(lista);
  new MutationObserver(atualizar).observe(lista, { childList: true, attributes: true, attributeFilter: ["hidden"] });
}
