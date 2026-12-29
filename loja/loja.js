// Loja pública: vitrine dos modelos e personalização com a arte girando na caneca.
// As bibliotecas em lib/ e vendor/ são as mesmas do admin (ferramentas/montar-loja.mjs junta tudo).

import { telaConta } from "./conta.js";
import { categoriasDe } from "./lib/categorias.js";
import { filtrarItens } from "./lib/acervo.js";
import { PX_VITRINE, aquecer3d, fotosDaCena, montarCaneca } from "./lib/giro.js";
import { base64ParaBlob, blobParaBase64, marcarAreas, prepararInspiracao, travarResto } from "./lib/imagem.js";
import { ladoDaArte, pixelsDaArte } from "./lib/medidas.js";
import { TIPOS, QUEM, pedeQuem, aceitaFoto, podeTirar, erroNasRespostas, montarPersonalizacao } from "./lib/modelo.js";
import { urlArquivo } from "./lib/nuvem.js";
import { $, aparelho, el, lembrar, pedir, recado } from "./base.js";
import { telaFinalizar, telaPedido } from "./compra.js";
import { ampliar } from "./ampliar.js";
import { filtrarVitrine, filtrosComCaneca, marcar } from "./lib/vitrine.js";
import { relacionadas } from "./lib/relacionadas.js";
import { SUA_MARCA, abrirCarrinho, ajustarQtd, artesDoModelo, darPrecos, emReais, guardaNoAparelho, guardar, itensDoCarrinho, resumir } from "./carrinho.js";
import { avaliacoesDa, estrelas, notaDa, renderAvaliacoesDoInicio, renderRodape, telaEmpresas, telaMais, telaPagina } from "./ajuda.js";
import { paginaDaCaneca } from "./endereco.js";
import { contarVisita, medir, prepararMedicao } from "./medir.js";
import { MAX_MENSAGEM, codigoDeCupom, descreverCupom, frasesDasOfertas, proximaOferta } from "./ofertas.js";
import { PAGINAS } from "./paginas.js";
import { conta, cupomAtual, guardarCupom, guardarPresente, loja, presenteAtual, receberDados } from "./sacola.js";

const CORES = ["#ffd25e", "#f7b6c8", "#a9cdfb", "#b9e3a4", "#f5a27a", "#9fd8d2", "#eadcc9"];
const TENTATIVAS = 3;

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

const medidasDe = (m) => ({ largura: m.medidas.largura, altura: m.medidas.altura, lado: ladoDaArte(m.medidas) });
const temMouse = matchMedia("(hover:hover)").matches;
const paraBlob = (canvas) => new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error("sem imagem"))), "image/webp", 0.88));

// ---------- vitrine ----------
let modelos = [];
let filtros = []; // os que a equipe montou no admin
let vendidas = [];
let marcados = [];
let precosDeHoje = false; // a lista nova já chegou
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
  else canecaDaVitrine = await montarCaneca({ ...pecas, px: PX_VITRINE });
  const urls = (await fotosDaCena(canecaDaVitrine, pecas.lado)).map((b) => URL.createObjectURL(b));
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

/** Fotos prontas, que o admin fez ao pôr a caneca no site. A do outro lado só aparece com o mouse em cima. */
function fotosProntas(quadro, m) {
  const falhou = () => { m.fotos = []; quadro.replaceChildren(); olheiro.observe(quadro); }; // volta a fotografar aqui
  quadro.replaceChildren(...m.fotos.slice(0, temMouse ? 2 : 1).map((caminho, i) => el("img", {
    // `loading` antes de `src`, senão o navegador já começa a baixar
    loading: modelos.indexOf(m) < 4 && !i ? "eager" : "lazy", fetchpriority: i ? "low" : null,
    src: urlArquivo(caminho), alt: i ? "" : `Caneca ${m.titulo}`, width: PX_VITRINE, height: PX_VITRINE, onerror: i ? () => {} : falhou,
  })));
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
  return !nomes.length ? "Arte pronta" : "Troque: " + nomes.join(", ");
}

function cartao(m) {
  const quadro = el("span", { class: "f", style: `background:${corDe(m)}`, "data-id": m.id });
  if (m.fotos?.length) fotosProntas(quadro, m); else olheiro.observe(quadro);
  // o dedo ou o mouse em cima já adianta o que a página da caneca usa
  const adiantar = () => { aquecer3d(); baixarArte(m.arte).catch(() => {}); };
  return el("a", { class: "card", href: `#modelo/${m.id}`, onpointerdown: adiantar, onfocus: adiantar, onpointerenter: (e) => { if (e.pointerType === "mouse") adiantar(); } }, quadro,
    el("h3", {}, m.titulo), el("span", { class: "t" }, oQueTroca(m)), notaDa(m.id) && estrelas(notaDa(m.id).media), el("strong", {}, emReais(m.preco)));
}

const POR_VEZ = 24;
let achados = [];
let visiveis = POR_VEZ;
let filtroVisto = "|";

function limparFiltros() {
  marcados = [];
  categoria = busca = $("#busca").value = "";
  renderVitrine();
}

function renderFiltros() {
  const visiveis = filtrosComCaneca(modelos, filtros, vendidas);
  marcados = marcados.map((f) => visiveis.find((v) => v.id === f.id)).filter(Boolean); // a equipe pode ter mudado o filtro
  const caixa = $("#filtros");
  const emFoco = [...caixa.children].indexOf(document.activeElement); // quem usa o teclado não perde o lugar
  const chip = (nome, ligado, aoTocar) => el("button", { type: "button", "aria-pressed": String(ligado), onclick: () => { aoTocar(); renderVitrine(); } }, nome);
  caixa.replaceChildren(...(visiveis.length ? [chip("Todas", !marcados.length, () => { marcados = []; }),
    ...visiveis.map((f) => chip(f.nome, marcados.includes(f), () => { marcados = marcar(marcados, f); }))] : []));
  if (emFoco >= 0) caixa.children[emFoco]?.focus({ preventScroll: true });
}

