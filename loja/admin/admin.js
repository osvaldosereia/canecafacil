// Admin da loja: login da equipe, pedidos e quem tem acesso.

import { abrirImpressao, ligarImpressao } from "./impressao.js";
import { aviso, el, icone } from "./ui.js";
import { normalizarConfig } from "../lib/acervo.js";
import { baixarJpg, blobParaBase64, prepararInspiracao } from "../lib/imagem.js";
import { ACELERADO, DETALHES, DOLARES_POR_ARTE, INTERVALOS, MAX_DIA, MAX_POR_IDEIA, TROCAS_DO_TEMA, acelerado, artesPorDia, normalizarOpcoes } from "../lib/robo.js";
import { MAX_FILTROS, REGRAS, TIPOS_DE_PRECO, comPrecos, doFiltro, emPreco, lerPreco, normalizarVitrine, precoDe } from "../lib/vitrine.js";
import { semAcento } from "../lib/texto.js";
import { chamar, urlArquivo } from "../lib/nuvem.js";
import { emReais } from "../carrinho.js";
import { SITUACOES, proxima } from "../pedido.js";

const $ = (s) => document.querySelector(s);
const CHAVE = "caneca-sessao";
let sessao = localStorage.getItem(CHAVE) || "";
let pessoa = null;
let pedidos = [];
let config;
let filtro = "";
let emailLigado = false;

async function pedir(corpo) {
  try { return await chamar({ ...corpo, sessao }, undefined, "caneca-admin"); }
  catch (erro) {
    if (erro.status === 401 && corpo.acao !== "entrar") { guardarSessao(""); telaEntrar(); }
    throw erro;
  }
}
function guardarSessao(nova) {
  sessao = nova;
  if (nova) localStorage.setItem(CHAVE, nova); else localStorage.removeItem(CHAVE);
}

/** Roda `fn` com o botão travado; se falhar, avisa. */
async function comBotao(botao, fn) {
  botao.disabled = true;
  try { await fn(); } catch (erro) { aviso(erro.message, true); } finally { botao.disabled = false; }
}

// ---------- entrar ----------
function porta({ titulo, texto, campos, botao, enviar }) {
  $("#abas").hidden = true;
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const acao = el("button", { class: "primario grande", type: "submit" }, botao);
  $("#tela").replaceChildren(el("form", { class: "cartao porta", onsubmit: async (e) => {
    e.preventDefault();
    erro.hidden = true;
    acao.disabled = true;
    try {
      const r = await enviar(Object.fromEntries(new FormData(e.target)));
      guardarSessao(r.sessao);
      ({ pessoa } = r);
      history.replaceState(null, "", location.pathname);
      await telaPedidos();
    } catch (falha) { erro.textContent = falha.message; erro.hidden = false; acao.disabled = false; }
  } }, el("h1", {}, titulo), texto && el("p", { class: "mini" }, texto), campos, erro, acao));
  $("#tela input")?.focus();
}
const campo = (rotulo, props) => el("label", { class: "campo" }, rotulo, el("input", { required: true, ...props }));

function telaEntrar() {
  porta({
    titulo: "Entrar", texto: "Esqueceu a senha? Peça um link novo ao dono da loja.", botao: "Entrar",
    campos: [campo("E-mail", { name: "email", type: "email", autocomplete: "username" }), campo("Senha", { name: "senha", type: "password", autocomplete: "current-password" })],
    enviar: (d) => pedir({ acao: "entrar", ...d }),
  });
}

async function telaConvite(convite) {
  try {
    const quem = await pedir({ acao: "convite", convite });
    porta({
      titulo: `Olá, ${quem.nome}`, texto: "Crie a sua senha. Este link só funciona uma vez.", botao: "Criar senha e entrar",
      campos: [campo("E-mail", { type: "email", value: quem.email, readonly: true, autocomplete: "username" }),
        campo("Senha nova, com 8 caracteres ou mais", { name: "senha", type: "password", minlength: 8, maxlength: 200, autocomplete: "new-password" }),
        campo("Repita a senha", { name: "outra", type: "password", autocomplete: "new-password" })],
      enviar: ({ senha, outra }) => {
        if (senha !== outra) throw new Error("As duas senhas estão diferentes.");
        return pedir({ acao: "criar_senha", convite, senha });
      },
    });
    $("#tela [name=senha]").focus();
  } catch (erro) { telaEntrar(); aviso(erro.message, true); }
}

function abas(atual) {
  const aba = (nome, rotulo, fn) => el("button", { type: "button", "aria-selected": String(nome === atual), onclick: () => fn().catch((e) => aviso(e.message, true)) }, rotulo);
  $("#abas").hidden = false;
  $("#abas").replaceChildren(...[aba("pedidos", "Pedidos", telaPedidos), el("a", { href: "artes/" }, "Artes"), aba("robo", "Robô", telaRobo), pessoa.dono && aba("vitrine", "Vitrine", telaVitrine), pessoa.dono && aba("equipe", "Equipe", telaEquipe),
    el("button", { type: "button", onclick: () => { chamar({ acao: "sair", sessao }, undefined, "caneca-admin").catch(() => {}); guardarSessao(""); pessoa = null; pedidos = []; telaEntrar(); } }, "Sair")].filter(Boolean));
}

