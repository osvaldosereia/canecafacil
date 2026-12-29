// Finalizar a compra e acompanhar o pedido.

import { $, aparelho, el, lembrar, pedir, recado } from "./base.js";
import { estrelas } from "./ajuda.js";
import { emReais, guardar, itensDoCarrinho, resumir } from "./carrinho.js";
import { buscarCep } from "./cep.js";
import { preencherComAConta } from "./conta.js";
import { prazoEscrito } from "./frete.js";
import { blobParaBase64, prepararInspiracao } from "./lib/imagem.js";
import { medir } from "./medir.js";
import { chegarCom, emAnalise, escolherForma, formularioDoCartao, pagamentoDoPedido, pagarCartao } from "./pagar.js";
import { conta, cupomAtual, guardarCupom, guardarPresente, loja, presenteAtual } from "./sacola.js";
import { ETAPAS, MAX_ARTES, SITUACOES, UFS, conferirDados } from "./pedido.js";

const linha = (nome, valor, total) => el("div", { class: total ? "l tot" : "l" }, el("span", {}, nome), el("span", {}, valor));
const frete = (centavos) => (centavos === null ? "a calcular" : centavos ? emReais(centavos) : "Grátis");

/** Pedidos feitos neste aparelho: [{ id, numero, em }]. */
export function meusPedidos(novo) {
  let lista = [];
  try { lista = JSON.parse(lembrar("caneca-pedidos")) || []; } catch { /* registro estragado */ }
  if (novo) { lista = [novo, ...lista].slice(0, 30); lembrar("caneca-pedidos", JSON.stringify(lista)); }
  return lista;
}

// ---------- finalizar ----------
const campo = (nome, rotulo, props = {}) => el("label", { class: props.largo ? "largo-campo" : null }, rotulo, el("input", { name: nome, autocomplete: "on", ...props, largo: null }));

