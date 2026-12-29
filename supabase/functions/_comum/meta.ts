// Conexão das duas lojas com o Instagram (Instagram API with Instagram Login). Um aplicativo na Meta serve às duas,
// porque as contas são da mesma empresa: nesse caso a Meta não pede análise do aplicativo.
// O acesso de cada conta vale 60 dias e é renovado sozinho por caneca-meta.
import { Erro, banco, env, resumo, sortear } from "./base.ts";

export type Loja = "canecafacil" | "bendito3d";
export type Conta = {
  loja: Loja; conta: string | null; conta_app: string | null; usuario: string; nome: string; seguidores: number | null; acesso: string | null;
  vence_em: string | null; renovado_em: string | null; ligada_em: string | null; permissoes: string[]; avisos: boolean; aviso: { tipo: string; em: string } | null; erro: string;
};
export type App = { aplicativo: string; segredo: string; segredo_meta: string; verificacao: string; aviso_em: string | null };

const GRAPH = "https://graph.instagram.com/";
const VERSAO = "v27.0/";
export const PERMISSOES = { basico: "instagram_business_basic", publicar: "instagram_business_content_publish", comentarios: "instagram_business_manage_comments", mensagens: "instagram_business_manage_messages" };
export const VOLTA = () => `${env("SUPABASE_URL")}/functions/v1/caneca-meta`;

export const lerApp = async (): Promise<App> => (await banco("caneca_facil_meta_app?select=*&id=eq.1"))[0];
const lerConta = async (loja: Loja): Promise<Conta> => (await banco(`caneca_facil_meta_contas?select=*&loja=eq.${loja}`))[0];
export const mudarConta = async (loja: Loja, mudancas: Record<string, unknown>): Promise<Conta> => (await banco(`caneca_facil_meta_contas?loja=eq.${loja}`, mudancas, "PATCH"))[0];

/** A Meta recusou, com o motivo dela. `venceu` é o acesso que não vale mais. */
export class Recusa extends Erro {
  venceu: boolean;
  constructor(motivo: string, codigo: number) { super(422, `Instagram: ${motivo}`); this.venceu = codigo === 190; }
}
/** Chama o Instagram. O endereço leva o acesso dentro, então nunca vai para o registro. */
export async function instagram(caminho: string, dados: Record<string, string>, metodo = "GET", base = GRAPH) {
  const campos = new URLSearchParams(dados);
  let r: Response, volta;
  try {
    r = await fetch(base + caminho + (metodo === "GET" || metodo === "DELETE" ? `?${campos}` : ""), { method: metodo, signal: AbortSignal.timeout(15000), ...(metodo === "POST" && { body: campos }) });
    volta = await r.json().catch(() => null);
  } catch (erro) {
    console.error("[meta]", metodo, caminho.replace(/\d{6,}/g, "…"), (erro as Error).name);
    throw new Erro(502, "O Instagram não respondeu agora. Tente de novo em um minuto.");
  }
  if (r.ok && volta && !volta.error) return volta;
  const codigo = Number(volta?.error?.code ?? volta?.code) || 0;
  console.error("[meta]", metodo, caminho.replace(/\d{6,}/g, "…"), r.status, codigo);
  if (r.status >= 500) throw new Erro(502, "O Instagram não respondeu agora. Tente de novo em um minuto.");
  throw new Recusa(String(volta?.error?.message ?? volta?.error_message ?? `não aceitou (${r.status}).`).slice(0, 300), codigo);
}
const primeiro = (v: { data?: unknown }) => (Array.isArray(v?.data) ? v.data[0] : v) ?? {};
const emDias = (segundos: unknown) => new Date(Date.now() + (Number(segundos) || 5_184_000) * 1000).toISOString();

/** O que as telas mostram. Nunca leva o segredo nem o acesso. */
export async function estadoDaMeta(loja: Loja) {
  const [app, c] = await Promise.all([lerApp(), lerConta(loja)]);
  return {
    app: { pronto: Boolean(app.aplicativo && app.segredo), ...(loja === "canecafacil" && { aplicativo: app.aplicativo, temSegredo: Boolean(app.segredo), temSegredoMeta: Boolean(app.segredo_meta), endereco: VOLTA(), verificacao: app.verificacao, avisoEm: app.aviso_em }) },
    erro: c.erro,
    conta: c.acesso ? {
      usuario: c.usuario, nome: c.nome, seguidores: c.seguidores, ligadaEm: c.ligada_em, venceEm: c.vence_em, avisos: c.avisos, aviso: c.aviso,
      pode: Object.fromEntries(Object.entries(PERMISSOES).map(([nome, p]) => [nome, c.permissoes.includes(p)])),
    } : null,
  };
}