/** No computador as categorias ficam na lateral, à vista. */
function renderCategorias(categorias) {
  const caixa = $("#categorias");
  const emFoco = [...caixa.children].indexOf(document.activeElement);
  caixa.replaceChildren(...(categorias.length ? ["", ...categorias] : []).map((c) => el("button", { type: "button", "aria-current": c === categoria ? "true" : null, onclick: () => escolherCategoria(c) },
    el("span", {}, c || "Todas as canecas"), el("small", {}, String(c ? modelos.filter((m) => categoriasDe(m).includes(c)).length : modelos.length)))));
  if (emFoco >= 0) caixa.children[emFoco]?.focus({ preventScroll: true });
}

function escolherCategoria(c) {
  categoria = c;
  renderVitrine();
  const mostrar = () => $("#modelos").scrollIntoView();
  if (!$("#inicio").hidden) return mostrar();
  addEventListener("hashchange", () => requestAnimationFrame(mostrar), { once: true }); // primeiro a troca de tela
  location.hash = "modelos";
}

function renderVitrine() {
  const categorias = [...new Set(modelos.flatMap(categoriasDe))].sort((a, b) => a.localeCompare(b));
  if (!categorias.includes(categoria)) categoria = "";
  $("#categoria").hidden = categorias.length < 2;
  $("#categoria").replaceChildren(...["", ...categorias].map((c) => el("option", { value: c, selected: c === categoria }, c || "Todas as categorias")));
  renderCategorias(categorias);
  renderFiltros();
  olheiro.disconnect();
  achados = filtrarItens(filtrarVitrine(modelos, marcados, vendidas), { busca, categoria });
  const filtro = `${categoria}|${busca}|${marcados.map((f) => f.id)}`;
  const mudouFiltro = filtro !== filtroVisto;
  if (mudouFiltro) { filtroVisto = filtro; visiveis = POR_VEZ; }
  $("#grade").replaceChildren(...(achados.length ? achados.slice(0, visiveis).map(cartao)
    : [modelos.length ? el("div", { class: "vazio" }, el("p", {}, "Nenhuma caneca com essa combinação."),
      el("button", { type: "button", onclick: limparFiltros }, "Ver todas as canecas")) : el("p", { class: "vazio" }, "Os modelos estão chegando. Volte em breve.")]));
  $("#titulo-vitrine").textContent = categoria || "Escolha seu modelo";
  $("#quantos").textContent = modelos.length ? `${achados.length} ${achados.length === 1 ? "caneca" : "canecas"}` : "";
  if (mudouFiltro && !$("#inicio").hidden && $("#modelos").getBoundingClientRect().top < 0) $("#modelos").scrollIntoView(); // a lista nova começa do começo
  vigiarFim();
}

/** Perto do fim da lista, entram mais canecas sem ninguém clicar. Quem pulou direto para as dúvidas não é empurrado, até voltar à lista. */
let pulou = false;
function vigiarFim() {
  const falta = () => $("#fim-da-grade").getBoundingClientRect().top;
  if (visiveis >= achados.length || $("#inicio").hidden || (pulou && falta() < 0)) return;
  pulou = false;
  while (visiveis < achados.length && falta() < innerHeight + 900) {
    $("#grade").append(...achados.slice(visiveis, visiveis + POR_VEZ).map(cartao));
    visiveis += POR_VEZ;
  }
}
let vigiando;
addEventListener("scroll", () => { vigiando ||= requestAnimationFrame(() => { vigiando = 0; vigiarFim(); }); }, { passive: true });

let lojaVista = "";
let padrao;
function receberLoja(r, original) {
  ({ modelos, filtros = [], vendidas = [], padrao } = r);
  receberDados(r);
  lojaVista = original;
  renderRodape();
  renderAvaliacoesDoInicio();
  renderOferta();
}
/** A tarja do topo: o cupom ligado, ou as ofertas da loja. */
function renderOferta() {
  const cupom = cupomAtual();
  const frases = cupom ? [`Cupom ${cupom.codigo} ligado: ${descreverCupom(cupom)}`] : frasesDasOfertas(loja.vendas);
  $("#oferta").textContent = frases.join(". ");
  $("#oferta").hidden = !frases.length;
}
addEventListener("cupom", renderOferta);
/** Quem chega por um link com ?cupom=CODIGO já entra com o desconto ligado. */
async function cupomDoEndereco() {
  const u = new URL(location.href), codigo = codigoDeCupom(u.searchParams.get("cupom") ?? "");
  if (!codigo) return;
  u.searchParams.delete("cupom");
  history.replaceState(history.state, "", u);
  try {
    guardarCupom((await pedir({ acao: "cupom", codigo })).cupom);
    cupomConferido = true;
    if ($("#resumo")) renderResumo();
    recado(`Cupom ${codigo} ligado. O desconto entra sozinho no carrinho.`);
  } catch (e) { if (!cupomAtual()) recado(e.message); }
}
const precificar = () => darPrecos((id) => modelos.find((m) => m.id === id)?.preco ?? padrao);

function carregarModelos() {
  carregando ??= pedir({ acao: "modelos" }).then((r) => {
    const novos = JSON.stringify(r);
    precosDeHoje = true;
    if (novos !== lojaVista) { receberLoja(r, novos); lembrar("caneca-loja", novos); lembrar("caneca-modelos", ""); }
    precificar();
    renderVitrine();
    prepararMedicao();
  });
  return carregando.catch((e) => {
    carregando = null;
    $("#grade").replaceChildren(el("div", { class: "vazio" }, el("p", {}, e.message),
      el("button", { type: "button", onclick: carregarModelos }, "Tentar de novo")));
    throw e;
  });
}