export function telaFinalizar(tela) {
  const itens = itensDoCarrinho();
  if (!itens.length) { location.replace("#carrinho"); return; }
  const c = conta(itens);
  const { quantas, total } = c;
  medir("finalizar", itens, { total });
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const botao = el("button", { class: "forte largo", type: "submit" }, "Concluir compra");
  // frete: enquanto a loja não tiver o Melhor Envio ligado, fica "a calcular"
  const fretes = el("div", { class: "fretes", role: "radiogroup", "aria-label": "Forma de envio", "aria-live": "polite" });
  const valorFrete = el("span", {}), rotuloTotal = [el("span", {}), el("small", {})], valorTotal = [el("span", {}), el("strong", {})];
  let escolha = null, cotado = "";
  // pagamento: escolhido aqui; sem frete calculado ou sem o Mercado Pago, a equipe combina
  let cartao = null;
  const combinar = el("p", { hidden: Boolean(loja.pagamento) }, "Depois do pedido, combinamos o pagamento com você pelo WhatsApp.");
  const formas = loja.pagamento && escolherForma({
    pix: (caixa) => caixa.append(el("p", {}, "O código Pix aparece assim que você concluir a compra.")),
    cartao: (caixa) => {
      if (loja.pagamento.cartao) cartao = formularioDoCartao(caixa, loja.pagamento.cartao, total + (escolha?.valor ?? 0));
      else caixa.append(el("p", {}, "Você paga no Mercado Pago assim que concluir a compra."));
    },
  }, "pix");
  const pagavel = (sim) => { if (formas) { formas.no.hidden = !sim; combinar.hidden = sim; } };
  const mostrarTotal = () => {
    const valor = escolha ? escolha.valor : null;
    valorFrete.textContent = frete(valor);
    for (const r of rotuloTotal) r.textContent = valor === null ? "Total sem o frete" : "Total";
    for (const v of valorTotal) v.textContent = emReais(total + (valor ?? 0));
    if (valor !== null) cartao?.mudarValor(total + valor);
  };
  const cotar = async (cep, deNovo) => {
    const numeros = cep.replace(/\D/g, "");
    if (numeros === cotado && !deNovo) return;
    cotado = numeros;
    escolha = null;
    fretes.replaceChildren(...(numeros.length === 8 ? [el("p", { class: "tent" }, "Calculando o frete…")] : []));
    mostrarTotal();
    if (numeros.length !== 8) return;
    const r = await pedir({ acao: "frete", cep: numeros, quantas }).catch(() => ({ opcoes: [] }));
    if (numeros !== cotado) return;
    const opcoes = (r.opcoes ?? []).map((o) => ({ ...o, valor: o.preco }));
    escolha = opcoes[0] ?? null;
    pagavel(Boolean(escolha));
    fretes.replaceChildren(...opcoes.map((o, i) => el("label", { class: "check opcao-frete" },
      el("input", { type: "radio", name: "envio", value: o.id, checked: i === 0, onchange: () => { escolha = o; mostrarTotal(); } }),
      el("span", {}, el("strong", {}, `${o.nome}: ${frete(o.valor)}`), el("small", {}, o.detalhe ?? prazoEscrito(o.prazo))))),
    ...(r.opcoes && !opcoes.length ? [el("p", { class: "tent" }, "Não consegui calcular o frete agora. Ele fica a combinar.")] : []));
    mostrarTotal();
  };
  const form = el("form", { class: "duas", novalidate: true, oninput: (e) => { if (e.target.hasAttribute("aria-invalid")) { e.target.removeAttribute("aria-invalid"); erro.hidden = true; } }, onsubmit: (e) => { e.preventDefault(); enviar(form, itens, erro, botao, () => escolha, () => cotar(form.cep.value, true), formas && !formas.no.hidden ? { forma: formas.atual(), cartao: formas.atual() === "cartao" ? cartao : null } : null); }, onchange: () => lembrarCarrinho(form, itens, total) },
    el("div", {},
      el("a", { class: "voltar-carrinho", href: "#carrinho" }, "Voltar ao carrinho"), el("h1", { tabindex: "-1" }, "Finalizar compra"),
      el("fieldset", {}, el("legend", {}, "1. Seus dados"), el("div", { class: "g2" },
        campo("nome", "Nome completo", { autocomplete: "name", maxlength: 100 }), campo("cpf", "CPF", { inputmode: "numeric", placeholder: "000.000.000-00", maxlength: 14 }),
        campo("whatsapp", "WhatsApp", { type: "tel", autocomplete: "tel-national", placeholder: "(00) 00000-0000", maxlength: 20 }),
        campo("email", "E-mail", { type: "email", autocomplete: "email", maxlength: 120 })),
        el("label", { class: "check aviso-lembrete" }, el("input", { type: "checkbox", name: "sem_lembrete" }), "Não quero lembrete. Sem marcar, se eu parar no meio, meu contato fica guardado por até 30 dias para a loja me lembrar.")),
      el("fieldset", {}, el("legend", {}, "2. Entrega"), el("div", { class: "g2" },
        campo("cep", "CEP", { inputmode: "numeric", autocomplete: "postal-code", placeholder: "00000-000", maxlength: 10, oninput: () => { buscarCep(form); cotar(form.cep.value); } }),
        campo("rua", "Rua", { autocomplete: "address-line1", maxlength: 120 }), campo("numero", "Número", { maxlength: 20 }),
        campo("complemento", "Complemento (opcional)", { maxlength: 80 }), campo("bairro", "Bairro", { maxlength: 80 }),
        campo("cidade", "Cidade", { autocomplete: "address-level2", maxlength: 80 }),
        el("label", {}, "Estado", el("select", { name: "uf", autocomplete: "address-level1" }, el("option", { value: "" }, "Escolha"), UFS.map((u) => el("option", {}, u))))), fretes),
      el("fieldset", {}, el("legend", {}, "3. Pagamento"), formas && formas.no, combinar)),
    el("aside", { class: "resumo" }, el("h2", {}, "Resumo"),
      itens.map((i) => linha(`${i.qtd} × ${i.titulo}`, emReais(resumir([i]).total))),
      c.desconto > 0 && linha(c.motivo, `− ${emReais(c.desconto)}`), presenteAtual() && linha("Embalagem de presente", c.embalagem ? emReais(c.embalagem) : "Grátis"),
      el("div", { class: "l" }, el("span", {}, "Frete"), valorFrete), el("div", { class: "l tot" }, rotuloTotal[0], valorTotal[0]),
      erro, el("div", { class: "barra-fim" }, el("p", {}, rotuloTotal[1], valorTotal[1]), botao), el("p", { class: "tent" }, "Pagamento processado pelo Mercado Pago. Não guardamos os dados do cartão.")));
  if (itens.length > MAX_ARTES) {
    botao.disabled = true;
    erro.hidden = false;
    erro.textContent = `São no máximo ${MAX_ARTES} artes diferentes por pedido. Tire algumas do carrinho e faça outro pedido depois.`;
  }
  mostrarTotal();
  tela.replaceChildren(form);
  preencherComAConta(form, cotar);
}

