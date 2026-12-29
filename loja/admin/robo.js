// Tela do robô que cria artes.

import { ACELERADO, DETALHES, DOLARES_POR_ARTE, INTERVALOS, MAX_DIA, MAX_EMPRESAS, MAX_POR_IDEIA, TROCAS_DO_TEMA, acelerado, artesPorDia, normalizarOpcoes } from "../lib/robo.js";
import { blobParaBase64, prepararInspiracao } from "../lib/imagem.js";
import { urlArquivo } from "../lib/nuvem.js";
import { FORMATOS } from "../modelos-empresas.js";
import { AREAS } from "../temas-empresas.js";
import { aviso, el } from "./ui.js";
import { aosPoucos, botaoComCerteza, comBotao, data, mostrar, pedir, uso } from "./base.js";

const SITUACOES_ROBO = { criando: "Criando", gerada: "Fazendo fotos e vídeo", reprovada: "Recusada antes", falhou: "Não deu certo", pronta: "Pronta" };

export async function telaRobo() { renderRobo(await pedir({ acao: "robo" })); }

const abertas = new Map(); // partes abertas da tela do robô: continuam abertas depois de salvar
const parte = (nome, aberta, titulo, ...filhos) => dobra("cartao", nome, aberta, titulo, ...filhos);
const modo = (nome, aberta, titulo, ...filhos) => dobra("modo", nome, aberta, titulo, ...filhos);
const dobra = (classe, nome, aberta, titulo, ...filhos) => el("details", { class: classe, open: abertas.get(nome) ?? aberta, ontoggle: (e) => abertas.set(nome, e.target.open) }, el("summary", {}, titulo), ...filhos);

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
    const n = artesPorDia(ler()), { empresas: m } = ler();
    custo.textContent = `Até ${n} ${n === 1 ? "arte" : "artes"}${m ? ` e ${m} ${m === 1 ? "modelo" : "modelos"} de empresa` : ""} por dia: cerca de US$ ${((n + m * 2) * 30 * DOLARES_POR_ARTE).toFixed(0)} por mês na OpenAI.`; // o modelo de empresa leva duas imagens
  };
  const form = el("form", { oninput: contas, onsubmit: (e) => {
    e.preventDefault();
    comBotao(e.submitter, async () => { renderRobo(await pedir({ acao: "robo_mudar", opcoes: ler() })); aviso("Ajustes salvos. Valem a partir da próxima arte."); });
  } }, el("fieldset", { disabled: !uso.pessoa.dono },
    el("div", { class: "grade-campos" },
      el("label", { class: "campo" }, "Criar uma arte a cada", escolha("intervalo", INTERVALOS.map((h) => [h, h === 1 ? "1 hora" : `${h} horas`]))),
      el("label", { class: "campo" }, "Máximo por dia", numero("limite", 1, MAX_DIA)),
      el("label", { class: "campo" }, "Modelos para empresas por dia", numero("empresas", 0, MAX_EMPRESAS))),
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
      ...(uso.pessoa.dono ? [el("button", { type: "button", onclick: editar }, "Editar"),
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
    uso.pessoa.dono && modo("imagens", true, "Criar a partir de imagens", filaDeImagens(quantas)),
    uso.pessoa.dono && modo("escrever", false, "Escrever um tema", el("form", { class: "nova-ideia", onsubmit: (e) => {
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

const NO_MODELO = { criando: "Criando", gerada: "Fazendo as fotos", falhou: "Não deu certo" };
/** Os modelos da página de empresas, com marcas inventadas. */
function modelosDeEmpresa(modelos, porDia) {
  const dia = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }), hoje = modelos.filter((m) => !m.extra && m.situacao !== "falhou" && dia(m.criado_em) === dia(Date.now())).length;
  const cartao = (m) => el("figure", { class: "arte-empresa modelo" },
    el("div", { class: "lados" }, m.fotos.length ? m.fotos.map((f) => el("img", { src: urlArquivo(f), alt: "", loading: "lazy", width: 400, height: 400 })) : el("span", { class: "mini" }, NO_MODELO[m.situacao])),
    el("figcaption", {}, el("strong", {}, m.titulo || "Novo modelo"), el("span", { class: "mini" }, [FORMATOS[m.formato]?.nome, AREAS.find((x) => x.id === m.area)?.nome, data(m.criado_em)].filter(Boolean).join(" · ")),
      m.situacao === "falhou" && m.motivo && el("span", { class: "mini" }, m.motivo),
      m.situacao === "pronta" && el("button", { type: "button", class: m.escondido_em ? "primario" : "", onclick: (e) => comBotao(e.currentTarget, async () => renderRobo(await pedir({ acao: "robo_empresa_mostrar", id: m.id, mostrar: Boolean(m.escondido_em) }))) }, m.escondido_em ? "Mostrar no site" : "Esconder do site")));
  return parte("empresas", true, `Modelos para empresas (${porDia} por dia)`,
    el("p", { class: "mini" }, `Cada modelo tem uma marca inventada, com logo e contato genérico, e aparece sozinho na página de empresas. O cliente escolhe um e troca pelos dados dele. Hoje: ${hoje} de ${porDia}. A quantidade fica em “Ajustes do robô”.`),
    el("div", { class: "botoes" }, uso.pessoa.dono && el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, async () => { renderRobo(await pedir({ acao: "robo_empresa_agora" })); aviso("O robô começou um modelo. As fotos podem levar até uma hora."); }) }, "Criar um modelo agora"),
      el("a", { class: "botao-arquivo", href: "../#empresas", target: "_blank", rel: "noopener" }, "Ver no site")),
    modelos.length ? el("div", { class: "grade-modelos" }, aosPoucos(modelos, cartao, 24)) : el("p", { class: "mini" }, "Os modelos aparecem aqui."));
}

function renderRobo({ ajustes, itens, ideias, empresas = [] }) {
  const chave = (nome, rotulo, ajuda) => el("label", { class: "marcar" }, el("input", { type: "checkbox", role: "switch", checked: ajustes[nome], disabled: !uso.pessoa.dono, onchange: async (e) => {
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
  mostrar("robo", "Robô de artes",
    el("div", { class: "cabeca" }, el("h1", {}, "Robô de artes"), el("div", { class: "botoes" },
      uso.pessoa.dono && el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, async () => { renderRobo(await pedir({ acao: "robo_agora" })); aviso("O robô começou uma arte. Fotos e vídeo podem levar até uma hora."); }) }, "Criar uma agora"),
      el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, telaRobo) }, "Atualizar"))),
    el("div", { class: "cartao" }, chave("ligado", "Robô ligado", "Cria as artes dos temas da lista, no intervalo dos ajustes. Cada uma gasta créditos da OpenAI."),
      acelerado(ajustes.acelerado_ate) && el("div", { class: "acelerado" }, el("p", {}, el("strong", {}, `Ritmo acelerado: uma arte a cada ${ACELERADO.minutos} minutos`), el("span", { class: "mini bloco" }, `Até ${data(ajustes.acelerado_ate)}. Depois volta sozinho ao intervalo dos ajustes.`)),
        uso.pessoa.dono && botaoComCerteza("Voltar ao normal agora", "Voltar mesmo?", async () => { renderRobo(await pedir({ acao: "robo_mudar", acelerado: false })); aviso("O robô voltou ao intervalo dos ajustes."); }))),
    temasDoRobo(ideias),
    modelosDeEmpresa(empresas, ajustes.opcoes.empresas),
    ajustesDoRobo(ajustes),
    ...(itens.length ? itens.map(cartao) : [el("p", { class: "mini" }, "As artes do robô aparecem aqui.")]));
}

