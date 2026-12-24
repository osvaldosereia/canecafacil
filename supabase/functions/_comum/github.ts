// Confere o crachá que o GitHub dá a cada execução dos nossos robôs (OIDC). Assim não há senha guardada em lugar nenhum.

const EMISSOR = "https://token.actions.githubusercontent.com";
const REPOSITORIO = "osvaldosereia/canecafacil";
const bytes = (t: string) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const ler = (t: string) => JSON.parse(new TextDecoder().decode(bytes(t)));

/** O crachá é nosso, feito para `publico`, e ainda vale? */
export async function crachaValido(token: unknown, publico: string): Promise<boolean> {
  try {
    const [cabeca, corpo, assinatura] = String(token).split(".");
    const { kid, alg } = ler(cabeca);
    if (alg !== "RS256") return false;
    const { keys } = await (await fetch(EMISSOR + "/.well-known/jwks")).json();
    const jwk = keys.find((k: { kid: string }) => k.kid === kid);
    const chave = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", chave, bytes(assinatura), new TextEncoder().encode(`${cabeca}.${corpo}`))) return false;
    const c = ler(corpo);
    const agora = Date.now() / 1000;
    return c.iss === EMISSOR && c.aud === publico && c.repository === REPOSITORIO && c.exp > agora && !(c.nbf > agora + 60)
      && ["schedule", "workflow_dispatch", "push"].includes(c.event_name);
  } catch { return false; }
}
