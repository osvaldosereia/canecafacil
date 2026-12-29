// Tela "A sua marca na caneca" (#empresas): empresas e profissionais montam a caneca sozinhos, um lado de cada vez.
// Só é baixada quando alguém abre a página. A arte é desenhada em arte-empresa.js; a IA de cada lado fica em escolher-arte.js, e as opções do lado direito em lado-direito.js.

import { $, el, lembrar, recado } from "./base.js";
import { SUA_MARCA, ajustarQtd, emReais } from "./carrinho.js";
import { calcular, nomeDaFaixa } from "./ofertas.js";
import { loja } from "./sacola.js";
import { CORES, LETRAS, LETRAS_DO_NOME, MEDIDAS, areaDe, carregarLetra, desenharMarca, lerLogo, normalizarMarca, oQueFalta, prepararLogo, resumoDaMarca } from "./arte-empresa.js";
import { MAX_IDEIA } from "./artes-prontas.js";
import { criadorDeArte } from "./escolher-arte.js";
import { ladoDireito } from "./lado-direito.js";
import { AREAS } from "./temas-empresas.js";

const lerJson = (chave) => { try { return JSON.parse(lembrar(chave)); } catch { return null; } };
let emMaos = null; // o rascunho desta visita, para quem navega sem guardar nada no aparelho
const guardar = (d) => { emMaos = d; lembrar("caneca-marca", JSON.stringify(d)); };
let original = null; // a logo como veio do aparelho: continua aqui enquanto a página estiver aberta
let nomeDoArquivo = "";

