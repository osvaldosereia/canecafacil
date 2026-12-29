// Tela "A sua marca na caneca": empresas e profissionais montam a caneca sozinhos, com a logo ou o nome.
// Só é baixada quando alguém abre #empresas/montar, do zero ou a partir de um modelo (galeria-empresas.js). A arte é desenhada em arte-empresa.js; o lado 2 é escolhido em escolher-arte.js e lista-de-nomes.js.

import { $, el, recado } from "./base.js";
import { SUA_MARCA, ajustarQtd, emReais } from "./carrinho.js";
import { calcular, nomeDaFaixa } from "./ofertas.js";
import { loja } from "./sacola.js";
import { CORES, ESTILOS, LADO_2, LETRAS, MEDIDAS, areaDe, carregarLetra, comNomes, desenharMarca, ehExemplo, lerLogo, oQueFalta, prepararLogo, resumoDaMarca } from "./arte-empresa.js";
import { escolhaDeArte } from "./escolher-arte.js";
import { rascunho } from "./galeria-empresas.js";
import { escolhaDoTexto, frasesPara } from "./lista-de-nomes.js";
import { logoDoModelo } from "./modelos-empresas.js";
import { MAX_CANECAS, contarNomes } from "./nomes.js";
import { AREAS, DESENHOS } from "./temas-empresas.js";
import { urlArquivo } from "./lib/nuvem.js";

/** Para quem são as canecas: um toque já deixa o lado 2 montado. */
const PARA_QUEM = [
  ["Para a equipe", "Um nome em cada caneca", { lado2: "arte", arte: "enfeite", escrita: "nomes" }],
  ["Para clientes", "A sua cidade em uma arte bonita", { lado2: "arte", arte: "cidade", escrita: "frase" }],
  ["Para divulgar", "Desenho e frase da sua profissão", { lado2: "tema", escrita: "frase" }],
];

let original = null; // a logo como veio do aparelho: continua aqui enquanto a página estiver aberta
let nomeDoArquivo = "", logoDeQual = ""; // o modelo de onde a logo de exemplo veio; vazio quando a logo é da pessoa

const paraJpeg = (canvas, q = 0.94) => new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Não consegui preparar a arte. Tente de novo."))), "image/jpeg", q));

/** Opções lado a lado, uma marcada. `lista`: { valor: nome }. */
function opcoes(titulo, nome, lista, atual, aoMudar, mostrar = (_, t) => t, classe = "") {
  return el("div", { class: `quem-vai ${classe}`, role: "radiogroup", "aria-label": titulo }, titulo && el("span", { "aria-hidden": "true" }, titulo),
    Object.entries(lista).map(([valor, texto]) => el("label", {}, el("input", { type: "radio", name: nome, value: valor, checked: valor === atual, onchange: () => aoMudar(valor) }), mostrar(valor, texto))));
}
function figura(nome) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path");
  s.setAttribute("viewBox", "0 0 256 256");
  p.setAttribute("d", DESENHOS[nome]);
  s.append(p);
  return s;
}