// ---------- pedidos ----------
const data = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const mascara = (v, partes) => partes.reduce((s, [de, ate, sinal]) => s + v.slice(de, ate) + sinal, "");
const cpf = (v) => mascara(v, [[0, 3, "."], [3, 6, "."], [6, 9, "-"], [9, 11, ""]]);
const cep = (v) => mascara(v, [[0, 5, "-"], [5, 8, ""]]);
const endereco = (e) => `${e.rua}, ${e.numero}${e.complemento ? `, ${e.complemento}` : ""}\n${e.bairro}, ${e.cidade}, ${e.uf}\nCEP ${cep(e.cep)}`;

async function telaPedidos() {
  const r = await pedir({ acao: "pedidos" });
  pedidos = r.pedidos;
  config = normalizarConfig(r.config);
  emailLigado = r.emailLigado;
  renderPedidos();
}

function renderPedidos() {
  abas("pedidos");
  const conta = (s) => pedidos.filter((p) => p.situacao === s).length;
  const achados = pedidos.filter((p) => !filtro || p.situacao === filtro);
  const atualizar = el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, telaPedidos) }, "Atualizar");
  $("#tela").replaceChildren(
    el("div", { class: "cabeca" }, el("h1", {}, "Pedidos"), atualizar),
    el("div", { class: "filtros", role: "group", "aria-label": "Situação" }, [["", `Todos (${pedidos.length})`], ...Object.entries(SITUACOES).map(([s, { equipe }]) => [s, `${equipe} (${conta(s)})`])]
      .map(([s, rotulo]) => el("button", { type: "button", "aria-pressed": String(s === filtro), onclick: () => { filtro = s; renderPedidos(); } }, rotulo))),
    ...(achados.length ? achados.map(cartaoDoPedido) : [el("p", { class: "mini" }, pedidos.length ? "Nenhum pedido nesta situação." : "Os pedidos da loja aparecem aqui.")]));
}

async function mudar(p, mudancas) {
  const r = await pedir({ acao: "mudar", id: p.id, ...mudancas });
  pedidos = pedidos.map((x) => (x.id === p.id ? r.pedido : x));
  renderPedidos();
  if (r.email === "falhou") aviso(`Pedido ${p.numero} atualizado, mas o e-mail ao cliente não saiu.`, true);
  else aviso(`Pedido ${p.numero} atualizado${r.email === "enviado" ? " e cliente avisado por e-mail" : ""}.`);
}

const carregarArte = (url) => async () => {
  const r = await fetch(url).catch(() => null);
  if (!r?.ok) throw new Error("O link da arte venceu. Toque em Atualizar e tente de novo.");
  return r.blob();
};

function itemDoPedido(p, i, n) {
  const nome = `pedido-${p.numero}-${n + 1}`;
  return el("div", { class: "ped-item" }, el("a", { href: i.arte, target: "_blank", rel: "noopener" }, el("img", { src: i.arte, alt: `Arte: ${i.titulo}`, loading: "lazy" })),
    el("div", {}, el("h3", {}, `${i.qtd} × ${i.titulo}`), i.resumo.map((r) => el("p", { class: "mini" }, r))),
    el("div", { class: "botoes" },
      el("button", { type: "button", class: p.situacao === "pago" ? "primario" : "", onclick: () => {
        if (!abrirImpressao({ arte: { nome, rotulo: `${p.numero}: ${i.titulo}`, carregar: carregarArte(i.arte) }, medidas: i.medidas, papel: config.papel, espelhar: config.espelhar })) aviso("A arte é maior que o papel. Mude o papel nos Ajustes.", true);
      } }, icone("imprimir"), "Imprimir"),
      el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, async () => baixarJpg(await carregarArte(i.arte)(), nome, i.medidas.largura)) }, icone("baixar"), "Baixar")));
}