/** O endereço do Instagram onde a pessoa entra e autoriza. Vale 15 minutos e uma vez só. */
export async function comecarLigacao(loja: Loja) {
  const app = await lerApp();
  if (!app.aplicativo || !app.segredo) throw new Erro(409, "Falta o aplicativo da Meta. Ele é cadastrado no admin da Caneca Fácil, em Google e Instagram.");
  const senha = sortear();
  await mudarConta(loja, { pedido: await resumo(senha), pedido_vence: new Date(Date.now() + 9e5).toISOString(), erro: "" });
  const campos = new URLSearchParams({ client_id: app.aplicativo, redirect_uri: VOLTA(), response_type: "code", scope: Object.values(PERMISSOES).join(","), state: senha, force_reauth: "true" });
  return { url: `https://www.instagram.com/oauth/authorize?${campos}` };
}

/** De quem é o pedido que voltou do Instagram, ou null. Cada um só serve uma vez. */
export async function donoDoPedido(senha: string): Promise<Loja | null> {
  if (!/^[0-9a-f]{48}$/.test(senha)) return null;
  const agora = encodeURIComponent(new Date().toISOString());
  const [c] = await banco(`caneca_facil_meta_contas?pedido=eq.${await resumo(senha)}&pedido_vence=gt.${agora}`, { pedido: null, pedido_vence: null }, "PATCH");
  return c?.loja ?? null;
}

const lerPerfil = async (acesso: string) => primeiro(await instagram(VERSAO + "me", { fields: "id,user_id,username,name,account_type,followers_count", access_token: acesso })) as { id?: string; user_id?: string; username?: string; name?: string; followers_count?: number };

/** Troca o código que o Instagram devolveu pelo acesso de 60 dias e guarda a conta. */
export async function terminarLigacao(loja: Loja, codigo: string) {
  const app = await lerApp();
  const curto = primeiro(await instagram("oauth/access_token", { client_id: app.aplicativo, client_secret: app.segredo, grant_type: "authorization_code", redirect_uri: VOLTA(), code: codigo }, "POST", "https://api.instagram.com/")) as { access_token?: string; permissions?: string | string[] };
  if (!curto.access_token) throw new Erro(502, "O Instagram não devolveu o acesso. Tente conectar de novo.");
  const longo = await instagram("access_token", { grant_type: "ig_exchange_token", client_secret: app.segredo, access_token: curto.access_token });
  const acesso = String(longo.access_token), perfil = await lerPerfil(acesso);
  const conta = String(perfil.user_id ?? "");
  if (!/^\d{5,30}$/.test(conta)) throw new Erro(422, "Esta conta não é profissional. No Instagram, mude para conta comercial e conecte de novo.");
  const [outra] = await banco(`caneca_facil_meta_contas?select=loja&conta=eq.${conta}&loja=neq.${loja}`);
  if (outra) throw new Erro(409, `@${perfil.username} já está ligada à outra loja. Entre com a conta certa e conecte de novo.`);
  // os avisos de comentário e mensagem só chegam com o aplicativo publicado; sem isso, a conta fica ligada do mesmo jeito
  const avisos = await instagram(`${VERSAO}${conta}/subscribed_apps`, { subscribed_fields: "comments,messages", access_token: acesso }, "POST").then((r) => r.success === true, () => false);
  const agora = new Date().toISOString();
  await mudarConta(loja, {
    conta, conta_app: perfil.id ? String(perfil.id) : null, usuario: perfil.username ?? "", nome: perfil.name ?? "", seguidores: perfil.followers_count ?? null,
    acesso, vence_em: emDias(longo.expires_in), renovado_em: agora, ligada_em: agora, avisos, erro: "",
    permissoes: Array.isArray(curto.permissions) ? curto.permissions : String(curto.permissions ?? "").split(",").map((p) => p.trim()).filter(Boolean),
  });
}

