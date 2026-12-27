// Tabela de preços, promoção e filtros da loja.

import { categoriasDe } from "../lib/categorias.js";
import { MAX_FILTROS, REGRAS, TIPOS_DE_PRECO, comPrecos, doFiltro, emPreco, lerPreco, normalizarVitrine, precoDe } from "../lib/vitrine.js";
import { urlArquivo } from "../lib/nuvem.js";
import { semAcento } from "../lib/texto.js";
import { aviso, el } from "./ui.js";
import { $, cabeca, campo, comBotao, link, mostrar, pedir } from "./base.js";

let vitrine;
let canecas = []; // as que estão no site, da mais nova para a mais antiga
let vendidas = [];
let editando = ""; // id do filtro aberto; "novo" para o que está sendo criado

let tela = "precos";
export const telaPrecos = () => telaVitrine("precos");
export const telaFiltros = () => telaVitrine("filtros");

async function telaVitrine(qual) {
  const r = await pedir({ acao: "vitrine" });
  ({ vitrine, canecas, vendidas } = r);
  editando = "";
  tela = qual;
  renderVitrine();
}

async function salvarVitrine(nova, texto) {
  vitrine = (await pedir({ acao: "vitrine_salvar", vitrine: normalizarVitrine(nova) })).vitrine;
  editando = "";
  renderVitrine();
  aviso(texto);
}

const comPreco = () => canecas.map((c) => ({ ...c, preco: precoDe(c, vitrine) }));
const quantasCanecas = (n) => (n === 1 ? "1 caneca" : `${n} canecas`);

/** Lista com busca para marcar canecas. `escolhidas` guarda a ordem em que foram marcadas. */
export function escolherCanecas(iniciais, todas = canecas) {
  let escolhidas = iniciais.filter((id) => todas.some((c) => c.id === id));
  const conta = el("p", { class: "mini", role: "status" });
  const lista = el("div", { class: "escolha" });
  const contar = () => { conta.textContent = `${escolhidas.length === 1 ? "1 escolhida" : `${escolhidas.length} escolhidas`}${todas.length > 60 ? ". Use a busca para achar as outras." : ""}`; };
  const mostrar = (busca = "") => {
    const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
    const achadas = todas.filter((c) => palavras.every((p) => semAcento([c.titulo, ...categoriasDe(c), ...(c.tags || [])].join(" ")).includes(p)));
    const ordem = palavras.length ? achadas : [...escolhidas.map((id) => todas.find((c) => c.id === id)), ...achadas.filter((c) => !escolhidas.includes(c.id))];
    lista.replaceChildren(...(ordem.length ? ordem.slice(0, Math.max(60, escolhidas.length)).map((c) => el("label", {},
      el("input", { type: "checkbox", checked: escolhidas.includes(c.id), onchange: (e) => {
        escolhidas = escolhidas.filter((id) => id !== c.id);
        if (e.target.checked) escolhidas.push(c.id);
        contar();
      } }), el("img", { loading: "lazy", src: urlArquivo(`${c.id}/miniatura.webp`), alt: "" }), el("span", {}, c.titulo))) : [el("p", { class: "mini" }, "Nenhuma caneca com essa busca.")]));
  };
  mostrar();
  contar();
  return { ler: () => escolhidas, tela: el("div", {},
    el("input", { type: "search", placeholder: "Buscar caneca", "aria-label": "Buscar caneca", oninput: (e) => mostrar(e.target.value), onkeydown: (e) => { if (e.key === "Enter") e.preventDefault(); } }), conta, lista) };
}

const categoriasDaLoja = () => [...new Set(canecas.flatMap(categoriasDe))].sort((a, b) => a.localeCompare(b));

function precoDigitado(form, nome) {
  const preco = lerPreco(form[nome].value);
  if (!preco) { form[nome].focus(); throw new Error("Escreva um preço entre R$ 1,00 e R$ 1.000,00, como 24,90."); }
  return preco;
}
const campoDePreco = (rotulo, nome, valor, ajuda) => el("label", { class: "campo" }, rotulo,
  el("input", { name: nome, inputmode: "decimal", maxlength: 12, value: valor ? emPreco(valor).slice(3) : "", placeholder: "24,90" }), ajuda && el("span", { class: "mini" }, ajuda));

