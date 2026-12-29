// Cupons, desconto por quantidade, kits, embalagem de presente e orçamento para empresas.

import { aviso, el, perguntar } from "./ui.js";
import { emPreco, lerPreco, precoDe } from "../lib/vitrine.js";
import { TIPOS_DE_CUPOM, descreverCupom } from "../ofertas.js";
import { escolherCanecas } from "./vitrine.js";
import { abrirJanela, botao, cabeca, campo, comBotao, escolha, mostrar, pedir, plural } from "./base.js";

let cupons = [];
let dados; // { vendas, vitrine, canecas }

export async function telaOfertas() {
  const [c, v] = await Promise.all([pedir({ acao: "cupons" }), pedir({ acao: "vendas" })]);
  cupons = c.cupons;
  dados = v;
  render();
}
async function salvar(vendas, texto) {
  dados.vendas = (await pedir({ acao: "vendas_salvar", vendas })).vendas;
  render();
  aviso(texto);
}
const reais = (centavos) => (centavos ? emPreco(centavos).slice(3) : centavos === 0 ? "0" : "");
/** Vazio vira null; 0 só quando faz sentido. */
function lerValor(entrada, comZero = false) {
  const v = entrada.value.trim();
  if (!v) return null;
  if (comZero && /^0+([.,]0{1,2})?$/.test(v)) return 0;
  const p = lerPreco(v);
  if (!p) { entrada.focus(); throw new Error("Escreva um valor como 9,90."); }
  return p;
}
const numero = (entrada) => (entrada.value.trim() ? Number(entrada.value) : null);
const hoje = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

const linkDoCupom = (c) => `https://www.canecafacil.com.br/?cupom=${c.codigo}`;

function linhaDoCupom(c) {
  const venceu = c.vence && c.vence < hoje();
  const esgotou = c.limite && c.usos >= c.limite;
  const [classe, estado] = !c.ativo ? ["cancelado", "Desligado"] : venceu ? ["cancelado", "Vencido"] : esgotou ? ["cancelado", "Esgotado"] : ["entregue", "Valendo"];
  return el("div", { class: "linha-oferta" }, el("div", { class: "quem" }, el("strong", {}, c.codigo),
    el("span", { class: "mini" }, [descreverCupom(c), `${c.usos}${c.limite ? ` de ${c.limite}` : ""} ${c.usos === 1 && !c.limite ? "uso" : "usos"}`, c.vendido && `${emReais(c.vendido)} vendidos`, c.vence && `vale até ${c.vence.split("-").reverse().join("/")}`, c.por_cliente && `${plural(c.por_cliente, "vez", "vezes")} por cliente`].filter(Boolean).join(", "))),
  el("span", { class: `st ${classe}` }, estado), botao("Editar", () => editarCupom(c)));
}