function cartaoDoPedido(p) {
  const { cliente: c, endereco: e } = p;
  const seguinte = proxima(p.situacao);
  const rastreio = el("input", { value: p.rastreio, maxlength: 60, placeholder: "Opcional" });
  const avisar = el("input", { type: "checkbox", checked: emailLigado });
  const outra = el("select", { onchange: () => comBotao(outra, () => mudar(p, { situacao: outra.value, avisar: avisar.checked })) },
    Object.entries(SITUACOES).map(([s, { equipe }]) => el("option", { value: s, selected: s === p.situacao }, equipe)));
  const comRastreio = p.situacao === "produzido" || p.situacao === "enviado";
  return el("article", { class: "cartao ped" },
    el("div", { class: "ped-topo" }, el("h2", {}, `${p.numero}: ${c.nome}`), p.teste && el("span", { class: "mini" }, "Teste"),
      el("span", { class: "mini" }, data(p.criado_em)), el("span", { class: `st ${p.situacao}` }, SITUACOES[p.situacao].equipe)),
    p.itens.map((i, n) => itemDoPedido(p, i, n)),
    el("details", {}, el("summary", {}, "Cliente, endereço e valores"),
      el("dl", {}, ...[["WhatsApp", el("a", { href: `https://wa.me/55${c.whatsapp}`, target: "_blank", rel: "noopener" }, c.whatsapp)], ["E-mail", c.email], ["CPF", cpf(c.cpf)],
        ["Endereço", endereco(e)], ["Canecas", emReais(p.total)], ["Frete", p.frete === null ? "a calcular" : p.frete ? emReais(p.frete) : "Grátis"],
        ["Histórico", p.historico.map((h) => `${SITUACOES[h.situacao].equipe}: ${data(h.em)}${h.por ? `, ${h.por}` : ""}`).join("\n")],
        ...(p.emails?.length ? [["E-mails", p.emails.map((m) => `${SITUACOES[m.situacao].cliente}: ${data(m.em)}${m.ok ? "" : ", não saiu"}`).join("\n")]] : [])]
        .flatMap(([t, d]) => [el("dt", {}, t), el("dd", { style: "white-space:pre-line" }, d)])),
      el("div", { class: "botoes" }, el("button", { type: "button", onclick: () => navigator.clipboard.writeText(`${c.nome}\n${endereco(e)}`).then(() => aviso("Endereço copiado."), () => aviso("Não consegui copiar.", true)) }, "Copiar endereço"))),
    el("div", { class: "ped-pe" },
      comRastreio && el("label", { class: "campo" }, "Código de rastreio", rastreio),
      p.situacao === "enviado" && el("button", { type: "button", onclick: (ev) => comBotao(ev.currentTarget, () => mudar(p, { rastreio: rastreio.value, avisar: avisar.checked })) }, "Salvar rastreio"),
      seguinte && el("button", { type: "button", class: "primario", onclick: (ev) => comBotao(ev.currentTarget, () => mudar(p, { situacao: seguinte, avisar: avisar.checked, ...(comRastreio ? { rastreio: rastreio.value } : {}) })) }, SITUACOES[p.situacao].acao),
      emailLigado ? el("label", { class: "marcar" }, avisar, "Avisar o cliente por e-mail") : el("p", { class: "mini" }, "Os e-mails ao cliente ainda não estão ligados."),
      el("label", { class: "campo empurra" }, "Mudar situação", outra)));
}

// ---------- robô que cria artes ----------
const SITUACOES_ROBO = { criando: "Criando", gerada: "Fazendo fotos e vídeo", reprovada: "Recusada antes", falhou: "Não deu certo", pronta: "Pronta" };

async function telaRobo() { renderRobo(await pedir({ acao: "robo" })); }

const abertas = new Map(); // partes abertas da tela do robô: continuam abertas depois de salvar
const parte = (nome, aberta, titulo, ...filhos) => dobra("cartao", nome, aberta, titulo, ...filhos);
const modo = (nome, aberta, titulo, ...filhos) => dobra("modo", nome, aberta, titulo, ...filhos);
const dobra = (classe, nome, aberta, titulo, ...filhos) => el("details", { class: classe, open: abertas.get(nome) ?? aberta, ontoggle: (e) => abertas.set(nome, e.target.open) }, el("summary", {}, titulo), ...filhos);

/** Botão que só age no segundo toque. */
function botaoComCerteza(rotulo, pergunta, agir) {
  let certeza = false;
  return el("button", { type: "button", onclick: (e) => {
    if (!certeza) { certeza = true; e.currentTarget.textContent = pergunta; return; }
    comBotao(e.currentTarget, agir);
  } }, rotulo);
}