let lembrado = "";
/** Compra começada: a equipe pode lembrar o cliente, se ele não recusar. */
function lembrarCarrinho(form, itens, total) {
  const d = Object.fromEntries(new FormData(form));
  if (d.sem_lembrete) { if (lembrado) { lembrado = ""; pedir({ acao: "carrinho", aparelho, desistir: true }).catch(() => {}); } return; }
  if (!d.nome.trim() || !(d.whatsapp.replace(/\D/g, "").length >= 10 || /^\S+@\S+\.\S{2,}$/.test(d.email.trim()))) return;
  const corpo = { nome: d.nome, whatsapp: d.whatsapp, email: d.email, total, itens: itens.map((i) => ({ modelo: i.modelo, qtd: i.qtd })) };
  if (lembrado === JSON.stringify(corpo)) return;
  lembrado = JSON.stringify(corpo);
  pedir({ acao: "carrinho", aparelho, ...corpo }).catch(() => {});
}

async function enviar(form, itens, erro, botao, freteEscolhido, cotarDeNovo, pagamento) {
  const dados = Object.fromEntries(new FormData(form));
  const problema = conferirDados(dados);
  for (const c of form.querySelectorAll("[name]")) if (c.name === problema.campo) c.setAttribute("aria-invalid", "true"); else c.removeAttribute("aria-invalid");
  erro.hidden = !problema.erro;
  erro.textContent = problema.erro;
  if (problema.erro) { form[problema.campo].focus(); recado(problema.erro); return; }
  botao.disabled = true;
  botao.textContent = "Concluindo…";
  try {
    // os dados do cartão são conferidos antes de criar o pedido
    const cartao = pagamento?.cartao ? await pagamento.cartao.dados() : null;
    if (pagamento?.cartao && !cartao) throw new Error("Confira os dados do cartão.");
    const { id, numero, email } = await pedir({
      acao: "pedir", aparelho, dados, total: conta(itens).total, frete: freteEscolhido() && { id: freteEscolhido().id, valor: freteEscolhido().valor }, cupom: cupomAtual()?.codigo, presente: presenteAtual(),
      itens: await Promise.all(itens.map(async (i) => ({
        modelo: i.modelo, titulo: i.titulo, resumo: i.resumo, qtd: i.qtd, medidas: i.medidas, arte: await blobParaBase64(i.arte),
        foto: i.foto?.type === "image/webp" ? await blobParaBase64(i.foto) : null, // o Safari não cria WebP
        ...(i.nomes && { nomes: { base: await blobParaBase64(i.nomes.base), lugar: i.nomes.lugar, lista: i.nomes.lista } }),
      }))),
    });
    meusPedidos({ id, numero, em: Date.now() });
    medir("comprar", itens, { total: conta(itens).total, numero });
    guardarCupom(null);
    guardarPresente(null);
    for (const i of itens) { i.qtd = 0; await guardar(i); }
    let aviso;
    if (cartao) {
      const r = await pagarCartao(id, cartao).catch((e) => ({ aviso: e.message }));
      aviso = r.aviso;
    }
    if (pagamento) chegarCom({ id, forma: pagamento.forma, aviso });
    location.replace(`#pedido/${id}`);
    if (email) setTimeout(recado, 300, "Enviamos a confirmação para o seu e-mail."); // depois da troca de tela, que limpa o recado
  } catch (e) {
    if (e.status === 409) cotarDeNovo();
    erro.hidden = false;
    erro.textContent = e.message + ([404, 410].includes(e.status) && cupomAtual() ? " Tire o cupom no carrinho e finalize de novo." : "");
    botao.disabled = false;
    botao.textContent = "Concluir compra";
    erro.scrollIntoView({ block: "center" });
    recado(erro.textContent);
  }
}