/** Quem já veio vê na hora os modelos da última visita, enquanto chega a lista nova. */
function mostrarUltimaVisita() {
  try {
    const guardada = lembrar("caneca-loja");
    if (!guardada) return;
    receberLoja(JSON.parse(guardada), guardada);
    renderVitrine();
  } catch { modelos = []; }
}

// ---------- personalização ----------
let aberto = null; // { giro: { inicio, curso }, modelo, respostas, versoes: [{ registro, url }], escolhida, restantes, cena, angulo, tela }

function fecharModelo() {
  if (!aberto) return;
  aberto.lupa?.close();
  aberto.cena?.fechar();
  for (const v of aberto.versoes) URL.revokeObjectURL(v.url);
  for (const u of aberto.fotos) URL.revokeObjectURL(u);
  aberto = null;
  $("#personalizar").replaceChildren();
}

function campoDoCliente(a, c) {
  const { maximo } = TIPOS[c.tipo];
  const comFoto = aceitaFoto(c);
  const r = (a.respostas[c.id] = { texto: "", foto: null });
  const id = `campo-${c.id}`;
  const curto = c.tipo === "nome" || c.tipo === "data" || c.tipo === "frase";
  const entrada = el(curto ? "input" : "textarea", {
    id, maxlength: maximo, rows: curto ? null : 2, "aria-describedby": `${id}-dica`,
    placeholder: comFoto ? (c.resposta === "foto" ? "Quer contar algum detalhe? (opcional)" : "Ou descreva aqui") : c.atual ? `No modelo: ${c.atual}` : null,
    oninput: (e) => { r.texto = e.target.value; },
  });
  const semNome = podeTirar(c) && el("label", { class: "check" }, el("input", { type: "checkbox", onchange: (e) => {
    r.tirar = entrada.disabled = e.target.checked; // o que já estava escrito volta se a pessoa desmarcar
    if (r.tirar) mostrarErro(a, "");
  } }), "Quero a caneca sem nome");
  const quem = pedeQuem(c) && el("div", { class: "quem-vai", role: "radiogroup", "aria-label": `${c.rotulo}: quem vai no desenho?` },
    el("span", {}, "Quem vai no desenho?"), Object.entries(QUEM).map(([valor, nome]) => el("label", {},
      el("input", { type: "radio", name: `quem-${c.id}`, value: valor, onchange: () => { r.quem = valor; mostrarErro(a, ""); } }), nome)));
  return el("div", { class: "campo" },
    el("label", { for: id }, c.rotulo + (c.obrigatorio ? "" : " (opcional)")),
    el("small", { id: `${id}-dica` }, c.instrucao),
    quem, comFoto && campoFoto(a, r, c.rotulo), entrada, semNome);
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
    if (foto) mostrarErro(a, "");
    a.atualizarAceite();
  }
  return el("div", { class: "foto" }, previa, el("label", { class: "bt" }, "Escolher foto", entrada), nome, tirar);
}

/** Menos, quantidade e mais. */
function seletor(qtd, aoMudar, nome) {
  const saida = el("output", {}, String(qtd));
  const mudar = (passo) => {
    const nova = ajustarQtd(qtd + passo);
    if (nova === qtd) return;
    qtd = nova;
    saida.textContent = qtd;
    aoMudar(qtd);
  };
  return el("div", { class: "qtd", role: "group", "aria-label": `Quantidade: ${nome}` },
    el("button", { type: "button", "aria-label": "Menos", onclick: () => mudar(-1) }, "−"), saida,
    el("button", { type: "button", "aria-label": "Mais", onclick: () => mudar(1) }, "+"));
}

async function colocarNoCarrinho(a) {
  if (a.ocupado || !a.escolhida) return;
  if (!a.tela.confere.checked) { recado("Confira a arte e marque a caixinha antes de continuar."); return; }
  const { registro } = a.escolhida;
  if (a.cena && !registro.foto) {
    girarSozinha(a, false);
    girar(a, a.giro.inicio);
    registro.foto = await paraBlob(a.cena.canvas).catch(() => null);
  }
  registro.qtd = ajustarQtd(registro.qtd + a.qtd);
  await guardar(registro);
  medir("carrinho", [{ modelo: registro.modelo, titulo: registro.titulo, qtd: a.qtd, preco: a.modelo.preco }]);
  location.hash = "carrinho";
}

async function compartilhar(m) {
  const url = new URL(paginaDaCaneca(m), location.origin).href;
  try {
    if (navigator.share && !temMouse) await navigator.share({ title: m.titulo, url });
    else { await navigator.clipboard.writeText(url); recado("Link copiado."); }
  } catch (e) { if (e.name !== "AbortError") recado(url); }
}

/** Kits de que esta caneca faz parte e que ainda estão inteiros na loja. */
function kitsDa(m) {
  return loja.vendas.kits.filter((k) => k.canecas.includes(m.id)).map((k) => ({ ...k, outras: k.canecas.filter((id) => id !== m.id).map((id) => modelos.find((x) => x.id === id)) })).filter((k) => k.outras.every(Boolean));
}

