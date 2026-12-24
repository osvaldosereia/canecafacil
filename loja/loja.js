// Loja pública: vitrine dos modelos e personalização com a arte girando na caneca.
// As bibliotecas em lib/ e vendor/ são as mesmas do admin (ferramentas/montar-loja.mjs junta tudo).

import { filtrarItens } from "./lib/acervo.js";
import { montarCaneca } from "./lib/giro.js";
import { base64ParaBlob, blobParaBase64, marcarAreas, prepararInspiracao } from "./lib/imagem.js";
import { pixelsDaArte } from "./lib/medidas.js";
import { TIPOS, erroNasRespostas, montarPersonalizacao } from "./lib/modelo.js";
import { chamar, urlArquivo } from "./lib/nuvem.js";

const PRECO = (29.9).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const CORES = ["#ffd25e", "#f7b6c8", "#a9cdfb", "#b9e3a4", "#f5a27a", "#9fd8d2", "#eadcc9"];
const TENTATIVAS = 3;

const $ = (s, pai = document) => pai.querySelector(s);
const pedir = (corpo) => chamar(corpo, undefined, "caneca-loja");

function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...filhos.flat().filter((f) => f != null && f !== false));
  return n;
}

let tempoRecado;
function recado(texto) {
  const r = $("#recado");
  r.textContent = texto;
  r.hidden = false;
  clearTimeout(tempoRecado);
  tempoRecado = setTimeout(() => { r.hidden = true; }, 3500);
}

// identifica o aparelho só para contar as tentativas do dia
let aparelho;
try { aparelho = localStorage.getItem("caneca-aparelho"); } catch { /* navegação privada */ }
if (!aparelho) {
  aparelho = crypto.randomUUID();
  try { localStorage.setItem("caneca-aparelho", aparelho); } catch { /* vale só nesta visita */ }
}

const artes = new Map(); // caminho -> Promise<Blob>
function baixarArte(caminho) {
  if (!artes.has(caminho)) {
    const pedido = fetch(urlArquivo(caminho)).then((r) => {
      if (!r.ok) throw new Error("Não consegui abrir a arte deste modelo.");
      return r.blob();
    });
    pedido.catch(() => artes.delete(caminho)); // deixa tentar de novo
    artes.set(caminho, pedido);
  }
  return artes.get(caminho);
}

// arte de um lado só, como no admin
const umLado = (m) => m.largura < 210 * 0.75;
const medidasDe = (m) => ({ largura: m.medidas.largura, altura: m.medidas.altura, lado: umLado(m.medidas) ? "dir" : "unica" });
const paraBlob = (canvas) => new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error("sem imagem"))), "image/webp", 0.88));

// ---------- vitrine ----------
let modelos = [];
let carregando;
let categoria = "";
let busca = "";
const fotos = new Map(); // id -> [url, url] da caneca 3D

let canecaDaVitrine; // uma cena só, que troca de roupa para fotografar cada modelo
let fila = Promise.resolve();
let naFila = 0;

async function fotografar(m) {
  if (fotos.has(m.id)) return fotos.get(m.id);
  const pecas = { arte: await baixarArte(m.arte), ...medidasDe(m) };
  if (canecaDaVitrine) await canecaDaVitrine.vestir(pecas);
  else canecaDaVitrine = await montarCaneca({ ...pecas, px: 560 });
  const urls = [];
  for (const ponto of pecas.lado === "unica" ? [0.25, 0.75] : [0.5]) {
    canecaDaVitrine.angulo(canecaDaVitrine.anguloDe(ponto));
    urls.push(URL.createObjectURL(await paraBlob(canecaDaVitrine.canvas)));
  }
  fotos.set(m.id, urls);
  return urls;
}

