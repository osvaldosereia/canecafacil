// Regras do pedido, usadas no site e nas funções do servidor.

export const SITUACOES = {
  novo: { cliente: "Pedido recebido", equipe: "Aguardando pagamento", acao: "Marcar como pago" },
  pago: { cliente: "Pagamento aprovado", equipe: "Produzir", acao: "Passar para produção" },
  producao: { cliente: "Em produção", equipe: "Em produção", acao: "Marcar como pronto" },
  produzido: { cliente: "Caneca pronta", equipe: "Embalar", acao: "Marcar como embalado" },
  embalado: { cliente: "Caneca pronta", equipe: "Despachar", acao: "Marcar como enviado", interna: true }, // o cliente continua vendo "Caneca pronta"
  enviado: { cliente: "Enviado", equipe: "Enviado", acao: "Marcar como entregue" },
  entregue: { cliente: "Entregue", equipe: "Entregue" },
  cancelado: { cliente: "Cancelado", equipe: "Cancelado" },
};
export const ETAPAS = ["novo", "pago", "producao", "produzido", "embalado", "enviado", "entregue"];
/** Pagos que ainda não saíram: é o trabalho da oficina. */
export const NA_OFICINA = ["pago", "producao", "produzido", "embalado"];
/** O que o cliente vê: as etapas só da equipe não aparecem para ele. */
export const paraCliente = (situacao) => (SITUACOES[situacao]?.interna ? "produzido" : situacao);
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
const PAGAS = new Set([...NA_OFICINA, "enviado", "entregue"]);
const valor = (p) => p.total + (p.frete || 0);

/** "até 5 dias úteis" vira 5; "3 a 5 dias" também. Sem número, null. */
export const diasDoPrazo = (escrito) => { const n = String(escrito ?? "").match(/\d+/g); return n ? Number(n.at(-1)) : null; };

// só os feriados nacionais de data fixa: na dúvida, o prazo aperta em vez de folgar
const FERIADOS = new Set(["1-1", "4-21", "5-1", "9-7", "10-12", "11-2", "11-15", "11-20", "12-25"]);
const util = (d) => d.getDay() % 6 !== 0 && !FERIADOS.has(`${d.getMonth() + 1}-${d.getDate()}`);
const meiaNoite = (quando) => { const d = new Date(quando); d.setHours(0, 0, 0, 0); return d; };
const somarDia = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const pagoEm = (p) => p.historico?.find((h) => h.situacao === "pago")?.em ?? p.criado_em;

/** Dias úteis que restam para o pedido ficar dentro do prazo; negativo é atraso. null: não se aplica. */
export function diasQueFaltam(p, prazo, agora = new Date()) {
  if (prazo === null || !NA_OFICINA.includes(p.situacao)) return null;
  let limite = meiaNoite(pagoEm(p));
  for (let n = prazo; n > 0;) { limite = somarDia(limite, 1); if (util(limite)) n--; }
  const hoje = meiaNoite(agora);
  let faltam = 0;
  for (let d = hoje; d < limite;) { d = somarDia(d, 1); if (util(d)) faltam++; }
  for (let d = limite; d < hoje;) { d = somarDia(d, 1); if (util(d)) faltam--; }
  return faltam || (hoje > limite ? -1 : 0); // passou do prazo num fim de semana: já é atraso
}
export const prazoEscrito = (n) => (n < 0 ? `Atrasado ${-n} ${n === -1 ? "dia útil" : "dias úteis"}` : n === 0 ? "Vence hoje" : n === 1 ? "Falta 1 dia útil" : `Faltam ${n} dias úteis`);

/** Canecas a refazer que ainda não ficaram prontas, com a posição de cada uma na lista do pedido. */
export const aRefazer = (p) => (p.refazer ?? []).map((r, i) => ({ ...r, i })).filter((r) => !r.feita_em);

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

/** Vendas pagas entre `desde` e `ate` (sem os testes): os totais e o que mais saiu, de cada jeito de juntar.
 *  O valor das canecas é sem frete e sem o desconto do cupom, que é do pedido inteiro. `categoriaDe`: código da caneca → categoria. */
export function relatorioDeVendas(pedidos, desde, ate, categoriaDe = () => "") {
  const vendas = pedidos.filter((p) => PAGAS.has(p.situacao) && !p.teste && new Date(p.criado_em) >= desde && new Date(p.criado_em) < ate);
  const grupos = { caneca: new Map(), categoria: new Map(), personalizacao: new Map(), estado: new Map() };
  const somar = (mapa, chave, nome, qtd, valorDele) => {
    const g = mapa.get(chave) ?? { chave, nome, qtd: 0, valor: 0 };
    g.qtd += qtd;
    g.valor += valorDele;
    mapa.set(chave, g);
  };
  let canecas = 0;
  for (const p of vendas) for (const i of p.itens) {
    const v = i.qtd * (i.preco ?? 0), categoria = categoriaDe(i.modelo) || "Sem categoria", feita = i.resumo?.length ? "Personalizada" : "Como na foto";
    canecas += i.qtd;
    somar(grupos.caneca, i.modelo, i.titulo, i.qtd, v);
    somar(grupos.categoria, categoria, categoria, i.qtd, v);
    somar(grupos.personalizacao, feita, feita, i.qtd, v);
    somar(grupos.estado, p.endereco.uf, `${p.endereco.uf}`, i.qtd, v);
  }
  return {
    vendas, canecas, total: vendas.reduce((s, p) => s + valor(p), 0), frete: vendas.reduce((s, p) => s + (p.frete || 0), 0), desconto: vendas.reduce((s, p) => s + (p.extras?.desconto || 0), 0),
    ...Object.fromEntries(Object.entries(grupos).map(([nome, m]) => [nome, [...m.values()].sort((a, b) => b.qtd - a.qtd || b.valor - a.valor)])),
  };
}

/** Os pedaços do gráfico: por dia até 30 dias, por semana até 90, senão por mês. `dias` 0: desde a primeira venda. */
export function pedacosDoPeriodo(dias, vendas, agora = new Date()) {
  const hoje = meiaNoite(agora), doisDigitos = (n) => String(n).padStart(2, "0"), diaMes = (d) => `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}`;
  const lista = [];
  if (dias && dias <= 90) {
    const passo = dias <= 30 ? 1 : 7;
    for (let n = Math.ceil(dias / passo) - 1; n >= 0; n--) {
      const fim = somarDia(hoje, 1 - n * passo), ini = somarDia(fim, -passo);
      lista.push({ ini, fim, nome: passo === 1 ? diaMes(ini) : `semana de ${diaMes(ini)}` });
    }
  } else {
    const primeira = new Date(Math.min(hoje, ...vendas.map((p) => new Date(p.criado_em))));
    const meses = dias ? 12 : Math.min(36, Math.max(6, (hoje.getFullYear() - primeira.getFullYear()) * 12 + hoje.getMonth() - primeira.getMonth() + 1));
    for (let n = meses - 1; n >= 0; n--) {
      const ini = new Date(hoje.getFullYear(), hoje.getMonth() - n, 1);
      lista.push({ ini, fim: new Date(ini.getFullYear(), ini.getMonth() + 1, 1), nome: `${doisDigitos(ini.getMonth() + 1)}/${ini.getFullYear()}` });
    }
  }
  return lista.map((f) => {
    const dentro = vendas.filter((p) => new Date(p.criado_em) >= f.ini && new Date(p.criado_em) < f.fim);
    return { ...f, pedidos: dentro.length, total: dentro.reduce((s, p) => s + valor(p), 0) };
  });
}
