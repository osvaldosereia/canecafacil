// Ponte com a loja irmã, o Bendito3D (Cloudflare). A empresa é a mesma, e as contas também: Mercado Pago, Melhor Envio,
// Resend e Bling. As chaves dessas contas ficam só aqui; o servidor de lá pede e esta função faz.
// Só atende pedido assinado com a chave particular que nasceu lá e nunca saiu de lá. A chave pública abaixo só confere.
import { normalizarFiscal } from "../../../loja/nota.js";
import { maxParcelas } from "../../../loja/ofertas.js";
import { lojaCompleta } from "../../../loja/pedido.js";
import { Erro, banco, env, linksDasArtes, texto } from "../_comum/base.ts";
import { Incerto, bling } from "../_comum/bling.ts";
import { comImagensDentro, emailLigado } from "../_comum/email.ts";
import { type Peca, comprarEnvio, conferirEnvio, cotarCarga, imprimirEnvio, opcoesDeEnvio, permissoes, saldo } from "../_comum/frete.ts";
import { comecarLigacao, conferirMeta, desligarMeta, estadoDaMeta } from "../_comum/meta.ts";
import { type PedidoComNota, arquivosDaNota, conferirNota, emitirNota, lerFiscal, linksDaNota } from "../_comum/nota.ts";
import { type Cartao, RECUSAS, chaveDoCartao, mercadopago, pagamentoLigado } from "../_comum/pagamento.ts";
import { lerAjustes } from "../_comum/vitrine.ts";

type Pedido = Record<string, unknown>;
const MARCA = "Bendito3D";
const AVISO = "https://bendito3d.com.br/api/pagamento";
const CHAVE_PUBLICA = { kty: "EC", crv: "P-256", x: "o5vnaUhuB0WGB_ZKF4dGE7HSMUD7sI47F2roii_j0o4", y: "tcQ8cbDZEdSMbH60MOk1UtU-hPosTp--g5EHThWo7H4" };
const VALIDADE = 120_000; // um pedido assinado vale por 2 minutos

const bytes = (b64: string) => Uint8Array.from(atob(b64.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
let chave: Promise<CryptoKey> | null = null;
const lerChave = () => (chave ??= crypto.subtle.importKey("jwk", JSON.parse(env("PONTE_CHAVE_PUBLICA") || JSON.stringify(CHAVE_PUBLICA)), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]));

/** O cabeçalho é "momento.assinatura", e a assinatura cobre o momento e o corpo inteiro. */
export async function assinado(cabecalho: string, corpo: string, agora = Date.now()) {
  const m = /^(\d{13})\.([\w-]{80,100})$/.exec(cabecalho);
  if (!m || Math.abs(agora - Number(m[1])) > VALIDADE) return false;
  try { return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, await lerChave(), bytes(m[2]), new TextEncoder().encode(`${m[1]}.${corpo}`)); }
  catch { return false; }
}

const confere = (v: unknown, forma: RegExp, nome: string) => { if (typeof v !== "string" || !forma.test(v)) throw new Erro(400, `Confira: ${nome}.`); return v; };
const lerNumero = (v: unknown) => confere(v, /^B3D-[0-9A-Z-]{6,30}$/, "número do pedido");
const lerValor = (v: unknown) => { if (!Number.isInteger(v) || (v as number) < 100 || (v as number) > 10_000_000) throw new Erro(400, "Confira: valor."); return v as number; };
const lerEmail = (v: unknown) => confere(v, /^[^\s@<>"]+@[^\s@<>"]+\.[A-Za-z]{2,}$/, "e-mail");

// ---------- pagamento ----------
type Cobranca = { external_reference: string; status: string; status_detail?: string; currency_id: string; transaction_amount: number; payment_method_id: string; [campo: string]: unknown };
const cobrancasDe = async (numero: string): Promise<Cobranca[]> =>
  ((await mercadopago(`/v1/payments/search?sort=date_created&criteria=desc&external_reference=${encodeURIComponent(numero)}`)).results ?? []).filter((c: Cobranca) => c.external_reference === numero);

