// Pedidos: a lista e a página de cada um.

import { abrirImpressao } from "./impressao.js";
import { aviso, el, icone, perguntar } from "./ui.js";
import { contarNoMenu } from "./menu.js";
import { normalizarConfig } from "../lib/acervo.js";
import { baixarJpg } from "../lib/imagem.js";
import { urlArquivo } from "../lib/nuvem.js";
import { semAcento } from "../lib/texto.js";
import { lerPreco } from "../lib/vitrine.js";
import { emReais } from "../carrinho.js";
import { buscarCep } from "../cep.js";
import { SITUACOES, UFS, digitos, emPlanilha, proxima } from "../pedido.js";
import { imprimirEtiquetas } from "./etiquetas.js";
import { cartaoDeEnvio } from "./fiscal.js";
import { abrirJanela, aosPoucos, baixarTexto, botao, cabeca, campo, campoDeBusca, cep, comBotao, comResultado, cpf, data, endereco, escolha, freteEscrito, link, mostrar, pedir, plural, telefone, uso, vazio } from "./base.js";

let pedidos = [];
let filtro = "";
let busca = "";
let emailLigado = false;

/** Lê todos os pedidos, do mais novo para o mais antigo, e atualiza o número no menu. */
export async function lerPedidos() {
  const r = await pedir({ acao: "pedidos" });
  ({ pedidos, emailLigado } = r);
  contarNoMenu("pedidos", pedidos.filter((p) => ["novo", "pago", "produzido"].includes(p.situacao)).length);
  return pedidos;
}

const canecas = (p) => p.itens.reduce((n, i) => n + i.qtd, 0);
export const selo = (p) => el("span", { class: `st ${p.situacao}` }, SITUACOES[p.situacao].equipe);
const foto = (i) => el("img", { src: urlArquivo(`${i.modelo}/miniatura.webp`), alt: "", loading: "lazy", onerror: (e) => { e.target.style.visibility = "hidden"; } });

