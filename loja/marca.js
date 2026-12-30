// Tela "A sua marca na caneca" (#empresas): empresas e profissionais montam a caneca sozinhos, um lado de cada vez.
// Só é baixada quando alguém abre a página. A arte é desenhada em arte-empresa.js.
// Lado esquerdo: a logo (logo-da-empresa.js) e as linhas de texto, cada uma com a sua barra de letra (letra.js). Lado direito: lado-direito.js, com a IA em escolher-arte.js.

import { $, el, lembrar, recado } from "./base.js";
import { SUA_MARCA, ajustarQtd, emReais } from "./carrinho.js";
import { calcular, nomeDaFaixa } from "./ofertas.js";
import { loja } from "./sacola.js";
import { ESCALA, LADO_2, LINHAS, MEDIDAS, areaDe, carregarLetra, desenharMarca, letrasDaMarca, normalizarMarca, oQueFalta, resumoDaMarca } from "./arte-empresa.js";
import { ladoDireito } from "./lado-direito.js";
import { barraDeLetra } from "./letra.js";
import { logoDaEmpresa } from "./logo-da-empresa.js";
import { AREAS } from "./temas-empresas.js";

const lerJson = (chave) => { try { return JSON.parse(lembrar(chave)); } catch { return null; } };
let emMaos = null; // o rascunho desta visita, para quem navega sem guardar nada no aparelho
const guardar = (d) => { emMaos = d; lembrar("caneca-marca", JSON.stringify(d)); };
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
  const vale = () => ajuda.vale(a);
  let logo = null, lugares = []; // `lugares`: onde ficou cada parte da arte

  // ---------- a arte, na hora, e a caneca logo depois ----------
  // a arte aberta: tocar numa linha abre a letra dela, e tocar num lado vazio abre a aba dele
  const marcado = el("i", { class: "marcado", hidden: true }), vazio = el("button", { type: "button", class: "lado-vazio", onclick: () => abrirLado(2, true) });
  const folha = el("div", { class: "folha", onclick: (e) => {
    if (e.target === vazio) return;
    const r = folha.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * MEDIDAS.largura, y = ((e.clientY - r.top) / r.height) * MEDIDAS.altura;
    const tocada = lugares.find((l) => x > l.x - 3 && x < l.x + l.w + 3 && y > l.y - 1 && y < l.y + l.h + 1);
    abrirLado(tocada || x < MEDIDAS.largura / 2 ? 1 : 2);
    if (tocada) irPara(tocada.campo);
  } });
  t.vivo = el("div", { class: "arte" }, folha);
  t.avisos = el("ul", { class: "avisos-marca", role: "status" });
  let espera, urlAntiga, ladoVisto = 1, vestindo = Promise.resolve();
  function vestir() {
    clearTimeout(espera);
    espera = null;
    vestindo = vestindo.then(async () => {
      if (!ajuda.vale(a)) return;
      const arte = await paraJpeg(desenharMarca(d, logo, direito.arte(), 0.6).canvas, 0.9), url = URL.createObjectURL(arte), angulo = a.cena && a.angulo;
      a.fotos.push(url);
      await ajuda.vestirCaneca(a, arte, url);
      if (!ajuda.vale(a)) return;
      if (angulo !== null && angulo !== undefined) ajuda.girar(a, angulo); // continua no lado que a pessoa estava vendo
      else virar(ladoVisto);
      if (urlAntiga) URL.revokeObjectURL(urlAntiga);
      urlAntiga = url;
    }).catch(() => {});
    return vestindo;
  }
  function desenhar(depois = 450) {
    const pronta = desenharMarca(d, logo, direito.arte(), 0.35);
    ({ lugares } = pronta);
    folha.replaceChildren(pronta.canvas, marcado, vazio);
    t.avisos.replaceChildren(...pronta.avisos.map((x) => el("li", {}, x)));
    vazio.hidden = d.lado2 === "repetir" || Boolean(d[d.lado2]?.arteId);
    reguas[1].hidden = !lugares.length;
    reguas[2].hidden = !vazio.hidden;
    vazio.textContent = d.lado2 ? "Preencha e toque em “Gerar a arte”" : "Escolha o que vai deste lado";
    for (const [campo, barra] of Object.entries(barras)) barra.atualizar(lugares.find((l) => l.campo === campo));
    abas[2].querySelector("small").textContent = LADO_2[d.lado2]?.[0] ?? "Escolha a arte";
    marcarLinha();
    mostrarCaneca();
    guardar(d);
    clearTimeout(espera);
    espera = setTimeout(vestir, depois);
  }
  /** No celular, a caneca só aparece quando tem algo nela. O que está na tela não pula. */
  function mostrarCaneca() {
    const marca = $("#personalizar .marca"), vazia = !lugares.length && !d.lado2;
    if (!marca || marca.classList.contains("vazia") === vazia) return;
    const form = $("form", marca), antes = form.getBoundingClientRect().top;
    marca.classList.toggle("vazia", vazia);
    if (scrollY) scrollBy({ top: form.getBoundingClientRect().top - antes, behavior: "instant" });
  }
  const mudar = (mudancas) => { Object.assign(d, mudancas); mostrarErro(null); desenhar(); };
  /** Muda a letra, o tamanho ou a cor de uma linha. Devolve o tamanho que saiu, em pontos. */
  const mudarLetra = (campo, estilo) => { d.estilos[campo] = { ...d.estilos[campo], ...estilo }; mudar({}); return lugares.find((l) => l.campo === campo)?.pontos ?? 0; };
  /** Vira a caneca para o lado que está sendo mexido. */
  function virar(lado) {
    ladoVisto = lado;
    if (!a.cena) return;
    ajuda.girarSozinha(a, false);
    ajuda.girar(a, a.cena.anguloDe(lado === 1 ? 0.25 : 0.75));
  }

  // ---------- os dois lados ----------
  const abas = {}, paineis = {};
  function abrirLado(lado, levar = false) {
    for (const n of [1, 2]) { abas[n].setAttribute("aria-selected", n === lado); abas[n].tabIndex = n === lado ? 0 : -1; paineis[n].hidden = n !== lado; }
    if (lado !== ladoVisto) mexendo("");
    virar(lado);
    if (levar) abas[lado].parentNode.scrollIntoView({ block: "start" });
  }
  for (const [n, nome, explica] of [[1, "Lado esquerdo", "Logo e textos"], [2, "Lado direito", "Escolha a arte"]]) {
    abas[n] = el("button", { type: "button", role: "tab", id: `aba-${n}`, "aria-controls": `lado-${n}`, onclick: () => abrirLado(n), onkeydown: (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) { abrirLado(3 - n); abas[3 - n].focus(); } } }, el("b", {}, nome), el("small", {}, explica));
    paineis[n] = el("div", { class: "campos", role: "tabpanel", id: `lado-${n}`, "aria-labelledby": `aba-${n}` });
  }

  // ---------- campos ----------
  const campos = {}, barras = {};
  let linhaAtual = "";
  /** Marca na arte aberta a linha que está sendo mexida. */
  function marcarLinha() {
    const l = lugares.find((x) => x.campo === linhaAtual);
    marcado.hidden = !l;
    if (l) marcado.style.cssText = `left:${((l.x - 1.5) / MEDIDAS.largura) * 100}%;top:${((l.y - 0.5) / MEDIDAS.altura) * 100}%;width:${((l.w + 3) / MEDIDAS.largura) * 100}%;height:${((l.h + 1) / MEDIDAS.altura) * 100}%`;
  }
  const mexendo = (campo) => { linhaAtual = campo; marcarLinha(); };
  /** Leva até o campo da linha tocada na arte. */
  function irPara(campo) {
    const alvo = campos[campo];
    mexendo(campo);
    if (campo === "logo") daEmpresa.caixa.scrollIntoView({ block: "center", behavior: "smooth" });
    else { alvo.closest(".linha-texto").scrollIntoView({ block: "center", behavior: "smooth" }); alvo.focus({ preventScroll: true }); }
  }
  const campo = (nome, rotulo, props = {}) => {
    const entrada = (campos[nome] = el("input", { name: nome, value: d[nome], autocomplete: "off", oninput: () => mudar({ [nome]: entrada.value }), ...props }));
    const texto = el("span", {}, rotulo), curto = rotulo.replace(/ \(.*| ou .*/, "");
    entrada.rotulo = texto;
    barras[nome] = barraDeLetra({ d, campo: nome, nome: curto, corDaLogo: () => logo?.cor, mudar: (estilo) => mudarLetra(nome, estilo), emTodas: () => {
      const { letra, cor } = d.estilos[nome], usada = cor || lugares.find((l) => l.campo === nome).cor;
      for (const k of LINHAS) d.estilos[k] = { ...d.estilos[k], letra, cor: usada };
      mudar({});
    } });
    return el("div", { class: "linha-texto", onfocusin: () => { if (ladoVisto !== 1) virar(1); mexendo(nome); } }, el("label", {}, texto, entrada), barras[nome].caixa);
  };

  // logo
  const daEmpresa = logoDaEmpresa({ vale, aoMudar: (pronta, nova) => { logo = pronta; tamanho.hidden = !pronta; if (nova) { mostrarErro(null); virar(1); } desenhar(); } });
  campos.logo = daEmpresa.entrada;
  const tamanho = el("label", { hidden: true }, "Tamanho da logo", el("input", { type: "range", min: 25, max: 100, step: 5, value: d.tamanho, oninput: (e) => mudar({ tamanho: Number(e.target.value) }) }));
  const comLogo = el("div", { class: "campos", hidden: d.modo !== "logo" }, daEmpresa.caixa, tamanho);
  const direito = ladoDireito({ d, mudar, virar, vale });
  /** O tamanho da arte inteira de um lado. */
  const regua = (lado) => el("label", { class: "regua", hidden: true }, el("span", {}, "Tamanho da arte deste lado"), el("input", { type: "range", min: ESCALA.menor, max: ESCALA.maior, step: 5, value: d.escala[lado], oninput: (e) => { virar(lado); mudar({ escala: { ...d.escala, [lado]: Number(e.target.value) } }); } }));
  const reguas = { 1: regua(1), 2: regua(2) };
  Object.assign(campos, direito.campos);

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
    const falta = oQueFalta(d, Boolean(logo)) ?? (d[d.lado2]?.arteId && !direito.arte() ? { campo: `criar_${d.lado2}`, erro: "A arte ainda está abrindo. Tente de novo em alguns segundos." } : null);
    mostrarErro(falta);
    if (falta) {
      recado(falta.erro);
      abrirLado(["logo", "nome"].includes(falta.campo) ? 1 : 2);
      campos[falta.campo].setAttribute("aria-invalid", "true");
      (campos[falta.campo].closest("label, .campo") ?? campos[falta.campo]).scrollIntoView({ block: "center" });
      campos[falta.campo].focus({ preventScroll: true });
      return;
    }
    if (!t.confere.checked) { recado("Confira a arte e marque a caixinha antes de continuar."); t.confere.scrollIntoView({ block: "center" }); t.confere.focus({ preventScroll: true }); return; }
    comprando = true;
    try {
      await letrasProntas();
      const arte = await paraJpeg(desenharMarca(d, logo, direito.arte()).canvas);
      await vestir(); // a foto do carrinho sai com a arte de agora
      a.escolhida = { registro: { id: crypto.randomUUID(), modelo: SUA_MARCA.modelo, titulo: SUA_MARCA.titulo, resumo: resumoDaMarca(d), medidas: MEDIDAS, criada: Date.now(), qtd: 0, preco, arte, foto: null } };
      await ajuda.colocarNoCarrinho(a);
    } catch (falha) { recado(falha.message); } finally { comprando = false; }
  }

  const letrasProntas = () => Promise.all(letrasDaMarca(d).map(carregarLetra));

  // ---------- a tela ----------
  t.giro = el("div", { class: "giro" });
  t.barras.push(ajuda.barraDeGiro(a));
  t.sozinha = ajuda.botaoGirarSozinha(a);
  t.sozinha.hidden = true;
  const contato = loja.contato?.telefone?.replace(/^55(?=\d{10,11}$)/, "");
  paineis[1].append(reguas[1],
    opcoes("", "modo", { logo: "Tenho a logo", nome: "Ainda não tenho" }, d.modo, (modo) => { comLogo.hidden = modo !== "logo"; mudar({ modo }); }), comLogo,
    el("div", { class: "campo" }, el("h2", {}, "Textos embaixo da logo"), el("small", {}, "Escreva só o que quiser. Cada linha tem a sua letra, tamanho e cor. Toque em uma linha na caneca para mexer nela.")),
    campo("nome", "Nome da empresa ou o seu (opcional, se já está na logo)", { maxlength: 50, placeholder: "Ex.: Clínica Bem Cuidar", autocomplete: "organization" }),
    campo("faz", "O que você faz (opcional)", { maxlength: 60 }), campo("registro", "Registro (opcional)", { maxlength: 40 }),
    campo("telefone", "WhatsApp ou telefone, com DDD (opcional)", { type: "tel", maxlength: 20, placeholder: "(65) 90000-0000", autocomplete: "tel-national" }),
    campo("site", "Site (opcional)", { maxlength: 60, inputmode: "url", autocapitalize: "none", placeholder: "suaempresa.com.br" }),
    campo("instagram", "Instagram (opcional)", { maxlength: 40, autocapitalize: "none", placeholder: "@suaempresa" }),
    el("label", {}, "Qual é a sua área?", el("small", {}, "Ajuda nas sugestões."), escolherArea), aviso,
    el("button", { type: "button", class: "escuro", onclick: () => abrirLado(2, true) }, "Continuar: escolher o lado direito"));
  paineis[2].append(reguas[2], direito.caixa);
  $("#personalizar").replaceChildren(
    el("a", { class: "volta", href: "#modelos" }, "Voltar às canecas"),
    el("div", { class: "prod marca" },
      el("div", { class: "palco" }, t.giro, el("div", { class: "ver" }, t.sozinha, el("button", { type: "button", class: "ver-perto", onclick: () => ajuda.verDePerto(a, "caneca") }, "Ver de perto")), t.barras[0], t.vivo),
      el("div", {},
        el("h1", { tabindex: "-1", style: "font-size:clamp(30px,4vw,42px)" }, "A sua marca na caneca"),
        el("p", { class: "preco" }, emReais(preco), " ", el("small", {}, "caneca de cerâmica, 350 ml, a partir de 1")),
        el("p", { class: "chamada" }, "De um lado, a sua logo e os seus dados. Do outro, uma arte criada para você: um nome, uma pessoa da equipe, uma frase, a sua cidade ou a sua imagem."),
        el("form", { class: "campos", novalidate: true, onsubmit: (e) => { e.preventDefault(); comprar(); } },
          el("div", { class: "abas-lado", role: "tablist", "aria-label": "Os dois lados da caneca" }, abas[1], abas[2]), paineis[1], paineis[2], t.avisos,
          el("div", { class: "ok" }, el("h2", {}, "Quantas canecas?"), faixas,
            el("div", { class: "lin quantas-marca" }, quantidade, el("div", {}, total, detalhe)),
            el("label", { class: "check" }, t.confere, "Conferi os textos, os nomes e os números, posso usar esta marca e aprovo a arte para impressão."), t.erro,
            el("div", { class: "lin" }, el("button", { class: "escuro largo", type: "submit" }, "Colocar no carrinho"))),
          (loja.vendas.empresas !== null || contato) && el("p", { class: "tent" }, "Precisa de 100 canecas ou mais? ",
            loja.vendas.empresas !== null ? el("a", { href: "#orcamento" }, "Peça um orçamento") : el("a", { href: `https://wa.me/55${contato}`, target: "_blank", rel: "noopener" }, "Fale com a gente no WhatsApp"))))),
    el("div", { class: "barra-compra" }, el("p", {}, el("small", {}, "Total"), totalDaBarra), t.comprar = el("button", { type: "button", class: "forte", onclick: comprar }, "Colocar no carrinho")));
  ajuda.ligarGiro(a);
  abrirLado(1);
  mostrarArea();
  contar(true);
  direito.mostrar();
  desenhar();
  daEmpresa.recuperar();
  letrasProntas().then(() => { if (ajuda.vale(a)) desenhar(0); });
}