function editarCupom(c) {
  const novo = !c;
  const valor = el("input", { name: "valor", inputmode: "decimal", maxlength: 12, value: !c ? "" : c.tipo === "porcento" ? c.valor : reais(c.valor) });
  const linhaValor = el("label", { class: "campo" }, el("span", {}, ""), valor);
  const tipo = escolha("Tipo", Object.entries(TIPOS_DE_CUPOM), c?.tipo ?? "porcento", { name: "tipo", onchange: () => ajustar() });
  const ajustar = () => { const t = tipo.querySelector("select").value; linhaValor.firstChild.textContent = t === "porcento" ? "Quantos por cento" : "Valor em reais"; };
  const ativo = el("input", { type: "checkbox", checked: c?.ativo ?? true });
  const soNovo = el("input", { type: "checkbox", checked: c?.novo ?? false });
  const form = el("form", { onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const t = form.tipo.value;
    ({ cupons } = await pedir({ acao: "cupom_salvar", novo, cupom: { codigo: novo ? form.codigo.value : c.codigo, tipo: t, valor: t === "porcento" ? Number(valor.value.replace(",", ".")) : lerValor(valor),
      minimo: lerValor(form.minimo) ?? 0, limite: numero(form.limite), por_cliente: numero(form.por_cliente), vence: form.vence.value || null, novo: soNovo.checked, ativo: ativo.checked } }));
    fechar(); render(); aviso("Cupom salvo.");
  }); } }, el("div", { class: "grade-campos" },
    campo("Código que o cliente digita", { name: "codigo", value: c?.codigo ?? "", maxlength: 20, disabled: !novo, placeholder: "Ex.: BEMVINDO10", autocapitalize: "characters" }), tipo, linhaValor,
    campo("Compra mínima em canecas (R$)", { name: "minimo", inputmode: "decimal", value: reais(c?.minimo || null), required: false, placeholder: "Sem mínimo" }),
    campo("Vale até", { name: "vence", type: "date", value: c?.vence ?? "", required: false }),
    campo("Limite de pedidos", { name: "limite", type: "number", min: 1, value: c?.limite ?? "", required: false, placeholder: "Sem limite" }),
    campo("Vezes por cliente (CPF)", { name: "por_cliente", type: "number", min: 1, value: c ? c.por_cliente ?? "" : 1, required: false, placeholder: "Sem limite" })),
  el("label", { class: "marcar" }, soNovo, "Só para cliente novo (primeira compra)"),
  el("label", { class: "marcar" }, ativo, "Cupom ligado"),
  !novo && el("p", { class: "mini" }, `Link que já entra com o desconto: ${linkDoCupom(c)}`),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar cupom"), !novo && botao("Copiar link", () => navigator.clipboard.writeText(linkDoCupom(c)).then(() => aviso("Link copiado."), () => aviso("Não consegui copiar.", true))), !novo && botao("Excluir", async () => {
    if (!await perguntar({ titulo: `Excluir o cupom ${c.codigo}?`, texto: "Pedidos já feitos com ele não mudam.", ok: "Excluir", perigo: true })) return;
    ({ cupons } = await pedir({ acao: "cupom_excluir", codigo: c.codigo }));
    fechar(); render(); aviso("Cupom excluído.");
  }, { classe: "texto-perigo", desenho: "lixo" })));
  ajustar();
  const fechar = abrirJanela(novo ? "Novo cupom" : `Cupom ${c.codigo}`, form);
}

function cartaoQuantidade() {
  const { faixas, leve } = dados.vendas;
  const linhas = [0, 1, 2].map((i) => {
    const quantas = el("input", { type: "number", min: 2, max: 500, value: faixas[i]?.quantas ?? "", "aria-label": `Faixa ${i + 1}: a partir de quantas canecas` });
    const desconto = el("input", { type: "number", min: 1, max: 70, value: faixas[i]?.desconto ?? "", "aria-label": `Faixa ${i + 1}: por cento de desconto` });
    return { quantas, desconto, tela: el("div", { class: "faixa" }, "A partir de", quantas, "canecas:", desconto, "%") };
  });
  const l = el("input", { type: "number", min: 2, max: 20, value: leve?.leve ?? "", "aria-label": "Leve quantas" });
  const p = el("input", { type: "number", min: 1, max: 19, value: leve?.pague ?? "", "aria-label": "Pague quantas" });
  return el("form", { class: "cartao", onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const novas = linhas.map((x) => ({ quantas: numero(x.quantas), desconto: numero(x.desconto) })).filter((f) => f.quantas || f.desconto);
    if (novas.some((f) => !f.quantas || !f.desconto)) throw new Error("Preencha a quantidade e o desconto da faixa, ou deixe os dois vazios.");
    if (Boolean(l.value) !== Boolean(p.value) || (l.value && Number(p.value) >= Number(l.value))) throw new Error("Em leve e pague, o cliente precisa levar mais do que paga.");
    await salvar({ faixas: novas, leve: l.value ? { leve: Number(l.value), pague: Number(p.value) } : null }, novas.length || l.value ? "Oferta salva. Já vale na loja." : "Desconto por quantidade desligado.");
  }); } }, el("h2", {}, "Desconto por quantidade"), el("p", { class: "mini" }, "Deixe vazio para desligar. No leve e pague, saem de graça as canecas mais baratas do carrinho."),
  linhas.map((x) => x.tela), el("div", { class: "faixa" }, "Leve", l, "e pague", p),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar quantidade")));
}