/** O que o Mercado Pago sabe do pedido: { pago, meio, emAnalise }. Só conta o que foi aprovado, em reais e pelo valor todo. */
async function conferir(pedido: Pedido) {
  const numero = lerNumero(pedido.numero), valor = lerValor(pedido.valor);
  const feitas = await cobrancasDe(numero);
  const paga = feitas.find((c) => c.status === "approved" && c.currency_id === "BRL" && Math.round(c.transaction_amount * 100) >= valor);
  return { pago: Boolean(paga), meio: paga ? (paga.payment_method_id === "pix" ? "pix" : "cartao") : "", emAnalise: !paga && feitas.some((c) => ["in_process", "authorized"].includes(c.status)) };
}
async function numeroDaCobranca(pedido: Pedido) {
  const id = confere(pedido.id, /^\d{1,20}$/, "número do pagamento");
  const numero = String((await mercadopago(`/v1/payments/${id}`)).external_reference ?? "");
  return { numero: /^B3D-/.test(numero) ? numero : "" };
}
const comum = (numero: string, valor: number) => ({ transaction_amount: valor / 100, description: `${MARCA}: pedido ${numero}`, external_reference: numero, notification_url: AVISO });

async function pix(pedido: Pedido) {
  const numero = lerNumero(pedido.numero), valor = lerValor(pedido.valor);
  const [nome, ...resto] = texto(pedido.nome, 100).split(" ");
  const vence = new Date(Date.now() + 864e5).toISOString();
  const r = await mercadopago("/v1/payments", {
    ...comum(numero, valor), payment_method_id: "pix", date_of_expiration: vence.replace("Z", "+00:00"),
    payer: { email: lerEmail(pedido.email), first_name: nome, last_name: resto.join(" "), identification: { type: "CPF", number: confere(pedido.cpf, /^\d{11}$/, "CPF") } },
  }, `${numero}-${valor}-${vence.slice(0, 13)}`);
  const dados = r.point_of_interaction?.transaction_data;
  if (!dados?.qr_code || !/^[A-Za-z0-9+/=]+$/.test(dados.qr_code_base64 ?? "")) throw new Error("resposta sem o código do Pix");
  return { pix: { copia: String(dados.qr_code), imagem: String(dados.qr_code_base64), valor, vence } };
}

/** O número do cartão nunca passa por aqui: só o código de uso único do formulário do Mercado Pago. */
async function cartao(pedido: Pedido) {
  const numero = lerNumero(pedido.numero), valor = lerValor(pedido.valor);
  const c = (pedido.cartao ?? {}) as Cartao;
  const escrito = (v: unknown, forma: RegExp) => ((typeof v === "string" || typeof v === "number") && forma.test(String(v)) ? String(v) : "");
  const token = escrito(c.token, /^[A-Za-z0-9]{16,80}$/), bandeira = escrito(c.payment_method_id, /^[a-z_]{2,20}$/);
  if (!token || !bandeira) throw new Erro(400, "Confira os dados do cartão.");
  const parcelas = Number(c.installments ?? 1);
  if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > maxParcelas(valor)) return { situacao: "recusado", aviso: "Esse número de parcelas não vale para esta compra. Confira os dados do cartão." };
  // quem já pagou, ou tem um cartão em análise, não paga duas vezes
  if ((await cobrancasDe(numero)).some((f) => ["approved", "authorized", "in_process"].includes(f.status))) return { situacao: "analise" };
  const documento = escrito(c.payer?.identification?.number, /^\d{11,14}$/), emissor = escrito(c.issuer_id, /^\d{1,12}$/);
  const r = await mercadopago("/v1/payments", {
    ...comum(numero, valor), installments: parcelas, token, payment_method_id: bandeira, statement_descriptor: "BENDITO3D", ...(emissor && { issuer_id: Number(emissor) }),
    payer: { email: lerEmail(pedido.email), ...(documento && { identification: { type: documento.length === 14 ? "CNPJ" : "CPF", number: documento } }) },
  }, `${numero}-${token}`);
  if (r.status === "approved" && r.external_reference === numero) return { situacao: "aprovado" };
  if (r.status === "in_process" || r.status === "authorized") return { situacao: "analise" };
  return { situacao: "recusado", aviso: RECUSAS[r.status_detail] ?? "O cartão foi recusado. Tente outro cartão ou pague com Pix." };
}

