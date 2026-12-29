// Lado 2 da caneca de empresas: escolher uma arte pronta ou pedir uma nova para a IA. Faz parte da tela de marca.js.

import { aparelho, el, lembrar, pedir, recado } from "./base.js";
import { prepararArte } from "./arte-empresa.js";
import { ARTES_POR_DIA, ENFEITES, MAX_IDEIA, TIPOS_DE_ARTE, TRACOS, arquivoDaArte } from "./artes-prontas.js";
import { clarearFundo } from "./lib/branco.js";
import { SUPABASE, urlArquivo } from "./lib/nuvem.js";

const miniatura = (id) => `${SUPABASE}/storage/v1/render/image/public/caneca-facil/${arquivoDaArte(id)}?width=280&quality=70`;
const listas = new Map(); // "cidade:mt-cuiaba" → [{ id, traco }]
const abertas = new Map(); // id → arte preparada
const lerMinhas = () => { try { const v = JSON.parse(lembrar("caneca-marca-artes")); return Array.isArray(v) ? v : []; } catch { return []; } };

async function abrirArte(id) {
  if (abertas.has(id)) return abertas.get(id);
  const r = await fetch(urlArquivo(arquivoDaArte(id))).catch(() => null);
  if (!r?.ok) throw new Error("Não consegui abrir essa arte. Confira a internet ou escolha outra.");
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
 * `d`: o rascunho. `mudar(mudancas)`: guarda e desenha. `trocou()`: o tipo ou a cidade mudou. `vale()`: a tela ainda está aberta.
 * Devolve { caixa, campos, arte(), mostrar() }.
 */
export function escolhaDeArte({ d, opcoes, mudar, trocou, virar, vale }) {
  const campos = {};
  let arte = null, criando = false;
  const chave = () => ({ enfeite: d.enfeite, cidade: d.cidade, area: d.area, livre: "minhas" })[d.arte];
  const codigo = () => `${d.arte}:${chave()}`;

  // ---------- as artes prontas ----------
  const galeria = el("div", { class: "artes-prontas", role: "radiogroup", "aria-label": "Artes prontas" });
  const situacao = el("p", { class: "tent", role: "status" });
  function mostrarGaleria() {
    const lista = listas.get(codigo()) ?? [];
    galeria.hidden = !lista.length;
    galeria.replaceChildren(...lista.map((x, i) => el("label", {}, el("input", { type: "radio", name: "arteId", value: x.id, checked: x.id === d.arteId, "aria-label": `Arte ${i + 1}, ${TRACOS[x.traco] ?? ""}`, onchange: () => { virar(2); usar(x.id); } }),
      el("img", { src: miniatura(x.id), alt: "", width: 140, height: 106, loading: "lazy", decoding: "async", onerror: (e) => { const direto = urlArquivo(arquivoDaArte(x.id)); if (e.target.src !== direto) e.target.src = direto; } }), el("small", {}, TRACOS[x.traco] ?? ""))));
    campos.criar.textContent = lista.length ? "Criar outra arte" : "Criar a arte";
    campos.criar.className = lista.length ? "" : "forte";
    situacao.textContent = d.arte === "cidade" && !d.cidade ? "" : lista.length ? "Toque em uma arte para usar na sua caneca." : d.arte === "livre" ? "" : "Ainda não temos uma arte pronta aqui. Crie a primeira: leva até um minuto.";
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
  /** Busca as artes do que está escolhido e já põe uma na caneca. */
  async function carregar() {
    const qual = codigo();
    if (d.arte === "livre") listas.set(qual, lerMinhas());
    else if (chave() && !listas.has(qual)) {
      situacao.textContent = "Procurando artes prontas…";
      galeria.hidden = true;
      const r = await pedir({ acao: "artes_de_empresas", tipo: d.arte, chave: chave() }).catch(() => null);
      if (r) listas.set(qual, r.artes);
      if (!vale() || qual !== codigo()) return;
    }
    // a arte do modelo escolhido continua valendo, mesmo se já saiu da lista
    if (d.arteId && d.arteId === d.exemplo?.arteId && !(listas.get(qual) ?? []).some((x) => x.id === d.arteId)) listas.set(qual, [{ id: d.arteId, traco: d.traco }, ...(listas.get(qual) ?? [])]);
    const lista = listas.get(qual) ?? [], minha = lista.find((x) => x.id === d.arteId) ?? lista.find((x) => x.traco === d.traco) ?? lista[0];
    if (minha) usar(minha.id); else { arte = null; mudar({ arteId: "" }); }
    mostrarGaleria();
  }

  // ---------- o que desenhar ----------
  const enfeites = el("div", {}, opcoes("Qual enfeite?", "enfeite", ENFEITES, d.enfeite, (enfeite) => { virar(2); arte = null; mudar({ enfeite, arteId: "" }); carregar(); }));

  const sugestoes = el("div", { class: "frases", role: "group", "aria-label": "Cidades encontradas" });
  let cidades = null, achadas = [];
  function escolherCidade(c) {
    campos.cidade.value = `${c.nome}, ${c.uf}`;
    sugestoes.replaceChildren();
    virar(2);
    arte = null;
    mudar({ cidade: c.chave, nomeDaCidade: `${c.nome}, ${c.uf}`, arteId: "" });
    trocou();
    carregar();
  }
  async function procurar() {
    const digitado = campos.cidade.value;
    if (d.cidade && digitado !== d.nomeDaCidade) { arte = null; mudar({ cidade: "", nomeDaCidade: "", arteId: "" }); mostrarGaleria(); }
    try { cidades ??= await import("./cidades.js"); } catch { cidades = null; recado("Não consegui abrir a lista de cidades. Confira a internet."); return; }
    if (digitado !== campos.cidade.value || d.cidade) return;
    achadas = cidades.acharCidades(digitado);
    sugestoes.replaceChildren(...achadas.map((c) => el("button", { type: "button", onclick: () => escolherCidade(c) }, `${c.nome}, ${c.uf}`)),
      ...(!achadas.length && digitado.trim().length > 2 ? [el("p", { class: "tent" }, "Não achei essa cidade. Confira como se escreve.")] : []));
  }
  campos.cidade = el("input", { name: "cidade", value: d.cidade ? d.nomeDaCidade : "", maxlength: 60, autocomplete: "off", placeholder: "Ex.: Cuiabá", oninput: procurar, onfocus: () => virar(2),
    onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); if (!d.cidade && achadas.length) escolherCidade(achadas[0]); } } });
  const cidade = el("div", { class: "campo" }, el("label", {}, "Cidade da empresa", campos.cidade), sugestoes);

  campos.ideia = el("textarea", { name: "ideia", rows: 3, maxlength: MAX_IDEIA, placeholder: "Ex.: um caminhão na estrada com o pôr do sol e ipês amarelos", onfocus: () => virar(2), oninput: () => mudar({ ideia: campos.ideia.value }) }, d.ideia);
  const ideia = el("label", {}, "Conte a sua ideia", el("small", {}, "Só o desenho. Nomes e frases você escreve mais abaixo, e saem com a letra certa."), campos.ideia);

  // ---------- criar ----------
  const andamento = el("i"), progresso = el("div", { class: "criando", hidden: true, role: "status" }, "Desenhando. Leva até um minuto, e você pode continuar preenchendo.", el("div", { class: "barra" }, andamento));
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const tracos = opcoes("Estilo do desenho novo", "traco", TRACOS, d.traco, (traco) => mudar({ traco }));
  async function criar() {
    if (criando) return;
    const reclamar = (texto, onde) => { erro.textContent = texto; erro.hidden = false; onde?.focus(); };
    erro.hidden = true;
    if (d.arte === "cidade" && !d.cidade) return reclamar("Escreva a cidade e toque no nome dela na lista.", campos.cidade);
    if (d.arte === "livre" && d.ideia.trim().length < 4) return reclamar("Conte a sua ideia com um pouco mais de detalhes.", campos.ideia);
    criando = campos.criar.disabled = true;
    progresso.hidden = false;
    virar(2);
    const inicio = Date.now(), relogio = setInterval(() => { andamento.style.width = `${95 * (1 - Math.exp((inicio - Date.now()) / 22000))}%`; }, 300), qual = codigo();
    try {
      const { arte: nova } = await pedir({ acao: "arte_de_empresa", tipo: d.arte, chave: chave(), traco: d.traco, ideia: d.ideia, aparelho });
      if (qual === "livre:minhas") lembrar("caneca-marca-artes", JSON.stringify([nova, ...lerMinhas()].slice(0, 12)));
      listas.set(qual, [nova, ...(listas.get(qual) ?? [])]);
      if (vale() && qual === codigo()) { d.arteId = nova.id; mostrarGaleria(); await usar(nova.id); recado("A arte ficou pronta e já está na caneca."); }
    } catch (falha) { if (vale()) reclamar(falha.message); } finally {
      clearInterval(relogio);
      criando = campos.criar.disabled = false;
      progresso.hidden = true;
      andamento.style.width = "0";
    }
  }
  campos.criar = el("button", { type: "button", onclick: criar }, "Criar a arte");

  function mostrar() {
    enfeites.hidden = d.arte !== "enfeite";
    cidade.hidden = d.arte !== "cidade";
    ideia.hidden = d.arte !== "livre";
    erro.hidden = true;
    carregar();
  }
  const tipos = opcoes("O que desenhar?", "arte", TIPOS_DE_ARTE, d.arte, (tipo) => { virar(2); arte = null; mudar({ arte: tipo, arteId: "" }); trocou(); mostrar(); });
  const caixa = el("div", { class: "campo escolher-arte" }, tipos, enfeites, cidade, ideia, situacao, galeria, tracos,
    el("div", { class: "criar-arte" }, campos.criar, el("small", {}, `Até ${ARTES_POR_DIA} artes novas por dia, sem custo. A inteligência artificial recebe só o pedido do desenho.`)), progresso, erro);
  /** Outro ponto da tela escolheu o tipo: marca o botão dele. */
  const marcarTipo = () => { for (const r of tipos.querySelectorAll("input")) r.checked = r.value === d.arte; };
  return { caixa, campos, arte: () => (d.arteId ? arte : null), mostrar: () => { marcarTipo(); mostrar(); } };
}
