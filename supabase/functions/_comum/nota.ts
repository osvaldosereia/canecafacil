// A nota fiscal de um pedido: emitir, conferir e guardar. A nota só vai uma vez para a Sefaz; na dúvida, confere antes de repetir.
import { PAGOS, autorizada, horaDaqui, lerXml, montarNota, normalizarFiscal } from "../../../loja/nota.js";
import { Erro, banco, doBendito, guardarArte, linksDasArtes, tabelaDo } from "./base.ts";
import { Incerto, bling, documento } from "./bling.ts";
import { type PedidoGravado, enviarNota } from "./email.ts";

/** criando: pedida ao Bling, sem resposta; pronta: está no Bling; enviada: esperando a Sefaz; recusada: dá para corrigir e tentar de novo. */
export type Nota = {
  estado: "criando" | "pronta" | "enviada" | "autorizada" | "recusada" | "cancelada"; id?: number; em: string; por: string; enviada_em?: string; recado?: string; arquivos?: boolean;
  numero?: string; serie?: string; chave?: string; valor?: number; emitente?: { nome: string; cnpj: string; ie: string; uf: string };
};
// deno-lint-ignore no-explicit-any
export type PedidoComNota = PedidoGravado & { nota: Nota | null; envio: any; cliente: { cpf: string; whatsapp: string }; endereco: { cep: string }; extras?: { frete?: { id: number } }; [campo: string]: any };

export async function lerFiscal() {
  const [linha] = await banco("caneca_facil_vitrine?select=fiscal&id=eq.1");
  return normalizarFiscal(linha?.fiscal);
}

const gravar = async (p: PedidoComNota, nota: Nota | null, filtro = ""): Promise<PedidoComNota | null> =>
  (await banco(`${tabelaDo(p)}?id=eq.${p.id}${filtro}`, { nota }, "PATCH"))[0] ?? null;
const lerNota = async (id: number) => (await bling(`/nfe/${id}`))?.data;
const arquivo = (p: { id: string }, tipo: "pdf" | "xml") => `${p.id}/nota.${tipo}`;
export const arquivosDaNota = (p: { id: string; nota?: Nota | null }) => (p.nota?.arquivos ? [arquivo(p, "pdf"), arquivo(p, "xml")] : []);

/** Links de uma hora para baixar. */
export async function linksDaNota(p: PedidoComNota) {
  if (!autorizada(p.nota) || !p.nota?.arquivos) throw new Erro(404, "O arquivo da nota ainda não está pronto.");
  const links = await linksDasArtes(arquivosDaNota(p));
  const baixar = (tipo: "pdf" | "xml") => `${links[arquivo(p, tipo)]}&download=nota-fiscal-pedido-${p.numero}.${tipo}`;
  return { pdf: baixar("pdf"), xml: baixar("xml") };
}

// situações do Bling: autorizada, DANFE emitida e registrada; rejeitada, denegada e bloqueada
const VALE = [5, 6, 7], NAO_VALE = [4, 9, 11];

/** Emite de verdade. Quem chama já perguntou se é para emitir. */
export async function emitirNota(p: PedidoComNota, por: string, escolhas?: ReturnType<typeof normalizarFiscal>): Promise<PedidoComNota> {
  const fiscal = escolhas ?? await lerFiscal();
  if (!fiscal.ligado) throw new Erro(400, "A emissão está desligada. Ligue nos dados da loja, na parte Nota fiscal.");
  if (p.teste) throw new Erro(400, "Pedido de teste não tem nota.");
  if (!PAGOS.includes(p.situacao) || p.frete === null) throw new Erro(400, "A nota sai depois que o pedido estiver pago.");
  const antes = p.nota;
  if (antes && !["recusada", "cancelada"].includes(antes.estado)) return conferirNota(p);
  // só um clique passa daqui
  const refazer = antes?.estado === "recusada" ? antes.id : undefined;
  if (refazer) { // alguém pode ter resolvido direto no Bling
    const agora = Number((await lerNota(refazer))?.situacao);
    if (VALE.includes(agora) || agora === 2) return conferirNota(p);
  }
  const comeco: Nota = { estado: "criando", em: new Date().toISOString(), por, ...(refazer && { id: refazer }) };
  const preso = await gravar(p, comeco, antes ? `&nota->>estado=eq.${antes.estado}` : "&nota=is.null");
  if (!preso) throw new Erro(409, "Esta nota já está sendo emitida. Atualize a página.");
  p = preso;
  try {
    const produto = (await bling(`/produtos/${fiscal.produto}`))?.data;
    if (!produto?.codigo || !produto.tributacao?.ncm) throw new Erro(400, "O produto escolhido no Bling está sem código ou sem NCM.");
    const corpo = montarNota(p, fiscal, produto);
    const id = refazer ? (await bling(`/nfe/${refazer}`, "PUT", { ...corpo, numero: (await lerNota(refazer))?.numero }), refazer) : await criar(corpo);
    p = await gravar(p, { ...comeco, estado: "pronta", id }) ?? p;
  } catch (erro) {
    // sem resposta, fica "criando" e a conferência procura no Bling; com um não claro, volta ao que era
    if (!(erro instanceof Incerto)) await gravar(p, antes);
    throw erro instanceof Incerto ? new Erro(502, "O Bling não respondeu. Toque em Conferir em um minuto, antes de emitir de novo.") : erro;
  }
  return mandar(p);
}