// ---------- acompanhar ----------
const quando = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function etapas(p, propria) {
  const datas = Object.fromEntries(p.historico.map((h) => [h.situacao, h.em]));
  const lista = p.situacao === "cancelado" ? ["novo", "cancelado"] : ETAPAS.filter((s) => !SITUACOES[s].interna);
  const atual = lista.indexOf(p.situacao);
  return el("ol", { class: "etapas" }, lista.map((s, i) => el("li", { class: i <= atual ? "feito" : null, "aria-current": i === atual ? "step" : null },
    SITUACOES[s].cliente, el("small", {}, i <= atual && datas[s] ? quando(datas[s]) : s === "enviado" && i > atual ? (propria ? "entrega nossa" : "com código de rastreio") : ""))));
}

let espera; // uma conferência por vez
/** Confere de 5 em 5 segundos, por até 10 minutos, enquanto a pessoa estiver na página. */
function esperarPagamento(tela, id, vezes = 120) {
  clearTimeout(espera);
  espera = setTimeout(async () => {
    if (location.hash !== `#pedido/${id}`) return;
    const p = await pedir({ acao: "acompanhar", id }).catch(() => null);
    if (location.hash !== `#pedido/${id}`) return;
    if (p && p.situacao !== "novo") telaPedido(tela, id);
    else if (vezes > 1) esperarPagamento(tela, id, vezes - 1);
  }, 5000);
}

/** A nota mostra CPF e endereço, por isso não abre só com o link do pedido. */
function blocoDaNota(id) {
  const lugar = el("div", {});
  const form = el("form", { class: "nota-fiscal", onsubmit: async (e) => {
    e.preventDefault();
    e.submitter.disabled = true;
    try {
      const { pdf, xml } = await pedir({ acao: "nota", id, cpf: form.cpf.value.trim() });
      const baixar = (href, texto, classe) => el("a", { class: classe, href, target: "_blank", rel: "noopener" }, texto);
      lugar.replaceChildren(el("p", { class: "botoes" }, baixar(pdf, "Baixar PDF", "botao"), baixar(xml, "Baixar XML", "")));
      form.hidden = true;
      $("a", lugar).focus();
    } catch (erro) { lugar.replaceChildren(el("p", { class: "erro", role: "alert" }, erro.message)); }
    e.submitter.disabled = false;
  } }, el("label", {}, "4 últimos números do CPF", el("input", { name: "cpf", inputmode: "numeric", maxlength: 4, pattern: "\\d{4}", required: true, autocomplete: "off" })), el("button", { type: "submit" }, "Abrir nota"));
  return el("section", { class: "bloco" }, el("h2", {}, "Nota fiscal"), el("p", { class: "tent" }, "Ela também vai para o seu e-mail."), form, lugar);
}

