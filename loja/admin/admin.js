// Admin da loja: login da equipe, pedidos e quem tem acesso.

import { abrirImpressao, ligarImpressao } from "./impressao.js";
import { aviso, el, icone } from "./ui.js";
import { normalizarConfig } from "../lib/acervo.js";
import { baixarJpg } from "../lib/imagem.js";
import { DOLARES_POR_ARTE, INTERVALOS, MAX_DIA, MAX_POR_IDEIA, MAX_TEMAS, NOTAS, TEMAS, artesPorDia, normalizarOpcoes } from "../lib/robo.js";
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
  $("#abas").replaceChildren(...[aba("pedidos", "Pedidos", telaPedidos), el("a", { href: "artes/" }, "Artes"), aba("robo", "Robô", telaRobo), pessoa.dono && aba("equipe", "Equipe", telaEquipe),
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
const SITUACOES_ROBO = { criando: "Criando", gerada: "Fazendo fotos e vídeo", reprovada: "Reprovada pelo revisor", falhou: "Não deu certo", pronta: "Pronta" };

async function telaRobo() { renderRobo(await pedir({ acao: "robo" })); }

const abertas = new Map(); // partes abertas da tela do robô: continuam abertas depois de salvar
const parte = (nome, aberta, titulo, ...filhos) => el("details", { class: "cartao", open: abertas.get(nome) ?? aberta, ontoggle: (e) => abertas.set(nome, e.target.open) }, el("summary", {}, titulo), ...filhos);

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
    const novo = novoTema.value.trim(); // esquecido no campo, entra junto
    return normalizarOpcoes({ ...Object.fromEntries(d), lista: [...opcoes.lista, novo], temas: [...d.getAll("temas"), novo], pesquisar: d.has("pesquisar") });
  };
  // incluir e excluir temas já grava tudo o que está no formulário
  const gravar = (mudar, recado) => async () => { renderRobo(await pedir({ acao: "robo_mudar", opcoes: mudar(ler()) })); aviso(recado); };
  const incluir = () => {
    const nome = novoTema.value.trim();
    if (nome.length < 2) { aviso("Escreva o nome do tema.", true); novoTema.focus(); return; }
    if (opcoes.lista.length >= MAX_TEMAS) { aviso(`Cabem até ${MAX_TEMAS} temas. Exclua algum antes.`, true); return; }
    comBotao(botaoIncluir, gravar((o) => o, `Tema "${nome}" na lista.`));
  };
  const novoTema = el("input", { maxlength: 60, placeholder: "Ex.: Pescaria, Católicas, Sertanejo", "aria-label": "Novo tema", onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); incluir(); } } });
  const botaoIncluir = el("button", { type: "button", onclick: incluir }, "Incluir tema");
  const faltam = TEMAS.filter((t) => !opcoes.lista.includes(t));
  const tema = (t) => el("div", { class: "tema" }, el("label", { class: "marcar" }, el("input", { type: "checkbox", name: "temas", value: t, checked: opcoes.temas.includes(t) }), t),
    opcoes.lista.length > 1 && botaoComCerteza("Excluir", "Excluir mesmo?", gravar((o) => ({ ...o, lista: o.lista.filter((x) => x !== t), temas: o.temas.filter((x) => x !== t) }), `Tema "${t}" excluído.`)));
  const contas = () => {
    const n = artesPorDia(ler());
    custo.textContent = `Até ${n} ${n === 1 ? "arte" : "artes"} por dia: cerca de US$ ${(n * 30 * DOLARES_POR_ARTE).toFixed(0)} por mês na OpenAI, já com as reprovadas.`;
  };
  const form = el("form", { oninput: contas, onsubmit: (e) => {
    e.preventDefault();
    if (!new FormData(form).getAll("temas").length && !novoTema.value.trim()) { aviso("Marque pelo menos um tema.", true); return; }
    comBotao(e.submitter, async () => { renderRobo(await pedir({ acao: "robo_mudar", opcoes: ler() })); aviso("Ajustes salvos. Valem a partir da próxima arte."); });
  } }, el("fieldset", { disabled: !pessoa.dono },
    el("div", { class: "grade-campos" },
      el("label", { class: "campo" }, "Criar uma arte a cada", escolha("intervalo", INTERVALOS.map((h) => [h, h === 1 ? "1 hora" : `${h} horas`]))),
      el("label", { class: "campo" }, "Máximo por dia", numero("limite", 1, MAX_DIA)),
      el("label", { class: "campo" }, "Personalizáveis, em cada 100", numero("personalizaveis", 0, 100)),
      el("label", { class: "campo" }, "Exigência do revisor", escolha("nota", Object.entries(NOTAS).map(([v, t]) => [Number(v), t])))),
    el("fieldset", {}, el("legend", {}, "Temas"), el("p", { class: "mini" }, "Desmarque para dar uma pausa num tema, ou exclua de vez."), el("div", { class: "temas" }, opcoes.lista.map(tema)),
      pessoa.dono && el("div", { class: "botoes novo-tema" }, novoTema, botaoIncluir,
        faltam.length > 0 && el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, gravar((o) => ({ ...o, lista: [...o.lista, ...faltam], temas: [...o.temas, ...faltam] }), "Temas originais de volta.")) }, "Trazer de volta os originais"))),
    el("label", { class: "campo" }, "O que você quer ver nas artes", texto("pedido", 1000, "Ex.: frases engraçadas de trabalho, cores vivas, coisas do interior")),
    el("label", { class: "campo" }, "O que evitar", texto("evitar", 500, "Ex.: fundo escuro, letra cursiva")),
    el("label", { class: "marcar" }, el("input", { type: "checkbox", name: "pesquisar", checked: opcoes.pesquisar }), el("span", {}, "Pesquisar novidades na internet uma vez por dia", el("span", { class: "mini bloco" }, "Pinterest, YouTube, lojas e assuntos do momento. Soma uns US$ 2 por mês."))),
    custo, el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar ajustes"))));
  contas();
  return parte("ajustes", false, "Ajustes do robô", form);
}