function telaDoModelo(a) {
  const { modelo } = a;
  const t = (a.tela = {});
  const parecidas = relacionadas(modelos, modelo);
  const troca = modelo.personalizar.length > 0; // sem campos, a caneca é vendida como está
  t.arte = el("img", { alt: "Arte aberta" });
  t.andamento = el("i");
  t.gerando = el("div", { class: "gerando", hidden: true, role: "status" }, "Criando a sua arte. Leva até um minuto.", el("div", { class: "barra" }, t.andamento));
  t.giro = el("div", { class: "giro" });
  t.barras = [barraDeGiro(a)];
  t.sozinhas = [];
  t.sozinha = botaoGirarSozinha(a);
  t.sozinha.hidden = true; // até o 3D chegar
  t.lupa = el("button", { type: "button", class: "ver-perto", onclick: () => verDePerto(a, "caneca") }, "Ver de perto");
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
  t.pronto = el("div", { class: "ok", hidden: true }, troca && el("h3", {}, "Ficou do seu jeito?"), t.versoes,
    el("label", { class: "check" }, t.confere, troca ? "Conferi os textos e aprovo esta arte para impressão." : "Vi a arte e quero a caneca assim."),
    el("div", { class: "lin" }, seletor(1, (n) => { a.qtd = n; }, modelo.titulo),
      el("button", { class: "escuro largo", type: "button", onclick: () => colocarNoCarrinho(a) }, "Colocar no carrinho")));
  $("#personalizar").replaceChildren(
    el("a", { class: "volta", href: "#modelos" }, "Voltar aos modelos"),
    el("div", { class: "prod" },
      el("div", { class: "palco", style: `background:${corDe(modelo)}` }, t.giro, el("div", { class: "ver" }, t.sozinha, t.lupa), t.barras[0], el("button", { type: "button", class: "arte", "aria-label": "Ver a arte aberta de perto", onclick: () => verDePerto(a, "arte") }, t.arte), t.gerando),
      el("div", {},
        el("h1", { tabindex: "-1", style: "font-size:clamp(30px,4vw,42px)" }, modelo.titulo),
        el("p", { class: "preco" }, emReais(modelo.preco), " ", el("small", {}, "caneca de cerâmica, 350 ml")),
        frasesDasOfertas(loja.vendas).length > 0 && el("p", { class: "ofertas" }, frasesDasOfertas(loja.vendas).join(". ")),
        el("button", { type: "button", class: "simples partilha", onclick: () => compartilhar(modelo) }, "Compartilhar esta caneca"),
        troca && el("form", { class: "campos", novalidate: true, onsubmit: (e) => { e.preventDefault(); gerar(a); } },
          modelo.personalizar.map((c) => campoDoCliente(a, c)), t.linhaAceite, t.erro, t.gerar, t.tentativas),
        t.pronto)),
    el("div", { class: "barra-compra" }, el("p", {}, el("small", {}, "Cada caneca"), el("strong", {}, emReais(modelo.preco))),
      t.comprar = el("button", { type: "button", class: "forte", onclick: () => {
        if (!t.pronto.hidden) { colocarNoCarrinho(a); if (!t.confere.checked) t.confere.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
        const campos = $(".campos", $("#personalizar"));
        campos?.scrollIntoView({ block: "start", behavior: "smooth" });
        campos?.querySelector("input, textarea, select")?.focus({ preventScroll: true });
      } }, troca ? "Personalizar" : "Colocar no carrinho")),
    ...kitsDa(modelo).map((k) => el("section", { class: "parecidas" }, el("h2", {}, k.nome), el("p", {}, `Leve junto com ${k.outras.length === 1 ? "esta caneca" : "estas canecas"} e ganhe ${k.desconto}% de desconto no kit.`), el("div", { class: "grade" }, k.outras.map(cartao)))),
    avaliacoesDa(modelo.id),
    parecidas.length ? el("section", { class: "parecidas", "aria-labelledby": "parecidas" },
      el("h2", { id: "parecidas" }, "Você também pode gostar"), el("div", { class: "grade" }, parecidas.map(cartao))) : "");
  ligarGiro(a);
}

function girar(a, angulo) {
  const volta = 2 * Math.PI;
  a.angulo = ((angulo % volta) + volta) % volta;
  a.cena?.angulo(a.angulo);
  const andou = (((a.giro.inicio - a.angulo) % volta) + volta) % volta;
  // atrás da caneca, fora do trecho da barra, ela para na ponta mais perto
  const parte = andou <= a.giro.curso ? andou / a.giro.curso : andou - a.giro.curso < volta - andou ? 1 : 0;
  for (const b of a.tela.barras) b.value = Math.round(parte * 1000);
}

const SEGUNDOS_POR_VOLTA = 6;

/** Liga ou desliga o giro sozinho. Qualquer giro feito à mão desliga. */
function girarSozinha(a, ligar) {
  if (a.sozinha === ligar) return;
  a.sozinha = ligar;
  for (const b of a.tela.sozinhas) rotularGiro(a, b);
  if (!ligar) return;
  let antes = performance.now();
  const passo = (agora) => {
    if (a !== aberto || !a.sozinha || !a.cena) return;
    const andou = Math.min(agora - antes, 250); // ao voltar de outra aba, segue de onde parou
    antes = agora;
    // fora da tela não gasta bateria
    const { top, bottom } = a.cena.canvas.getBoundingClientRect();
    if (bottom > 0 && top < innerHeight && a.cena.canvas.isConnected) girar(a, a.angulo - (andou / 1000 / SEGUNDOS_POR_VOLTA) * 2 * Math.PI);
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

function rotularGiro(a, botao) {
  botao.textContent = a.sozinha ? "Parar" : "Girar sozinha";
}

function botaoGirarSozinha(a) {
  const botao = el("button", { type: "button", class: "ver-perto", onclick: () => girarSozinha(a, !a.sozinha) });
  rotularGiro(a, botao);
  a.tela.sozinhas.push(botao);
  return botao;
}

/** Barra que vai do lado esquerdo da arte (começo) até o lado direito (fim). */
function barraDeGiro(a) {
  return el("input", { type: "range", min: 0, max: 1000, value: 0, "aria-label": "Girar a caneca",
    oninput: (e) => { girarSozinha(a, false); girar(a, a.giro.inicio - (e.target.value / 1000) * a.giro.curso); } });
}

function verDePerto(a, aba) {
  if (a.ocupado) return;
  const barra = barraDeGiro(a);
  a.tela.barras.push(barra);
  a.lupa = ampliar({
    el, cena: a.cena, url: a.tela.arte.src, barra: el("div", { class: "giro-pe" }, botaoGirarSozinha(a), barra), aba,
    girar: (delta) => { girarSozinha(a, false); girar(a, a.angulo + delta); },
    aoFechar: () => {
      a.lupa = null;
      a.tela.barras.pop();
      a.tela.sozinhas.pop();
      if (!a.cena) return;
      a.tela.giro.prepend(a.cena.canvas);
      a.cena.enquadrar({ largura: 450, altura: 450 });
    },
  });
  girar(a, a.angulo);
}

function ligarGiro(a) {
  const { giro } = a.tela;
  let x0 = null;
  let a0;
  giro.addEventListener("pointerdown", (e) => { girarSozinha(a, false); x0 = e.clientX; a0 = a.angulo; giro.setPointerCapture(e.pointerId); });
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
      $(".espera", a.tela.giro)?.remove();
      a.tela.giro.prepend(cena.canvas);
      a.tela.sozinha.hidden = false;
    }
    // arte inteira: do lado esquerdo ao direito; de um lado só: uma volta completa
    const inicio = a.cena.anguloDe(pecas.lado === "unica" ? 0.25 : 0.5);
    a.giro = { inicio, curso: pecas.lado === "unica" ? inicio - a.cena.anguloDe(0.75) : 2 * Math.PI };
    girar(a, inicio);
  } catch (erro) {
    if (a !== aberto) return;
    a.sem3d = erro;
    a.tela.barras[0].hidden = true;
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
  if (a.versoes.length) a.tela.comprar.textContent = "Colocar no carrinho";
  confere.checked = false; // cada versão precisa de uma conferência
  versoes.hidden = a.versoes.length < 2;
  versoes.replaceChildren(...a.versoes.map((v, i) => el("button", {
    type: "button", "aria-pressed": String(v === a.escolhida), onclick: () => escolher(a, v),
  }, el("img", { src: v.url, alt: "" }), `Versão ${i + 1}`)));
}

async function escolher(a, versao) {
  a.escolhida = versao;
  renderVersoes(a);
  await vestirCaneca(a, versao.registro.arte, versao.url);
}

function mostrarErro(a, texto) {
  a.tela.erro.textContent = texto;
  a.tela.erro.hidden = !texto;
}

async function gerar(a) {
  if (a.ocupado) return;
  const { personalizar, medidas, arte: caminho, id, titulo } = a.modelo;
  const problema = erroNasRespostas(personalizar, a.respostas)
    || (!a.tela.linhaAceite.hidden && !a.tela.aceite.checked ? "Marque que podemos usar a foto." : "");
  mostrarErro(a, problema);
  if (problema) return;
  a.ocupado = true;
  renderTentativas(a);
  a.tela.gerando.hidden = false;
  a.tela.giro.scrollIntoView({ block: "center", behavior: "smooth" });
  const inicio = Date.now();
  const resumo = personalizar.map((c) => [c.rotulo, a.respostas[c.id].tirar ? "sem nome" : [a.respostas[c.id].texto.trim() || (a.respostas[c.id].foto ? "foto enviada" : ""), QUEM[a.respostas[c.id].quem]?.toLowerCase()].filter(Boolean).join(", ")])
    .filter(([, valor]) => valor).map(([rotulo, valor]) => `${rotulo}: ${valor}`);
  const relogio = setInterval(() => { a.tela.andamento.style.width = `${95 * (1 - Math.exp((inicio - Date.now()) / 22000))}%`; }, 300);
  try {
    const { marcas, fotos: enviadas, original, travar } = montarPersonalizacao(personalizar, a.respostas);
    const arte = await baixarArte(caminho);
    const blobs = [await marcarAreas(arte, marcas), ...enviadas, ...(original ? [await marcarAreas(arte, [])] : [])];
    const r = await pedir({
      acao: "personalizar", modelo: id, aparelho,
      respostas: Object.fromEntries(Object.entries(a.respostas).map(([k, v]) => [k, { texto: v.tirar ? "" : v.texto, foto: Boolean(v.foto), tirar: Boolean(v.tirar), quem: v.quem }])),
      imagens: await Promise.all(blobs.map(blobParaBase64)),
      tamanho: pixelsDaArte(medidas.largura, medidas.altura).tamanho,
    });
    a.restantes = r.restantes;
    const daIA = base64ParaBlob(r.imagem, r.tipo);
    // se o aparelho não der conta de travar, vale a arte como a IA mandou
    const pronta = travar ? await travarResto(arte, daIA, travar).catch((erro) => { console.error(erro); return daIA; }) : daIA;
    const registro = {
      id: crypto.randomUUID(), modelo: id, titulo, resumo, medidas, criada: Date.now(), qtd: 0, preco: a.modelo.preco,
      arte: pronta, foto: null,
    };
    await guardar(registro);
    if (a !== aberto) return;
    const versao = { registro, url: URL.createObjectURL(registro.arte) };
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
  if (id === SUA_MARCA.modelo) { location.replace("#empresas/montar"); return; }
  if (aberto?.modelo.id === id) return;
  fecharModelo();
  $("#personalizar").replaceChildren(el("p", { class: "sec" }, "Abrindo o modelo…"));
  try { await carregarModelos(); } catch { location.hash = "modelos"; return; }
  if (location.hash !== `#modelo/${id}`) return;
  const modelo = modelos.find((m) => m.id === id) ?? (id.length === 8 && modelos.find((m) => m.id.startsWith(id))); // o endereço da página da caneca só traz o começo do código
  if (modelo && modelo.id !== id) { location.replace(`#modelo/${modelo.id}`); return; }
  if (!modelo) { location.replace("#modelos"); setTimeout(recado, 100, "Este modelo saiu da loja."); return; }
  const a = (aberto = { modelo, respostas: {}, versoes: [], fotos: [], escolhida: null, restantes: null, cena: null, angulo: 0, giro: { inicio: 0, curso: Math.PI }, qtd: 1, ocupado: false, sozinha: false });
  document.title = `${modelo.titulo} | Caneca Fácil`;
  telaDoModelo(a);
  renderTentativas(a);
  contarVisita(id);
  medir("ver", [{ modelo: id, titulo: modelo.titulo, qtd: 1, preco: modelo.preco }]);
  $("h1", $("#personalizar")).focus({ preventScroll: true });
  if (modelo.fotos?.length) a.tela.giro.prepend(el("img", { class: "espera", src: urlArquivo(modelo.fotos[0]), alt: `Caneca ${modelo.titulo}` })); // até o 3D chegar
  if (!modelo.personalizar.length) { await abrirPronta(a); return; }
  lerTentativas(a);
  // artes já criadas neste aparelho voltam, mesmo que a página tenha sido fechada
  a.versoes = artesDoModelo(id).map((registro) => ({ registro, url: URL.createObjectURL(registro.arte) }));
  try {
    if (a.versoes.length) { renderTentativas(a); await escolher(a, a.versoes.at(-1)); }
    else await vestirCaneca(a, await baixarArte(modelo.arte), urlArquivo(modelo.arte));
  }
  catch (erro) { if (a === aberto) mostrarErro(a, erro.message); }
}

/** Empresas e profissionais montam a caneca com a marca deles. O programa só é baixado aqui. */
/** A página de empresas começa pelos modelos do robô; #empresas/montar abre a tela de montar. */
async function abrirGaleria() {
  fecharModelo();
  document.title = "Canecas para empresas e profissionais | Caneca Fácil";
  $("#personalizar").replaceChildren(el("p", { class: "sec" }, "Abrindo…"));
  const vale = () => location.hash === "#empresas";
  let telaGaleria;
  try { [{ telaGaleria }] = await Promise.all([import("./galeria-empresas.js"), carregarModelos()]); }
  catch { if (vale()) { recado("Não consegui abrir. Confira a internet e tente de novo."); location.hash = "modelos"; } return; }
  if (!vale()) return;
  telaGaleria({ vale, preco: padrao });
  $("h1", $("#personalizar")).focus({ preventScroll: true });
}

async function abrirMarca() {
  if (aberto?.modelo.id === SUA_MARCA.modelo) return;
  fecharModelo();
  document.title = "Canecas para empresas e profissionais | Caneca Fácil";
  $("#personalizar").replaceChildren(el("p", { class: "sec" }, "Abrindo…"));
  let telaMarca;
  try { [{ telaMarca }] = await Promise.all([import("./marca.js"), carregarModelos()]); }
  catch { if (location.hash === "#empresas/montar") { recado("Não consegui abrir. Confira a internet e tente de novo."); location.hash = "modelos"; } return; }
  if (location.hash !== "#empresas/montar") return;
  const modelo = { id: SUA_MARCA.modelo, titulo: SUA_MARCA.titulo, preco: padrao, medidas: { largura: 230, altura: 95 } };
  const a = (aberto = { modelo, versoes: [], fotos: [], escolhida: null, cena: null, angulo: 0, giro: { inicio: 0, curso: Math.PI }, qtd: 1, ocupado: false, sozinha: false });
  telaMarca(a, { vale: (x) => x === aberto, vestirCaneca, girar, girarSozinha, barraDeGiro, botaoGirarSozinha, verDePerto, ligarGiro, colocarNoCarrinho });
  contarVisita(modelo.id);
  medir("ver", [{ modelo: modelo.id, titulo: modelo.titulo, qtd: 1, preco: modelo.preco }]);
  $("h1", $("#personalizar")).focus({ preventScroll: true });
}

/** Caneca vendida como está: a arte do modelo já vai para o carrinho. */
async function abrirPronta(a) {
  const { modelo } = a;
  try {
    const arte = await baixarArte(modelo.arte);
    await vestirCaneca(a, arte, urlArquivo(modelo.arte));
    if (a !== aberto) return;
    a.escolhida = { registro: artesDoModelo(modelo.id).find((r) => !r.resumo.length)
      ?? { id: crypto.randomUUID(), modelo: modelo.id, titulo: modelo.titulo, resumo: [], medidas: modelo.medidas, criada: Date.now(), qtd: 0, preco: modelo.preco, arte, foto: null } };
    a.tela.versoes.hidden = true;
    a.tela.pronto.hidden = false;
  } catch (erro) { if (a === aberto) recado(erro.message); }
}

// ---------- carrinho ----------
let fotosDoCarrinho = [];

function renderSacola() {
  const { quantas } = resumir(itensDoCarrinho());
  $("#quantas").textContent = $("#quantas-lado").textContent = quantas;
  $("#quantas-aba").textContent = quantas;
  $("#quantas-aba").hidden = !quantas;
  $("#sacola").setAttribute("aria-label", quantas === 1 ? "Carrinho, 1 caneca" : `Carrinho, ${quantas} canecas`);
}

function linhaDoCarrinho(item) {
  const url = URL.createObjectURL(item.foto || item.arte);
  fotosDoCarrinho.push(url);
  const valor = el("strong", {}, emReais(resumir([item]).total));
  return el("li", { class: "item" },
    el("img", { src: url, alt: "", class: item.foto ? null : "plana" }),
    el("div", {}, el("h3", {}, item.titulo), item.resumo.map((r) => el("p", {}, r)),
      el("div", { class: "lin" },
        item.nomes ? el("p", { class: "por-nome" }, `${item.qtd === 1 ? "1 caneca" : `${item.qtd} canecas`}, uma para cada nome`) : seletor(item.qtd, (n) => { item.qtd = n; guardar(item); valor.textContent = emReais(resumir([item]).total); renderResumo(); }, item.titulo),
        el("button", { type: "button", class: "simples", "aria-label": `Tirar do carrinho: ${item.titulo}`, onclick: () => { item.qtd = 0; guardar(item); renderCarrinho(); } }, "Tirar"))),
    valor);
}

function renderResumo() {
  const c = conta();
  const { quantas } = c;
  renderSacola();
  const proxima = proximaOferta(quantas, loja.vendas);
  $("#resumo").replaceChildren(...[ // sem o filtro, o navegador escreve "false" e "null" na tela
    el("h2", {}, "Resumo"),
    proxima && el("p", { class: "dica" }, proxima),
    el("div", { class: "l" }, el("span", {}, quantas === 1 ? "1 caneca" : `${quantas} canecas`), el("span", {}, emReais(c.subtotal))),
    c.desconto > 0 && el("div", { class: "l desconto" }, el("span", {}, c.motivo), el("span", {}, `− ${emReais(c.desconto)}`)),
    presenteAtual() && el("div", { class: "l" }, el("span", {}, "Embalagem de presente"), el("span", {}, c.embalagem ? emReais(c.embalagem) : "Grátis")),
    el("div", { class: "l" }, el("span", {}, "Frete"), el("span", {}, "calculado pelo CEP")),
    el("div", { class: "l tot" }, el("span", {}, "Total sem o frete"), el("span", {}, emReais(c.total))),
    caixaDoCupom(c), loja.vendas.presente !== null && caixaDoPresente(),
    el("div", { class: "barra-fim" }, el("p", {}, el("small", {}, "Total sem o frete"), el("strong", {}, emReais(c.total))), el("a", { class: "bt forte largo", href: "#finalizar" }, "Finalizar compra")),
    el("a", { class: "bt largo", href: "#modelos" }, "Adicionar outra caneca")].filter(Boolean));
}

function caixaDoCupom(c) {
  const cupom = cupomAtual();
  if (cupom) {
    return el("div", { class: "cupom" }, el("p", {}, el("strong", {}, cupom.codigo), `: ${descreverCupom(cupom)}`), c.avisoDoCupom && el("p", { class: "tent" }, c.avisoDoCupom),
      el("button", { type: "button", class: "simples", onclick: () => { guardarCupom(null); renderResumo(); } }, "Tirar cupom"));
  }
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const entrada = el("input", { name: "cupom", maxlength: 24, autocomplete: "off", autocapitalize: "characters", "aria-label": "Código do cupom" });
  const botao = el("button", { type: "submit" }, "Aplicar");
  return el("details", { class: "cupom" }, el("summary", {}, "Tenho um cupom"), el("form", { class: "lin", onsubmit: async (e) => {
    e.preventDefault();
    if (!codigoDeCupom(entrada.value)) { entrada.focus(); return; }
    botao.disabled = true;
    erro.hidden = true;
    try { guardarCupom((await pedir({ acao: "cupom", codigo: entrada.value })).cupom); renderResumo(); recado("Cupom aplicado."); }
    catch (falha) { erro.hidden = false; erro.textContent = falha.message; botao.disabled = false; }
  } }, entrada, botao), erro);
}

function caixaDoPresente() {
  const atual = presenteAtual();
  const mensagem = el("textarea", { rows: 3, maxlength: MAX_MENSAGEM, placeholder: "Ex.: Feliz aniversário, mãe!", oninput: () => guardarPresente({ mensagem: mensagem.value }) }, atual?.mensagem ?? "");
  return el("div", { class: "presente" }, el("label", { class: "check" }, el("input", { type: "checkbox", id: "presente", checked: Boolean(atual), onchange: (e) => { guardarPresente(e.target.checked ? { mensagem: mensagem.value } : null); renderResumo(); $("#presente").focus(); } }),
    `É presente: embalagem especial com cartão, ${loja.vendas.presente ? `${emReais(loja.vendas.presente)} por pedido` : "sem custo"}`),
  atual && el("label", {}, "Mensagem do cartão (opcional)", mensagem));
}

/** O cupom guardado pode ter vencido desde a última visita. */
let cupomConferido = false;
async function conferirCupom() {
  const cupom = cupomAtual();
  if (!cupom || cupomConferido) return;
  cupomConferido = true;
  try { guardarCupom((await pedir({ acao: "cupom", codigo: cupom.codigo })).cupom); } catch (e) {
    if (![404, 410].includes(e.status)) return;
    guardarCupom(null);
    recado(e.message);
  }
  if ($("#resumo")) renderResumo();
}

function renderCarrinho() {
  for (const u of fotosDoCarrinho) URL.revokeObjectURL(u);
  fotosDoCarrinho = [];
  const itens = itensDoCarrinho();
  $("#carrinho").replaceChildren(itens.length
    ? el("div", { class: "duas" },
      el("div", {}, el("h1", { tabindex: "-1" }, "Seu carrinho"), el("ul", { class: "itens" }, itens.map(linhaDoCarrinho)),
        el("p", { class: "tent" }, guardaNoAparelho() ? "O carrinho fica guardado neste aparelho." : "Este navegador não guarda o carrinho: se fechar a página, ele se perde.")),
      el("aside", { class: "resumo", id: "resumo" }))
    : el("div", { class: "sec vazio" }, el("h1", { tabindex: "-1" }, "Seu carrinho está vazio"),
      el("p", {}, "Escolha um modelo e personalize em poucos minutos."), el("a", { class: "bt forte", href: "#modelos" }, "Ver modelos")));
  if (itens.length) { renderResumo(); conferirCupom(); }
  else renderSacola();
}

// ---------- navegação ----------
const titulo = document.title;

/** O carrinho aberto direto espera os preços de hoje. Se não vierem, valem os últimos; o servidor confere no fim. */
async function esperarPrecos(tela) {
  const lugar = $(tela === "carrinho" ? "#carrinho" : "#compra");
  lugar.replaceChildren(el("p", { class: "sec" }, "Abrindo o carrinho…"));
  await carregarModelos().catch(() => {});
  precosDeHoje = true;
  if (location.hash === `#${tela}`) navegar();
}

async function esperarLoja(destino) {
  $("#compra").replaceChildren(el("p", { class: "sec" }, "Abrindo…"));
  await carregarModelos().catch(() => {});
  precosDeHoje = true;
  if (location.hash === `#${destino}`) navegar();
}

/** No celular: aba marcada, seta de voltar e nome da tela. */
const NOMES_NO_TOPO = { personalizar: "Sua caneca", carrinho: "Carrinho", finalizar: "Finalizar compra", pedido: "Pedido", pedidos: "Minha conta", orcamento: "Orçamento", mais: "Mais" };
let posicao = -1; // quantas telas da loja ficaram para trás
function marcarTela(tela, destino) {
  if (history.state?.posicao === undefined) history.replaceState({ posicao: posicao + 1 }, "");
  posicao = history.state.posicao;
  const nome = tela === "pagina" ? PAGINAS[destino] : destino === "empresas" ? "Para empresas" : destino === "empresas/montar" ? "A sua marca" : NOMES_NO_TOPO[tela];
  document.body.dataset.tela = tela;
  $("#voltar").hidden = $("#titulo-tela").hidden = !nome;
  $("#titulo-tela").textContent = nome ?? "";
  const aba = tela === "inicio" ? (destino === "modelos" ? "modelos" : "inicio") : { carrinho: "carrinho", pedidos: "pedidos", pedido: "pedidos", mais: "mais", pagina: "mais", orcamento: "mais" }[tela];
  for (const a of document.querySelectorAll("#abas a")) if (a.dataset.aba === aba) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
}
$("#voltar").addEventListener("click", () => {
  if (posicao > 0) history.back();
  else location.hash = location.hash === "#empresas/montar" ? "empresas" : { pagina: "mais", orcamento: "empresas", pedido: "pedidos", finalizar: "carrinho" }[document.body.dataset.tela] ?? "modelos";
});

let alturaDaVitrine = 0;
function navegar() {
  $("#recado").hidden = true;
  const destino = location.hash.slice(1);
  const id = destino.startsWith("modelo/") && destino.slice(7);
  const tela = destino.startsWith("pedido/") ? "pedido" : id || /^empresas(\/montar)?$/.test(destino) ? "personalizar" : { mais: "mais", carrinho: "carrinho", finalizar: "finalizar", pedidos: "pedidos", orcamento: "orcamento" }[destino] || (Object.hasOwn(PAGINAS, destino) ? "pagina" : "inicio");
  const mudou = $("#inicio").hidden;
  const voltou = history.state?.posicao !== undefined; // pelo botão de voltar, e não por um link
  if (!mudou && tela !== "inicio") alturaDaVitrine = scrollY;
  $("#inicio").hidden = tela !== "inicio";
  $("#personalizar").hidden = tela !== "personalizar";
  $("#carrinho").hidden = tela !== "carrinho";
  $("#compra").hidden = !["pedido", "finalizar", "pedidos", "orcamento", "pagina", "mais"].includes(tela);
  marcarTela(tela, destino);
  $("#compra").replaceChildren(); // não deixa dados pessoais na página
  if (id) { scrollTo(0, 0); abrirModelo(id); return; }
  if (destino === "empresas") { scrollTo(0, 0); abrirGaleria(); return; }
  if (destino === "empresas/montar") { scrollTo(0, 0); abrirMarca(); return; }
  fecharModelo();
  renderSacola();
  document.title = { carrinho: "Carrinho", finalizar: "Finalizar compra", pedido: "Pedido", pedidos: "Minha conta", orcamento: "Orçamento para muitas canecas", mais: "Mais", pagina: PAGINAS[destino] }[tela]?.concat(" | Caneca Fácil") || titulo;
  if (tela !== "inicio") {
    if (["carrinho", "finalizar"].includes(tela) && !precosDeHoje) { esperarPrecos(tela); return; }
    if (tela === "carrinho") renderCarrinho();
    if (tela === "finalizar") telaFinalizar($("#compra"));
    if (["orcamento", "pagina", "mais"].includes(tela)) {
      if (!precosDeHoje) { esperarLoja(destino); return; }
      if (tela === "orcamento") telaEmpresas($("#compra")); else if (tela === "mais") telaMais($("#compra")); else telaPagina($("#compra"), destino);
    }
    if (tela === "pedidos") telaConta($("#compra"));
    if (tela === "pedido") telaPedido($("#compra"), destino.slice(7));
    scrollTo(0, 0);
    $("main > :not([hidden]) h1")?.focus({ preventScroll: true });
    return;
  }
  pulou = Boolean(destino && $(`#modelos ~ #${CSS.escape(destino)}`));
  if (mudou && voltou && alturaDaVitrine) scrollTo(0, alturaDaVitrine); // cai na mesma caneca de antes
  else if (mudou || !destino) (document.getElementById(destino) || document.body).scrollIntoView();
}

$("#categoria").addEventListener("change", (e) => { categoria = e.target.value; renderVitrine(); });
$("#busca").addEventListener("input", (e) => { busca = e.target.value; renderVitrine(); });
addEventListener("hashchange", navegar);
// evita perder uma arte ao fechar a página sem querer
addEventListener("beforeunload", (e) => { if (aberto?.ocupado || (aberto?.versoes.length && !guardaNoAparelho())) e.preventDefault(); });
contarVisita();
mostrarUltimaVisita();
carregarModelos().catch(() => {}); // sem esperar o carrinho
await abrirCarrinho();
if (modelos.length) precificar(); // a lista pode ter chegado antes do carrinho
renderSacola();
// favoritos de quando a ferramenta de artes ficava neste endereço
// na volta do pagamento, o Mercado Pago pode pendurar dados no fim do endereço
if (/^#pedido\/[0-9a-f]{48}[?&]/.test(location.hash)) location.replace(location.hash.slice(0, 56));
if (/^#(criar|vitrine|ajustes)$/.test(location.hash)) location.replace(`admin/artes/${location.hash}`);
else { navegar(); cupomDoEndereco(); }