function cartaoDePrecos() {
  const tipos = canecas.map((c) => [c, new Set(c.personalizar.map((p) => p.tipo)).size]);
  const conta = { sem: (n) => n === 0, um: (n) => n === 1, dois: (n) => n > 1 };
  return el("form", { class: "cartao", onsubmit: (e) => { e.preventDefault(); const form = e.target; comBotao(e.submitter, async () => {
    const novos = Object.fromEntries(Object.keys(TIPOS_DE_PRECO).map((t) => [t, precoDigitado(form, t)]));
    await salvarVitrine(comPrecos(vitrine, novos), "Preços salvos. Já valem na loja.");
  }); } },
  el("h2", {}, "Tabela de preços"),
  el("p", { class: "mini" }, "O preço vem de quantos tipos de personalização a caneca tem. Nome é um tipo; nome e foto do pet são dois."),
  el("div", { class: "grade-campos" }, Object.entries(TIPOS_DE_PRECO).map(([t, rotulo]) => campoDePreco(`${rotulo} (R$)`, t, vitrine.precos[t],
    conta[t] ? quantasCanecas(tipos.filter(([, n]) => conta[t](n)).length) : "Só para as que você escolher abaixo"))),
  el("div", { class: "botoes" }, el("button", { class: "primario", type: "submit" }, "Salvar preços")));
}

function cartaoDaPromocao() {
  const { categorias, canecas: marcadas } = vitrine.promocao;
  const escolha = escolherCanecas(marcadas);
  const todas = [...new Set([...categoriasDaLoja(), ...categorias])];
  const total = canecas.filter((c) => marcadas.includes(c.id) || categoriasDe(c).some((x) => categorias.includes(x))).length;
  return el("details", { class: "cartao" }, el("summary", {}, `Promoção: ${total ? quantasCanecas(total) : "nenhuma caneca"}`),
    el("form", { onsubmit: (e) => { e.preventDefault(); const form = e.target; comBotao(e.submitter, () => salvarVitrine(
      { ...vitrine, promocao: { categorias: new FormData(form).getAll("categoria"), canecas: escolha.ler() } }, "Promoção salva. Já vale na loja.")); } },
    el("p", { class: "mini" }, `As marcadas aqui saem por ${emPreco(vitrine.precos.promocao)}, a não ser que o preço normal já seja menor.`),
    el("h3", {}, "Categorias inteiras"),
    el("div", { class: "marcas" }, todas.map((c) => el("label", {}, el("input", { type: "checkbox", name: "categoria", value: c, checked: categorias.includes(c) }), c))),
    el("h3", {}, "Canecas"), escolha.tela,
    el("div", { class: "botoes" }, el("button", { class: "primario", type: "submit" }, "Salvar promoção"))));
}

function formDoFiltro(f) {
  const lugar = el("div");
  let ler = () => undefined;
  const opcoes = (nome, rotulo, lista, valor) => el("label", { class: "campo" }, rotulo, el("select", { name: nome }, lista.map((v) => el("option", { value: v, selected: v === valor }, v))));
  const trocar = (regra) => {
    const atual = regra === f.regra ? f.valor : undefined;
    ler = () => undefined;
    lugar.replaceChildren();
    const tipo = REGRAS[regra].valor;
    if (tipo === "preco") { lugar.append(campoDePreco("Preço (R$)", "valor", atual)); ler = (form) => precoDigitado(form, "valor"); }
    if (tipo === "quantas") { lugar.append(el("label", { class: "campo" }, "Quantas canecas", el("input", { name: "valor", type: "number", min: 1, max: 200, required: true, value: atual ?? 40 }))); ler = (form) => Number(form.valor.value); }
    if (tipo === "categoria") { lugar.append(opcoes("valor", "Categoria", [...new Set([...categoriasDaLoja(), atual].filter(Boolean))], atual)); ler = (form) => form.valor.value; }
    if (tipo === "tag") {
      const tags = [...new Set(canecas.flatMap((c) => c.tags || []))].sort((a, b) => a.localeCompare(b));
      lugar.append(el("label", { class: "campo" }, "Tag", el("input", { name: "valor", list: "tags-da-loja", maxlength: 40, required: true, value: atual ?? "" })), el("datalist", { id: "tags-da-loja" }, tags.map((t) => el("option", { value: t }))));
      ler = (form) => form.valor.value;
    }
    if (tipo === "canecas") { const escolha = escolherCanecas(atual ?? []); lugar.append(escolha.tela); ler = escolha.ler; }
  };
  trocar(f.regra);
  return el("form", { class: "filtro-form", onsubmit: (e) => { e.preventDefault(); const form = e.target; comBotao(e.submitter, async () => {
    const novo = { ...f, nome: form.nome.value.trim(), regra: form.regra.value, valor: ler(form) };
    if (!novo.nome) throw new Error("Dê um nome ao filtro.");
    const existe = vitrine.filtros.some((x) => x.id === f.id);
    await salvarVitrine({ ...vitrine, filtros: existe ? vitrine.filtros.map((x) => (x.id === f.id ? novo : x)) : [...vitrine.filtros, novo] }, `Filtro ${novo.nome} salvo.`);
  }); } },
  el("div", { class: "grade-campos" }, campo("Nome que aparece na loja", { name: "nome", maxlength: 40, value: f.nome }),
    el("label", { class: "campo" }, "O que ele mostra", el("select", { name: "regra", onchange: (e) => trocar(e.target.value) }, Object.entries(REGRAS).map(([r, { titulo }]) => el("option", { value: r, selected: r === f.regra }, titulo))))),
  lugar,
  el("div", { class: "botoes" }, el("button", { class: "primario", type: "submit" }, "Salvar filtro"),
    el("button", { type: "button", onclick: () => { editando = ""; renderVitrine(); } }, "Cancelar")));
}

