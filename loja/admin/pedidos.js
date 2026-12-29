// Pedidos: a lista e a página de cada um.

import { abrirImpressao, imprimirLote } from "./impressao.js";
import { aviso, el, icone, perguntar } from "./ui.js";
import { contarNoMenu } from "./menu.js";
import { normalizarConfig } from "../lib/acervo.js";
import { baixarJpg } from "../lib/imagem.js";
import { urlArquivo } from "../lib/nuvem.js";
import { semAcento } from "../lib/texto.js";
import { lerPreco } from "../lib/vitrine.js";
import { arteComNome } from "../arte-empresa.js";
import { SUA_MARCA, emReais } from "../carrinho.js";
import { buscarCep } from "../cep.js";
import { NA_OFICINA, SITUACOES, UFS, aRefazer, diasQueFaltam, digitos, emPlanilha, pagoEm, prazoEscrito, proxima } from "../pedido.js";
import { imprimirEtiquetas } from "./etiquetas.js";
import { cartaoDeEnvio } from "./fiscal.js";
import { abrirJanela, aosPoucos, baixarTexto, botao, cabeca, campo, campoDeBusca, cep, comBotao, comResultado, cpf, data, endereco, escolha, freteEscrito, link, mostrar, pedir, plural, telefone, uso, vazio } from "./base.js";

let pedidos = [];
let filtro = "";
let busca = "";
let emailLigado = false;
let prazo = null; // dias úteis para produzir, escrito em Preços e promoção
let marcados = new Set(); // na etapa aberta

/** Lê todos os pedidos, do mais novo para o mais antigo, e atualiza o número no menu. */
export async function lerPedidos() {
  const r = await pedir({ acao: "pedidos" });
  ({ pedidos, emailLigado, prazo = null } = r);
  contarNoMenu("pedidos", pedidos.filter((p) => p.situacao === "novo" || NA_OFICINA.includes(p.situacao) || aRefazer(p).length).length);
  return pedidos;
}

const canecas = (p) => p.itens.reduce((n, i) => n + i.qtd, 0);
export const selo = (p) => el("span", { class: `st ${p.situacao}` }, SITUACOES[p.situacao].equipe);
const foto = (i) => el("img", { src: i.modelo === SUA_MARCA.modelo ? "../img/sua-marca.webp" : urlArquivo(`${i.modelo}/miniatura.webp`), alt: "", loading: "lazy", onerror: (e) => { e.target.style.visibility = "hidden"; } });

const propria = (p) => p.extras?.frete?.id === 9001; // Cuiabá e Várzea Grande
const faltam = (p) => diasQueFaltam(p, prazo);
/** Atrasado, vence hoje, e canecas a refazer: o que precisa de atenção no pedido. */
function sinais(p) {
  const n = faltam(p), refazer = aRefazer(p).reduce((s, r) => s + r.qtd, 0);
  return [n !== null && el("span", { class: `prazo ${n < 0 ? "atrasado" : n < 2 ? "perto" : ""}` }, prazoEscrito(n)), refazer > 0 && el("span", { class: "prazo atrasado" }, `Refazer ${plural(refazer, "caneca", "canecas")}`)].filter(Boolean);
}
export const atrasados = (lista) => lista.filter((p) => faltam(p) < 0 && faltam(p) !== null).length;

/** Uma linha que abre o pedido. */
export const linhaDoPedido = (p) => el("a", { class: "linha-pedido", href: `#pedido=${p.id}` },
  el("span", { class: "fotos-pedido" }, p.itens.slice(0, 3).map(foto)),
  el("span", { class: "quem" }, el("strong", {}, `${p.numero}: ${p.cliente.nome}`), el("span", { class: "mini" }, `${data(p.criado_em)}, ${plural(canecas(p), "caneca", "canecas")}, ${p.endereco.cidade}/${p.endereco.uf}${p.teste ? ", teste" : ""}`), sinais(p)),
  el("span", { class: "valor" }, emReais(p.total + (p.frete || 0))), selo(p));