/** `ajuda`: as peças da tela de personalizar (caneca girando, ver de perto, carrinho), que moram em loja.js. */
export function telaMarca(a, ajuda) {
  const d = rascunho.ler();
  const t = (a.tela = { arte: el("img", { alt: "" }), barras: [], sozinhas: [] });
  let logo = null; // { imagem, tinhaFundo, cor }

  // ---------- a arte, na hora, e a caneca logo depois ----------
  t.vivo = el("button", { type: "button", class: "arte", "aria-label": "Ver a arte aberta de perto", onclick: () => ajuda.verDePerto(a, "arte") });
  t.avisos = el("ul", { class: "avisos-marca", role: "status" });
  let espera, urlAntiga, vestindo = Promise.resolve();
  function vestir() {
    clearTimeout(espera);
    espera = null;
    vestindo = vestindo.then(async () => {
      if (!ajuda.vale(a)) return;
      const arte = await paraJpeg(desenharMarca(d, logo?.imagem, 0.6, doLado2()).canvas, 0.9), url = URL.createObjectURL(arte), angulo = a.cena && a.angulo;
      a.fotos.push(url);
      await ajuda.vestirCaneca(a, arte, url);
      if (!ajuda.vale(a)) return;
      if (angulo !== null && angulo !== undefined) ajuda.girar(a, angulo); // continua no lado que a pessoa estava vendo
      else if (d.exemplo?.logo) virar(1); // o modelo começa pela logo
      else if (!logo && !d.nome.trim()) virar(2); // sem a marca ainda, o lado 1 está em branco: começa pela arte
      if (urlAntiga) URL.revokeObjectURL(urlAntiga);
      urlAntiga = url;
    }).catch(() => {});
    return vestindo;
  }
  const doLado2 = () => ({ arte: arteDaIa.arte(), pessoa: texto2.pessoa() });
  function desenhar(depois = 450) {
    const { canvas, avisos, lugar: doNome } = desenharMarca(d, logo?.imagem, 0.35, doLado2());
    t.vivo.replaceChildren(canvas);
    if (texto2.mostrandoTodas()) { const { canvas: base, lugar } = desenharMarca(d, logo?.imagem, 0.25, { arte: arteDaIa.arte() }); texto2.miniaturas(base, lugar); }
    t.avisos.replaceChildren(...[...avisos, ...(doNome ? texto2.conferir(doNome) : []), ...(ehExemplo(d, "faz") ? [`“${d.faz.trim()}” veio do modelo. Troque se não for o que você faz.`] : [])].map((x) => el("li", {}, x)));
    for (const nome of ["nome", "faz", "registro", "telefone", "site", "instagram"]) campos[nome].classList.toggle("do-exemplo", ehExemplo(d, nome));
    rascunho.guardar(d);
    clearTimeout(espera);
    espera = setTimeout(vestir, depois);
  }
  const mudar = (mudancas) => { Object.assign(d, mudancas); mostrarErro(null); desenhar(); };
  /** Vira a caneca para o lado que está sendo mexido. */
  function virar(lado) {
    if (!a.cena) return;
    ajuda.girarSozinha(a, false);
    ajuda.girar(a, a.cena.anguloDe(lado === 1 ? 0.25 : 0.75));
  }

  // ---------- campos ----------
  const campos = {};
  const campo = (nome, rotulo, props = {}, dica = "") => {
    const entrada = (campos[nome] = el("input", { name: nome, value: d[nome], autocomplete: "off", oninput: () => mudar({ [nome]: entrada.value }), onfocus: () => { virar(1); if (d.exemplo && ehExemplo(d, nome)) entrada.select(); }, ...props }));
    const texto = el("span", {}, rotulo);
    entrada.rotulo = texto;
    return el("label", {}, texto, dica && el("small", {}, dica), entrada);
  };

  // logo
  const erroDaLogo = el("p", { class: "erro", role: "alert", hidden: true });
  const situacao = el("span", {}, "PNG, JPG ou SVG. Quanto maior, melhor.");
  const previa = el("div", { class: "previa-logo", hidden: true });
  const semFundo = el("label", { class: "check", hidden: true }, el("input", { type: "checkbox", checked: d.semFundo, onchange: (e) => { d.semFundo = e.target.checked; arrumarLogo(); } }), "Tirar o fundo da logo");
  const tamanho = el("label", { hidden: true }, "Tamanho da logo", el("input", { type: "range", min: 50, max: 130, step: 5, value: d.tamanho, oninput: (e) => mudar({ tamanho: Number(e.target.value) }) }));
  function arrumarLogo(nova = false) {
    logo = null;
    try {
      if (original) logo = prepararLogo(original, d.semFundo);
    } catch (falha) { original = null; erroDaLogo.textContent = falha.message; erroDaLogo.hidden = false; }
    semFundo.hidden = tamanho.hidden = previa.hidden = !logo;
    previa.replaceChildren(...(logo ? [logo.imagem] : []));
    situacao.textContent = logo && deExemplo() ? "Logo de exemplo. Envie a sua para trocar." : logo ? nomeDoArquivo : "PNG, JPG ou SVG. Quanto maior, melhor.";
    corDaMarca(nova);
    desenhar();
  }
  campos.logo = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/svg+xml", "aria-label": "Logo da empresa", onchange: async () => {
    const [arquivo] = campos.logo.files;
    campos.logo.value = "";
    if (!arquivo) return;
    erroDaLogo.hidden = true;
    try {
      original = await lerLogo(arquivo);
      nomeDoArquivo = arquivo.name;
      logoDeQual = "";
      if (d.exemplo) d.exemplo.logo = false;
      mostrarErro(null);
      virar(1);
      arrumarLogo(true);
    } catch (falha) { erroDaLogo.textContent = falha.message; erroDaLogo.hidden = false; }
  } });
  const deExemplo = () => Boolean(logoDeQual);
  /** A logo inventada do modelo, até a pessoa enviar a dela. */
  async function abrirLogoDoModelo() {
    if (original && !logoDeQual) { if (d.exemplo) d.exemplo.logo = false; return; } // já enviou a dela
    const qual = d.exemplo?.logo ? d.exemplo.modelo : "";
    if (original && logoDeQual === qual) return;
    original = null;
    logoDeQual = "";
    if (!qual) return;
    const r = await fetch(urlArquivo(logoDoModelo(qual))).catch(() => null), nova = r?.ok ? await r.blob().then(lerLogo).catch(() => null) : null;
    if (!nova || !ajuda.vale(a) || original) return;
    [original, logoDeQual] = [nova, qual];
    arrumarLogo();
  }
  const comLogo = el("div", { class: "campo", hidden: d.modo !== "logo" },
    el("div", { class: "foto" }, previa, el("label", { class: "bt" }, "Escolher a logo", campos.logo), situacao), erroDaLogo, semFundo, tamanho);

  // cores
  const amostras = el("div");
  const outraCor = el("input", { type: "color", value: d.cor, "aria-label": "Outra cor", oninput: (e) => { mudar({ cor: e.target.value }); desmarcar(); } });
  const desmarcar = () => { for (const r of amostras.querySelectorAll("input[type=radio]")) r.checked = r.value === d.cor; };
  function corDaMarca(usar) {
    if (usar && logo?.cor) d.cor = logo.cor;
    const lista = Object.fromEntries([...(logo?.cor ? [[logo.cor, "Cor da logo"]] : []), ...CORES.map((c, i) => [c, `Cor ${i + 1}`])]);
    amostras.replaceChildren(opcoes("Cor", "cor", lista, d.cor, (cor) => { outraCor.value = cor; mudar({ cor }); }, (c, nome) => el("i", { style: `background:${c}`, title: nome, role: "img", "aria-label": nome }), "amostras"));
    amostras.firstChild.append(el("label", { class: "outra-cor" }, outraCor, "Outra"));
    outraCor.value = d.cor;
  }

  // o outro lado
  const daTela = { d, opcoes, mudar, virar, vale: () => ajuda.vale(a) };
  const arteDaIa = escolhaDeArte({ ...daTela, trocou: () => { trocarFrase(); texto2.mostrar(); } });
  const texto2 = escolhaDoTexto({ ...daTela, area: () => areaDe(d), desenhar: () => desenhar(), aoContar: () => contar(true) });
  Object.assign(campos, arteDaIa.campos, texto2.campos);
  let prontas = frasesPara(d, areaDe(d));
  /** A frase escrita pela pessoa fica; a frase pronta troca junto com a arte. */
  function trocarFrase() {
    const novas = frasesPara(d, areaDe(d));
    if (!d.frase.trim() || [prontas, ...AREAS.map((x) => x.frases)].some((l) => l.includes(d.frase))) mudar({ frase: novas[0] });
    prontas = novas;
  }
  const temaDaArea = el("div", { class: "campo" });
  const qualQr = el("div", { class: "campo" });
  const chamada = campo("chamada", "Frase em cima do contato (opcional)", { maxlength: 40, placeholder: "Ex.: Fale com a gente", onfocus: () => virar(2) }, "O WhatsApp, o site e o Instagram são os que você escreveu no lado 1.");
  function mostrarLado2() {
    const area = areaDe(d);
    temaDaArea.hidden = d.lado2 !== "tema" && d.lado2 !== "contato";
    chamada.hidden = d.lado2 !== "contato";
    qualQr.hidden = d.lado2 !== "qr";
    arteDaIa.caixa.hidden = d.lado2 !== "arte";
    if (d.lado2 === "arte") arteDaIa.mostrar();
    texto2.mostrar();
    temaDaArea.replaceChildren(
      opcoes("Desenho", "desenho", Object.fromEntries(area.desenhos.map((n, i) => [n, `Desenho ${i + 1}`])), d.desenho, (desenho) => { virar(2); mudar({ desenho }); }, (n, nome) => el("i", { role: "img", "aria-label": nome }, figura(n)), "figuras"));
    qualQr.replaceChildren(opcoes("O QR Code abre", "qr", { whatsapp: "WhatsApp", site: "Site", instagram: "Instagram" }, d.qr, (qr) => { virar(2); mudar({ qr }); }),
      el("small", {}, "Quem aponta a câmera do celular para a caneca cai direto no endereço que você escreveu no contato."));
  }

  // área
  const aviso = el("p", { class: "alerta", hidden: true });
  function mostrarArea() {
    const area = areaDe(d);
    aviso.textContent = area.aviso;
    aviso.hidden = !area.aviso;
    campos.faz.placeholder = area.exemplo;
    campos.registro.rotulo.textContent = area.registro ? `Registro no ${area.registro} (opcional)` : "Mais uma linha (opcional)";
    campos.registro.placeholder = area.registro ? `Ex.: ${area.registro.split(" ")[0]} 0000` : "Ex.: Desde 2010";
    mostrarLado2();
  }
  const escolherArea = el("select", { name: "area", onchange: () => {
    const depois = AREAS.find((x) => x.id === escolherArea.value);
    mudar({ area: depois.id, desenho: depois.desenhos[0] });
    trocarFrase();
    mostrarArea();
  } }, AREAS.map((x) => el("option", { value: x.id, selected: x.id === d.area }, x.nome)));

  // ---------- quantidade e carrinho ----------
  const { preco } = a.modelo;
  const contaDe = (qtd) => calcular([{ modelo: SUA_MARCA.modelo, qtd, preco }], { vendas: loja.vendas });
  const cada = (qtd) => emReais(Math.round(contaDe(qtd).total / qtd));
  const total = el("strong"), detalhe = el("p", { class: "tent", role: "status" }), totalDaBarra = el("strong");
  const quantidade = el("input", { type: "number", min: 1, max: 99, value: 1, inputmode: "numeric", "aria-label": "Quantas canecas", oninput: () => contar(false), onchange: () => contar(true) });
  function contar(arrumar) {
    const doLote = comNomes(d) ? contarNomes(texto2.lista()) : null; // no lote, a quantidade é a de nomes
    faixas.hidden = quantidade.hidden = doLote !== null;
    porNome.hidden = doLote === null;
    porNome.textContent = doLote ? `${doLote === 1 ? "1 caneca" : `${doLote} canecas`}, uma para cada nome da lista.` : "Escreva os nomes, e a quantidade é contada sozinha.";
    a.qtd = ajustarQtd(doLote ?? quantidade.value);
    if (arrumar && doLote === null) quantidade.value = a.qtd;
    const c = contaDe(a.qtd);
    total.textContent = totalDaBarra.textContent = emReais(c.total);
    detalhe.textContent = c.desconto ? `${cada(a.qtd)} cada. Desconto: ${c.motivo.toLowerCase()}.` : `${emReais(preco)} cada, mais o frete.`;
    for (const b of faixas.children) b.setAttribute("aria-pressed", Number(b.value) === a.qtd);
  }
  const faixas = el("div", { class: "faixas-marca" }, [{ quantas: 1 }, ...loja.vendas.faixas.filter((f) => f.quantas <= 99)].map((f) => el("button", { type: "button", value: f.quantas, title: f.desconto ? nomeDaFaixa(f) : null, onclick: () => { quantidade.value = f.quantas; contar(true); } },
    el("b", {}, f.quantas === 1 ? "1 caneca" : `${f.quantas} ou mais`), el("span", {}, `${cada(f.quantas)} cada`))));

  const porNome = el("p", { class: "por-nome", hidden: true });

  t.confere = el("input", { type: "checkbox" });
  t.erro = el("p", { class: "erro", role: "alert", hidden: true });
  function mostrarErro(falta) {
    t.erro.hidden = !falta;
    t.erro.textContent = falta?.erro ?? "";
    for (const c of Object.values(campos)) c.removeAttribute("aria-invalid");
  }
  let comprando = false;
  async function comprar() {
    if (comprando) return;
    const falta = oQueFalta(d, Boolean(logo) && !deExemplo(), Boolean(arteDaIa.arte()))
      ?? (comNomes(d) && contarNomes(texto2.lista()) > MAX_CANECAS ? { campo: "lista", erro: `Cabem até ${MAX_CANECAS} nomes em cada item do carrinho. Coloque o resto em outro.` } : null);
    mostrarErro(falta);
    if (falta) {
      recado(falta.erro);
      campos[falta.campo].setAttribute("aria-invalid", "true");
      (campos[falta.campo].closest("label") ?? campos[falta.campo]).scrollIntoView({ block: "center" });
      campos[falta.campo].focus({ preventScroll: true });
      return;
    }
    if (!t.confere.checked) { recado("Confira a arte e marque a caixinha antes de continuar."); t.confere.scrollIntoView({ block: "center" }); t.confere.focus({ preventScroll: true }); return; }
    comprando = true;
    try {
      await letrasProntas();
      const lista = comNomes(d) ? texto2.lista() : null, imagens = { arte: arteDaIa.arte() };
      const arte = await paraJpeg(desenharMarca(d, logo?.imagem, 1, { ...imagens, pessoa: lista?.[0] }).canvas);
      let nomes = null;
      if (lista) { const { canvas, lugar } = desenharMarca(d, logo?.imagem, 1, imagens); nomes = { base: await paraJpeg(canvas), lugar, lista }; }
      await vestir(); // a foto do carrinho sai com a arte de agora
      a.escolhida = { registro: { id: crypto.randomUUID(), modelo: SUA_MARCA.modelo, titulo: SUA_MARCA.titulo, resumo: resumoDaMarca(d), medidas: MEDIDAS, criada: Date.now(), qtd: 0, preco, arte, foto: null, ...(nomes && { nomes }) } };
      await ajuda.colocarNoCarrinho(a);
    } catch (falha) { recado(falha.message); } finally { comprando = false; }
  }

  const letrasProntas = () => Promise.all([carregarLetra(d.letra), carregarLetra(d.letraDoNome)]);

  // ---------- a tela ----------
  t.giro = el("div", { class: "giro" });
  t.barras.push(ajuda.barraDeGiro(a));
  t.sozinha = ajuda.botaoGirarSozinha(a);
  t.sozinha.hidden = true;
  const paraQuem = el("div", { class: "para-quem" }, PARA_QUEM.map(([nome, texto, escolhas]) => el("button", { type: "button", onclick: () => {
    mudar({ ...escolhas, arteId: escolhas.arte === d.arte ? d.arteId : "" });
    for (const r of lados.querySelectorAll("input")) r.checked = r.value === d.lado2;
    trocarFrase();
    mostrarLado2();
    virar(2);
    lados.closest("fieldset").scrollIntoView({ block: "start", behavior: "smooth" });
  } }, el("b", {}, nome), el("span", {}, texto))));
  const lados = opcoes("", "lado2", LADO_2, d.lado2, (lado2) => { mudar({ lado2 }); trocarFrase(); mostrarLado2(); virar(2); });
  const nomes = campo("nome", "Nome da empresa ou o seu", { maxlength: 50, placeholder: "Ex.: Clínica Bem Cuidar", autocomplete: "organization" });
  const contato = loja.contato?.telefone?.replace(/^55(?=\d{10,11}$)/, "");
  $("#personalizar").replaceChildren(
    el("a", { class: "volta", href: "#empresas" }, "Ver os modelos"),
    el("div", { class: "prod marca" },
      el("div", { class: "palco" }, t.giro, el("div", { class: "ver" }, t.sozinha, el("button", { type: "button", class: "ver-perto", onclick: () => ajuda.verDePerto(a, "caneca") }, "Ver de perto")), t.barras[0], t.vivo),
      el("div", {},
        el("h1", { tabindex: "-1", style: "font-size:clamp(30px,4vw,42px)" }, "A sua marca na caneca"),
        el("p", { class: "preco" }, emReais(preco), " ", el("small", {}, "caneca de cerâmica, 350 ml, a partir de 1")),
        el("p", { class: "chamada" }, "A sua marca com o contato de um lado. Do outro, uma arte bonita com o nome de cada pessoa, a sua cidade ou a sua profissão."),
        ...(d.exemplo ? [el("p", { class: "alerta" }, "Este é um modelo com uma marca inventada. Troque a logo e os campos em laranja pelos seus. O carrinho só abre depois disso.")]
          : [el("p", { class: "tit-para-quem" }, "Para quem são as canecas?"), paraQuem]),
        el("form", { class: "campos", novalidate: true, onsubmit: (e) => { e.preventDefault(); comprar(); } },
          el("label", {}, "Qual é a sua área?", escolherArea), aviso,
          el("fieldset", {}, el("legend", {}, "Lado 1: a sua marca"), el("div", { class: "campos" },
            opcoes("", "modo", { logo: "Tenho a logo", nome: "Escrever o nome" }, d.modo, (modo) => { comLogo.hidden = modo !== "logo"; mudar({ modo }); }),
            comLogo, nomes, campo("faz", "O que você faz (opcional)", { maxlength: 60 }), campo("registro", "Registro (opcional)", { maxlength: 40 }),
            campo("telefone", "WhatsApp ou telefone, com DDD", { type: "tel", maxlength: 20, placeholder: "(65) 90000-0000", autocomplete: "tel-national" }),
            el("div", { class: "g2" }, campo("site", "Site (opcional)", { maxlength: 60, inputmode: "url", autocapitalize: "none", placeholder: "suaempresa.com.br" }), campo("instagram", "Instagram (opcional)", { maxlength: 40, autocapitalize: "none", placeholder: "@suaempresa" })))),
          el("fieldset", {}, el("legend", {}, "Lado 2: o outro lado"), el("div", { class: "campos" },
            lados, arteDaIa.caixa, chamada, temaDaArea, texto2.caixa, qualQr)),
          el("fieldset", {}, el("legend", {}, "O visual"), el("div", { class: "campos" },
            opcoes("Fundo", "estilo", ESTILOS, d.estilo, (estilo) => mudar({ estilo })), amostras,
            opcoes("Letra", "letra", Object.fromEntries(Object.entries(LETRAS).map(([k, l]) => [k, l.nome])), d.letra, async (letra) => { mudar({ letra }); await carregarLetra(letra); if (ajuda.vale(a)) desenhar(); }))),
          t.avisos,
          el("div", { class: "ok" }, el("h2", {}, "Quantas canecas?"), faixas, porNome,
            el("div", { class: "lin quantas-marca" }, quantidade, el("div", {}, total, detalhe)),
            el("label", { class: "check" }, t.confere, "Conferi os textos, os nomes e os números, posso usar esta marca e aprovo a arte para impressão."), t.erro,
            el("div", { class: "lin" }, el("button", { class: "escuro largo", type: "submit" }, "Colocar no carrinho"))),
          (loja.vendas.empresas !== null || contato) && el("p", { class: "tent" }, "Precisa de 100 canecas ou mais? ",
            loja.vendas.empresas !== null ? el("a", { href: "#orcamento" }, "Peça um orçamento") : el("a", { href: `https://wa.me/55${contato}`, target: "_blank", rel: "noopener" }, "Fale com a gente no WhatsApp"))))),
    el("div", { class: "barra-compra" }, el("p", {}, el("small", {}, "Total"), totalDaBarra), t.comprar = el("button", { type: "button", class: "forte", onclick: comprar }, "Colocar no carrinho")));
  ajuda.ligarGiro(a);
  corDaMarca(false);
  mostrarArea();
  contar(true);
  arrumarLogo();
  abrirLogoDoModelo();
  letrasProntas().then(() => { if (ajuda.vale(a)) desenhar(0); });
}
