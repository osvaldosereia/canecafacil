// A conexão do Bling é dividida com outro sistema: a renovação só acontece com a trava, e a chave nova é gravada antes de usar.
import test from "node:test";
import assert from "node:assert/strict";

const antes = { Deno: globalThis.Deno, fetch: globalThis.fetch };
test.after(() => Object.assign(globalThis, antes));

test("bling: renova só com a trava, grava a chave nova e devolve a trava", async () => {
  globalThis.Deno = { env: { get: (k) => ({ SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s" })[k] } };
  const passos = [];
  let ocupada = 1, falhas = 1;
  globalThis.fetch = async (endereco, { body } = {}) => {
    const url = new URL(endereco), nome = url.pathname.split("/").at(-1);
    if (url.host === "api.bling.com.br") {
      passos.push(nome);
      if (nome === "token") { assert.equal(body.get("refresh_token"), "velha"); return Response.json({ access_token: "novo", refresh_token: "nova", expires_in: 21600 }); }
      return Response.json({ data: [] });
    }
    const c = JSON.parse(body);
    if (nome === "get_bling_access_token_cache_v1") return Response.json(null);
    if (nome === "claim_bling_hub_oauth_lock_v2") { if (ocupada-- > 0) return Response.json(false); passos.push("trava"); return Response.json(true); }
    if (nome === "get_bling_api_credentials_v1") return Response.json({ client_id: "a", client_secret: "b", refresh_token: "velha" });
    if (nome === "set_bling_api_refresh_token_v1") { if (falhas-- > 0) return new Response("", { status: 500 }); passos.push("gravou " + c.p_refresh_token); return Response.json(true); }
    if (nome === "release_bling_hub_oauth_lock_v2") passos.push("soltou");
    return Response.json(nome === "reserve_bling_hub_rate_slot_v2" ? 0 : true);
  };
  const { bling } = await import("../supabase/functions/_comum/bling.ts");
  await bling("/nfe");
  assert.deepEqual(passos, ["trava", "token", "gravou nova", "soltou", "nfe"]);
});