const acha = (p, texto) => {
  const alvo = semAcento([p.numero, p.cliente.nome, p.cliente.email, p.cliente.cpf, p.cliente.whatsapp, p.endereco.cidade, p.rastreio, ...p.itens.map((i) => i.titulo)].join(" "));
  const numeros = digitos(texto); // CPF e telefone digitados com pontos e traços
  return semAcento(texto).split(/\s+/).filter(Boolean).every((t) => alvo.includes(t)) || (numeros.length > 3 && /^[\d\s().-]+$/.test(texto) && alvo.includes(numeros));
};

function baixarPedidos(lista) {
  baixarTexto("pedidos-caneca-facil.csv", emPlanilha([
    ["Pedido", "Data", "Situação", "Teste", "Cliente", "CPF", "WhatsApp", "E-mail", "Canecas", "Produtos", "Desconto", "Cupom", "Frete", "Total", "Rastreio", "Endereço", "Cidade", "UF", "CEP"],
    ...lista.map((p) => [p.numero, data(p.criado_em), SITUACOES[p.situacao].equipe, p.teste ? "sim" : "não", p.cliente.nome, cpf(p.cliente.cpf), telefone(p.cliente.whatsapp), p.cliente.email,
      emReais(p.total), p.itens.map((i) => `${i.qtd} x ${i.titulo}`).join(", "), emReais(p.extras?.desconto ?? 0), p.extras?.cupom ?? "", freteEscrito(p.frete), emReais(p.total + (p.frete || 0)), p.rastreio, endereco(p.endereco).split("\nCEP")[0].replace("\n", ", "), p.endereco.cidade, p.endereco.uf, cep(p.endereco.cep)]),
  ]));
}

/** No computador, o próximo passo do pedido fica na própria lista. */
function linhaComAcao(p, aoMarcar) {
  const seguinte = proxima(p.situacao);
  const naFila = filtro && p.situacao !== filtro; // está aqui só por causa da caneca a refazer
  return el("div", { class: `pedido-rapido${aoMarcar ? " com-marca" : ""}` },
    aoMarcar && el("input", { type: "checkbox", checked: marcados.has(p.id), "aria-label": `Marcar o pedido ${p.numero}`, onchange: (e) => { if (e.target.checked) marcados.add(p.id); else marcados.delete(p.id); aoMarcar(); } }),
    linhaDoPedido(p),
    naFila ? botao("Já refiz", () => fecharRefazer(p), { nome: `Já refiz: pedido ${p.numero}` })
      : seguinte && botao(SITUACOES[p.situacao].acao, () => avancar([p]), { nome: `${SITUACOES[p.situacao].acao}: pedido ${p.numero}` }));
}

const recarregar = async () => { const altura = scrollY; await telaPedidos(); scrollTo(0, altura); };

async function fecharRefazer(p) {
  for (const { i } of aRefazer(p)) await pedir({ acao: "refazer", id: p.id, feita: i });
  await recarregar();
  aviso(`Pedido ${p.numero}: caneca refeita.`);
}

/** Leva um ou vários pedidos da mesma etapa para a seguinte. */
async function avancar(lista) {
  const { situacao } = lista[0], seguinte = proxima(situacao), { acao } = SITUACOES[situacao];
  const um = lista.length === 1 && lista[0];
  const avisa = emailLigado && !SITUACOES[seguinte].interna;
  const comCodigo = um && seguinte === "enviado" && !propria(um);
  const semCodigo = seguinte === "enviado" && !um ? lista.filter((p) => !propria(p) && !p.rastreio).length : 0;
  const resposta = await perguntar({
    titulo: um ? `${acao}: pedido ${um.numero}?` : `${acao}: ${lista.length} pedidos?`, ok: acao,
    texto: `${um ? um.cliente.nome : lista.map((p) => p.numero).join(", ")}.${avisa ? ` ${um ? "O cliente é avisado" : "Os clientes são avisados"} por e-mail.` : ""}${comCodigo ? " Escreva o código de rastreio, se tiver." : ""}${semCodigo ? ` ${plural(semCodigo, "pedido está", "pedidos estão")} sem código de rastreio.` : ""}`,
    ...(comCodigo && { campo: um.rastreio, maximo: 60 }),
  });
  if (resposta === false || resposta === null) return;
  let semEmail = 0;
  const falhas = [];
  for (const p of lista) {
    try { if ((await pedir({ acao: "mudar", id: p.id, situacao: seguinte, avisar: avisa, ...(comCodigo && { rastreio: resposta }) })).email === "falhou") semEmail++; } catch (e) { falhas.push(`${p.numero}: ${e.message}`); }
    marcados.delete(p.id);
  }
  await recarregar();
  const feitos = lista.length - falhas.length;
  if (falhas.length) aviso(`${feitos} de ${lista.length} mudaram. ${falhas[0]}`, true);
  else if (semEmail) aviso(`Salvo, mas ${semEmail === 1 ? "um e-mail não saiu" : `${semEmail} e-mails não saíram`}.`, true);
  else aviso(um ? `Pedido ${um.numero} agora está em "${SITUACOES[seguinte].equipe}".` : `${feitos} pedidos agora estão em "${SITUACOES[seguinte].equipe}".`);
}