export async function telaPedido(tela, id) {
  clearTimeout(espera);
  tela.replaceChildren(el("p", { class: "sec" }, "Abrindo o pedido…"));
  let p;
  try { p = await pedir({ acao: "acompanhar", id }); }
  catch (e) {
    if (location.hash === `#pedido/${id}`) tela.replaceChildren(el("div", { class: "sec vazio" }, el("h1", { tabindex: "-1" }, "Não consegui abrir o pedido"), el("p", {}, e.message), el("button", { type: "button", onclick: () => telaPedido(tela, id) }, "Tentar de novo")));
    return;
  }
  if (location.hash !== `#pedido/${id}`) return;
  if (p.situacao === "novo" && emAnalise.has(id)) p.emAnalise = true;
  const pagar = (p.pix || p.pagar) && !p.emAnalise;
  const propria = p.extras.frete?.id === 9001;
  const [titulo, frase] = situacaoEscrita(p, pagar, propria);
  const resumo = el("aside", { class: "resumo" }, el("h2", {}, "Resumo"),
    el("ul", { class: "mini" }, p.itens.map((i) => el("li", {}, el("img", { src: i.imagem, alt: "" }), el("div", {}, el("strong", {}, `${i.qtd} × ${i.titulo}`), i.resumo.map((r) => el("small", {}, r)))))),
    linha("Canecas", emReais(p.extras.subtotal ?? p.total)),
    p.extras.desconto > 0 && linha(p.extras.motivo, `− ${emReais(p.extras.desconto)}`),
    p.extras.presente && linha("Embalagem de presente", p.extras.presente.valor ? emReais(p.extras.presente.valor) : "Grátis"),
    linha("Frete", frete(p.frete)), linha(p.frete === null ? "Total sem o frete" : "Total", emReais(p.total + (p.frete || 0)), true),
    el("p", { class: "tent" }, `${p.extras.frete ? `${p.extras.frete.nome}. ` : ""}Entrega em ${p.destino}.`));
  tela.replaceChildren(el("div", { class: "sec pedido" }, el("div", { class: "duas" },
    el("div", {},
      el("p", { class: "numero" }, `Pedido ${p.numero}`), el("h1", { tabindex: "-1" }, titulo), el("p", { class: "frase" }, frase),
      pagar && el("section", { class: "bloco", "aria-label": "Pagamento" }, el("h2", {}, "Pagamento"),
        pagamentoDoPedido(id, p, { atualizar: () => telaPedido(tela, id), esperar: () => esperarPagamento(tela, id) }),
        el("p", { class: "tent" }, "Pagamento processado pelo Mercado Pago. Não guardamos os dados do cartão.")),
      el("section", { class: "bloco" }, el("h2", {}, "Acompanhe"),
        p.rastreio && el("p", { class: "alerta" }, "Código de rastreio: ", el("strong", {}, p.rastreio), " ", el("a", { href: `https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(p.rastreio)}`, target: "_blank", rel: "noopener" }, "Rastrear o envio")),
        etapas(p, propria)),
      p.nota && blocoDaNota(id),
      p.situacao === "entregue" && avaliacoes(id, p),
      ajuda(p.numero)),
    resumo)));
  if (p.emAnalise) esperarPagamento(tela, id);
  $("h1", tela).focus({ preventScroll: true });
}

/** Em uma olhada: em que pé está e o que acontece agora. */
function situacaoEscrita(p, pagar, propria) {
  const prazo = loja.vendas.prazo ? ` Prazo de produção: ${loja.vendas.prazo}.` : "";
  if (p.emAnalise) return ["Pagamento em análise", "O banco está conferindo o cartão. Não pague de novo: esta página se atualiza sozinha."];
  return {
    novo: pagar ? ["Falta só o pagamento", `Começamos a produzir assim que o pagamento for confirmado.${prazo}`]
      : ["Recebemos o seu pedido", "Vamos combinar o pagamento com você pelo WhatsApp."],
    pago: ["Pagamento confirmado", `Logo começamos a produzir a sua caneca.${prazo}`],
    producao: ["Sua caneca está em produção", "Avisamos por e-mail quando ela ficar pronta."],
    produzido: ["Sua caneca está pronta", propria ? "O próximo passo é a entrega." : "O próximo passo é o envio."],
    enviado: ["Seu pedido está a caminho", propria ? "A sua caneca saiu para entrega." : "Acompanhe pelo código de rastreio."],
    entregue: ["Pedido entregue", "Esperamos que você goste. Bom café!"],
    cancelado: ["Pedido cancelado", "Se você já tinha pago, fale com a gente."],
  }[p.situacao];
}

