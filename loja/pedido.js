// Regras do pedido, usadas no site e nas funções do servidor.

export const SITUACOES = {
  novo: { cliente: "Pedido recebido", equipe: "Aguardando pagamento", acao: "Marcar como pago" },
  pago: { cliente: "Pagamento aprovado", equipe: "Imprimir", acao: "Marcar como produzido" },
  produzido: { cliente: "Caneca pronta", equipe: "Enviar", acao: "Marcar como enviado" },
  enviado: { cliente: "Enviado", equipe: "Enviado", acao: "Marcar como entregue" },
  entregue: { cliente: "Entregue", equipe: "Entregue" },
  cancelado: { cliente: "Cancelado", equipe: "Cancelado" },
};
export const ETAPAS = ["novo", "pago", "produzido", "enviado", "entregue"];
export const proxima = (situacao) => ETAPAS[ETAPAS.indexOf(situacao) + 1] && situacao !== "cancelado" ? ETAPAS[ETAPAS.indexOf(situacao) + 1] : null;

export const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
export const MAX_ARTES = 8;

export const digitos = (v) => String(v ?? "").replace(/\D/g, "");
const limpo = (v, maximo) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, maximo) : "");

export function cpfValido(v) {
  const n = digitos(v);
  if (n.length !== 11 || /^(\d)\1+$/.test(n)) return false;
  return [9, 10].every((t) => {
    const soma = [...n.slice(0, t)].reduce((s, d, i) => s + d * (t + 1 - i), 0);
    return ((soma * 10) % 11) % 10 === Number(n[t]);
  });
}

/** Limpa os dados digitados e diz o primeiro problema: { cliente, endereco, erro, campo }. */
export function conferirDados(d = {}) {
  const v = d && typeof d === "object" ? d : {};
  const cliente = { nome: limpo(v.nome, 100), cpf: digitos(v.cpf), whatsapp: digitos(v.whatsapp).replace(/^55(?=\d{10,11}$)/, ""), email: limpo(v.email, 120).toLowerCase() };
  const endereco = {
    cep: digitos(v.cep), rua: limpo(v.rua, 120), numero: limpo(v.numero, 20), complemento: limpo(v.complemento, 80),
    bairro: limpo(v.bairro, 80), cidade: limpo(v.cidade, 80), uf: limpo(v.uf, 2).toUpperCase(),
  };
  const regras = [
    ["nome", /\S+ \S+/.test(cliente.nome), "Escreva o nome e o sobrenome."],
    ["cpf", cpfValido(cliente.cpf), "Confira o CPF."],
    ["whatsapp", /^[1-9]\d{9,10}$/.test(cliente.whatsapp), "Confira o WhatsApp, com o DDD."],
    ["email", /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(cliente.email), "Confira o e-mail."],
    ["cep", /^\d{8}$/.test(endereco.cep), "Confira o CEP: são 8 números."],
    ["rua", endereco.rua, "Escreva a rua."],
    ["numero", endereco.numero, "Escreva o número. Se não tiver, use S/N."],
    ["bairro", endereco.bairro, "Escreva o bairro."],
    ["cidade", endereco.cidade, "Escreva a cidade."],
    ["uf", UFS.includes(endereco.uf), "Escolha o estado."],
  ];
  const falha = regras.find(([, certo]) => !certo);
  return { cliente, endereco, campo: falha?.[0] ?? "", erro: falha?.[2] ?? "" };
}

// ---------- gestão ----------
const PAGAS = new Set(["pago", "produzido", "enviado", "entregue"]);
const valor = (p) => p.total + (p.frete || 0);

/** Clientes tirados dos pedidos (do mais novo para o mais antigo), um por CPF, com os dados da última compra. */
export function juntarClientes(pedidos) {
  const clientes = new Map();
  for (const p of pedidos) {
    const c = clientes.get(p.cliente.cpf) ?? { ...p.cliente, endereco: p.endereco, pedidos: [], gasto: 0 };
    c.pedidos.push(p);
    if (PAGAS.has(p.situacao) && !p.teste) c.gasto += valor(p);
    clientes.set(p.cliente.cpf, c);
  }
  return [...clientes.values()];
}

/** Vendas pagas desde `desde`, sem os pedidos de teste. */
export function somarVendas(pedidos, desde) {
  const vendas = pedidos.filter((p) => PAGAS.has(p.situacao) && !p.teste && new Date(p.criado_em) >= desde);
  return { pedidos: vendas.length, canecas: vendas.reduce((s, p) => s + p.itens.reduce((n, i) => n + i.qtd, 0), 0), total: vendas.reduce((s, p) => s + valor(p), 0) };
}

/** Dados da loja que saem como remetente na etiqueta. */
export function normalizarLoja(l) {
  const v = l && typeof l === "object" ? l : {};
  return {
    nome: limpo(v.nome, 80), documento: digitos(v.documento).slice(0, 14), telefone: digitos(v.telefone).slice(0, 13), email: limpo(v.email, 120).toLowerCase(),
    cep: digitos(v.cep).slice(0, 8), rua: limpo(v.rua, 120), numero: limpo(v.numero, 20), complemento: limpo(v.complemento, 80),
    bairro: limpo(v.bairro, 80), cidade: limpo(v.cidade, 80), uf: UFS.includes(limpo(v.uf, 2).toUpperCase()) ? limpo(v.uf, 2).toUpperCase() : "",
    publica: v.publica === true, // aparece no rodapé da loja
  };
}
export const lojaCompleta = (l) => Boolean(l.nome && l.cep.length === 8 && l.rua && l.numero && l.cidade && l.uf);

/** O que o rodapé da loja mostra. Só depois que o dono liga. */
export const lojaNoRodape = (l) => (l.publica ? { nome: l.nome, documento: l.documento, telefone: l.telefone, email: l.email,
  endereco: [[l.rua, l.numero].filter(Boolean).join(", "), l.complemento, l.bairro, [l.cidade, l.uf].filter(Boolean).join("/"), l.cep && `CEP ${l.cep.slice(0, 5)}-${l.cep.slice(5)}`].filter(Boolean).join(", ") } : null);

/** Tabela para abrir no Excel. Texto que começaria uma fórmula ganha um apóstrofo. */
export function emPlanilha(linhas) {
  const celula = (v) => {
    const t = String(v ?? "");
    return `"${(typeof v !== "number" && /^[=+\-@\t\r]/.test(t) ? "'" + t : t).replaceAll('"', '""')}"`;
  };
  return "\ufeff" + linhas.map((l) => l.map(celula).join(";")).join("\r\n");
}