function ajustesDoRobo({ opcoes }) {
  const escolha = (nome, opcs) => el("select", { name: nome }, opcs.map(([v, t]) => el("option", { value: v, selected: v === opcoes[nome] }, t)));
  const numero = (nome, min, max) => el("input", { name: nome, type: "number", min, max, required: true, value: opcoes[nome], inputmode: "numeric" });
  const texto = (nome, maxlength, placeholder) => el("textarea", { name: nome, maxlength, rows: 3, placeholder }, opcoes[nome]);
  const custo = el("p", { class: "mini" });
  const ler = () => {
    const d = new FormData(form);
    return normalizarOpcoes(Object.fromEntries(d));
  };
  const contas = () => {
    const n = artesPorDia(ler());
    custo.textContent = `Até ${n} ${n === 1 ? "arte" : "artes"} por dia: cerca de US$ ${(n * 30 * DOLARES_POR_ARTE).toFixed(0)} por mês na OpenAI.`;
  };
  const form = el("form", { oninput: contas, onsubmit: (e) => {
    e.preventDefault();
    comBotao(e.submitter, async () => { renderRobo(await pedir({ acao: "robo_mudar", opcoes: ler() })); aviso("Ajustes salvos. Valem a partir da próxima arte."); });
  } }, el("fieldset", { disabled: !pessoa.dono },
    el("div", { class: "grade-campos" },
      el("label", { class: "campo" }, "Criar uma arte a cada", escolha("intervalo", INTERVALOS.map((h) => [h, h === 1 ? "1 hora" : `${h} horas`]))),
      el("label", { class: "campo" }, "Máximo por dia", numero("limite", 1, MAX_DIA))),
    el("label", { class: "campo" }, "O que você quer ver em todas as artes", texto("pedido", 1000, "Ex.: frases engraçadas de trabalho, cores vivas, coisas do interior")),
    el("label", { class: "campo" }, "O que evitar em todas", texto("evitar", 500, "Ex.: fundo escuro, letra cursiva")),
    custo, el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar ajustes"))));
  contas();
  return parte("ajustes", false, "Ajustes do robô", form);
}

const NO_TEMA = { "na fila": "na fila", completa: "completo", pausada: "pausado", esgotada: "parou: muitas não deram certo. Mude as orientações ou aumente a quantidade" };
const TROCA = { nome: "cliente troca o nome", "foto e nome": "cliente manda foto e nome", frase: "cliente troca a frase", "nome e data": "cliente troca nome e data" };

/** O que o robô entendeu do tema e a estratégia de cada arte. */
function planoDoTema(i) {
  const { estrategias = [], analise } = i;
  if (!estrategias.length) return el("p", { class: "mini plano" }, ["na fila", "pausada"].includes(i.situacao) && i.planejar ? `Analisando ${i.imagem ? "a imagem" : "o tema"} e montando as estratégias. Leva alguns minutos.` : "");
  return el("details", { class: "plano", open: abertas.get(i.id), ontoggle: (e) => abertas.set(i.id, e.target.open) },
    el("summary", {}, `Ver ${estrategias.length === 1 ? "a estratégia" : `as ${estrategias.length} estratégias`}`),
    analise && el("p", {}, el("strong", {}, "O que o robô entendeu: "), analise),
    el("ol", {}, estrategias.map((e) => el("li", {}, el("strong", {}, e.nome), e.feita && el("span", { class: "feita" }, "criada"), el("p", {}, e.caminho), e.frase && el("p", {}, e.frase === "sem texto" ? "Sem texto" : `Texto: “${e.frase}”`),
      el("p", { class: "mini" }, [e.para_quem && `Para: ${e.para_quem}`, e.estilo, e.jeito, TROCA[e.troca] ?? "arte pronta"].filter(Boolean).join(" · "))))));
}

const MAX_IMAGENS = 30; // por vez
/** Escolher várias imagens e pôr todas na fila, sem escrever nada. */
function filaDeImagens(quantas) {
  let fotos = [];
  const previa = el("div", { class: "previa-imagens" });
  const botao = el("button", { type: "submit", class: "primario" });
  const mostrar = () => {
    previa.replaceChildren(...fotos.map((f) => el("span", {}, el("img", { src: f.url, alt: f.arquivo.name }), el("button", { type: "button", "aria-label": `Tirar ${f.arquivo.name}`, onclick: () => { URL.revokeObjectURL(f.url); fotos = fotos.filter((x) => x !== f); mostrar(); } }, "×"))));
    botao.textContent = fotos.length ? `Pôr ${fotos.length} ${fotos.length === 1 ? "imagem" : "imagens"} na fila` : "Pôr na fila";
    botao.disabled = !fotos.length;
  };
  const escolher = el("input", { type: "file", accept: "image/*", multiple: true, onchange: () => {
    const novas = [...escolher.files].filter((a) => a.type.startsWith("image/") || !a.type);
    if (fotos.length + novas.length > MAX_IMAGENS) aviso(`São até ${MAX_IMAGENS} imagens por vez. Ficaram as primeiras.`, true);
    fotos = [...fotos, ...novas.map((arquivo) => ({ arquivo, url: URL.createObjectURL(arquivo) }))].slice(0, MAX_IMAGENS);
    escolher.value = "";
    mostrar();
  } });
  mostrar();
  return el("form", { class: "nova-ideia", onsubmit: (e) => {
    e.preventDefault();
    const n = new FormData(e.target).get("quantas");
    comBotao(botao, async () => {
      const total = fotos.length;
      const falhas = [];
      for (const [i, f] of fotos.entries()) {
        botao.textContent = `Enviando ${i + 1} de ${total}`;
        try {
          const jpg = await prepararInspiracao(f.arquivo, 1024).catch(() => { throw new Error("Este arquivo não abre como imagem."); });
          await pedir({ acao: "robo_imagem", imagem: await blobParaBase64(jpg), quantas: n });
          URL.revokeObjectURL(f.url);
        } catch (erro) { falhas.push([f, erro]); }
      }
      if (falhas.length === total) { mostrar(); throw falhas[0][1]; }
      renderRobo(await pedir({ acao: "robo_planejar" }));
      if (falhas.length) aviso(`${falhas.length} de ${total} não foram enviadas: ${falhas.map(([f]) => f.arquivo.name).join(", ")}. ${falhas[0][1].message}`, true);
      else aviso(`${total} ${total === 1 ? "imagem" : "imagens"} na fila. O robô já está lendo.`);
    });
  } }, el("p", { class: "mini" }, "Não precisa escrever nada. O robô mantém o assunto, o estilo e a frase de cada imagem e faz um desenho novo. Se a imagem não tem frase, a arte também não terá. Sai uma arte por vez, no intervalo dos ajustes."),
  el("label", { class: "botao-arquivo escolher" }, "Escolher imagens", escolher), previa, quantas("Artes de cada imagem", 1), el("div", { class: "botoes" }, botao));
}

/** Uma lista longa em partes, para a tela não travar com milhares de temas. */
function aosPoucos(itens, desenhar, porVez = 50) {
  const caixa = el("div", { class: "aos-poucos" });
  const mais = el("button", { type: "button", onclick: () => mostrar() });
  const mostrar = () => {
    const vistos = caixa.querySelectorAll(":scope > .gente").length;
    mais.remove();
    caixa.append(...itens.slice(vistos, vistos + porVez).map(desenhar));
    const faltam = itens.length - vistos - porVez;
    if (faltam > 0) { mais.textContent = `Mostrar mais (faltam ${faltam})`; caixa.append(mais); }
  };
  mostrar();
  return caixa;
}

function temasDoRobo(ideias) {
  const quantas = (rotulo, valor) => el("label", { class: "campo quantas" }, rotulo, el("input", { name: "quantas", type: "number", min: 1, max: MAX_POR_IDEIA, value: valor, required: true, inputmode: "numeric" }));
  const campos = (i = {}) => i.imagem ? [
    el("p", { class: "mini" }, "Em branco, o robô usa a mesma frase da imagem, ou nenhuma se ela não tem."),
    ...["frase", "outras"].map((nome) => el("label", { class: "campo" }, DETALHES[nome][0], el("textarea", { name: nome, rows: 2, maxlength: DETALHES[nome][1] }, i.detalhes?.[nome] ?? ""))),
    el("label", { class: "campo" }, "O que o cliente troca", el("select", { name: "troca" }, Object.entries(TROCAS_DO_TEMA).filter(([v]) => v !== "nome e data").map(([v, t]) => el("option", { value: v === "nada" ? "" : v, selected: i.detalhes?.troca === v }, t)))),
    quantas("Artes desta imagem", i.quantas)] : [
    el("label", { class: "campo" }, "Tema", el("textarea", { name: "texto", rows: 2, maxlength: 500, required: true, placeholder: "Ex.: pescador que conta vantagem" }, i.texto ?? "")),
    el("p", { class: "mini" }, "Só o tema é obrigatório. O que você deixar em branco, o robô decide; o que preencher, ele segue em todas as artes do tema."),
    el("div", { class: "grade-campos detalhes" }, Object.entries(DETALHES).map(([nome, [rotulo, maxlength, placeholder]]) => el("label", { class: nome === "outras" ? "campo inteiro" : "campo" }, rotulo,
      nome === "troca" ? el("select", { name: nome }, el("option", { value: "" }, "O robô decide"), Object.entries(TROCAS_DO_TEMA).map(([v, t]) => el("option", { value: v, selected: i.detalhes?.troca === v }, t)))
        : el("textarea", { name: nome, rows: 2, maxlength, placeholder }, i.detalhes?.[nome] ?? "")))),
    quantas("Quantas artes", i.quantas ?? 3)];
  const mandar = (corpo, recado) => async () => { renderRobo(await pedir(corpo)); if (recado) aviso(recado); };
  const ler = (form) => { const { texto, quantas, ...detalhes } = Object.fromEntries(new FormData(form)); return { texto, quantas, detalhes }; };
  const planos = new Map(); // o pedaço das estratégias de cada tema, como está na tela
  const pensando = new Set();
  const rever = new Map(); // redesenha uma linha, se não estiver em edição
  const linha = (i) => {
    const caixa = el("div", { class: "gente" });
    planos.set(i.id, planoDoTema(i));
    if (i.planejar && ["na fila", "pausada"].includes(i.situacao)) pensando.add(i.id);
    const ver = () => caixa.replaceChildren(...[
      i.imagem && el("img", { class: "inspiracao", src: i.imagem, alt: "Imagem de inspiração", loading: "lazy" }),
      el("div", { class: "sobre" }, el("strong", {}, i.texto), i.orientacoes && el("p", { class: "orientacoes" }, i.orientacoes),
        el("p", { class: "mini" }, `${i.feitas} de ${i.quantas} ${i.quantas === 1 ? "criada" : "criadas"}, ${NO_TEMA[i.situacao]}`)),
      ...(pessoa.dono ? [el("button", { type: "button", onclick: editar }, "Editar"),
        ["na fila", "pausada"].includes(i.situacao) && el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, mandar({ acao: "robo_ideia", id: i.id, ativa: !i.ativa })) }, i.ativa ? "Pausar" : "Retomar"),
        i.estrategias?.some((e) => !e.feita) && ["na fila", "pausada"].includes(i.situacao) && botaoComCerteza("Refazer estratégias", "Refazer mesmo?", mandar({ acao: "robo_ideia", id: i.id, refazer: true }, "O robô vai pensar outros caminhos.")),
        botaoComCerteza("Apagar", "Apagar mesmo?", mandar({ acao: "robo_ideia_apagar", id: i.id }, "Tema apagado. As artes dele continuam."))] : []), planos.get(i.id)].filter(Boolean));
    const editar = () => {
      caixa.replaceChildren(el("form", { class: "nova-ideia", onsubmit: (e) => {
        e.preventDefault();
        comBotao(e.submitter, mandar({ acao: "robo_ideia", id: i.id, ...ler(e.target) }, "Tema salvo."));
      } }, ...campos(i), el("p", { class: "mini" }, i.imagem ? "Se a frase, as orientações ou a troca mudarem, o robô refaz o que ainda não virou arte." : "Se o tema ou as orientações mudarem, o robô refaz as estratégias que ainda não viraram arte."),
      el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar"), el("button", { type: "button", onclick: ver }, "Cancelar"))));
      caixa.querySelector("textarea, input").focus();
    };
    rever.set(i.id, () => caixa.querySelector("form") || ver());
    ver();
    return caixa;
  };
  const esperando = ideias.filter((i) => i.situacao === "na fila").reduce((s, i) => s + i.quantas - i.feitas, 0);
  const prontos = ideias.filter((i) => i.situacao === "completa");
  const cartao = parte("ideias", true, `Fila de criação${esperando ? ` (faltam ${esperando} ${esperando === 1 ? "arte" : "artes"})` : ""}`,
    el("p", { class: "mini" }, "O robô analisa cada imagem ou tema, monta uma estratégia para cada arte e cria uma por vez, alternando entre eles. Com a fila vazia, ele espera."),
    pessoa.dono && modo("imagens", true, "Criar a partir de imagens", filaDeImagens(quantas)),
    pessoa.dono && modo("escrever", false, "Escrever um tema", el("form", { class: "nova-ideia", onsubmit: (e) => {
      e.preventDefault();
      comBotao(e.submitter, mandar({ acao: "robo_ideia_nova", ...ler(e.target) }, "Tema na fila. As estratégias aparecem em um ou dois minutos."));
    } }, ...campos(), el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Incluir tema")))),
    aosPoucos(ideias.filter((i) => i.situacao !== "completa"), linha),
    prontos.length > 0 && modo("prontos", false, `Já criados (${prontos.length})`, aosPoucos(prontos, linha)));
  // enquanto a IA pensa, troca só o pedaço das estratégias: o que a pessoa está escrevendo fica como está
  const esperar = async (vezes) => {
    await new Promise((ok) => setTimeout(ok, 8000));
    if (!cartao.isConnected || !pensando.size) return;
    const novas = (await pedir({ acao: "robo" }).catch(() => null))?.ideias ?? [];
    for (const n of novas) {
      if (n.planejar || !pensando.has(n.id)) continue;
      Object.assign(ideias.find((i) => i.id === n.id), n);
      planos.set(n.id, planoDoTema(n));
      rever.get(n.id)();
      pensando.delete(n.id);
    }
    if (vezes > 1) esperar(vezes - 1);
  };
  if (pensando.size) esperar(45);
  return cartao;
}

function renderRobo({ ajustes, itens, ideias }) {
  abas("robo");
  const chave = (nome, rotulo, ajuda) => el("label", { class: "marcar" }, el("input", { type: "checkbox", role: "switch", checked: ajustes[nome], disabled: !pessoa.dono, onchange: async (e) => {
    const { target } = e;
    const { checked } = target;
    target.disabled = true;
    try { renderRobo(await pedir({ acao: "robo_mudar", [nome]: checked })); aviso(nome === "ligado" ? (checked ? "Robô ligado." : "Robô desligado.") : "Salvo."); }
    catch (erro) { target.checked = !checked; target.disabled = false; aviso(erro.message, true); }
  } }), el("span", {}, el("strong", {}, rotulo), el("span", { class: "mini bloco" }, ajuda)));
  const parada = (i) => i.situacao === "criando" && Date.now() - new Date(i.criado_em) > 15 * 60e3;
  const cartao = (i) => el("article", { class: "cartao robo" },
    ["criando", "falhou"].includes(i.situacao) ? el("span", { class: "sem-foto" }) : el("img", { src: urlArquivo(`${i.id}/${i.arte ? "miniatura" : "arte"}.webp`), alt: "", loading: "lazy" }),
    el("div", {}, el("h3", {}, i.arte?.titulo ?? i.titulo ?? "Nova arte"),
      el("p", { class: "mini" }, [data(i.criado_em), i.arte?.categoria, i.estilo, i.campos?.length ? `cliente troca: ${i.campos.map((c) => c.rotulo.toLowerCase()).join(", ")}` : i.arte && "arte pronta"].filter(Boolean).join(" · ")),
      i.porque && el("p", { class: "mini" }, i.porque),
      !i.arte && el("p", { class: "mini" }, SITUACOES_ROBO[parada(i) ? "falhou" : i.situacao] + (i.motivo ? `. ${i.motivo}` : ""))),
    i.arte && (i.arte.excluida_em ? el("span", { class: "mini" }, "Excluída") : el("div", { class: "botoes" },
      el("a", { class: "botao-arquivo", href: `artes/#arte=${i.id}` }, "Editar"),
      el("button", { type: "button", class: i.arte.modelo ? "" : "primario", onclick: (e) => comBotao(e.currentTarget, async () => {
        await pedir({ acao: "robo_mostrar", id: i.id, modelo: !i.arte.modelo });
        await telaRobo();
      }) }, i.arte.modelo ? "Esconder do site" : "Mostrar no site"))));
  $("#tela").replaceChildren(
    el("div", { class: "cabeca" }, el("h1", {}, "Robô de artes"), el("div", { class: "botoes" },
      pessoa.dono && el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, async () => { renderRobo(await pedir({ acao: "robo_agora" })); aviso("O robô começou uma arte. Fotos e vídeo podem levar até uma hora."); }) }, "Criar uma agora"),
      el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, telaRobo) }, "Atualizar"))),
    el("div", { class: "cartao" }, chave("ligado", "Robô ligado", "Cria as artes dos temas da lista, no intervalo dos ajustes. Cada uma gasta créditos da OpenAI."),
      acelerado(ajustes.acelerado_ate) && el("div", { class: "acelerado" }, el("p", {}, el("strong", {}, `Ritmo acelerado: uma arte a cada ${ACELERADO.minutos} minutos`), el("span", { class: "mini bloco" }, `Até ${data(ajustes.acelerado_ate)}. Depois volta sozinho ao intervalo dos ajustes.`)),
        pessoa.dono && botaoComCerteza("Voltar ao normal agora", "Voltar mesmo?", async () => { renderRobo(await pedir({ acao: "robo_mudar", acelerado: false })); aviso("O robô voltou ao intervalo dos ajustes."); }))),
    temasDoRobo(ideias),
    ajustesDoRobo(ajustes),
    ...(itens.length ? itens.map(cartao) : [el("p", { class: "mini" }, "As artes do robô aparecem aqui.")]));
}