async function criar(corpo: Record<string, unknown>): Promise<number> {
  try { return Number((await bling("/nfe", "POST", corpo)).data.id); }
  catch (erro) {
    // normalmente o Bling dá o número; se fizer questão de recebê-lo, vai o seguinte ao último
    if (!(erro instanceof Erro) || !/n[uú]mero da nota|campo n[uú]mero|"?numero"? (é|e) obrigat/i.test(erro.message)) throw erro;
    const { data } = await bling("/nfe?tipo=1&limite=100");
    const ultimo = Math.max(0, ...(data ?? []).map((n: { numero: string }) => Number(n.numero) || 0));
    if (!ultimo) throw erro;
    return Number((await bling("/nfe", "POST", { ...corpo, numero: String(ultimo + 1).padStart(6, "0") })).data.id);
  }
}

/** Confere o valor calculado pelo Bling e manda para a Sefaz. */
async function mandar(p: PedidoComNota): Promise<PedidoComNota> {
  const nota = p.nota as Nota;
  const feita = await lerNota(nota.id as number);
  const certo = p.total + (p.frete ?? 0);
  if (Math.abs(Math.round(Number(feita?.valorNota) * 100) - certo) > 1) {
    return await gravar(p, { ...nota, estado: "recusada", recado: `O Bling calculou R$ ${Number(feita?.valorNota).toFixed(2).replace(".", ",")}, diferente do valor do pedido. Nada foi enviado para a Sefaz.` }) ?? p;
  }
  const enviando = await gravar(p, { ...nota, estado: "enviada", enviada_em: new Date().toISOString() }, "&nota->>estado=eq.pronta");
  if (!enviando) throw new Erro(409, "Esta nota já foi enviada. Atualize a página.");
  let recado = "";
  try { await bling(`/nfe/${nota.id}/enviar?enviarEmail=false`, "POST", {}); }
  catch (erro) { recado = erro instanceof Erro ? erro.message : ""; }
  return conferirNota(enviando, recado);
}

/** Pergunta ao Bling em que pé está. Autorizada: guarda o PDF e o XML e manda ao cliente. */
export async function conferirNota(p: PedidoComNota, recado = ""): Promise<PedidoComNota> {
  let nota = p.nota;
  if (!nota) return p;
  if (!nota.id) return procurar(p, nota);
  if (nota.estado === "criando") return await gravar(p, { ...nota, estado: "recusada", recado: "A correção não terminou. Tente de novo." }) ?? p;
  if (nota.estado === "pronta") return mandar(p);
  let situacao = 0;
  for (const pausa of recado || nota.estado !== "enviada" ? [0] : [500, 2000, 3000, 4000]) {
    await new Promise((r) => setTimeout(r, pausa));
    // deno-lint-ignore no-explicit-any
    const lida: any = await lerNota(nota.id as number).catch(() => null);
    if (!lida) continue;
    situacao = Number(lida.situacao?.id ?? lida.situacao);
    if (lida.chaveAcesso) nota = { ...nota, numero: String(lida.numero), serie: String(lida.serie ?? ""), chave: String(lida.chaveAcesso) };
    if (VALE.includes(situacao) || NAO_VALE.includes(situacao) || situacao === 2) break;
  }
  if (situacao === 2) return await gravar(p, { ...nota, estado: "cancelada" }) ?? p;
  if (VALE.includes(situacao)) return guardar(p, nota);
  // pendente dois minutos depois: o envio não chegou à Sefaz
  if (situacao === 1 && !recado && Date.now() - Date.parse(nota.enviada_em ?? nota.em) > 120_000) recado = "A nota não chegou à Sefaz. Tente de novo.";
  if (NAO_VALE.includes(situacao) || (situacao === 1 && recado)) return await gravar(p, { ...nota, estado: "recusada", recado: recado || "A Sefaz não aceitou a nota. O motivo aparece no Bling." }) ?? p;
  return await gravar(p, { ...nota, ...(recado && { recado }) }) ?? p;
}