function mostrarFotos(quadro, m) {
  const colocar = (urls) => quadro.replaceChildren(...urls.map((u, i) => el("img", { src: u, alt: i ? "" : `Caneca ${m.titulo}` })));
  if (fotos.has(m.id)) { colocar(fotos.get(m.id)); return; }
  naFila++;
  fila = fila.then(async () => {
    if (quadro.isConnected) colocar(await fotografar(m));
  }).catch(() => {
    // sem 3D neste aparelho: mostra a arte aberta
    quadro.classList.add("plana");
    colocar([urlArquivo(m.arte)]);
  }).finally(() => {
    if (--naFila || !canecaDaVitrine) return;
    canecaDaVitrine.fechar(); // celular tem pouca memória de vídeo
    canecaDaVitrine = null;
  });
}

const olheiro = new IntersectionObserver((vistos) => {
  for (const { isIntersecting, target } of vistos) {
    if (!isIntersecting) continue;
    olheiro.unobserve(target);
    mostrarFotos(target, modelos.find((m) => m.id === target.dataset.id));
  }
}, { rootMargin: "300px" });

const corDe = (m) => CORES[modelos.indexOf(m) % CORES.length];

function oQueTroca(m) {
  const nomes = [...new Set(m.personalizar.map((c) => c.rotulo.toLowerCase()))];
  return "Troque: " + nomes.join(", ");
}

function cartao(m) {
  const quadro = el("span", { class: "f", style: `background:${corDe(m)}`, "data-id": m.id });
  olheiro.observe(quadro);
  return el("a", { class: "card", href: `#modelo/${m.id}` }, quadro,
    el("h3", {}, m.titulo), el("span", { class: "t" }, oQueTroca(m)), el("strong", {}, PRECO));
}

