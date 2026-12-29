// O endereço que a Meta chama: a volta de quem autorizou o Instagram, os avisos de comentário e mensagem,
// a retirada do acesso e o pedido para apagar dados. Todo dia, um agendamento também pede a renovação dos acessos.
import { Erro, banco } from "../_comum/base.ts";
import { type Loja, daMeta, donoDoPedido, esquecerConta, lerApp, mudarConta, renovarAcessos, terminarLigacao } from "../_comum/meta.ts";

const TELAS: Record<Loja, string> = { canecafacil: "https://www.canecafacil.com.br/admin/#divulgar", bendito3d: "https://bendito3d.com.br/admin/#/divulgar" };
const PRIVACIDADE = "https://www.canecafacil.com.br/privacidade/";
const SEM_GUARDAR = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const escrever = (status: number, v: string) => new Response(v, { status, headers: { "Content-Type": "text/plain; charset=utf-8", ...SEM_GUARDAR } });
const ir = (para: string) => new Response(null, { status: 303, headers: { Location: para, ...SEM_GUARDAR } });
const deBase64 = (v: string) => Uint8Array.from(atob(v.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

async function voltar(q: URLSearchParams) {
  const loja = await donoDoPedido(q.get("state") ?? "");
  if (!loja) return escrever(400, "Este link venceu. Volte ao admin da loja e toque em Conectar Instagram de novo.");
  const codigo = q.get("code");
  try {
    if (!codigo) throw new Erro(400, "A autorização foi cancelada no Instagram.");
    await terminarLigacao(loja, codigo);
  } catch (erro) {
    if (!(erro instanceof Erro)) console.error("[meta] ligar", (erro as Error).message);
    await mudarConta(loja, { erro: erro instanceof Erro ? erro.message : "Não consegui conectar agora. Tente de novo em um minuto." });
  }
  return ir(TELAS[loja]);
}

/** Só anota que chegou e de que tipo: o que a pessoa escreveu não é guardado. */
async function receber(corpo: Uint8Array) {
  const { entry } = JSON.parse(new TextDecoder().decode(corpo)), em = new Date().toISOString();
  await banco("caneca_facil_meta_app?id=eq.1", { aviso_em: em }, "PATCH");
  const vistos = new Map<string, string>();
  for (const e of Array.isArray(entry) ? entry : []) if (/^\d{5,30}$/.test(String(e?.id))) vistos.set(String(e.id), e.messaging ? "mensagem" : e.changes?.[0]?.field === "comments" ? "comentário" : "outro");
  for (const [conta, tipo] of vistos) await banco(`caneca_facil_meta_contas?conta=eq.${conta}`, { aviso: { tipo, em } }, "PATCH");
}

async function atender(req: Request) {
  const q = new URL(req.url).searchParams;
  if (req.method === "GET") {
    if (q.has("state")) return voltar(q);
    if (q.get("hub.mode") === "subscribe") {
      const certo = q.get("hub.verify_token") === (await lerApp()).verificacao;
      return certo ? escrever(200, (q.get("hub.challenge") ?? "").replace(/[^\w-]/g, "").slice(0, 100)) : escrever(403, "Código de verificação errado.");
    }
    return escrever(200, "ok");
  }
  if (req.method !== "POST") return escrever(405, "Use POST.");
  if (Number(req.headers.get("content-length") ?? 0) > 2_000_000) return escrever(413, "Grande demais.");
  const corpo = new Uint8Array(await req.arrayBuffer());

  const assinatura = /^sha256=([0-9a-f]{64})$/i.exec(req.headers.get("x-hub-signature-256") ?? "");
  if (assinatura) {
    if (!await daMeta(await lerApp(), Uint8Array.from(assinatura[1].match(/../g)!, (h) => parseInt(h, 16)), corpo)) return escrever(401, "Sem assinatura válida.");
    await receber(corpo);
    return escrever(200, "ok");
  }
  const texto = new TextDecoder().decode(corpo);
  // retirada do acesso e pedido para apagar: signed_request = assinatura.dados
  const [selo, dados] = (new URLSearchParams(texto).get("signed_request") ?? "").split(".");
  if (selo && dados) {
    let certo = false;
    try { certo = await daMeta(await lerApp(), deBase64(selo), new TextEncoder().encode(dados)); } catch { /* selo torto */ }
    if (!certo) return escrever(401, "Sem assinatura válida.");
    await esquecerConta(String(JSON.parse(new TextDecoder().decode(deBase64(dados))).user_id ?? ""));
    return Response.json({ url: PRIVACIDADE, confirmation_code: crypto.randomUUID().slice(0, 8) }, { headers: SEM_GUARDAR });
  }
  if (texto.length < 100 && /^\{"acao": ?"renovar"\}$/.test(texto)) return Response.json({ renovados: await renovarAcessos() });
  return escrever(401, "Sem assinatura válida.");
}

Deno.serve(async (req) => {
  try { return await atender(req); }
  catch (erro) {
    console.error("[meta]", (erro as Error).message);
    return escrever(502, "O serviço não respondeu agora.");
  }
});