function linhaDoFiltro(f, i, modelos) {
  const total = doFiltro(modelos, f, vendidas).length;
  const { titulo, valor } = REGRAS[f.regra];
  const detalhe = valor === "preco" ? `: ${emPreco(f.valor)}` : ["categoria", "tag"].includes(valor) ? `: ${f.valor}` : "";
  const estado = !f.ativo ? "escondido" : total ? quantasCanecas(total) : f.regra === "vendidas" ? "aparece quando houver vendas" : "não aparece, está sem canecas";
  const mover = (passo) => (e) => comBotao(e.currentTarget, () => {
    const filtros = [...vitrine.filtros];
    [filtros[i], filtros[i + passo]] = [filtros[i + passo], filtros[i]];
    return salvarVitrine({ ...vitrine, filtros }, "Ordem salva.");
  });
  let certeza = false;
  return el("div", { class: "gente" }, el("div", { class: "sobre" }, el("strong", {}, f.nome), el("p", { class: "mini" }, `${titulo}${detalhe}. ${estado[0].toUpperCase()}${estado.slice(1)}.`)),
    el("button", { type: "button", disabled: i === 0, "aria-label": `Subir ${f.nome}`, onclick: mover(-1) }, "↑"),
    el("button", { type: "button", disabled: i === vitrine.filtros.length - 1, "aria-label": `Descer ${f.nome}`, onclick: mover(1) }, "↓"),
    el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, () => salvarVitrine(
      { ...vitrine, filtros: vitrine.filtros.map((x) => (x.id === f.id ? { ...x, ativo: !x.ativo } : x)) }, f.ativo ? `${f.nome} saiu da loja.` : `${f.nome} voltou para a loja.`)) }, f.ativo ? "Esconder" : "Mostrar"),
    el("button", { type: "button", onclick: () => { editando = f.id; renderVitrine(); } }, "Editar"),
    el("button", { type: "button", onclick: (e) => {
      if (!certeza) { certeza = true; e.currentTarget.textContent = "Excluir mesmo?"; return; }
      comBotao(e.currentTarget, () => salvarVitrine({ ...vitrine, filtros: vitrine.filtros.filter((x) => x.id !== f.id) }, `Filtro ${f.nome} excluído.`));
    } }, "Excluir"),
    editando === f.id && formDoFiltro(f));
}

/** `tela`: "precos" ou "filtros". */
function renderVitrine() {
  if (tela === "precos") {
    const proprios = canecas.filter((c) => c.preco_proprio).length;
    mostrar("precos", "Preços e promoção", cabeca("Preços e promoção", link("Preço de um produto só", "#produtos")), cartaoDePrecos(), cartaoDaPromocao(),
      proprios > 0 && el("p", { class: "mini nota" }, `${quantasCanecas(proprios)} com preço próprio, que vale no lugar da tabela. Mude em Produtos.`));
    return;
  }
  const modelos = comPreco();
  mostrar("filtros", "Filtros da loja", cabeca("Filtros da loja"), el("div", { class: "cartao" },
    el("p", { class: "mini" }, "São os botões que o cliente usa para achar uma caneca. Aparecem nesta ordem. Filtro sem nenhuma caneca fica fora da loja sozinho."),
    vitrine.filtros.map((f, i) => linhaDoFiltro(f, i, modelos)),
    editando === "novo" ? formDoFiltro({ id: crypto.randomUUID(), nome: "", regra: "categoria", ativo: true })
      : el("div", { class: "botoes" }, el("button", { type: "button", class: "primario", disabled: vitrine.filtros.length >= MAX_FILTROS, onclick: () => { editando = "novo"; renderVitrine(); } }, "Novo filtro"))));
  $(".filtro-form [name=nome]")?.focus();
}
