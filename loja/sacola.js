// O que a loja sabe sobre ofertas, cupom e presente, e a conta do carrinho.
import { itensDoCarrinho } from "./carrinho.js";
import { lembrar } from "./base.js";
import { calcular, normalizarVendas } from "./ofertas.js";

export const loja = { vendas: normalizarVendas(null), contato: null, pagamento: null, avaliacoes: [] };
export function receberDados(r) {
  loja.vendas = normalizarVendas(r.vendas);
  loja.contato = r.contato ?? null;
  loja.pagamento = r.pagamento ?? null; // { cartao: chave pública } quando dá para pagar no site
  loja.avaliacoes = Array.isArray(r.avaliacoes) ? r.avaliacoes : [];
}

const ler = (chave) => { try { return JSON.parse(lembrar(chave)) || null; } catch { return null; } };
export const cupomAtual = () => { const c = ler("caneca-cupom"); return c?.codigo ? c : null; };
export function guardarCupom(c) {
  lembrar("caneca-cupom", c ? JSON.stringify(c) : "");
  dispatchEvent(new Event("cupom")); // a tarja do topo acompanha
}
/** { mensagem } quando o cliente quer embalagem de presente. */
export const presenteAtual = () => (loja.vendas.presente === null ? null : ler("caneca-presente"));
export const guardarPresente = (p) => lembrar("caneca-presente", p ? JSON.stringify(p) : "");

export const conta = (itens = itensDoCarrinho()) => calcular(itens.map((i) => ({ modelo: i.modelo, qtd: i.qtd, preco: i.preco ?? 2990 })), { vendas: loja.vendas, cupom: cupomAtual(), presente: Boolean(presenteAtual()) });
