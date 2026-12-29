// A logo da caneca de empresas: enviar e ajustar (tirar o fundo, apagar um pedaço, trocar a cor ou refazer com a IA). Faz parte da tela de marca.js.
// Sem a IA, tudo acontece no aparelho. A logo fica guardada nele, para a pessoa poder fechar a página e voltar.

import { aparelho, el, lembrar, pedir, recado } from "./base.js";
import { CORES, lerLogo, normalizarAjuste, prepararLogo, riscar, tratarLogo } from "./arte-empresa.js";
import { MAX_IDEIA } from "./artes-prontas.js";
import { andamento } from "./escolher-arte.js";
import { bolinhas } from "./letra.js";
import { clarearFundo } from "./lib/branco.js";
import { base64ParaBlob, blobParaBase64 } from "./lib/imagem.js";

const CHAVE = "caneca-logo", MAX_GUARDADO = 2_500_000; // letras: o aparelho aceita uns 5 MB no total
const novaTela = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
async function daImagem(blob) {
  const bitmap = await createImageBitmap(blob), c = novaTela(bitmap.width, bitmap.height);
  c.getContext("2d", { willReadFrequently: true }).drawImage(bitmap, 0, 0);
  return c;
}
let atual = null; // { enviada, base, nome, ajuste }: `enviada` é a do cliente; `base`, ela ou a que a IA refez

