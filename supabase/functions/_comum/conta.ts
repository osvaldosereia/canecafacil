// Área do cliente: entra com um código enviado ao e-mail, vê os pedidos, guarda os dados e corrige o endereço.
// Nenhum cartão é guardado: o pagamento acontece na página do Mercado Pago.
import { conferirDados, paraCliente } from "../../../loja/pedido.js";
import { Erro, banco, conexao, contar, resumo, sortear, texto } from "./base.ts";
import { emailLigado, enviarCodigo } from "./email.ts";

const SESSAO_DIAS = 30;
const MAX_TENTATIVAS = 5;
const PODE_CORRIGIR = ["novo", "pago", "producao", "produzido"]; // depois de embalado, o endereço já está na etiqueta
const podeCorrigir = (p: { situacao: string; nota?: unknown; envio?: unknown }) => PODE_CORRIGIR.includes(p.situacao) && !p.nota && !p.envio; // nem depois de a nota ou a etiqueta saírem

const lerEmail = (v: unknown) => {
  const e = texto(v, 120).toLowerCase();
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(e)) throw new Erro(400, "Confira o e-mail.");
  return e;
};
const doEmail = (email: string) => `caneca_facil_clientes?email=eq.${encodeURIComponent(email)}`;
const cliente = async (email: string) => (await banco(`${doEmail(email)}&select=*`))[0];
const pedidosDe = (email: string, campos: string) => banco(`caneca_facil_pedidos?select=${campos}&cliente->>email=eq.${encodeURIComponent(email)}&order=criado_em.desc&limit=50`);

async function pedirCodigo(pedido: Record<string, unknown>, req: Request) {
  if (!emailLigado()) throw new Erro(409, "A entrada por e-mail ainda não está ligada. Abra o link do seu pedido.");
  const email = lerEmail(pedido.email);
  if (await contar({ ["cc:" + await conexao(req)]: 20, ["ce:" + (await resumo(email)).slice(0, 24)]: 5 })) throw new Erro(429, "Muitos códigos pedidos hoje. Tente de novo amanhã.");
  // só recebe código quem já comprou; a resposta é igual nos dois casos, para ninguém descobrir quem é cliente
  if ((await pedidosDe(email, "id")).length) {
    const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
    const novo = { codigo: await resumo(email + codigo), codigo_vence: new Date(Date.now() + 15 * 60_000).toISOString(), tentativas: 0 };
    if (await cliente(email)) await banco(doEmail(email), novo, "PATCH");
    else await banco("caneca_facil_clientes", { email, ...novo });
    await enviarCodigo(email, codigo);
  }
  return {};
}

async function entrar(pedido: Record<string, unknown>) {
  const email = lerEmail(pedido.email);
  const c = await cliente(email);
  const recusado = new Erro(403, "Código errado ou vencido. Confira ou peça outro.");
  if (!c?.codigo || new Date(c.codigo_vence) < new Date() || c.tentativas >= MAX_TENTATIVAS) throw recusado;
  // gasta a tentativa antes de conferir; o filtro pelo número impede tentativas ao mesmo tempo
  if (!(await banco(`${doEmail(email)}&tentativas=eq.${c.tentativas}`, { tentativas: c.tentativas + 1 }, "PATCH")).length) throw recusado;
  if (await resumo(email + texto(pedido.codigo, 6)) !== c.codigo) throw recusado;
  const chave = sortear();
  const sessoes = [{ chave: await resumo(chave), vence: new Date(Date.now() + SESSAO_DIAS * 864e5).toISOString() }, ...c.sessoes].slice(0, 5);
  await banco(doEmail(email), { codigo: null, codigo_vence: null, sessoes }, "PATCH");
  return { sessao: { email, chave } };
}

async function logado(pedido: Record<string, unknown>) {
  const s = (pedido.sessao ?? {}) as { email?: unknown; chave?: unknown };
  const fora = new Erro(401, "Entre de novo para ver a sua conta.");
  if (typeof s.chave !== "string" || typeof s.email !== "string") throw fora;
  const c = await cliente(lerEmail(s.email));
  const chave = await resumo(s.chave);
  if (!c?.sessoes.some((x: { chave: string; vence: string }) => x.chave === chave && new Date(x.vence) > new Date())) throw fora;
  return { c, chave };
}

async function ver(pedido: Record<string, unknown>) {
  const { c } = await logado(pedido);
  const pedidos = await pedidosDe(c.email, "id,numero,criado_em,situacao,total,frete,rastreio,endereco,itens,nota,envio");
  // quem nunca salvou os dados vê os do último pedido
  const [ultimo] = c.dados ? [] : await banco(`caneca_facil_pedidos?select=cliente,endereco&cliente->>email=eq.${encodeURIComponent(c.email)}&order=criado_em.desc&limit=1`);
  return { email: c.email, dados: c.dados ?? (ultimo ? { ...ultimo.cliente, ...ultimo.endereco } : null), pedidos: pedidos.map(({ itens, nota, envio, ...p }: { situacao: string; nota?: unknown; envio?: unknown; itens?: Array<{ qtd: number; titulo: string }> }) => ({ ...p, situacao: paraCliente(p.situacao), itens: (itens ?? []).map((i) => `${i.qtd} × ${i.titulo}`), podeCorrigir: podeCorrigir({ situacao: p.situacao, nota, envio }) })) };
}

async function salvar(pedido: Record<string, unknown>) {
  const { c } = await logado(pedido);
  const r = conferirDados({ ...(pedido.dados as object), email: c.email });
  if (r.erro) throw new Erro(400, r.erro);
  const dados = { ...r.cliente, ...r.endereco };
  await banco(doEmail(c.email), { dados }, "PATCH");
  return { dados };
}

/** Rua, número, complemento e bairro. O CEP muda o frete, então cidade e CEP só com a equipe. */
async function corrigirEndereco(pedido: Record<string, unknown>) {
  const { c } = await logado(pedido);
  const meus = await pedidosDe(c.email, "id,situacao,endereco,nota,envio");
  const p = meus.find((x: { id: string }) => x.id === pedido.id);
  if (!p) throw new Erro(404, "Pedido não encontrado.");
  if (!podeCorrigir(p)) throw new Erro(409, "Este pedido já foi embalado. Fale com a gente.");
  const v = (pedido.endereco ?? {}) as Record<string, unknown>;
  const endereco = { ...p.endereco, rua: texto(v.rua, 120), numero: texto(v.numero, 20), complemento: texto(v.complemento, 80), bairro: texto(v.bairro, 80) };
  if (!endereco.rua || !endereco.numero || !endereco.bairro) throw new Erro(400, "Preencha a rua, o número e o bairro.");
  if (!(await banco(`caneca_facil_pedidos?id=eq.${p.id}&situacao=in.(${PODE_CORRIGIR.join(",")})&nota=is.null&envio=is.null`, { endereco }, "PATCH")).length) throw new Erro(409, "Este pedido já foi embalado. Fale com a gente.");
  return { endereco };
}

async function sair(pedido: Record<string, unknown>) {
  const { c, chave } = await logado(pedido);
  await banco(doEmail(c.email), { sessoes: c.sessoes.filter((x: { chave: string }) => x.chave !== chave) }, "PATCH");
  return {};
}

export const acoesDaConta = { conta_codigo: pedirCodigo, conta_entrar: entrar, conta: ver, conta_salvar: salvar, conta_endereco: corrigirEndereco, conta_sair: sair };