const NA_IDEIA = { "na fila": "na fila", completa: "completa", pausada: "pausada", esgotada: "parou: muitas foram reprovadas. Mude o texto ou aumente a quantidade" };

function ideiasDoRobo(ideias) {
  const quantas = (valor) => el("label", { class: "campo quantas" }, "Artes de cada ideia", el("input", { name: "quantas", type: "number", min: 1, max: MAX_POR_IDEIA, value: valor, required: true, inputmode: "numeric" }));
  const mandar = (corpo, recado) => async () => { renderRobo(await pedir(corpo)); if (recado) aviso(recado); };
  const linha = (i) => {
    const caixa = el("div", { class: "gente" });
    const ver = () => caixa.replaceChildren(...[
      el("div", {}, el("strong", {}, i.texto), el("p", { class: "mini" }, `${i.feitas} de ${i.quantas} ${i.quantas === 1 ? "criada" : "criadas"}, ${NA_IDEIA[i.situacao]}`)),
      ...(pessoa.dono ? [el("button", { type: "button", onclick: editar }, "Editar"),
        ["na fila", "pausada"].includes(i.situacao) && el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, mandar({ acao: "robo_ideia", id: i.id, ativa: !i.ativa })) }, i.ativa ? "Pausar" : "Retomar"),
        botaoComCerteza("Apagar", "Apagar mesmo?", mandar({ acao: "robo_ideia_apagar", id: i.id }, "Ideia apagada. As artes dela continuam."))] : [])].filter(Boolean));
    const editar = () => {
      caixa.replaceChildren(el("form", { class: "nova-ideia", onsubmit: (e) => {
        e.preventDefault();
        comBotao(e.submitter, mandar({ acao: "robo_ideia", id: i.id, ...Object.fromEntries(new FormData(e.target)) }, "Ideia salva."));
      } }, el("label", { class: "campo" }, "Ideia", el("textarea", { name: "texto", rows: 2, maxlength: 500, required: true }, i.texto)), quantas(i.quantas),
      el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar"), el("button", { type: "button", onclick: ver }, "Cancelar"))));
      caixa.querySelector("textarea").focus();
    };
    ver();
    return caixa;
  };
  const esperando = ideias.filter((i) => i.situacao === "na fila").reduce((s, i) => s + i.quantas - i.feitas, 0);
  return parte("ideias", ideias.length > 0, `Minhas ideias${esperando ? ` (faltam ${esperando} ${esperando === 1 ? "arte" : "artes"})` : ""}`,
    el("p", { class: "mini" }, "O robô cria primeiro as desta lista, alternando entre elas. Quando acabam, ele volta aos temas sorteados."),
    pessoa.dono && el("form", { class: "nova-ideia", onsubmit: (e) => {
      e.preventDefault();
      comBotao(e.submitter, mandar({ acao: "robo_ideias", ...Object.fromEntries(new FormData(e.target)) }, "Ideias na fila."));
    } }, el("label", { class: "campo" }, "Novas ideias, uma por linha", el("textarea", { name: "textos", rows: 3, maxlength: 8000, required: true, placeholder: "Enfermeira que vive de café\nGato que manda na casa, em aquarela\nPescador contando vantagem" })), quantas(3),
    el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Pôr na fila"))),
    ...ideias.map(linha));
}

function pesquisasDoRobo(pesquisas) {
  const mandar = (corpo, recado) => async () => { renderRobo(await pedir(corpo)); aviso(recado); };
  const frase = (t) => t && t.replace(/[.\s]*$/, ".");
  const achado = (pesquisa, a) => {
    const caixa = el("div", { class: "gente" });
    const este = { acao: "robo_achado", pesquisa, assunto: a.assunto };
    const ver = () => caixa.replaceChildren(...[
      el("div", {}, el("strong", {}, a.assunto), el("p", { class: "mini" }, [a.publico, a.por_que].map(frase).filter(Boolean).join(" ")),
        /^https:/.test(a.fonte) && el("a", { class: "mini", href: a.fonte, target: "_blank", rel: "noopener noreferrer nofollow" }, new URL(a.fonte).hostname.replace(/^www\./, ""))),
      ...(pessoa.dono ? [
        el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, mandar({ acao: "robo_ideias", textos: `${frase(a.assunto)} ${a.publico ? `Para: ${a.publico}` : ""}`.replace(/\s+/g, " "), quantas: 1 }, "Foi para o fim da sua lista de ideias.")) }, "Pôr na fila"),
        el("button", { type: "button", onclick: editar }, "Editar"),
        botaoComCerteza("Excluir", "Excluir mesmo?", mandar(este, "Achado excluído."))] : [])]);
    const editar = () => {
      const campo = (nome, rotulo, maxlength) => el("label", { class: "campo" }, rotulo, el("textarea", { name: nome, rows: 2, maxlength, required: nome === "assunto" }, a[nome]));
      caixa.replaceChildren(el("form", { class: "nova-ideia", onsubmit: (e) => {
        e.preventDefault();
        comBotao(e.submitter, mandar({ ...este, novo: Object.fromEntries(new FormData(e.target)) }, "Achado salvo."));
      } }, campo("assunto", "Assunto", 200), campo("publico", "Para quem", 160), campo("visual", "Visual sugerido", 200),
      el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar"), el("button", { type: "button", onclick: ver }, "Cancelar"))));
      caixa.querySelector("textarea").focus();
    };
    ver();
    return caixa;
  };
  const pesquisa = (p) => el("section", { class: "pesquisa" },
    el("div", { class: "cabeca" }, el("h3", {}, `${p.foco}, ${data(p.criada_em)}`),
      pessoa.dono && p.achados.length > 0 && botaoComCerteza("Excluir pesquisa", "Excluir todos os achados?", mandar({ acao: "robo_achado", pesquisa: p.id }, "Pesquisa excluída."))),
    ...(p.achados.length ? p.achados.map((a) => achado(p.id, a)) : [el("p", { class: "mini" }, "Nada ainda.")]));
  return parte("pesquisas", false, "O que ele achou na internet",
    el("p", { class: "mini" }, "O robô já mistura estes achados nas criações. Gostou muito de um? Ponha na fila para ele sair logo. Os excluídos ele não usa nem traz de novo."),
    pessoa.dono && el("div", { class: "botoes" }, el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, async () => { await pedir({ acao: "robo_pesquisar" }); aviso("Pesquisando. Leva um ou dois minutos: depois toque em Atualizar."); }) }, "Pesquisar agora")),
    ...(pesquisas.length ? pesquisas.map(pesquisa) : [el("p", { class: "mini" }, "Nenhuma pesquisa ainda.")]));
}

function renderRobo({ ajustes, itens, ideias, pesquisas }) {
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
    el("div", { class: "cartao" }, chave("ligado", "Robô ligado", "Cria artes sozinho, no intervalo dos ajustes. Cada uma gasta créditos da OpenAI."),
      chave("publicar", "Pôr no site sem eu conferir", "Desligado, as novas ficam prontas, mas escondidas do site, até você mostrar.")),
    ideiasDoRobo(ideias),
    pesquisasDoRobo(pesquisas),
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
