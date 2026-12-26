// Ofertas, cupons e embalagem de presente. A conta é a mesma no site e no servidor, que é quem decide.

import { FRETE_GRATIS, emReais } from "./carrinho.js";

const inteiro = (v, menor, maior) => (Number.isInteger(v) && v >= menor && v <= maior ? v : null);
const texto = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const MAX_DESCONTO = 70; // por cento: erro de digitação não dá a caneca de graça
export const TIPOS_DE_CUPOM = { porcento: "Desconto em %", valor: "Desconto em R$", frete: "Frete grátis" };
export const MAX_MENSAGEM = 200;

/** Deixa no formato certo o que veio do banco ou da tela. O que não foi preenchido fica desligado. */
export function normalizarVendas(v) {
  const { faixas, leve, kits, presente, empresas, medicao, paginas, prazo } = v && typeof v === "object" ? v : {};
  const l = inteiro(leve?.leve, 2, 20);
  const p = inteiro(leve?.pague, 1, 19);
  const g = texto(medicao?.google, 20).toUpperCase();
  const m = texto(medicao?.meta, 20);
  return {
    faixas: (Array.isArray(faixas) ? faixas : []).filter((f) => inteiro(f?.quantas, 2, 500) && inteiro(f?.desconto, 1, MAX_DESCONTO))
      .map(({ quantas, desconto }) => ({ quantas, desconto })).sort((a, b) => a.quantas - b.quantas).filter((f, i, t) => t.findIndex((x) => x.quantas === f.quantas) === i).slice(0, 6),
    leve: l && p && p < l && (l - p) / l <= MAX_DESCONTO / 100 ? { leve: l, pague: p } : null,
    kits: (Array.isArray(kits) ? kits : []).map((k) => ({
      id: texto(k?.id, 40), nome: texto(k?.nome, 60), desconto: inteiro(k?.desconto, 1, MAX_DESCONTO),
      canecas: [...new Set((Array.isArray(k?.canecas) ? k.canecas : []).map((c) => texto(c, 40)).filter(Boolean))].slice(0, 6),
    })).filter((k) => k.id && k.nome && k.desconto && k.canecas.length > 1).slice(0, 30),
    presente: inteiro(presente, 0, 100000),
    empresas: inteiro(empresas, 2, 1000),
    medicao: { google: /^G-[A-Z0-9]{6,14}$/.test(g) ? g : "", meta: /^\d{8,20}$/.test(m) ? m : "" },
    prazo: texto(prazo, 80),
    paginas: Object.fromEntries(["trocas", "entrega", "privacidade"].map((n) => [n, texto(paginas?.[n], 8000)])),
  };
}

export const codigoDeCupom = (v) => (typeof v === "string" ? v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20) : "");
export function normalizarCupom(c) {
  const codigo = codigoDeCupom(c?.codigo);
  const tipo = Object.hasOwn(TIPOS_DE_CUPOM, c?.tipo ?? "") ? c.tipo : null;
  const valor = tipo === "frete" ? 0 : tipo === "porcento" ? inteiro(c.valor, 1, MAX_DESCONTO) : inteiro(c?.valor, 100, 100000);
  const vence = /^\d{4}-\d\d-\d\d$/.test(c?.vence ?? "") && !Number.isNaN(Date.parse(c.vence)) ? c.vence : null;
  const erro = codigo.length < 3 ? "Escreva um código com 3 letras ou números, no mínimo." : !tipo ? "Escolha o tipo do cupom."
    : valor === null ? (tipo === "porcento" ? `O desconto vai de 1% a ${MAX_DESCONTO}%.` : "O desconto vai de R$ 1,00 a R$ 1.000,00.") : "";
  return { erro, cupom: { codigo, tipo, valor, minimo: inteiro(c?.minimo, 0, 10_000_000) ?? 0, limite: inteiro(c?.limite, 1, 100000), por_cliente: inteiro(c?.por_cliente, 1, 1000), vence, ativo: c?.ativo !== false } };
}
export const descreverCupom = (c) => (c.tipo === "frete" ? "frete grátis" : c.tipo === "porcento" ? `${c.valor}% de desconto` : `${emReais(c.valor)} de desconto`)
  + (c.minimo ? ` em compras a partir de ${emReais(c.minimo)}` : "");