/** As artes dos pedidos marcados, uma folha atrás da outra. De pedido com caneca a refazer, só ela. */
async function imprimirArtes(lista) {
  const artes = [];
  let config;
  for (const p of lista) {
    const r = await pedir({ acao: "pedido", id: p.id });
    config = normalizarConfig(r.config);
    const abertas = aRefazer(r.pedido);
    if (abertas.length) for (const x of abertas) artes.push(...folhasDoItem(r.pedido.itens[x.item], x));
    else for (const i of r.pedido.itens) artes.push(...folhasDoItem(i));
  }
  const folhas = await imprimirLote(artes, config);
  aviso(`${plural(artes.reduce((s, a) => s + a.copias, 0), "arte", "artes")} em ${plural(folhas, "folha", "folhas")}.`);
}

// o que dá para fazer com vários pedidos de uma vez, em cada etapa
const EM_LOTE = {
  pago: ["Imprimir artes", imprimirArtes, "imprimir"],
  producao: ["Imprimir de novo", imprimirArtes, "imprimir"],
  produzido: ["Imprimir etiquetas", imprimirEtiquetas, "etiqueta"],
  embalado: ["Imprimir etiquetas", imprimirEtiquetas, "etiqueta"],
};
const DICAS = {
  pago: "Marque os pedidos, imprima as artes e passe todos para produção.",
  producao: "Prense e confira cada caneca. Se uma sair com defeito, abra o pedido e use Refazer.",
  produzido: "Abra cada pedido para emitir a nota e comprar a etiqueta. Depois marque todos aqui e imprima as etiquetas.",
  embalado: "Tudo pronto para sair.",
};

/** Entrega própria: endereço à vista, com mapa e conversa. */
const linhaDeEntrega = (p, aoMarcar) => el("div", { class: "entrega" }, linhaComAcao(p, aoMarcar),
  el("p", { class: "mini" }, endereco(p.endereco).replaceAll("\n", ", ")),
  el("div", { class: "botoes" }, link("Mapa", `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco(p.endereco).replaceAll("\n", ", "))}`, { fora: true }), link("WhatsApp", conversa(p, "sai para entrega hoje"), { desenho: "conversa", fora: true })));