const paraJpeg = (canvas, q = 0.94) => new Promise((ok, falha) => canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Não consegui preparar a arte. Tente de novo."))), "image/jpeg", q));

/** Opções lado a lado, uma marcada. `lista`: { valor: nome }. */
function opcoes(titulo, nome, lista, atual, aoMudar, mostrar = (_, t) => t, classe = "") {
  return el("div", { class: `quem-vai ${classe}`, role: "radiogroup", "aria-label": titulo }, titulo && el("span", { "aria-hidden": "true" }, titulo),
    Object.entries(lista).map(([valor, texto]) => el("label", {}, el("input", { type: "radio", name: nome, value: valor, checked: valor === atual, onchange: () => aoMudar(valor) }), mostrar(valor, texto))));
}
/** `ajuda`: as peças da tela de personalizar (caneca girando, ver de perto, carrinho), que moram em loja.js. */
export function telaMarca(a, ajuda) {
  const d = normalizarMarca(emMaos ?? lerJson("caneca-marca"));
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
      const arte = await paraJpeg(desenharMarca(d, logo?.imagem, 0.6, artes()).canvas, 0.9), url = URL.createObjectURL(arte), angulo = a.cena && a.angulo;
      a.fotos.push(url);
      await ajuda.vestirCaneca(a, arte, url);
      if (!ajuda.vale(a)) return;
      if (angulo !== null && angulo !== undefined) ajuda.girar(a, angulo); // continua no lado que a pessoa estava vendo
      else virar(1); // começa pela logo
      if (urlAntiga) URL.revokeObjectURL(urlAntiga);
      urlAntiga = url;
    }).catch(() => {});
    return vestindo;
  }
  const artes = () => ({ marca: daMarca.arte(), lado2: direito.arte() });
  function desenhar(depois = 450) {
    const { canvas, avisos } = desenharMarca(d, logo?.imagem, 0.35, artes());
    t.vivo.replaceChildren(canvas);
    t.avisos.replaceChildren(...avisos.map((x) => el("li", {}, x)));
    guardar(d);
    mostrarCaneca();
    clearTimeout(espera);
    espera = setTimeout(vestir, depois);
  }
  /** No celular, a caneca só aparece quando tem algo nela: antes disso, a página começa pela logo. O que está na tela não pula. */
  function mostrarCaneca() {
    const marca = $("#personalizar .marca"), vazia = !logo && !d.lado2 && !["nome", "faz", "registro", "telefone", "site", "instagram"].some((k) => d[k].trim());
    if (!marca || marca.classList.contains("vazia") === vazia) return;
    const form = $("form", marca), antes = form.getBoundingClientRect().top;
    marca.classList.toggle("vazia", vazia);
    if (scrollY) scrollBy({ top: form.getBoundingClientRect().top - antes, behavior: "instant" });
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
    const entrada = (campos[nome] = el("input", { name: nome, value: d[nome], autocomplete: "off", oninput: () => mudar({ [nome]: entrada.value }), onfocus: () => virar(1), ...props }));
    const texto = el("span", {}, rotulo);
    entrada.rotulo = texto;
    return el("label", {}, texto, dica && el("small", {}, dica), entrada);
  };

  // logo
  const erroDaLogo = el("p", { class: "erro", role: "alert", hidden: true });
  const situacao = el("span", {}, "PNG, JPG ou SVG. Quanto maior, melhor.");
  const previa = el("div", { class: "previa-logo", hidden: true });
  const semFundo = el("label", { class: "check", hidden: true }, el("input", { type: "checkbox", checked: d.semFundo, onchange: (e) => { d.semFundo = e.target.checked; arrumarLogo(); } }), "Tirar o fundo da logo");
  const tamanho = el("label", { hidden: true }, "Tamanho da logo", el("input", { type: "range", min: 50, max: 100, step: 5, value: d.tamanho, oninput: (e) => mudar({ tamanho: Number(e.target.value) }) }));
  function arrumarLogo(nova = false) {
    logo = null;
    try {
      if (original) logo = prepararLogo(original, d.semFundo);
    } catch (falha) { original = null; erroDaLogo.textContent = falha.message; erroDaLogo.hidden = false; }
    semFundo.hidden = tamanho.hidden = previa.hidden = !logo;
    previa.replaceChildren(...(logo ? [logo.imagem] : []));
    situacao.textContent = logo ? nomeDoArquivo : "PNG, JPG ou SVG. Quanto maior, melhor.";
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
      mostrarErro(null);
      virar(1);
      arrumarLogo(true);
    } catch (falha) { erroDaLogo.textContent = falha.message; erroDaLogo.hidden = false; }
  } });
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

  // ---------- a arte da IA ----------
  /** A logo como a IA vê: pequena e em fundo branco. */
  const logoParaIa = () => {
    const k = Math.min(1, 768 / Math.max(original.width, original.height)), c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(original.width * k)), height: Math.max(1, Math.round(original.height * k)) }), ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(original, 0, 0, c.width, c.height);
    return paraJpeg(c, 0.9);
  };
  const vale = () => ajuda.vale(a), depois = el("div", { class: "campos" });
  const abrirDepois = () => { depois.hidden = false; };
  const daMarca = criadorDeArte({ d, qual: "marca", mudar, vale, virar: () => virar(1), aoComecar: abrirDepois, trocou: () => { ajuste.hidden = !d.marca.arteId; },
    aoFalhar: () => { if (!d.marca.arteId) { mudar({ marca: { ...d.marca, semArte: true } }); recado("Se quiser, siga com a logo e os dados sem o desenho."); } }, // a IA fora do ar não impede a compra
    preparar: () => (d.modo === "logo" && !logo ? { campo: campos.logo, erro: "Envie a sua logo." } : !d.nome.trim() && d.modo === "nome" ? { campo: campos.nome, erro: "Escreva o nome da empresa ou o seu." }
      : { corpo: { nome: d.nome, faz: d.faz, pedido: d.marca.arteId ? d.marca.pedido : "" }, imagem: d.modo === "logo" && logoParaIa }) });
  const ajuste = el("label", { hidden: !d.marca.arteId }, "Quer mudar alguma coisa no desenho? (opcional)", el("small", {}, "Escreva e gere outra. A logo e os textos você muda à vontade, sem gerar de novo."),
    el("textarea", { name: "marca_pedido", rows: 2, maxlength: MAX_IDEIA, placeholder: "Ex.: mais folhas, menos cores", oninput: (e) => { d.marca.pedido = e.target.value; guardar(d); } }, d.marca.pedido));
  const direito = ladoDireito({ d, mudar, virar, vale });
  Object.assign(campos, direito.campos, { criar_marca: daMarca.criar });

  // área
  const aviso = el("p", { class: "alerta", hidden: true });
  function mostrarArea() {
    const area = areaDe(d);
    aviso.textContent = area.aviso;
    aviso.hidden = !area.aviso;
    campos.faz.placeholder = area.exemplo;
    campos.registro.rotulo.textContent = area.registro ? `Registro no ${area.registro} (opcional)` : "Mais uma linha (opcional)";
    campos.registro.placeholder = area.registro ? `Ex.: ${area.registro.split(" ")[0]} 0000` : "Ex.: Desde 2010";
  }
  const escolherArea = el("select", { name: "area", onchange: () => {
    mudar({ area: escolherArea.value });
    mostrarArea();
  } }, AREAS.map((x) => el("option", { value: x.id, selected: x.id === d.area }, x.nome)));

  // ---------- quantidade e carrinho ----------
  const { preco } = a.modelo;
  const contaDe = (qtd) => calcular([{ modelo: SUA_MARCA.modelo, qtd, preco }], { vendas: loja.vendas });
  const cada = (qtd) => emReais(Math.round(contaDe(qtd).total / qtd));
  const total = el("strong"), detalhe = el("p", { class: "tent", role: "status" }), totalDaBarra = el("strong");
  const quantidade = el("input", { type: "number", min: 1, max: 99, value: 1, inputmode: "numeric", "aria-label": "Quantas canecas", oninput: () => contar(false), onchange: () => contar(true) });
  function contar(arrumar) {
    a.qtd = ajustarQtd(quantidade.value);
    if (arrumar) quantidade.value = a.qtd;
    const c = contaDe(a.qtd);
    total.textContent = totalDaBarra.textContent = emReais(c.total);
    detalhe.textContent = c.desconto ? `${cada(a.qtd)} cada. Desconto: ${c.motivo.toLowerCase()}.` : `${emReais(preco)} cada, mais o frete.`;
    for (const b of faixas.children) b.setAttribute("aria-pressed", Number(b.value) === a.qtd);
  }
  const faixas = el("div", { class: "faixas-marca" }, [{ quantas: 1 }, ...loja.vendas.faixas.filter((f) => f.quantas <= 99)].map((f) => el("button", { type: "button", value: f.quantas, title: f.desconto ? nomeDaFaixa(f) : null, onclick: () => { quantidade.value = f.quantas; contar(true); } },
    el("b", {}, f.quantas === 1 ? "1 caneca" : `${f.quantas} ou mais`), el("span", {}, `${cada(f.quantas)} cada`))));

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
    const { marca, lado2 } = artes();
    const falta = oQueFalta(d, Boolean(logo)) ?? ((d.marca.arteId && !marca) || (d[d.lado2]?.arteId && !lado2) ? { campo: "criar_marca", erro: "A arte ainda está abrindo. Tente de novo em alguns segundos." } : null);
    mostrarErro(falta);
    if (falta) {
      recado(falta.erro);
      if (!["logo", "nome", "criar_marca"].includes(falta.campo)) abrirDepois();
      campos[falta.campo].setAttribute("aria-invalid", "true");
      (campos[falta.campo].closest("label") ?? campos[falta.campo]).scrollIntoView({ block: "center" });
      campos[falta.campo].focus({ preventScroll: true });
      return;
    }
    if (!t.confere.checked) { recado("Confira a arte e marque a caixinha antes de continuar."); t.confere.scrollIntoView({ block: "center" }); t.confere.focus({ preventScroll: true }); return; }
    comprando = true;
    try {
      await letrasProntas();
      const arte = await paraJpeg(desenharMarca(d, logo?.imagem, 1, artes()).canvas);
      await vestir(); // a foto do carrinho sai com a arte de agora
      a.escolhida = { registro: { id: crypto.randomUUID(), modelo: SUA_MARCA.modelo, titulo: SUA_MARCA.titulo, resumo: resumoDaMarca(d), medidas: MEDIDAS, criada: Date.now(), qtd: 0, preco, arte, foto: null } };
      await ajuda.colocarNoCarrinho(a);
    } catch (falha) { recado(falha.message); } finally { comprando = false; }
  }

  const letrasProntas = () => Promise.all([carregarLetra(d.letra), carregarLetra(d.letraDoNome)]);

  // ---------- a tela ----------
  t.giro = el("div", { class: "giro" });
  t.barras.push(ajuda.barraDeGiro(a));
  t.sozinha = ajuda.botaoGirarSozinha(a);
  t.sozinha.hidden = true;
  const nomes = campo("nome", "Nome da empresa ou o seu (opcional, se já está na logo)", { maxlength: 50, placeholder: "Ex.: Clínica Bem Cuidar", autocomplete: "organization" });
  const contato = loja.contato?.telefone?.replace(/^55(?=\d{10,11}$)/, "");
  const deLetra = (titulo, campoDaLetra, lista) => opcoes(titulo, campoDaLetra, Object.fromEntries(Object.entries(lista).map(([k, l]) => [k, l.nome])), d[campoDaLetra], async (letra) => { mudar({ [campoDaLetra]: letra }); await carregarLetra(letra); if (vale()) desenhar(); });
  depois.hidden = !d.marca.arteId && !d.marca.semArte;
  depois.append(
    el("fieldset", {}, el("legend", {}, "2. Lado direito: escolha uma opção"), direito.caixa),
    el("details", { class: "visual" }, el("summary", {}, "Mudar a letra e a cor"), el("div", { class: "campos" }, amostras,
      deLetra("Letra da marca", "letra", LETRAS), deLetra("Letra do lado direito", "letraDoNome", LETRAS_DO_NOME))),
      t.avisos,
      el("div", { class: "ok" }, el("h2", {}, "Quantas canecas?"), faixas,
        el("div", { class: "lin quantas-marca" }, quantidade, el("div", {}, total, detalhe)),
        el("label", { class: "check" }, t.confere, "Conferi os textos, os nomes e os números, posso usar esta marca e aprovo a arte para impressão."), t.erro,
        el("div", { class: "lin" }, el("button", { class: "escuro largo", type: "submit" }, "Colocar no carrinho"))));
  $("#personalizar").replaceChildren(
    el("a", { class: "volta", href: "#modelos" }, "Voltar às canecas"),
    el("div", { class: "prod marca" },
      el("div", { class: "palco" }, t.giro, el("div", { class: "ver" }, t.sozinha, el("button", { type: "button", class: "ver-perto", onclick: () => ajuda.verDePerto(a, "caneca") }, "Ver de perto")), t.barras[0], t.vivo),
      el("div", {},
        el("h1", { tabindex: "-1", style: "font-size:clamp(30px,4vw,42px)" }, "A sua marca na caneca"),
        el("p", { class: "preco" }, emReais(preco), " ", el("small", {}, "caneca de cerâmica, 350 ml, a partir de 1")),
        el("p", { class: "chamada" }, "Envie a logo, escreva os seus dados e a inteligência artificial cria a arte do lado esquerdo. Depois você escolhe o que vai no lado direito."),
        el("form", { class: "campos", novalidate: true, onsubmit: (e) => { e.preventDefault(); comprar(); } },
          el("fieldset", {}, el("legend", {}, "1. Lado esquerdo: a sua marca"), el("div", { class: "campos" },
            opcoes("", "modo", { logo: "Tenho a logo", nome: "Ainda não tenho" }, d.modo, (modo) => { comLogo.hidden = modo !== "logo"; mudar({ modo }); }),
            comLogo, nomes, el("label", {}, "Qual é a sua área?", escolherArea), aviso, campo("faz", "O que você faz (opcional)", { maxlength: 60 }), campo("registro", "Registro (opcional)", { maxlength: 40 }),
            campo("telefone", "WhatsApp ou telefone, com DDD", { type: "tel", maxlength: 20, placeholder: "(65) 90000-0000", autocomplete: "tel-national" }),
            el("div", { class: "g2" }, campo("site", "Site (opcional)", { maxlength: 60, inputmode: "url", autocapitalize: "none", placeholder: "suaempresa.com.br" }), campo("instagram", "Instagram (opcional)", { maxlength: 40, autocapitalize: "none", placeholder: "@suaempresa" })),
            ajuste, daMarca.caixa)),
          depois,
          (loja.vendas.empresas !== null || contato) && el("p", { class: "tent" }, "Precisa de 100 canecas ou mais? ",
            loja.vendas.empresas !== null ? el("a", { href: "#orcamento" }, "Peça um orçamento") : el("a", { href: `https://wa.me/55${contato}`, target: "_blank", rel: "noopener" }, "Fale com a gente no WhatsApp"))))),
    el("div", { class: "barra-compra" }, el("p", {}, el("small", {}, "Total"), totalDaBarra), t.comprar = el("button", { type: "button", class: "forte", onclick: comprar }, "Colocar no carrinho")));
  ajuda.ligarGiro(a);
  corDaMarca(false);
  mostrarArea();
  contar(true);
  arrumarLogo();
  daMarca.mostrar();
  direito.mostrar();
  letrasProntas().then(() => { if (ajuda.vale(a)) desenhar(0); });
}