export const nomeDaFaixa = (f) => `${f.desconto}% a partir de ${f.quantas} canecas`;
export const nomeDoLeve = (l) => `Leve ${l.leve}, pague ${l.pague}`;

const precoDoKit = (kit, porModelo) => {
  const linhas = kit.canecas.map((id) => porModelo.get(id));
  if (linhas.some((l) => !l?.length)) return 0;
  const quantos = Math.min(...linhas.map((l) => l.length));
  let soma = 0;
  for (const l of linhas) for (const preco of l.splice(0, quantos)) soma += preco; // a caneca entra em um kit só
  return soma;
};

/** `itens`: [{ modelo, qtd, preco }]. Vale o maior desconto; eles não se somam. */
export function calcular(itens, { vendas, cupom = null, presente = false }) {
  const { faixas, leve, kits, presente: precoDoPresente } = vendas;
  const quantas = itens.reduce((s, i) => s + i.qtd, 0);
  const subtotal = itens.reduce((s, i) => s + i.qtd * i.preco, 0);
  const precos = itens.flatMap((i) => Array(i.qtd).fill(i.preco)).sort((a, b) => a - b);
  const ofertas = [];
  const faixa = faixas.findLast((f) => quantas >= f.quantas);
  if (faixa) ofertas.push([nomeDaFaixa(faixa), Math.round(subtotal * faixa.desconto / 100)]);
  if (leve && quantas >= leve.leve) {
    const gratis = Math.floor(quantas / leve.leve) * (leve.leve - leve.pague);
    ofertas.push([nomeDoLeve(leve), precos.slice(0, gratis).reduce((s, p) => s + p, 0)]); // saem de graça as mais baratas
  }
  const porModelo = new Map();
  for (const i of itens) porModelo.set(i.modelo, [...(porModelo.get(i.modelo) ?? []), ...Array(i.qtd).fill(i.preco)]);
  const achados = kits.map((k) => [k, precoDoKit(k, porModelo)]).filter(([, soma]) => soma);
  if (achados.length) ofertas.push([achados.map(([k]) => k.nome).join(" + "), achados.reduce((s, [k, soma]) => s + Math.round(soma * k.desconto / 100), 0)]);
  const cupomVale = cupom && subtotal >= cupom.minimo;
  if (cupomVale && cupom.tipo !== "frete") ofertas.push([`Cupom ${cupom.codigo}`, cupom.tipo === "porcento" ? Math.round(subtotal * cupom.valor / 100) : Math.min(cupom.valor, subtotal)]);
  const [motivo, desconto] = ofertas.reduce((a, b) => (b[1] > a[1] ? b : a), ["", 0]);
  const embalagem = presente && precoDoPresente !== null ? precoDoPresente : 0;
  const canecas = subtotal - desconto;
  const freteDoCupom = Boolean(cupomVale && cupom.tipo === "frete");
  const falta = freteDoCupom ? 0 : Math.max(0, FRETE_GRATIS - canecas);
  return {
    quantas, subtotal, desconto, motivo, embalagem, total: canecas + embalagem, falta, freteDoCupom, progresso: Math.min(1, freteDoCupom ? 1 : canecas / FRETE_GRATIS),
    avisoDoCupom: !cupom ? "" : !cupomVale ? `O cupom vale em compras a partir de ${emReais(cupom.minimo)}.`
      : freteDoCupom || motivo === `Cupom ${cupom.codigo}` ? "" : `"${motivo}" dá um desconto maior e já está valendo. Os descontos não se somam.`,
  };
}

/** O que falta para o próximo desconto por quantidade. */
export function proximaOferta(quantas, { faixas, leve }) {
  if (leve && quantas % leve.leve === leve.leve - 1) return `Coloque mais 1 caneca: ${nomeDoLeve(leve).toLowerCase()}.`;
  const f = faixas.find((x) => x.quantas > quantas);
  if (!f) return "";
  const falta = f.quantas - quantas;
  return `Coloque mais ${falta} ${falta === 1 ? "caneca" : "canecas"} e ganhe ${f.desconto}% de desconto.`;
}

/** Frases das ofertas ligadas, para a loja mostrar. */
export const frasesDasOfertas = ({ faixas, leve }) => [leve && nomeDoLeve(leve), ...faixas.map((f) => `${f.desconto}% de desconto a partir de ${f.quantas} canecas`)].filter(Boolean);