export async function telaPedidos() {
  await lerPedidos();
  marcados = new Set([...marcados].filter((id) => pedidos.some((p) => p.id === id)));
  const chips = el("div", { class: "filtros", role: "group", "aria-label": "Etapa" });
  const daEtapa = (s) => pedidos.filter((p) => !s || p.situacao === s || (s === "pago" && !["novo", "producao", "cancelado"].includes(p.situacao) && aRefazer(p).length));
  const achados = () => {
    const lista = daEtapa(filtro).filter((p) => acha(p, busca));
    return NA_OFICINA.includes(filtro) ? lista.sort((a, b) => new Date(pagoEm(a)) - new Date(pagoEm(b))) : lista; // na oficina, o mais antigo primeiro
  };
  const { lugar, atualizar } = comResultado(() => {
    const lista = achados();
    if (!lista.length) return pedidos.length ? el("p", { class: "mini" }, filtro && !busca ? "Nenhum pedido nesta etapa." : "Nenhum pedido encontrado.") : vazio("Nenhum pedido ainda", "Os pedidos feitos na loja aparecem aqui.");
    const seguinte = proxima(filtro);
    if (!filtro || !seguinte || filtro === "novo") return el("div", { class: "cartao lista" }, aosPoucos(lista, (p) => linhaComAcao(p)));
    for (const id of marcados) if (!lista.some((p) => p.id === id)) marcados.delete(id);
    const escolhidos = () => lista.filter((p) => marcados.has(p.id));
    const [rotulo, agir, desenho] = EM_LOTE[filtro] ?? [];
    const passar = botao(SITUACOES[filtro].acao, () => { const vao = escolhidos().filter((p) => p.situacao === filtro); if (!vao.length) throw new Error("Estes pedidos estão aqui só para refazer. Use Já refiz."); return avancar(vao); }, { classe: rotulo ? "" : "primario" });
    const fazer = rotulo && botao(rotulo, () => agir(escolhidos()), { classe: "primario", desenho });
    const todos = el("input", { type: "checkbox", onchange: () => { marcados = new Set(todos.checked ? lista.map((p) => p.id) : []); for (const c of corpo.querySelectorAll(".com-marca > input")) c.checked = todos.checked; contar(); } });
    const conta = el("span", {});
    const contar = () => {
      const n = escolhidos().length;
      todos.checked = n === lista.length;
      todos.indeterminate = n > 0 && n < lista.length;
      conta.textContent = n ? `${plural(n, "marcado", "marcados")}, ${plural(escolhidos().reduce((s, p) => s + canecas(p), 0), "caneca", "canecas")}` : "Marcar todos";
      for (const b of [passar, fazer]) if (b) b.disabled = !n;
    };
    const grupo = (titulo, itens, linha) => itens.length > 0 && el("section", { class: "cartao lista" }, titulo && el("h2", {}, titulo), aosPoucos(itens, (p) => linha(p, contar), 500));
    const minhas = filtro === "embalado" ? lista.filter(propria).sort((a, b) => `${a.endereco.cidade} ${a.endereco.bairro}`.localeCompare(`${b.endereco.cidade} ${b.endereco.bairro}`)) : [];
    const corpo = el("div", {}, grupo(filtro === "embalado" ? "Correios e Jadlog" : "", lista.filter((p) => !minhas.includes(p)), linhaComAcao), grupo("Suas entregas, por bairro", minhas, linhaDeEntrega));
    contar();
    return el("div", {}, DICAS[filtro] && el("p", { class: "mini dica-etapa" }, DICAS[filtro]),
      el("div", { class: "barra-lote" }, el("label", { class: "marcar" }, todos, conta), el("div", { class: "botoes" }, fazer, passar)), corpo);
  });
  const renderChips = () => chips.replaceChildren(...[["", `Todos (${pedidos.length})`], ...Object.entries(SITUACOES).map(([s, { equipe }]) => [s, `${equipe} (${daEtapa(s).length})`])]
    .map(([s, rotulo]) => el("button", { type: "button", "aria-pressed": String(s === filtro), onclick: (e) => { filtro = s; marcados.clear(); for (const b of chips.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); atualizar(); } }, rotulo)));
  renderChips();
  const tarde = atrasados(pedidos);
  mostrar("pedidos", "Pedidos", cabeca("Pedidos", botao("Baixar planilha", () => baixarPedidos(achados()), { desenho: "baixar" }), botao("Atualizar", telaPedidos)),
    tarde > 0 && el("div", { class: "aviso alerta" }, el("p", {}, `${plural(tarde, "pedido passou", "pedidos passaram")} do prazo de produção.`)),
    pedidos.length > 0 && el("div", { class: "filtros-lista" }, campoDeBusca("Buscar número, nome, CPF ou telefone", busca, (v) => { busca = v; atualizar(); })),
    pedidos.length > 0 && chips, lugar);
}

// ---------- um pedido ----------
const carregarArte = (url) => async () => {
  const r = await fetch(url).catch(() => null);
  if (!r?.ok) throw new Error("O link da arte venceu. Atualize a página e tente de novo.");
  return r.blob();
};

/** O que imprimir de um item: a arte dele ou, no lote de nomes, uma arte para cada pessoa. `refazer`: { qtd, nome }, só essa caneca. */
function folhasDoItem(i, refazer) {
  if (!i.nomes) return [{ carregar: carregarArte(i.arte), medidas: i.medidas, copias: refazer?.qtd ?? i.qtd }];
  let base; // uma vez só para o lote inteiro
  const buscar = carregarArte(i.nomes.base);
  return (refazer ? [i.nomes.lista[refazer.nome]] : i.nomes.lista).filter(Boolean).map((pessoa) => ({
    carregar: async () => arteComNome(await (base ??= buscar().catch((erro) => { base = null; throw erro; })), i.nomes.lugar, pessoa, i.medidas), medidas: i.medidas, copias: refazer?.qtd ?? pessoa.qtd, pessoa,
  }));
}

