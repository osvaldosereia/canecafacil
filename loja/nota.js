// Nota fiscal: as contas e os textos que o servidor usa para emitir e o admin usa para imprimir. Valores do pedido em centavos.

const id = (v) => (/^\d{1,20}$/.test(String(v ?? "")) ? String(v) : "");

/** O que o dono escolhe para emitir. Todas as canecas saem com o mesmo produto do Bling. `ligado`: o contador já confirmou. */
export function normalizarFiscal(f) {
  const v = f && typeof f === "object" ? f : {};
  const r = { produto: id(v.produto), natureza: id(v.natureza), pix: id(v.pix), cartao: id(v.cartao) };
  return { ...r, ligado: v.ligado === true && Boolean(r.produto && r.natureza && r.pix && r.cartao) };
}

/** Quando a nota já vale. */
export const autorizada = (nota) => nota?.estado === "autorizada";
export const PAGOS = ["pago", "producao", "produzido", "embalado", "enviado", "entregue"];

const reais = (centavos) => Math.round(centavos) / 100;
/** Data e hora de Cuiabá (UTC-4, sem horário de verão), como o Bling pede. */
export const horaDaqui = (agora = new Date()) => new Date(agora - 4 * 36e5).toISOString().slice(0, 19).replace("T", " ");

/** O pedido no formato do Bling. Uma linha por preço, sempre com o mesmo produto. */
export function montarNota(p, fiscal, produto, agora = new Date()) {
  const { cliente: c, endereco: e, extras = {} } = p;
  const porPreco = new Map();
  for (const i of p.itens) porPreco.set(i.preco, (porPreco.get(i.preco) ?? 0) + i.qtd);
  const quantas = [...porPreco.values()].reduce((s, n) => s + n, 0);
  const itens = [...porPreco].map(([preco, qtd]) => ({
    codigo: produto.codigo, descricao: produto.nome, unidade: produto.unidade || "UN", quantidade: qtd, valor: reais(preco), tipo: "P",
    classificacaoFiscal: produto.tributacao?.ncm, origem: produto.tributacao?.origem ?? 0, ...(produto.tributacao?.cest && { cest: produto.tributacao.cest }),
  }));
  const total = p.total + p.frete;
  const propria = extras.frete?.id === 9001;
  return {
    tipo: 1, finalidade: 1, dataOperacao: horaDaqui(agora),
    contato: {
      nome: c.nome, tipoPessoa: "F", numeroDocumento: c.cpf, contribuinte: 9, telefone: c.whatsapp, email: c.email,
      endereco: { endereco: e.rua, numero: e.numero, complemento: e.complemento || "", bairro: e.bairro, cep: e.cep, municipio: e.cidade, uf: e.uf },
    },
    naturezaOperacao: { id: Number(fiscal.natureza) },
    ...(extras.desconto > 0 && { desconto: reais(extras.desconto) }),
    ...(extras.presente?.valor > 0 && { despesas: reais(extras.presente.valor) }),
    observacoes: `Pedido ${p.numero} da loja ${extras.loja ?? "Caneca Fácil"}.`,
    itens,
    parcelas: [{ data: horaDaqui(agora).slice(0, 10), valor: reais(total), formaPagamento: { id: Number(extras.pagamento?.meio === "cartao" ? fiscal.cartao : fiscal.pix) } }],
    transporte: { fretePorConta: propria ? 3 : 0, frete: reais(p.frete), volume: { quantidade: 1, especie: 2, pesoBruto: extras.peso ?? quantas * 0.5 } },
  };
}

const solto = (t) => t.replace(/&(?:lt|gt|quot|apos|amp|#(\d+));/g, (s, n) => (n ? String.fromCodePoint(Number(n)) : { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&amp;": "&" }[s]));

/** O que a etiqueta da nota mostra, tirado do XML autorizado pela Sefaz. */
export function lerXml(xml) {
  const pega = (dentro, nome) => solto(new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}>`).exec(dentro)?.[1] ?? "").trim();
  const bruto = (nome) => new RegExp(`<${nome}(?:\\s[^>]*)?>([\\s\\S]*?)</${nome}>`).exec(xml)?.[1] ?? "";
  const [ide, emit, dest, prot] = ["ide", "emit", "dest", "infProt"].map(bruto);
  return {
    numero: pega(ide, "nNF"), serie: pega(ide, "serie"), emitida_em: pega(ide, "dhEmi"), saida: pega(ide, "tpNF") !== "0", natureza: pega(ide, "natOp"), cfop: pega(xml, "CFOP"),
    chave: pega(prot, "chNFe"), protocolo: pega(prot, "nProt"), autorizada_em: pega(prot, "dhRecbto"), valor: Math.round(Number(pega(bruto("ICMSTot"), "vNF")) * 100),
    emitente: { nome: pega(emit, "xNome"), cnpj: pega(emit, "CNPJ"), ie: pega(emit, "IE"), uf: pega(emit, "UF") },
    destinatario: { nome: pega(dest, "xNome"), cpf: pega(dest, "CPF") || pega(dest, "CNPJ"), uf: pega(dest, "UF") },
  };
}

// Code 128: larguras das barras de cada símbolo, 0 a 105 e o final
const BARRAS = "212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232".match(/.{6}/g).concat("2331112");

/** O código de barras da chave de acesso (Code 128 C), num SVG. Cada barra mais fina tem 0,25 mm: dois pontos da impressora térmica. */
export function barrasDaChave(chave, alto = 14) {
  if (!/^(\d\d)+$/.test(chave)) throw new Error("Chave de acesso inválida.");
  const pares = chave.match(/../g).map(Number);
  const simbolos = [105, ...pares, (105 + pares.reduce((s, n, i) => s + n * (i + 1), 0)) % 103, 106];
  let x = 0;
  let traco = "";
  for (const s of simbolos) [...BARRAS[s]].forEach((n, i) => { if (i % 2 === 0) traco += `M${x} 0h${n}v1h-${n}z`; x += Number(n); });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${x * 0.25}mm" height="${alto}mm" viewBox="0 0 ${x} 1" preserveAspectRatio="none" shape-rendering="crispEdges"><path d="${traco}"/></svg>`;
}