function cartaoKits() {
  const { kits } = dados.vendas;
  const titulo = (id) => dados.canecas.find((c) => c.id === id)?.titulo;
  return el("section", { class: "cartao" }, el("h2", {}, "Kits"), el("p", { class: "mini" }, "Canecas que saem mais baratas juntas, como as do casal. O desconto entra sozinho quando todas estão no carrinho."),
    kits.map((k) => el("div", { class: "linha-oferta" }, el("div", { class: "quem" }, el("strong", {}, k.nome), el("span", { class: "mini" }, `${k.desconto}% em ${k.canecas.map((id) => titulo(id) ?? "caneca fora da loja").join(" + ")}`)),
      k.canecas.every(titulo) ? el("span", { class: "st entregue" }, "Valendo") : el("span", { class: "st cancelado" }, "Falta caneca"), botao("Editar", () => editarKit(k)))),
    el("div", { class: "botoes" }, botao("Novo kit", () => editarKit(null), { desenho: "criar" })));
}
function editarKit(k) {
  const escolhidas = escolherCanecas(k?.canecas ?? [], dados.canecas);
  const gravar = (kits, texto) => salvar({ kits }, texto).then(() => fechar());
  const outros = dados.vendas.kits.filter((x) => x !== k);
  const form = el("form", { onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const canecas = escolhidas.ler();
    if (canecas.length < 2 || canecas.length > 6) throw new Error("Escolha de 2 a 6 canecas.");
    await gravar([...outros, { id: k?.id ?? crypto.randomUUID(), nome: form.nome.value, desconto: Number(form.desconto.value), canecas }], "Kit salvo. Já vale na loja.");
  }); } }, el("div", { class: "grade-campos" }, campo("Nome do kit", { name: "nome", value: k?.nome ?? "", maxlength: 60, placeholder: "Ex.: Kit casal" }), campo("Desconto em %", { name: "desconto", type: "number", min: 1, max: 70, value: k?.desconto ?? 10 })),
  el("h3", {}, "Canecas do kit"), escolhidas.tela, el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar kit"),
    k && botao("Excluir kit", async () => { if (await perguntar({ titulo: `Excluir "${k.nome}"?`, texto: "As canecas continuam na loja.", ok: "Excluir", perigo: true })) await gravar(outros, "Kit excluído."); }, { classe: "texto-perigo", desenho: "lixo" })));
  const fechar = abrirJanela(k ? k.nome : "Novo kit", form);
}

function cartaoExtras() {
  const { presente, empresas } = dados.vendas;
  const comPresente = el("input", { type: "checkbox", checked: presente !== null });
  const comEmpresas = el("input", { type: "checkbox", checked: empresas !== null });
  const form = el("form", { class: "cartao", onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const valor = lerValor(form.presente, true);
    if (comPresente.checked && valor === null) { form.presente.focus(); throw new Error("Escreva quanto custa a embalagem. Use 0 para não cobrar."); }
    await salvar({ presente: comPresente.checked ? valor : null, empresas: comEmpresas.checked ? Number(form.empresas.value) || 10 : null }, "Salvo. Já vale na loja.");
  }); } }, el("h2", {}, "Presente e empresas"),
  el("label", { class: "marcar" }, comPresente, "Oferecer embalagem de presente com cartão"), campo("Preço da embalagem, por pedido (R$)", { name: "presente", inputmode: "decimal", value: reais(presente), required: false, placeholder: "9,90" }),
  el("label", { class: "marcar" }, comEmpresas, "Receber pedidos de orçamento de empresas e festas"), campo("A partir de quantas canecas", { name: "empresas", type: "number", min: 2, max: 1000, value: empresas ?? 10, required: false }),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar presente e empresas")));
  return form;
}

function render() {
  const menor = dados.canecas.length ? Math.min(...dados.canecas.map((c) => precoDe({ ...c, personalizar: c.personalizar || [] }, dados.vitrine))) : 0;
  mostrar("ofertas", "Cupons e ofertas", cabeca("Cupons e ofertas"),
    el("p", { class: "mini nota topo-nota" }, `Os descontos não se somam: vale sempre o maior.${menor ? ` A caneca mais barata custa ${emPreco(menor)}; confira se o desconto cobre os seus custos.` : ""}`),
    el("section", { class: "cartao" }, el("h2", {}, "Cupons"), cupons.length ? cupons.map(linhaDoCupom) : el("p", { class: "mini" }, "Nenhum cupom ainda."), el("div", { class: "botoes" }, botao("Novo cupom", () => editarCupom(null), { classe: "primario", desenho: "criar" }))),
    cartaoQuantidade(), cartaoKits(), cartaoExtras());
}