// ---------- equipe ----------
async function telaEquipe(convite) {
  const { equipe } = await pedir({ acao: "equipe" });
  renderEquipe(equipe, convite);
}

function renderEquipe(equipe, convite) {
  abas("equipe");
  const convidar = async (d) => {
    const r = await pedir({ acao: "convidar", ...d });
    await telaEquipe({ nome: d.nome, link: `${location.origin}${location.pathname}#convite=${r.convite}` });
  };
  const linha = (p) => {
    let certeza = false;
    return el("div", { class: "gente" }, el("div", {}, el("strong", {}, p.nome), el("p", { class: "mini" }, `${p.email}${p.dono ? ", dono" : ""}${p.ativo ? "" : ", ainda não criou a senha"}`)),
      el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, () => convidar(p)) }, "Link para nova senha"),
      p.id !== pessoa.id && el("button", { type: "button", onclick: (e) => {
        if (!certeza) { certeza = true; e.currentTarget.textContent = "Remover mesmo?"; return; }
        comBotao(e.currentTarget, async () => renderEquipe((await pedir({ acao: "remover", id: p.id })).equipe));
      } }, "Remover"));
  };
  $("#tela").replaceChildren(...[el("div", { class: "cabeca" }, el("h1", {}, "Equipe")),
    convite && el("div", { class: "cartao link-convite" }, el("h2", {}, `Link de ${convite.nome}`),
      el("p", { class: "mini" }, "Mande só para essa pessoa: quem abrir cria a senha dela. Vale 7 dias e funciona uma vez."),
      el("input", { value: convite.link, readonly: true, "aria-label": "Link do convite", onfocus: (e) => e.target.select() }),
      el("button", { type: "button", class: "primario", onclick: () => navigator.clipboard.writeText(convite.link).then(() => aviso("Link copiado."), () => aviso("Toque no link e copie.", true)) }, "Copiar link")),
    el("div", { class: "cartao" }, equipe.map(linha)),
    el("form", { class: "cartao", onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, () => convidar(Object.fromEntries(new FormData(e.target)))); } },
      el("h2", {}, "Convidar alguém"), el("div", { class: "grade-campos" }, campo("Nome", { name: "nome", maxlength: 60 }), campo("E-mail", { name: "email", type: "email", maxlength: 120 })),
      el("div", { class: "botoes" }, el("button", { class: "primario", type: "submit" }, "Criar link de acesso")))].filter(Boolean));
}

