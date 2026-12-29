// Conversa com o Bling pela conexão que o sistema da Dona Antônia já mantém neste mesmo projeto: o acesso guardado,
// a trava de renovação e a fila de ritmo são os de lá. Nada de tabela nova, e nunca renovar sem a trava:
// cada renovação troca a chave, e duas ao mesmo tempo derrubariam a conexão dos dois sistemas.
import { Erro, banco } from "./base.ts";

const API = "https://api.bling.com.br/Api/v3";
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
const guardado = async (): Promise<string> => (await banco("rpc/get_bling_access_token_cache_v1", {}))?.token ?? "";

async function acesso(): Promise<string> {
  const pronto = await guardado();
  if (pronto) return pronto;
  const dono = crypto.randomUUID();
  for (const pausa of [0, 800, 1800, 3200]) {
    await esperar(pausa);
    if (await banco("rpc/claim_bling_hub_oauth_lock_v2", { p_owner: dono, p_ttl_seconds: 90 }) !== true) continue;
    try { return await guardado() || await renovar(); }
    finally { await banco("rpc/release_bling_hub_oauth_lock_v2", { p_owner: dono }).catch(() => {}); }
  }
  throw new Erro(503, "O acesso ao Bling está sendo renovado. Tente de novo em um minuto.");
}

async function renovar(): Promise<string> {
  const c = await banco("rpc/get_bling_api_credentials_v1", {});
  if (!c?.client_id || !c.client_secret || !c.refresh_token) throw new Erro(503, "O Bling não está conectado no sistema da Dona Antônia.");
  const r = await fetch("https://api.bling.com.br/oauth/token", {
    method: "POST", signal: AbortSignal.timeout(10000),
    headers: { Authorization: "Basic " + btoa(`${c.client_id}:${c.client_secret}`), "Content-Type": "application/x-www-form-urlencoded", Accept: "1.0", "enable-jwt": "1" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: c.refresh_token }),
  });
  const novo = await r.json().catch(() => null);
  if (!r.ok || !novo?.access_token) {
    console.error("[bling] renovar", r.status);
    throw new Erro(503, "O Bling não renovou o acesso. Confira a conexão no sistema da Dona Antônia.");
  }
  // a chave nova é gravada antes de tudo: a antiga já não vale
  if (novo.refresh_token && novo.refresh_token !== c.refresh_token) {
    for (let vez = 1; ; vez++) {
      try { await banco("rpc/set_bling_api_refresh_token_v1", { p_refresh_token: novo.refresh_token }); break; }
      catch (erro) { if (vez === 5) throw erro; await esperar(vez * 500); }
    }
  }
  await banco("rpc/set_bling_access_token_cache_v1", { p_token: novo.access_token, p_expires_in: Number(novo.expires_in) || 3600 }).catch(() => {});
  return novo.access_token;
}

/** O Bling não disse se fez: não dá para repetir sem conferir. */
export class Incerto extends Error {}

/** `recusado` é a resposta definitiva do Bling, com o motivo; `Incerto`, quando ela não veio. */
export async function bling(caminho: string, metodo = "GET", corpo?: unknown) {
  const token = await acesso();
  await esperar(Math.min(10000, Math.max(0, Number(await banco("rpc/reserve_bling_hub_rate_slot_v2", {})) || 0)));
  let r: Response;
  let dados;
  try {
    r = await fetch(API + caminho, {
      method: metodo, signal: AbortSignal.timeout(25000),
      headers: { Authorization: "Bearer " + token, Accept: "application/json", "Content-Type": "application/json", "enable-jwt": "1" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    dados = await r.json().catch(() => null);
  } catch (erro) { throw new Incerto((erro as Error).name); }
  if (r.ok) return dados;
  console.error("[bling]", metodo, r.status, caminho.replace(/\d{6,}/g, "…").split("?")[0]);
  if (r.status >= 500) throw new Incerto(`resposta ${r.status}`);
  if (r.status === 429) throw new Erro(503, "O Bling está recebendo muitos pedidos agora. Tente de novo em um minuto.");
  if (r.status === 401 || r.status === 403) throw new Erro(503, "O Bling não deu acesso a esta parte. Confira as permissões do aplicativo no Bling.");
  const e = dados?.error;
  const motivos = [e?.description || e?.message, ...(Array.isArray(e?.fields) ? e.fields.map((f: { msg?: string; message?: string }) => f?.msg || f?.message) : [])].filter((m) => typeof m === "string" && m);
  throw new Erro(422, `Bling: ${[...new Set(motivos)].join(" ").slice(0, 500) || `não aceitou (${r.status}).`}`);
}

/** PDF ou XML de uma nota autorizada. Vem compactado, dentro de um texto. */
export async function documento(chave: string, formato: "pdf" | "xml"): Promise<Uint8Array> {
  const { data } = await bling(`/nfe/documento/${chave}?formato=${formato}`) ?? {};
  const doc = Array.isArray(data) ? data.find((d) => String(d?.nome ?? "").toLowerCase().endsWith("." + formato)) ?? data[0] : null;
  if (!doc?.conteudo) throw new Incerto("documento vazio");
  const bytes = Uint8Array.from(atob(String(doc.conteudo).replace(/^data:[^,]*,/, "").replace(/\s/g, "")), (c) => c.charCodeAt(0));
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