/** Testa a conexão de verdade: o perfil, o limite de publicações, os comentários e as mensagens. Nada é publicado. */
export async function conferirMeta(loja: Loja) {
  const c = await lerConta(loja);
  if (!c.acesso) throw new Erro(409, "O Instagram não está conectado.");
  const acesso = c.acesso;
  try {
    const p = await lerPerfil(acesso);
    await mudarConta(loja, { usuario: p.username ?? c.usuario, nome: p.name ?? c.nome, seguidores: p.followers_count ?? c.seguidores, erro: "" });
  } catch (erro) {
    if (erro instanceof Recusa && erro.venceu) await mudarConta(loja, { erro: "O acesso venceu ou foi retirado. Conecte de novo." });
    throw erro;
  }
  const tentar = async (caminho: string, dados: Record<string, string>) => { try { await instagram(VERSAO + caminho, { ...dados, access_token: acesso }); return ""; } catch (erro) { return (erro as Error).message; } };
  const [publicar, comentarios, mensagens] = await Promise.all([
    tentar(`${c.conta}/content_publishing_limit`, { fields: "quota_usage" }),
    tentar(`${c.conta}/media`, { fields: "id,comments.limit(1){id}", limit: "1" }),
    tentar("me/conversations", { platform: "instagram", fields: "id", limit: "1" }),
  ]);
  return { ...await estadoDaMeta(loja), teste: { perfil: "", publicar, comentarios, mensagens } };
}

const VAZIA = { conta: null, conta_app: null, usuario: "", nome: "", seguidores: null, acesso: null, vence_em: null, renovado_em: null, ligada_em: null, permissoes: [], avisos: false, aviso: null };
export async function desligarMeta(loja: Loja) {
  const c = await lerConta(loja);
  if (c.acesso && c.conta) await instagram(`${VERSAO}${c.conta}/subscribed_apps`, { access_token: c.acesso }, "DELETE").catch(() => {});
  await mudarConta(loja, { ...VAZIA, erro: "" });
  return estadoDaMeta(loja);
}
/** A pessoa retirou o acesso, ou pediu para apagar os dados, lá no Instagram. */
export async function esquecerConta(id: string) {
  if (/^\d{5,30}$/.test(id)) await banco(`caneca_facil_meta_contas?or=(conta.eq.${id},conta_app.eq.${id})`, { ...VAZIA, erro: "O acesso foi retirado pelo Instagram. Conecte de novo quando quiser." }, "PATCH");
}

/** Renova os acessos com mais de uma semana. Pode ser chamada à vontade: só age quando é a hora. */
export async function renovarAcessos() {
  const antes = encodeURIComponent(new Date(Date.now() - 7 * 864e5).toISOString());
  const contas: Conta[] = await banco(`caneca_facil_meta_contas?select=*&acesso=not.is.null&renovado_em=lt.${antes}`);
  for (const c of contas) {
    try {
      const r = await instagram("refresh_access_token", { grant_type: "ig_refresh_token", access_token: c.acesso! });
      await mudarConta(c.loja, { acesso: r.access_token, vence_em: emDias(r.expires_in), renovado_em: new Date().toISOString(), erro: "" });
    } catch (erro) {
      if (erro instanceof Recusa && erro.venceu) await mudarConta(c.loja, { erro: "O acesso venceu ou foi retirado. Conecte de novo." });
    }
  }
  return contas.length;
}

/** Guarda o aplicativo da Meta. O segredo entra e não sai mais; em branco, fica o que já estava. */
export async function salvarApp(d: { aplicativo?: unknown; segredo?: unknown; segredoMeta?: unknown }) {
  const aplicativo = String(d.aplicativo ?? "").trim(), mudancas: Record<string, string> = { aplicativo };
  if (!/^\d{8,20}$/.test(aplicativo)) throw new Erro(400, "O ID do aplicativo do Instagram tem só números.");
  for (const [de, para, nome] of [["segredo", "segredo", "A chave secreta do Instagram"], ["segredoMeta", "segredo_meta", "A chave secreta do aplicativo Meta"]] as const) {
    const v = String(d[de] ?? "").trim();
    if (v && !/^[0-9a-f]{32}$/i.test(v)) throw new Erro(400, `${nome} tem 32 letras e números. Copie de novo, inteira.`);
    if (v) mudancas[para] = v;
  }
  await banco("caneca_facil_meta_app?id=eq.1", mudancas, "PATCH");
  return estadoDaMeta("canecafacil");
}

const chaveDe = (segredo: string) => crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
/** A Meta assina o que manda com o segredo do aplicativo: o do Instagram ou o da Meta, conforme o caso. */
export async function daMeta(app: App, assinatura: Uint8Array, corpo: Uint8Array) {
  for (const s of [app.segredo, app.segredo_meta]) if (s && await crypto.subtle.verify("HMAC", await chaveDe(s), assinatura as BufferSource, corpo as BufferSource)) return true;
  return false;
}