// ---------- frete ----------
function lerPecas(v: unknown): Peca[] {
  const lista = Array.isArray(v) ? v.slice(0, 60) : [];
  const certo = (n: unknown, maior: number) => { if (typeof n !== "number" || !(n > 0 && n <= maior)) throw new Erro(400, "Confira: medidas das peças."); return n; };
  if (!lista.length) throw new Erro(400, "Confira: medidas das peças.");
  return lista.map((p, i) => ({ id: String(i + 1), width: certo(p?.width, 100), height: certo(p?.height, 100), length: certo(p?.length, 100), weight: certo(p?.weight, 30), insurance_value: certo(p?.insurance_value, 100_000), quantity: Math.round(certo(p?.quantity, 20_000)) }));
}
/** As opções de envio e, na mesma viagem, se dá para pagar no site. */
async function frete(pedido: Pedido) {
  const cep = confere(pedido.cep, /^\d{8}$/, "CEP");
  const { loja } = await lerAjustes();
  return { opcoes: await cotarCarga(cep, { products: lerPecas(pedido.pecas) }, loja), pagamento: pagamentoLigado(), cartao: chaveDoCartao() };
}

// ---------- e-mail ----------
const remetente = () => { const e = env("EMAIL_REMETENTE"); return /<([^>]+)>/.exec(e)?.[1] ?? e; };
const base64 = (b: Uint8Array) => { let t = ""; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t); };
type Imagem = { nome: string; tipo: string; conteudo: string };

/** `nota`: o pedido cuja nota vai em anexo. `imagens`: as que o e-mail mostra por "cid:nome". */
async function email(pedido: Pedido) {
  if (!emailLigado() || !remetente()) return { enviado: false };
  const para = lerEmail(pedido.para);
  const { html, attachments } = await comImagensDentro(texto(pedido.html, 200_000));
  const imagens = ((Array.isArray(pedido.imagens) ? pedido.imagens : []) as Imagem[]).slice(0, 8)
    .filter((i) => /^[\w-]{1,30}$/.test(i?.nome) && /^image\/(jpeg|png)$/.test(i.tipo) && /^[A-Za-z0-9+/=]{1,300000}$/.test(i.conteudo))
    .map((i) => ({ filename: `${i.nome}.${i.tipo === "image/png" ? "png" : "jpg"}`, content: i.conteudo, content_type: i.tipo, content_id: i.nome }));
  const anexos = [];
  if (pedido.nota) {
    const p = await ler(pedido.nota);
    const links = await linksDasArtes(arquivosDaNota(p));
    for (const [caminho, url] of Object.entries(links)) anexos.push({ filename: `nota-fiscal-${p.numero}.${caminho.split(".").pop()}`, content: base64(new Uint8Array(await (await fetch(url)).arrayBuffer())) });
    if (anexos.length < 2) throw new Erro(409, "O arquivo da nota ainda não está pronto.");
  }
  const tudo = [...attachments, ...imagens, ...anexos];
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", signal: AbortSignal.timeout(15000),
    headers: { Authorization: "Bearer " + env("RESEND_API_KEY"), "Content-Type": "application/json", ...(pedido.unico ? { "Idempotency-Key": texto(pedido.unico, 200) } : {}) },
    body: JSON.stringify({ from: `${MARCA} <${remetente()}>`, to: [para], subject: texto(pedido.assunto, 200), text: texto(pedido.texto, 20_000), html, ...(tudo.length && { attachments: tudo }), ...(pedido.responder ? { reply_to: lerEmail(pedido.responder) } : {}) }),
  });
  if (!r.ok) console.error("[ponte] email", r.status, (await r.json().catch(() => null))?.name);
  return { enviado: r.ok };
}

// ---------- nota fiscal e etiqueta ----------
async function ler(id: unknown): Promise<PedidoComNota> {
  const [p] = await banco(`bendito3d_documentos?select=*&id=eq.${confere(id, /^[0-9a-f]{48}$/, "pedido")}`);
  if (!p) throw new Erro(404, "Este pedido ainda não tem nota nem etiqueta.");
  return p;
}
const objeto = (v: unknown) => { if (!v || typeof v !== "object" || Array.isArray(v)) throw new Erro(400, "Confira: dados do pedido."); return v; };
/** Guarda o pedido como está lá agora, sem tocar na nota nem na etiqueta. */
async function guardar(v: unknown): Promise<PedidoComNota> {
  const p = objeto(v) as Pedido;
  const extras = objeto(p.extras) as Pedido;
  const linha = {
    id: confere(p.id, /^[0-9a-f]{48}$/, "pedido"), numero: lerNumero(p.numero), situacao: texto(p.situacao, 20), total: lerValor(p.total), frete: Number.isInteger(p.frete) ? p.frete : null,
    cliente: objeto(p.cliente), endereco: objeto(p.endereco), itens: Array.isArray(p.itens) ? p.itens : [], extras: { ...extras, pecas: lerPecas(extras.pecas), loja: MARCA },
  };
  const [antes] = await banco(`bendito3d_documentos?id=eq.${linha.id}`, linha, "PATCH");
  return antes ?? (await banco("bendito3d_documentos", linha))[0];
}
const loja = async () => (await lerAjustes()).loja;
const resposta = (p: PedidoComNota) => ({ nota: p.nota, envio: p.envio, rastreio: p.rastreio });