function renderVitrine() {
  const categorias = [...new Set(modelos.map((m) => m.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  $("#categorias").replaceChildren(...(categorias.length > 1 ? ["", ...categorias] : []).map((c) =>
    el("button", { type: "button", "aria-pressed": String(c === categoria), onclick: () => { categoria = c; renderVitrine(); } }, c || "Todas")));
  olheiro.disconnect();
  const achados = filtrarItens(modelos, { busca, categoria });
  $("#grade").replaceChildren(...(achados.length ? achados.map(cartao)
    : [el("p", { class: "vazio" }, modelos.length ? "Nenhum modelo com essa busca. Tente outra palavra." : "Os modelos estão chegando. Volte em breve.")]));
}

function carregarModelos() {
  carregando ??= pedir({ acao: "modelos" }).then((r) => { modelos = r.modelos; renderVitrine(); });
  return carregando.catch((e) => {
    carregando = null;
    $("#grade").replaceChildren(el("div", { class: "vazio" }, el("p", {}, e.message),
      el("button", { type: "button", onclick: carregarModelos }, "Tentar de novo")));
    throw e;
  });
}

// ---------- personalização ----------
let aberto = null; // { modelo, respostas, versoes, escolhida, restantes, cena, angulo, tela }

function fecharModelo() {
  if (!aberto) return;
  aberto.cena?.fechar();
  for (const v of aberto.versoes) URL.revokeObjectURL(v.url);
  for (const u of aberto.fotos) URL.revokeObjectURL(u);
  aberto = null;
  $("#personalizar").replaceChildren();
}

function campoDoCliente(a, c) {
  const { foto: aceitaFoto, maximo } = TIPOS[c.tipo];
  const r = (a.respostas[c.id] = { texto: "", foto: null });
  const id = `campo-${c.id}`;
  const curto = c.tipo === "nome" || c.tipo === "data" || c.tipo === "frase";
  const entrada = el(curto ? "input" : "textarea", {
    id, maxlength: maximo, rows: curto ? null : 2, "aria-describedby": `${id}-dica`,
    placeholder: aceitaFoto ? "Ou descreva aqui" : c.atual ? `No modelo: ${c.atual}` : null,
    oninput: (e) => { r.texto = e.target.value; },
  });
  return el("div", { class: "campo" },
    el("label", { for: id }, c.rotulo + (c.obrigatorio ? "" : " (opcional)")),
    el("small", { id: `${id}-dica` }, c.instrucao),
    aceitaFoto && campoFoto(a, r, c.rotulo), entrada);
}

function campoFoto(a, r, rotulo) {
  const nome = el("span", {}, "Nenhuma foto");
  const previa = el("img", { alt: "", hidden: true });
  const tirar = el("button", { type: "button", hidden: true, onclick: () => trocar(null) }, "Remover");
  const entrada = el("input", { type: "file", accept: "image/*", "aria-label": `Foto: ${rotulo}`, onchange: async () => {
    const [arquivo] = entrada.files;
    entrada.value = ""; // permite escolher a mesma foto outra vez
    if (!arquivo) return;
    try { trocar(await prepararInspiracao(arquivo)); } catch { recado("Não consegui abrir essa foto. Tente outra, em JPG ou PNG."); }
  } });
  function trocar(foto) {
    r.foto = foto;
    if (foto) { previa.src = URL.createObjectURL(foto); a.fotos.push(previa.src); }
    previa.hidden = tirar.hidden = !foto;
    nome.textContent = foto ? "Foto pronta" : "Nenhuma foto";
    a.atualizarAceite();
  }
  return el("div", { class: "foto" }, previa, el("label", { class: "bt" }, "Escolher foto", entrada), nome, tirar);
}

function telaDoModelo(a) {
  const { modelo } = a;
  const t = (a.tela = {});
  t.arte = el("img", { alt: "Arte aberta" });
  t.andamento = el("i");
  t.gerando = el("div", { class: "gerando", hidden: true, role: "status" }, "Criando a sua arte. Leva até um minuto.", el("div", { class: "barra" }, t.andamento));
  t.giro = el("div", { class: "giro" });
  t.angulo = el("input", { type: "range", min: 0, max: 360, value: 0, "aria-label": "Girar a caneca", oninput: (e) => girar(a, e.target.value * Math.PI / 180) });
  t.erro = el("p", { class: "erro", role: "alert", hidden: true });
  t.gerar = el("button", { class: "forte largo", type: "submit" }, "Ver minha caneca");
  t.tentativas = el("p", { class: "tent" });
  t.versoes = el("div", { class: "versoes", role: "group", "aria-label": "Versões criadas" });
  t.aceite = el("input", { type: "checkbox" });
  t.linhaAceite = el("label", { class: "check", hidden: true }, t.aceite, "Posso usar esta foto e aceito que ela seja enviada à inteligência artificial que desenha a arte.");
  a.atualizarAceite = () => {
    t.linhaAceite.hidden = !Object.values(a.respostas).some((r) => r.foto);
    if (t.linhaAceite.hidden) t.aceite.checked = false;
  };
  t.confere = el("input", { type: "checkbox" });
  t.pronto = el("div", { class: "ok", hidden: true }, el("h3", {}, "Ficou do seu jeito?"), t.versoes,
    el("label", { class: "check" }, t.confere, "Conferi os nomes e aprovo esta arte para impressão."),
    el("button", { class: "escuro largo", type: "button", onclick: () => recado(t.confere.checked
      ? "Arte aprovada! O carrinho entra na próxima etapa da loja."
      : "Confira os nomes e marque a caixinha antes de continuar.") }, "Quero esta caneca"));
  $("#personalizar").replaceChildren(
    el("a", { class: "volta", href: "#modelos" }, "Voltar aos modelos"),
    el("div", { class: "prod" },
      el("div", { class: "palco", style: `background:${corDe(modelo)}` }, t.giro, t.angulo, el("div", { class: "arte" }, t.arte), t.gerando),
      el("div", {},
        el("h1", { tabindex: "-1", style: "font-size:clamp(30px,4vw,42px)" }, modelo.titulo),
        el("p", { class: "preco" }, PRECO, " ", el("small", {}, "caneca de cerâmica, 350 ml")),
        el("form", { class: "campos", novalidate: true, onsubmit: (e) => { e.preventDefault(); gerar(a); } },
          modelo.personalizar.map((c) => campoDoCliente(a, c)), t.linhaAceite, t.erro, t.gerar, t.tentativas),
        t.pronto)));
  ligarGiro(a);
}

function girar(a, angulo) {
  const volta = 2 * Math.PI;
  a.angulo = ((angulo % volta) + volta) % volta;
  a.tela.angulo.value = Math.round(a.angulo * 180 / Math.PI);
  a.cena?.angulo(a.angulo);
}

function ligarGiro(a) {
  const { giro } = a.tela;
  let x0 = null;
  let a0;
  giro.addEventListener("pointerdown", (e) => { x0 = e.clientX; a0 = a.angulo; giro.setPointerCapture(e.pointerId); });
  giro.addEventListener("pointermove", (e) => { if (x0 !== null) girar(a, a0 + (e.clientX - x0) * 2.4 / giro.clientWidth); });
  for (const fim of ["pointerup", "pointercancel"]) giro.addEventListener(fim, () => { x0 = null; });
}

/** Põe uma arte na caneca. Sem 3D no aparelho, a arte aberta fica no lugar. */
async function vestirCaneca(a, arte, url) {
  a.tela.arte.src = url;
  const pecas = { arte, ...medidasDe(a.modelo) };
  try {
    if (a.sem3d) throw a.sem3d;
    if (a.cena) await a.cena.vestir(pecas);
    else {
      const cena = await montarCaneca({ ...pecas, px: 900 });
      if (a !== aberto) { cena.fechar(); return; } // saiu da tela enquanto montava
      a.cena = cena;
      cena.canvas.setAttribute("role", "img");
      cena.canvas.setAttribute("aria-label", "Caneca que gira ao arrastar");
      a.tela.giro.prepend(cena.canvas);
    }
    girar(a, a.cena.anguloDe(pecas.lado === "unica" ? 0.25 : 0.5));
  } catch (erro) {
    if (a !== aberto) return;
    a.sem3d = erro;
    a.tela.angulo.hidden = true;
    $(".giro>img", a.tela.giro.parentNode)?.remove();
    a.tela.giro.prepend(el("img", { src: url, alt: "Arte da caneca" }));
  }
}

function renderTentativas(a) {
  const { gerar: botao, tentativas } = a.tela;
  const n = a.restantes;
  tentativas.textContent = n === null ? "" : n ? `${n} de ${TENTATIVAS} tentativas disponíveis hoje` : "Você usou as 3 tentativas de hoje. Amanhã tem mais.";
  botao.disabled = a.ocupado || n === 0;
  botao.textContent = a.versoes.length ? "Tentar de novo" : "Ver minha caneca";
}

function renderVersoes(a) {
  const { versoes, pronto, confere } = a.tela;
  pronto.hidden = !a.versoes.length;
  confere.checked = false; // cada versão precisa de uma conferência
  versoes.hidden = a.versoes.length < 2;
  versoes.replaceChildren(...a.versoes.map((v, i) => el("button", {
    type: "button", "aria-pressed": String(v === a.escolhida), onclick: () => escolher(a, v),
  }, el("img", { src: v.url, alt: "" }), `Versão ${i + 1}`)));
}

async function escolher(a, versao) {
  a.escolhida = versao;
  renderVersoes(a);
  await vestirCaneca(a, versao.blob, versao.url);
}

function mostrarErro(a, texto) {
  a.tela.erro.textContent = texto;
  a.tela.erro.hidden = !texto;
}

async function gerar(a) {
  if (a.ocupado) return;
  const { personalizar, medidas, arte: caminho, id } = a.modelo;
  const problema = erroNasRespostas(personalizar, a.respostas)
    || (!a.tela.linhaAceite.hidden && !a.tela.aceite.checked ? "Marque que podemos usar a foto." : "");
  mostrarErro(a, problema);
  if (problema) return;
  a.ocupado = true;
  renderTentativas(a);
  a.tela.gerando.hidden = false;
  a.tela.giro.scrollIntoView({ block: "center", behavior: "smooth" });
  const inicio = Date.now();
  const relogio = setInterval(() => { a.tela.andamento.style.width = `${95 * (1 - Math.exp((inicio - Date.now()) / 22000))}%`; }, 300);
  try {
    const { marcas, fotos: enviadas, original } = montarPersonalizacao(personalizar, a.respostas);
    const arte = await baixarArte(caminho);
    const blobs = [await marcarAreas(arte, marcas), ...enviadas, ...(original ? [await marcarAreas(arte, [])] : [])];
    const r = await pedir({
      acao: "personalizar", modelo: id, aparelho,
      respostas: Object.fromEntries(Object.entries(a.respostas).map(([k, v]) => [k, { texto: v.texto, foto: Boolean(v.foto) }])),
      imagens: await Promise.all(blobs.map(blobParaBase64)),
      tamanho: pixelsDaArte(medidas.largura, medidas.altura).tamanho,
    });
    if (a !== aberto) return;
    a.restantes = r.restantes;
    const blob = base64ParaBlob(r.imagem, r.tipo);
    const versao = { blob, url: URL.createObjectURL(blob) };
    a.versoes.push(versao);
    await escolher(a, versao);
    recado("Pronta! Arraste a caneca para girar.");
  } catch (erro) {
    if (a !== aberto) return;
    mostrarErro(a, erro.message);
    a.tela.erro.scrollIntoView({ block: "center", behavior: "smooth" });
    await lerTentativas(a);
  } finally {
    clearInterval(relogio);
    a.ocupado = false;
    a.tela.gerando.hidden = true;
    a.tela.andamento.style.width = "0";
    renderTentativas(a);
  }
}

async function lerTentativas(a) {
  try { a.restantes = (await pedir({ acao: "restantes", aparelho })).restantes; } catch { a.restantes = null; }
  renderTentativas(a);
}

async function abrirModelo(id) {
  if (aberto?.modelo.id === id) return;
  fecharModelo();
  $("#personalizar").replaceChildren(el("p", { class: "sec" }, "Abrindo o modelo…"));
  try { await carregarModelos(); } catch { location.hash = "modelos"; return; }
  if (location.hash !== `#modelo/${id}`) return;
  const modelo = modelos.find((m) => m.id === id);
  if (!modelo) { recado("Este modelo saiu da loja."); location.hash = "modelos"; return; }
  const a = (aberto = { modelo, respostas: {}, versoes: [], fotos: [], escolhida: null, restantes: null, cena: null, angulo: 0, ocupado: false });
  document.title = `${modelo.titulo} | Caneca Fácil`;
  telaDoModelo(a);
  renderTentativas(a);
  $("h1", $("#personalizar")).focus({ preventScroll: true });
  lerTentativas(a);
  try { await vestirCaneca(a, await baixarArte(modelo.arte), urlArquivo(modelo.arte)); }
  catch (erro) { if (a === aberto) mostrarErro(a, erro.message); }
}

// ---------- navegação ----------
const titulo = document.title;
function navegar() {
  const destino = location.hash.slice(1);
  const id = destino.startsWith("modelo/") && destino.slice(7);
  const mudou = $("#personalizar").hidden === Boolean(id);
  $("#inicio").hidden = Boolean(id);
  $("#personalizar").hidden = !id;
  if (id) { scrollTo(0, 0); abrirModelo(id); return; }
  fecharModelo();
  document.title = titulo;
  if (mudou || !destino) (document.getElementById(destino) || document.body).scrollIntoView();
}

$("#busca").addEventListener("input", (e) => { busca = e.target.value; renderVitrine(); });
addEventListener("hashchange", navegar);
// evita perder uma arte criada ao fechar a página sem querer
addEventListener("beforeunload", (e) => { if (aberto?.versoes.length || aberto?.ocupado) e.preventDefault(); });
navegar();
carregarModelos().catch(() => {});