/** Lote de nomes: tudo de uma vez, ou uma caneca só. */
function itemComNomes(p, i, n, config, refazer) {
  const folhas = folhasDoItem(i), arquivo = (f) => `pedido-${p.numero}-${n + 1}-${semAcento(f.pessoa.nome).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const imprimir = async (lista) => { const quantas = await imprimirLote(lista.map((f) => ({ ...f })), config); aviso(`${plural(lista.reduce((s, f) => s + f.copias, 0), "arte", "artes")} em ${plural(quantas, "folha", "folhas")}.`); };
  return el("div", { class: "ped-item" }, el("a", { href: i.arte, target: "_blank", rel: "noopener" }, el("img", { src: i.arte, alt: `Arte: ${i.titulo}`, loading: "lazy" })),
    el("div", {}, el("h3", {}, `${i.qtd} × ${i.titulo}`), el("p", { class: "mini" }, el("strong", {}, "Cada caneca tem um nome diferente.")), i.resumo.map((r) => el("p", { class: "mini" }, r)), i.preco && el("p", { class: "mini" }, `${emReais(i.preco)} cada`)),
    el("div", { class: "botoes" },
      botao(`Imprimir as ${i.qtd}`, () => imprimir(folhas), { classe: p.situacao === "pago" ? "primario" : "", desenho: "imprimir" }), refazer && botao("Refazer", refazer)),
    el("details", { class: "lote-nomes" }, el("summary", {}, "Uma por uma"), el("ul", {}, folhas.map((f) => el("li", {}, el("span", {}, f.pessoa.nome, f.pessoa.cargo && el("span", { class: "mini" }, f.pessoa.cargo), f.copias > 1 && ` × ${f.copias}`),
      el("div", { class: "botoes" }, botao("Imprimir", () => imprimir([f]), { desenho: "imprimir" }), botao("Baixar", async () => baixarJpg(await f.carregar(), arquivo(f), i.medidas.largura), { desenho: "baixar" })))))));
}

function itemDoPedido(p, i, n, config, refazer) {
  if (i.nomes) return itemComNomes(p, i, n, config, refazer);
  const nome = `pedido-${p.numero}-${n + 1}`;
  return el("div", { class: "ped-item" }, el("a", { href: i.arte, target: "_blank", rel: "noopener" }, el("img", { src: i.arte, alt: `Arte: ${i.titulo}`, loading: "lazy" })),
    el("div", {}, el("h3", {}, `${i.qtd} × ${i.titulo}`), i.resumo.map((r) => el("p", { class: "mini" }, r)), i.preco && el("p", { class: "mini" }, `${emReais(i.preco)} cada`)),
    el("div", { class: "botoes" },
      botao("Imprimir", () => {
        if (!abrirImpressao({ arte: { nome, rotulo: `${p.numero}: ${i.titulo}`, carregar: carregarArte(i.arte) }, medidas: i.medidas, papel: config.papel, espelhar: config.espelhar })) aviso("A arte é maior que o papel. Mude o papel em Medidas e categorias.", true);
      }, { classe: p.situacao === "pago" ? "primario" : "", desenho: "imprimir" }),
      botao("Baixar", async () => baixarJpg(await carregarArte(i.arte)(), nome, i.medidas.largura), { desenho: "baixar" }),
      refazer && botao("Refazer", refazer)));
}

/** Pergunta quantas e por quê, e devolve a caneca para a produção. */
function pedirRefazer(p, n, feito) {
  const i = p.itens[n], pessoas = i.nomes?.lista;
  const quantas = escolha("Quantas", Array.from({ length: pessoas ? pessoas[0].qtd : i.qtd }, (_, k) => [k + 1, k + 1]), 1, { name: "qtd" });
  const contar = (ev) => quantas.querySelector("select").replaceChildren(...Array.from({ length: pessoas[ev.target.value].qtd }, (_, k) => el("option", { value: k + 1 }, k + 1)));
  const form = el("form", { onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const d = new FormData(form);
    const { pedido } = await pedir({ acao: "refazer", id: p.id, item: n, qtd: Number(d.get("qtd")), ...(pessoas && { nome: Number(d.get("nome")) }), motivo: d.get("motivo") });
    fechar();
    feito(pedido, p.situacao === "producao" ? "Anotado: refazer." : "A caneca voltou para Produzir.");
  }); } }, el("div", { class: "grade-campos" }, pessoas && escolha("De quem é a caneca", pessoas.map((x, k) => [k, x.nome]), 0, { name: "nome", onchange: contar }), quantas, campo("Motivo (opcional)", { name: "motivo", maxlength: 200, required: false, placeholder: "Ex.: mancha na alça" })),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Refazer")));
  const fechar = abrirJanela(`Refazer: ${i.titulo}`, form);
}

const RECADOS = {
  novo: "recebemos o seu pedido", pago: "o pagamento foi aprovado e a sua caneca vai para a produção", producao: "a sua caneca está em produção", produzido: "a sua caneca está pronta", embalado: "a sua caneca está pronta",
  enviado: "a sua caneca foi enviada", entregue: "a sua caneca foi entregue. Gostou?", cancelado: "o pedido foi cancelado",
};
const conversa = (p, recado) => `https://wa.me/55${p.cliente.whatsapp}?text=${encodeURIComponent(`Olá, ${p.cliente.nome.split(" ")[0]}! Aqui é da Caneca Fácil. Pedido ${p.numero}: ${recado ? `a sua caneca ${recado}` : RECADOS[p.situacao]}.${
  p.situacao === "enviado" && p.rastreio ? ` Código de rastreio: ${p.rastreio}.` : ""} Acompanhe em ${location.origin}/#pedido/${p.id}`)}`;