/** O que existe no Bling para escolher, e a carteira do Melhor Envio. */
async function listas() {
  type Coisa = { id: number; nome?: string; codigo?: string; descricao?: string };
  const nomes = (r: { data?: Coisa[] }) => (r?.data ?? []).map((c) => ({ id: String(c.id), nome: [c.nome ?? c.descricao, c.codigo].filter(Boolean).join(", ") }));
  const daqui = await loja();
  const saida = { envio: { saldo: await saldo(daqui), permissoes: permissoes() }, remetente: lojaCompleta(daqui) ? daqui : null, daCaneca: await lerFiscal() }; // as escolhas da outra loja, de sugestão
  try {
    return { ...saida, listas: {
      produtos: nomes(await bling("/produtos?limite=100&criterio=2")), // um por vez, no ritmo do Bling
      naturezas: nomes(await bling("/naturezas-operacoes?limite=100&situacao=1")), formas: nomes(await bling("/formas-pagamentos?limite=100&situacao=1")),
    } };
  } catch (erro) { return { ...saida, recado: erro instanceof Erro ? erro.message : "O Bling não respondeu. Tente de novo em um minuto." }; }
}

const acoes: Record<string, (pedido: Pedido) => Promise<unknown>> = {
  estado: async () => ({ pagamento: pagamentoLigado(), cartao: chaveDoCartao(), email: emailLigado() }),
  conferir, numero_da_cobranca: numeroDaCobranca, pix, cartao, frete, email, listas,
  remetente: async () => ({ loja: await loja() }),
  meta: () => estadoDaMeta("bendito3d"),
  meta_ligar: () => comecarLigacao("bendito3d"),
  meta_conferir: () => conferirMeta("bendito3d"),
  meta_desligar: () => desligarMeta("bendito3d"),
  nota_emitir: async (d) => resposta(await emitirNota(await guardar(d.pedido), texto(d.por, 60) || MARCA, normalizarFiscal(d.fiscal))),
  nota_conferir: async (d) => resposta(await conferirNota(await ler(d.id))),
  nota_links: async (d) => linksDaNota(await ler(d.id)),
  envio_opcoes: async (d) => opcoesDeEnvio(await guardar(d.pedido), await loja()),
  envio_comprar: async (d) => {
    if (!Number.isInteger(d.servico) || !Number.isInteger(d.preco)) throw new Erro(400, "Escolha o serviço de envio.");
    return resposta(await comprarEnvio(await guardar(d.pedido), await loja(), d.servico as number, d.preco as number, texto(d.por, 60) || MARCA));
  },
  envio_conferir: async (d) => resposta(await conferirEnvio(await ler(d.id), await loja())),
  envio_imprimir: async (d) => imprimirEnvio(await ler(d.id), await loja()),
};

Deno.serve(async (req) => {
  const responder = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (req.method !== "POST") return responder(405, { erro: "Use POST." });
  if (Number(req.headers.get("content-length") ?? 0) > 3_000_000) return responder(413, { erro: "Grande demais." });
  const corpo = await req.text();
  if (!await assinado(req.headers.get("x-assinatura") ?? "", corpo)) return responder(401, { erro: "Sem assinatura válida." });
  try {
    const pedido = JSON.parse(corpo);
    if (!Object.hasOwn(acoes, String(pedido?.acao))) throw new Erro(400, "Ação desconhecida.");
    return responder(200, await acoes[pedido.acao](pedido));
  } catch (erro) {
    if (erro instanceof Erro) return responder(erro.status, { erro: erro.message });
    console.error("[ponte]", erro instanceof Incerto ? "sem resposta do Bling" : (erro as Error).message);
    return responder(502, { erro: "O serviço não respondeu agora. Tente de novo em um minuto." });
  }
});