async function guardar(p: PedidoComNota, nota: Nota): Promise<PedidoComNota> {
  const { recado: _, ...limpa } = nota;
  const nova: Nota = { ...limpa, estado: "autorizada" };
  const primeira = !nota.arquivos;
  let pdf: Uint8Array | null = null, xml: Uint8Array | null = null;
  if (primeira && nova.chave) {
    try {
      xml = await documento(nova.chave, "xml");
      Object.assign(nova, lerXml(new TextDecoder().decode(xml)));
      pdf = await documento(nova.chave, "pdf");
      await Promise.all([guardarArte(arquivo(p, "pdf"), pdf, "application/pdf", true), guardarArte(arquivo(p, "xml"), xml, "application/xml", true)]);
      nova.arquivos = true;
    } catch (erro) { console.error("[nota] arquivos", (erro as Error).message); }
  }
  // o filtro deixa só uma das conferências mandar o e-mail
  const gravada = await gravar(p, nova, primeira ? "&nota->arquivos=is.null" : "");
  if (gravada && nova.arquivos && primeira && pdf && xml && !doBendito(p)) await enviarNota(gravada, pdf, xml); // o Bendito3D manda o e-mail dele
  return gravada ?? p;
}

/** O Bling não respondeu na hora de criar: procura a nota de hoje deste cliente, com este valor. Se não achar, libera para emitir. */
async function procurar(p: PedidoComNota, nota: Nota): Promise<PedidoComNota> {
  if (Date.now() - Date.parse(nota.em) < 60_000) throw new Erro(409, "Espere um minuto e confira de novo.");
  const { data } = await bling(`/nfe?tipo=1&limite=100&dataEmissaoInicial=${horaDaqui(new Date(nota.em)).slice(0, 10)}%2000:00:00`);
  for (const n of (data ?? []).filter((n: { contato?: { numeroDocumento?: string } }) => String(n.contato?.numeroDocumento ?? "").replace(/\D/g, "") === p.cliente.cpf)) {
    if (Math.abs(Math.round(Number((await lerNota(n.id))?.valorNota) * 100) - p.total - (p.frete ?? 0)) > 1) continue;
    const donos = await Promise.all(["caneca_facil_pedidos", "bendito3d_documentos"].map((t) => banco(`${t}?select=id&nota->>id=eq.${n.id}`)));
    if (donos.flat().length) continue; // é de outro pedido do mesmo cliente, desta loja ou da outra
    return conferirNota(await gravar(p, { ...nota, id: n.id, estado: Number(n.situacao?.id ?? n.situacao) === 1 ? "pronta" : "enviada" }) ?? p);
  }
  return await gravar(p, null) ?? p;
}

/** Manda de novo os arquivos ao cliente. */
export async function reenviarNota(p: PedidoComNota) {
  if (!autorizada(p.nota) || !p.nota?.arquivos) throw new Erro(400, "A nota ainda não está pronta.");
  const links = await linksDasArtes(arquivosDaNota(p));
  const [pdf, xml] = await Promise.all((["pdf", "xml"] as const).map(async (t) => new Uint8Array(await (await fetch(links[arquivo(p, t)])).arrayBuffer())));
  return enviarNota(p, pdf, xml, true);
}