/** `aoMudar(logo, nova)`: a logo pronta (ou null); `nova` quando acabou de ser enviada. `area()`: a área da empresa. Devolve { caixa, entrada, abrir() }. */
export function logoDaEmpresa({ aoMudar, vale }) {
  let pronta = null, espera;
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const reclamar = (texto) => { erro.textContent = texto; erro.hidden = !texto; };
  const previa = el("div", { class: "previa-logo", hidden: true }), nome = el("span", {}, "PNG, JPG ou SVG. Quanto maior, melhor.");
  const entrada = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/svg+xml", "aria-label": "Logo da empresa", onchange: async () => {
    const [arquivo] = entrada.files;
    entrada.value = "";
    if (!arquivo) return;
    reclamar("");
    try {
      const enviada = await lerLogo(arquivo);
      atual = { enviada, base: enviada, nome: arquivo.name, ajuste: normalizarAjuste() };
      refazer(true);
    } catch (falha) { reclamar(falha.message); }
  } });
  const ajustar = el("button", { type: "button", class: "bt", "aria-expanded": "false", onclick: () => abrir(painel.hidden) }, "Ajustar a logo");

  // ---------- o painel de ajuste ----------
  const quadro = el("canvas", { "aria-label": "A sua logo" }), folha = el("div", { class: "folha-logo" }, quadro), situacao = el("p", { class: "tent", role: "status" });
  const caixinha = (rotulo, chave) => { const c = el("input", { type: "checkbox", onchange: () => { atual.ajuste[chave] = c.checked; refazer(); } }); return [c, el("label", { class: "check" }, c, rotulo)]; };
  const [semFundo, linhaFundo] = caixinha("Tirar o fundo", "semFundo"), [dentro, linhaDentro] = caixinha("Tirar também o fundo de dentro das letras e formas", "dentro");
  const forca = el("input", { type: "range", min: 10, max: 140, step: 5, oninput: () => { atual.ajuste.folga = Number(forca.value); clearTimeout(espera); espera = setTimeout(refazer, 120); } });
  const linhaForca = el("label", {}, "Força", el("small", {}, "Aumente se sobrou fundo. Diminua se sumiu um pedaço da logo."), forca);
  // borracha
  let risco = null;
  const grossura = el("input", { type: "range", min: 1, max: 12, value: 4 }), linhaGrossura = el("label", { hidden: true }, "Tamanho da borracha", grossura);
  const borracha = el("button", { type: "button", "aria-pressed": "false", onclick: () => { const liga = borracha.getAttribute("aria-pressed") !== "true"; borracha.setAttribute("aria-pressed", liga); folha.classList.toggle("apagando", liga); linhaGrossura.hidden = !liga; if (liga) recado("Passe o dedo ou o mouse em cima do que quer apagar."); } }, "Borracha");
  const desfazer = el("button", { type: "button", onclick: () => { atual.ajuste.riscos.pop(); refazer(); } }, "Desfazer");
  const ponto = (e) => { const r = quadro.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width]; };
  const apagar = () => { const ctx = quadro.getContext("2d"); ctx.save(); ctx.globalCompositeOperation = "destination-out"; riscar(ctx, risco, quadro.width); ctx.restore(); };
  quadro.addEventListener("pointerdown", (e) => {
    if (borracha.getAttribute("aria-pressed") !== "true" || !atual) return;
    e.preventDefault();
    quadro.setPointerCapture(e.pointerId);
    risco = { r: grossura.value / 100, p: ponto(e) };
    apagar();
  });
  quadro.addEventListener("pointermove", (e) => { if (risco) { risco.p.push(...ponto(e)); apagar(); } });
  const soltar = () => { if (!risco) return; atual.ajuste.riscos.push(risco); risco = null; refazer(); };
  quadro.addEventListener("pointerup", soltar);
  quadro.addEventListener("pointercancel", soltar);
  // cor
  const cores = bolinhas([["", "Cores da logo"], ...CORES.map((c, i) => [c, `Cor ${i + 1}`])], (cor) => { atual.ajuste.cor = cor; clearTimeout(espera); espera = setTimeout(refazer, 60); });
  // IA
  const pedido = el("input", { name: "logo_pedido", maxlength: MAX_IDEIA, autocomplete: "off", placeholder: "Ex.: tirar a sombra e o texto de baixo" });
  const anda = andamento([[0, "Olhando a sua logo…"], [3, "Redesenhando…"], [18, "Caprichando nos detalhes…"]]), erroDaIa = el("p", { class: "erro", role: "alert", hidden: true });
  const comIa = el("button", { type: "button", class: "forte", onclick: async () => {
    erroDaIa.hidden = true;
    comIa.disabled = true;
    anda.comecar();
    const minha = atual;
    try {
      const { arte } = await pedir({ acao: "arte_de_empresa", tipo: "logo", pedido: pedido.value, proporcao: minha.enviada.width / minha.enviada.height, imagens: [await blobParaBase64(await paraIa(minha))], aparelho });
      const nova = await daImagem(base64ParaBlob(arte.imagem, "image/webp")), ctx = nova.getContext("2d"), dados = ctx.getImageData(0, 0, nova.width, nova.height);
      if (!vale() || atual !== minha) return; // enviou outra logo no meio
      clarearFundo(dados.data);
      ctx.putImageData(dados, 0, 0);
      atual = { ...minha, base: nova, ajuste: normalizarAjuste() };
      refazer();
      recado("Pronto. Confira cada letra e as cores: a IA pode errar.");
    } catch (falha) { if (vale()) { erroDaIa.textContent = falha.message; erroDaIa.hidden = false; } } finally { comIa.disabled = false; anda.parar(); }
  } }, "Refazer com a IA");
  const voltar = el("button", { type: "button", onclick: () => { atual = { ...atual, base: atual.enviada, ajuste: normalizarAjuste() }; refazer(); } }, "Voltar à logo que enviei");
  /** A logo como a IA vê: em JPEG e com um fundo em que dá para enxergar. */
  const paraIa = ({ enviada }) => {
    const k = Math.min(1, 1024 / Math.max(enviada.width, enviada.height)), c = novaTela(Math.max(1, Math.round(enviada.width * k)), Math.max(1, Math.round(enviada.height * k))), ctx = c.getContext("2d");
    ctx.fillStyle = pronta?.clara ? "#555555" : "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(enviada, 0, 0, c.width, c.height);
    return new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error("Não consegui preparar a logo. Tente de novo."))), "image/jpeg", 0.92));
  };
  const painel = el("div", { class: "ajustar-logo campos", hidden: true }, folha, situacao,
    linhaFundo, linhaForca, linhaDentro,
    el("div", { class: "campo" }, el("span", {}, "Apagar um pedaço"), el("div", { class: "lin" }, borracha, desfazer), linhaGrossura),
    el("div", { class: "campo" }, el("span", {}, "Trocar a cor"), cores.caixa),
    el("div", { class: "campo" }, el("span", {}, "A logo está borrada, torta ou veio de uma foto?"), el("small", {}, "A IA redesenha a mesma logo, limpa e nítida. A imagem vai para a OpenAI e não fica guardada."),
      el("label", {}, "O que precisa arrumar? (opcional)", pedido), anda.caixa, erroDaIa, el("div", { class: "lin" }, comIa, voltar)),
    el("button", { type: "button", class: "escuro", onclick: () => abrir(false) }, "Pronto"));

  function abrir(sim = true) {
    if (sim && !atual) return;
    painel.hidden = !sim;
    ajustar.setAttribute("aria-expanded", sim);
    if (sim) mostrar();
    else ajustar.scrollIntoView({ block: "nearest" });
  }
  let tratada = null;
  function mostrar() {
    const { ajuste, base, enviada } = atual;
    semFundo.checked = ajuste.semFundo;
    dentro.checked = ajuste.dentro;
    forca.value = ajuste.folga;
    desfazer.hidden = !ajuste.riscos.length;
    voltar.hidden = base === enviada;
    linhaFundo.hidden = tratada.fundo === "sem";
    linhaForca.hidden = !ajuste.dentro && (!ajuste.semFundo || tratada.fundo === "sem");
    cores.marcar(ajuste.cor);
    quadro.width = tratada.tela.width;
    quadro.height = tratada.tela.height;
    quadro.getContext("2d").drawImage(tratada.tela, 0, 0);
    situacao.textContent = !ajuste.semFundo ? "" : tratada.fundo === "difícil" ? "O fundo desta imagem não é liso, e não deu para tirar. Use “Refazer com a IA” ou a borracha." : tratada.fundo === "sem" ? "Esta logo já está sem fundo." : "O quadriculado é o que ficou transparente.";
  }
  function refazer(nova = false) {
    clearTimeout(espera);
    if (atual) {
      tratada = tratarLogo(atual.base, atual.ajuste);
      pronta = prepararLogo(tratada);
      reclamar(pronta ? "" : "Não sobrou nada da logo. Diminua a força ou desfaça.");
      nome.textContent = nova && tratada.fundo === "difícil" ? "O fundo desta logo não saiu sozinho. Toque em “Ajustar a logo”." : atual.nome;
      if (!painel.hidden) mostrar();
      guardar();
    }
    previa.hidden = !pronta;
    ajustar.hidden = !atual;
    previa.replaceChildren(...(pronta ? [pronta.imagem] : []));
    aoMudar(pronta, nova);
  }
  function guardar() {
    const { base, nome, ajuste } = atual;
    const imagem = (atual.guardada ??= new WeakMap()).get(base) ?? base.toDataURL("image/webp", 0.95);
    atual.guardada.set(base, imagem);
    lembrar(CHAVE, imagem.length < MAX_GUARDADO ? JSON.stringify({ nome, imagem, ajuste }) : "");
  }
  async function recuperar() {
    if (atual) { refazer(); return; }
    try {
      const { nome, imagem, ajuste } = JSON.parse(lembrar(CHAVE) || "null") ?? {};
      if (!imagem?.startsWith("data:image/")) return;
      const base = await daImagem(await (await fetch(imagem)).blob());
      if (!vale() || atual) return;
      atual = { enviada: base, base, nome: String(nome ?? "").slice(0, 100), ajuste: normalizarAjuste(ajuste) };
      refazer();
    } catch { /* estragada: a pessoa envia de novo */ }
  }
  ajustar.hidden = true;
  return { caixa: el("div", { class: "campo" }, el("div", { class: "foto" }, previa, el("label", { class: "bt" }, "Escolher a logo", entrada), ajustar, nome), erro, painel), entrada, abrir, recuperar };
}