export async function telaPedido(id) {
  const [r] = await Promise.all([pedir({ acao: "pedido", id }), pedidos.length ? null : lerPedidos()]);
  renderPedido(r.pedido, normalizarConfig(r.config));
}

function renderPedido(p, config) {
  const { cliente: c, endereco: e } = p;
  const mudar = async (mudancas, texto) => {
    const r = await pedir({ acao: "mudar", id: p.id, ...mudancas });
    await lerPedidos();
    if (location.hash === `#pedido=${p.id}`) renderPedido(r.pedido, config);
    if (r.email === "falhou") aviso("Salvo, mas o e-mail ao cliente não saiu.", true);
    else aviso(`${texto}${r.email === "enviado" ? " Cliente avisado por e-mail." : ""}`);
  };
  let envio = null;
  const seguinte = proxima(p.situacao);
  const comRastreio = ["produzido", "embalado", "enviado"].includes(p.situacao);
  const rastreio = el("input", { value: p.rastreio, maxlength: 60, placeholder: "Opcional" });
  const avisar = el("input", { type: "checkbox", checked: emailLigado });
  const observacao = el("textarea", { rows: 3, maxlength: 1000, placeholder: "Só a equipe vê" }, p.observacao);
  const frete = el("input", { inputmode: "decimal", value: p.frete === null ? "" : (p.frete / 100).toFixed(2).replace(".", ","), placeholder: "A calcular", maxlength: 10 });
  const par = (nome, valor, classe) => el("div", { class: `par ${classe ?? ""}` }, el("span", {}, nome), el("span", {}, valor));
  const trocar = (novo, texto) => { const i = pedidos.findIndex((x) => x.id === novo.id); if (i >= 0) pedidos[i] = novo; if (location.hash === `#pedido=${p.id}`) renderPedido(novo, config); if (texto) aviso(texto); };
  const abertas = aRefazer(p);
  mostrar("pedidos", `Pedido ${p.numero}`,
    link("Todos os pedidos", "#pedidos", { classe: "volta" }),
    el("div", { class: "cabeca" }, el("div", {}, el("h1", {}, `Pedido ${p.numero}`), el("p", { class: "mini" }, `${data(p.criado_em)}${p.teste ? ", pedido de teste" : ""}`), sinais(p)), selo(p)),
    el("div", { class: "duas-colunas" },
      el("div", {},
        el("section", { class: "cartao" }, el("h2", {}, "Produtos"), p.itens.map((i, n) => itemDoPedido(p, i, n, config, !["novo", "pago", "cancelado"].includes(p.situacao) && (() => pedirRefazer(p, n, trocar)))),
          abertas.map((r) => el("div", { class: "refazer" }, el("p", {}, el("strong", {}, `Refazer ${r.qtd} × ${p.itens[r.item].titulo}${p.itens[r.item].nomes ? `, de ${p.itens[r.item].nomes.lista[r.nome]?.nome}` : ""}`), el("span", { class: "mini" }, `${r.motivo ? `${r.motivo}. ` : ""}${data(r.em)}${r.por ? `, ${r.por}` : ""}`)),
            botao("Já refiz", async () => trocar((await pedir({ acao: "refazer", id: p.id, feita: r.i })).pedido, "Caneca refeita."))))),
        p.extras?.presente && el("section", { class: "cartao" }, el("h2", {}, "É presente"), el("p", { class: "mini" }, "Usar a embalagem especial."),
          p.extras.presente.mensagem ? [el("h3", {}, "Mensagem do cartão"), el("p", { class: "linhas" }, p.extras.presente.mensagem)] : el("p", { class: "mini" }, "Sem mensagem no cartão.")),
        envio = cartaoDeEnvio(p, trocar),
        el("section", { class: "cartao" }, el("h2", {}, "Andamento"),
          p.situacao === "cancelado" ? el("p", { class: "mini" }, "Este pedido foi cancelado.")
            : seguinte ? el("p", { class: "mini" }, `Agora: ${SITUACOES[p.situacao].equipe.toLowerCase()}.`) : el("p", { class: "mini" }, "Pedido concluído."),
          comRastreio && el("label", { class: "campo" }, "Código de rastreio", rastreio),
          emailLigado && el("label", { class: "marcar" }, avisar, seguinte && SITUACOES[seguinte].interna ? "Avisar o cliente por e-mail (nesta etapa ele não recebe aviso)" : "Avisar o cliente por e-mail"),
          el("div", { class: "botoes" },
            seguinte && botao(SITUACOES[p.situacao].acao, () => mudar({ situacao: seguinte, avisar: avisar.checked, ...(comRastreio && { rastreio: rastreio.value }) }, `Agora está em "${SITUACOES[seguinte].equipe}".`), { classe: "primario acao-fixa" }),
            p.situacao === "enviado" && botao("Salvar rastreio", () => mudar({ rastreio: rastreio.value, avisar: avisar.checked }, "Rastreio salvo."))),
          escolha("Mudar para outra situação", Object.entries(SITUACOES).map(([s, { equipe }]) => [s, equipe]), p.situacao, { onchange: (ev) => comBotao(ev.target, () => mudar({ situacao: ev.target.value, avisar: avisar.checked }, "Situação salva.")) }),
          el("h3", {}, "Histórico"),
          el("ul", { class: "historico" }, p.historico.map((h) => el("li", {}, SITUACOES[h.situacao].equipe, el("span", { class: "mini" }, `${data(h.em)}${h.por ? `, ${h.por}` : ""}`))),
            (p.emails || []).map((m) => el("li", {}, `E-mail: ${SITUACOES[m.situacao]?.cliente ?? "Nota fiscal"}`, el("span", { class: "mini" }, `${data(m.em)}${m.ok ? "" : ", não saiu"}`))))),
        el("section", { class: "cartao" }, el("h2", {}, "Anotação da equipe"), el("div", { class: "campo" }, observacao),
          el("div", { class: "botoes" }, botao("Salvar anotação", () => mudar({ observacao: observacao.value }, "Anotação salva."))))),
      el("div", {},
        el("section", { class: "cartao" }, el("h2", {}, "Valores"), par("Canecas", emReais(p.extras?.subtotal ?? p.total)), p.extras?.desconto > 0 && par(p.extras.motivo, `− ${emReais(p.extras.desconto)}`),
          p.extras?.cupom && !p.extras.desconto && par(`Cupom ${p.extras.cupom}`, "frete grátis"), p.extras?.presente && par("Embalagem de presente", emReais(p.extras.presente.valor)), par(p.extras?.frete ? `Frete (${p.extras.frete.nome})` : "Frete", freteEscrito(p.frete)),
          par(p.frete === null ? "Total sem o frete" : "Total", emReais(p.total + (p.frete || 0)), "total"),
          el("details", {}, el("summary", {}, "Mudar o frete"), el("label", { class: "campo" }, "Frete em reais. Use 0 para grátis e deixe vazio para calcular depois.", frete),
            el("div", { class: "botoes" }, botao("Salvar frete", () => {
              const v = frete.value.trim();
              const centavos = !v ? null : /^0+([.,]0{1,2})?$/.test(v) ? 0 : lerPreco(v);
              if (v && centavos === null) throw new Error("Escreva o frete como 18,90.");
              return mudar({ frete: centavos }, "Frete salvo.");
            })))),
        el("section", { class: "cartao" }, el("h2", {}, "Cliente"), el("p", {}, el("a", { href: `#cliente=${p.id}` }, c.nome)),
          el("p", { class: "mini" }, telefone(c.whatsapp)), el("p", { class: "mini" }, c.email), el("p", { class: "mini" }, `CPF ${cpf(c.cpf)}`),
          el("div", { class: "botoes" }, link("Chamar no WhatsApp", conversa(p), { desenho: "conversa", fora: true }))),
        el("section", { class: "cartao" }, el("h2", {}, "Entrega"), el("p", { class: "linhas" }, endereco(e)),
          el("div", { class: "botoes" }, !envio && botao("Imprimir etiqueta", () => imprimirEtiquetas([p]), { desenho: "etiqueta" }),
            botao("Copiar", () => navigator.clipboard.writeText(`${c.nome}\n${endereco(e)}`).then(() => aviso("Endereço copiado."), () => aviso("Não consegui copiar.", true))),
            botao("Corrigir dados", () => corrigirDados(p, mudar), { desenho: "corrigir" }))),
        uso.pessoa.dono && el("section", { class: "cartao" }, el("h2", {}, "Excluir pedido"), el("p", { class: "mini" }, "Apaga o pedido, as artes e as fotos do cliente. Não dá para desfazer. Para manter o registro, mude a situação para Cancelado."),
          botao("Excluir este pedido", async () => {
            if (!await perguntar({ titulo: `Excluir o pedido ${p.numero}?`, texto: `O pedido de ${c.nome}, as artes e as fotos são apagados de vez.`, ok: "Excluir", perigo: true })) return;
            await pedir({ acao: "pedido_excluir", id: p.id });
            location.hash = "pedidos";
            aviso(`Pedido ${p.numero} excluído.`);
          }, { classe: "texto-perigo", desenho: "lixo" })))));
}