/** Uma linha que abre o pedido. */
export const linhaDoPedido = (p) => el("a", { class: "linha-pedido", href: `#pedido=${p.id}` },
  el("span", { class: "fotos-pedido" }, p.itens.slice(0, 3).map(foto)),
  el("span", { class: "quem" }, el("strong", {}, `${p.numero}: ${p.cliente.nome}`), el("span", { class: "mini" }, `${data(p.criado_em)}, ${plural(canecas(p), "caneca", "canecas")}, ${p.endereco.cidade}/${p.endereco.uf}${p.teste ? ", teste" : ""}`)),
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
function linhaComAcao(p) {
  const seguinte = proxima(p.situacao);
  return el("div", { class: "pedido-rapido" }, linhaDoPedido(p), seguinte && botao(SITUACOES[p.situacao].acao, () => avancar(p, seguinte), { nome: `${SITUACOES[p.situacao].acao}: pedido ${p.numero}` }));
}

async function avancar(p, seguinte) {
  const envio = seguinte === "enviado";
  const resposta = await perguntar({
    titulo: `${SITUACOES[p.situacao].acao}: pedido ${p.numero}?`, ok: SITUACOES[p.situacao].acao,
    texto: `${p.cliente.nome}.${emailLigado ? " O cliente é avisado por e-mail." : ""}${envio ? " Escreva o código de rastreio, se tiver." : ""}`,
    ...(envio && { campo: p.rastreio, maximo: 60 }),
  });
  if (resposta === false || resposta === null) return;
  const r = await pedir({ acao: "mudar", id: p.id, situacao: seguinte, avisar: emailLigado, ...(envio && { rastreio: resposta }) });
  const altura = scrollY;
  await telaPedidos();
  scrollTo(0, altura);
  if (r.email === "falhou") aviso("Salvo, mas o e-mail ao cliente não saiu.", true);
  else aviso(`Pedido ${p.numero} agora está em "${SITUACOES[seguinte].equipe}".`);
}

export async function telaPedidos() {
  await lerPedidos();
  const chips = el("div", { class: "filtros", role: "group", "aria-label": "Situação" });
  const achados = () => pedidos.filter((p) => (!filtro || p.situacao === filtro) && acha(p, busca));
  const { lugar, atualizar } = comResultado(() => {
    const lista = achados();
    if (lista.length) return el("div", { class: "cartao lista" }, aosPoucos(lista, linhaComAcao));
    return pedidos.length ? el("p", { class: "mini" }, "Nenhum pedido encontrado.") : vazio("Nenhum pedido ainda", "Os pedidos feitos na loja aparecem aqui.");
  });
  const renderChips = () => chips.replaceChildren(...[["", `Todos (${pedidos.length})`], ...Object.entries(SITUACOES).map(([s, { equipe }]) => [s, `${equipe} (${pedidos.filter((p) => p.situacao === s).length})`])]
    .map(([s, rotulo]) => el("button", { type: "button", "aria-pressed": String(s === filtro), onclick: (e) => { filtro = s; for (const b of chips.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); atualizar(); } }, rotulo)));
  renderChips();
  mostrar("pedidos", "Pedidos", cabeca("Pedidos", botao("Baixar planilha", () => baixarPedidos(achados()), { desenho: "baixar" }), botao("Atualizar", telaPedidos)),
    pedidos.length > 0 && el("div", { class: "filtros-lista" }, campoDeBusca("Buscar número, nome, CPF ou telefone", busca, (v) => { busca = v; atualizar(); })),
    pedidos.length > 0 && chips, lugar);
}

// ---------- um pedido ----------
const carregarArte = (url) => async () => {
  const r = await fetch(url).catch(() => null);
  if (!r?.ok) throw new Error("O link da arte venceu. Atualize a página e tente de novo.");
  return r.blob();
};

function itemDoPedido(p, i, n, config) {
  const nome = `pedido-${p.numero}-${n + 1}`;
  return el("div", { class: "ped-item" }, el("a", { href: i.arte, target: "_blank", rel: "noopener" }, el("img", { src: i.arte, alt: `Arte: ${i.titulo}`, loading: "lazy" })),
    el("div", {}, el("h3", {}, `${i.qtd} × ${i.titulo}`), i.resumo.map((r) => el("p", { class: "mini" }, r)), i.preco && el("p", { class: "mini" }, `${emReais(i.preco)} cada`)),
    el("div", { class: "botoes" },
      botao("Imprimir", () => {
        if (!abrirImpressao({ arte: { nome, rotulo: `${p.numero}: ${i.titulo}`, carregar: carregarArte(i.arte) }, medidas: i.medidas, papel: config.papel, espelhar: config.espelhar })) aviso("A arte é maior que o papel. Mude o papel em Medidas e categorias.", true);
      }, { classe: p.situacao === "pago" ? "primario" : "", desenho: "imprimir" }),
      botao("Baixar", async () => baixarJpg(await carregarArte(i.arte)(), nome, i.medidas.largura), { desenho: "baixar" })));
}

const RECADOS = {
  novo: "recebemos o seu pedido", pago: "o pagamento foi aprovado e a sua caneca vai para a produção", produzido: "a sua caneca está pronta",
  enviado: "a sua caneca foi enviada", entregue: "a sua caneca foi entregue. Gostou?", cancelado: "o pedido foi cancelado",
};
const conversa = (p) => `https://wa.me/55${p.cliente.whatsapp}?text=${encodeURIComponent(`Olá, ${p.cliente.nome.split(" ")[0]}! Aqui é da Caneca Fácil. Pedido ${p.numero}: ${RECADOS[p.situacao]}.${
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
  const comRastreio = ["produzido", "enviado"].includes(p.situacao);
  const rastreio = el("input", { value: p.rastreio, maxlength: 60, placeholder: "Opcional" });
  const avisar = el("input", { type: "checkbox", checked: emailLigado });
  const observacao = el("textarea", { rows: 3, maxlength: 1000, placeholder: "Só a equipe vê" }, p.observacao);
  const frete = el("input", { inputmode: "decimal", value: p.frete === null ? "" : (p.frete / 100).toFixed(2).replace(".", ","), placeholder: "A calcular", maxlength: 10 });
  const par = (nome, valor, classe) => el("div", { class: `par ${classe ?? ""}` }, el("span", {}, nome), el("span", {}, valor));
  mostrar("pedidos", `Pedido ${p.numero}`,
    link("Todos os pedidos", "#pedidos", { classe: "volta" }),
    el("div", { class: "cabeca" }, el("div", {}, el("h1", {}, `Pedido ${p.numero}`), el("p", { class: "mini" }, `${data(p.criado_em)}${p.teste ? ", pedido de teste" : ""}`)), selo(p)),
    el("div", { class: "duas-colunas" },
      el("div", {},
        el("section", { class: "cartao" }, el("h2", {}, "Produtos"), p.itens.map((i, n) => itemDoPedido(p, i, n, config))),
        p.extras?.presente && el("section", { class: "cartao" }, el("h2", {}, "É presente"), el("p", { class: "mini" }, "Usar a embalagem especial."),
          p.extras.presente.mensagem ? [el("h3", {}, "Mensagem do cartão"), el("p", { class: "linhas" }, p.extras.presente.mensagem)] : el("p", { class: "mini" }, "Sem mensagem no cartão.")),
        envio = cartaoDeEnvio(p, (novo, texto) => { const i = pedidos.findIndex((x) => x.id === novo.id); if (i >= 0) pedidos[i] = novo; if (location.hash === `#pedido=${p.id}`) renderPedido(novo, config); if (texto) aviso(texto); }),
        el("section", { class: "cartao" }, el("h2", {}, "Andamento"),
          p.situacao === "cancelado" ? el("p", { class: "mini" }, "Este pedido foi cancelado.")
            : seguinte ? el("p", { class: "mini" }, `Agora: ${SITUACOES[p.situacao].equipe.toLowerCase()}.`) : el("p", { class: "mini" }, "Pedido concluído."),
          comRastreio && el("label", { class: "campo" }, "Código de rastreio", rastreio),
          emailLigado && el("label", { class: "marcar" }, avisar, "Avisar o cliente por e-mail"),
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