function ajuda(numero) {
  const c = loja.contato;
  const zap = c?.telefone && `https://wa.me/55${c.telefone.replace(/^55(?=\d{10,11}$)/, "")}?text=${encodeURIComponent(`Olá! Quero falar sobre o pedido ${numero}.`)}`;
  return el("section", { class: "bloco" }, el("h2", {}, "Precisa de ajuda?"),
    el("p", {}, "Se a caneca chegar quebrada, com defeito ou diferente da arte aprovada, fazemos outra sem custo ou devolvemos o dinheiro. ", el("a", { href: "#trocas" }, "Trocas e devoluções")),
    el("div", { class: "botoes" }, zap && el("a", { class: "bt", href: zap, target: "_blank", rel: "noopener" }, "Chamar no WhatsApp"),
      el("button", { type: "button", onclick: async () => {
        try { await navigator.clipboard.writeText(location.href); recado("Link copiado."); } catch { recado("Copie o endereço lá em cima, na barra do navegador."); }
      } }, "Copiar link do pedido"), el("a", { class: "bt", href: "#pedidos" }, "Minha conta")));
}

// ---------- avaliar ----------
function avaliacoes(id, p) {
  const canecas = [...new Map(p.itens.map((i) => [i.modelo, i])).values()];
  return el("section", { class: "depois" }, el("h2", {}, "O que você achou?"), canecas.map((i) => {
    const feita = p.avaliadas.find((a) => a.modelo === i.modelo);
    if (feita) return el("p", {}, `${i.titulo}: `, estrelas(feita.nota), " Obrigado pela avaliação.");
    const erro = el("p", { class: "erro", role: "alert", hidden: true });
    const nome = el("span", {}, "Nenhuma foto");
    const foto = el("input", { type: "file", accept: "image/*", "aria-label": "Foto da caneca", onchange: () => { nome.textContent = foto.files.length ? "Foto escolhida" : "Nenhuma foto"; } });
    const form = el("form", { class: "avaliar", onsubmit: async (e) => {
      e.preventDefault();
      const d = new FormData(form);
      erro.hidden = true;
      e.submitter.disabled = true;
      try {
        if (!d.get("nota")) throw new Error("Escolha de 1 a 5 estrelas.");
        const arquivo = foto.files[0] && await prepararInspiracao(foto.files[0], 1200).catch(() => { throw new Error("Não consegui abrir essa foto. Tente outra, em JPG ou PNG."); });
        await pedir({ acao: "avaliar", id, modelo: i.modelo, nota: Number(d.get("nota")), texto: d.get("texto"), foto: arquivo ? await blobParaBase64(arquivo) : null });
        form.replaceWith(el("p", { role: "status" }, `${i.titulo}: obrigado pela avaliação.`));
      } catch (falha) { erro.hidden = false; erro.textContent = falha.message; e.submitter.disabled = false; }
    } }, el("h3", {}, i.titulo),
    el("fieldset", { class: "notas" }, el("legend", {}, "Sua nota"), [5, 4, 3, 2, 1].map((n) => [el("input", { type: "radio", name: "nota", value: n, id: `nota-${i.modelo}-${n}`, "aria-label": `${n} de 5` }), el("label", { for: `nota-${i.modelo}-${n}`, "aria-hidden": "true" }, "★")]).flat()),
    el("label", {}, "Conte como foi (opcional)", el("textarea", { name: "texto", rows: 3, maxlength: 600 })),
    el("div", { class: "foto" }, el("label", { class: "bt" }, "Escolher foto", foto), nome),
    el("p", { class: "tent" }, "A sua avaliação, o seu primeiro nome e a foto podem aparecer na loja."), erro, el("button", { class: "forte", type: "submit" }, "Enviar avaliação"));
    return form;
  }));
}