/** Corrige um dado digitado errado pelo cliente, com a mesma conferência da loja. */
function corrigirDados(p, mudar) {
  const { cliente: c, endereco: e } = p;
  const c1 = (nome, rotulo, value, props) => campo(rotulo, { name: nome, value, maxlength: 120, required: false, ...props });
  const form = el("form", { novalidate: true, onsubmit: (ev) => { ev.preventDefault(); comBotao(ev.submitter, async () => {
    await mudar({ dados: Object.fromEntries(new FormData(form)) }, "Dados corrigidos.");
    fechar();
  }); } }, el("div", { class: "grade-campos" },
    c1("nome", "Nome completo", c.nome), c1("cpf", "CPF", cpf(c.cpf)), c1("whatsapp", "WhatsApp", telefone(c.whatsapp)), c1("email", "E-mail", c.email),
    c1("cep", "CEP", cep(e.cep), { oninput: () => buscarCep(form) }), c1("rua", "Rua", e.rua), c1("numero", "Número", e.numero), c1("complemento", "Complemento", e.complemento), c1("bairro", "Bairro", e.bairro), c1("cidade", "Cidade", e.cidade),
    escolha("Estado", UFS.map((u) => [u, u]), e.uf, { name: "uf" })),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar dados")));
  form.dataset.cep = e.cep; // só busca se o CEP mudar
  const fechar = abrirJanela(`Dados do pedido ${p.numero}`, form);
}

/** Abre a lista já numa situação. */
export function telaPedidosEm(situacao) {
  filtro = SITUACOES[situacao] ? situacao : "";
  busca = "";
  return telaPedidos();
}