// ---------- vitrine: preços e filtros da loja ----------
let vitrine;
let canecas = []; // as que estão no site, da mais nova para a mais antiga
let vendidas = [];
let editando = ""; // id do filtro aberto; "novo" para o que está sendo criado

async function telaVitrine() {
  const r = await pedir({ acao: "vitrine" });
  ({ vitrine, canecas, vendidas } = r);
  editando = "";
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
function escolherCanecas(iniciais) {
  let escolhidas = iniciais.filter((id) => canecas.some((c) => c.id === id));
  const conta = el("p", { class: "mini", role: "status" });
  const lista = el("div", { class: "escolha" });
  const contar = () => { conta.textContent = `${escolhidas.length === 1 ? "1 escolhida" : `${escolhidas.length} escolhidas`}${canecas.length > 60 ? ". Use a busca para achar as outras." : ""}`; };
  const mostrar = (busca = "") => {
    const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
    const achadas = canecas.filter((c) => palavras.every((p) => semAcento([c.titulo, c.categoria, ...(c.tags || [])].join(" ")).includes(p)));
    const ordem = palavras.length ? achadas : [...escolhidas.map((id) => canecas.find((c) => c.id === id)), ...achadas.filter((c) => !escolhidas.includes(c.id))];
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

const categoriasDaLoja = () => [...new Set(canecas.map((c) => c.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b));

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
  el("h2", {}, "Preços"),
  el("p", { class: "mini" }, "O preço vem de quantos tipos de personalização a caneca tem. Nome é um tipo; nome e foto do pet são dois."),
  el("div", { class: "grade-campos" }, Object.entries(TIPOS_DE_PRECO).map(([t, rotulo]) => campoDePreco(`${rotulo} (R$)`, t, vitrine.precos[t],
    conta[t] ? quantasCanecas(tipos.filter(([, n]) => conta[t](n)).length) : "Só para as que você escolher abaixo"))),
  el("div", { class: "botoes" }, el("button", { class: "primario", type: "submit" }, "Salvar preços")));
}

function cartaoDaPromocao() {
  const { categorias, canecas: marcadas } = vitrine.promocao;
  const escolha = escolherCanecas(marcadas);
  const todas = [...new Set([...categoriasDaLoja(), ...categorias])];
  const total = canecas.filter((c) => marcadas.includes(c.id) || categorias.includes(c.categoria)).length;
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

function renderVitrine() {
  abas("vitrine");
  const modelos = comPreco();
  $("#tela").replaceChildren(el("div", { class: "cabeca" }, el("h1", {}, "Vitrine")),
    cartaoDePrecos(), cartaoDaPromocao(),
    el("div", { class: "cartao filtros-da-loja" }, el("h2", {}, "Filtros da loja"),
      el("p", { class: "mini" }, "Aparecem na loja nesta ordem. Filtro sem nenhuma caneca fica fora da loja sozinho."),
      vitrine.filtros.map((f, i) => linhaDoFiltro(f, i, modelos)),
      editando === "novo" ? formDoFiltro({ id: crypto.randomUUID(), nome: "", regra: "categoria", ativo: true })
        : el("div", { class: "botoes" }, el("button", { type: "button", class: "primario", disabled: vitrine.filtros.length >= MAX_FILTROS, onclick: () => { editando = "novo"; renderVitrine(); } }, "Novo filtro"))));
  $(".filtro-form [name=nome]")?.focus();
}

// ---------- início ----------
ligarImpressao();
async function abrir() {
  const convite = /^#convite=([0-9a-f]{48})$/.exec(location.hash)?.[1];
  if (convite) return telaConvite(convite);
  if (!sessao) return telaEntrar();
  try {
    ({ pessoa } = await pedir({ acao: "eu" }));
    await telaPedidos();
  } catch (erro) {
    if (sessao) $("#tela").replaceChildren(el("p", {}, erro.message), el("div", { class: "botoes" }, el("button", { type: "button", onclick: abrir }, "Tentar de novo")));
  }
}
addEventListener("hashchange", abrir);
abrir();
