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
