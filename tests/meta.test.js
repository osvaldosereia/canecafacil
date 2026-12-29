// A conexão com o Instagram: a Meta é de mentira, o servidor é o de verdade.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const SEGREDO = "a".repeat(32), DA_META = "b".repeat(32);
const segredos = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s" };
const antes = { Deno: globalThis.Deno, fetch: globalThis.fetch, erro: console.error };
let handler, app, contas, perfil, vencido, pedidos, registro;
const zerar = () => {
  app = { id: 1, aplicativo: "990602627938098", segredo: SEGREDO, segredo_meta: DA_META, verificacao: "codigo", aviso_em: null };
  contas = ["canecafacil", "bendito3d"].map((loja) => ({ loja, conta: null, conta_app: null, usuario: "", nome: "", seguidores: null, acesso: null, permissoes: [], avisos: false, aviso: null, erro: "", pedido: null, pedido_vence: null }));
  perfil = { id: "555001", user_id: "17841400000000001", username: "canecafacil", name: "Caneca", followers_count: 10 }; vencido = false; pedidos = []; registro = [];
};
globalThis.Deno = { env: { get: (k) => segredos[k] }, serve: (h) => { handler = h; } };
console.error = (...v) => registro.push(v.join(" "));
const passa = (linha, [campo, v]) => {
  if (campo === "select" || campo === "order") return true;
  if (campo === "or") return v.slice(1, -1).split(",").some((p) => { const [c, , x] = p.split("."); return linha[c] === x; });
  const [op, ...resto] = v.split("."), x = resto.join(".");
  if (op === "eq") return String(linha[campo]) === x;
  if (op === "neq") return String(linha[campo]) !== x;
  if (op === "gt") return linha[campo] !== null && linha[campo] > x;
  if (op === "lt") return linha[campo] !== null && linha[campo] < x;
  return v === "not.is.null" ? linha[campo] !== null : false;
};
globalThis.fetch = async (endereco, { method = "GET", body } = {}) => {
  const url = new URL(endereco), tabela = url.pathname.split("/").at(-1);
  if (url.host === "x.test") {
    const linhas = (tabela === "caneca_facil_meta_app" ? [app] : contas).filter((l) => [...url.searchParams].every((f) => passa(l, f)));
    const copia = linhas.map((l) => (method === "PATCH" ? Object.assign(l, JSON.parse(body)) : l));
    return Response.json(structuredClone(copia));
  }
  const dados = Object.fromEntries(body ?? url.searchParams);
  pedidos.push({ method, onde: url.host + url.pathname, dados });
  if (vencido) return Response.json({ error: { message: "Error validating access token", code: 190 } }, { status: 400 });
  if (url.host === "api.instagram.com") return dados.code === "certo" ? Response.json({ data: [{ access_token: "curto", user_id: "1", permissions: "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_comments,instagram_business_manage_messages" }] }) : Response.json({ error_type: "OAuthException", code: 400, error_message: "Matching code was not found" }, { status: 400 });
  if (url.pathname === "/access_token") return Response.json({ access_token: "longo", expires_in: 5183944 });
  if (url.pathname === "/refresh_access_token") return Response.json({ access_token: "renovado", expires_in: 5183944 });
  if (url.pathname.endsWith("/me")) return Response.json(perfil);
  if (url.pathname.endsWith("/subscribed_apps")) return Response.json({ error: { message: "sem acesso avançado", code: 10 } }, { status: 403 });
  if (url.pathname.endsWith("/conversations")) return Response.json({ error: { message: "Sem permissão", code: 10 } }, { status: 403 });
  return Response.json({ data: [] });
};
await import("../supabase/functions/caneca-meta/index.ts");
const meta = await import("../supabase/functions/_comum/meta.ts");
test.after(() => { Object.assign(globalThis, { Deno: antes.Deno, fetch: antes.fetch }); console.error = antes.erro; });
test.beforeEach(zerar);

const abrir = (q) => handler(new Request("https://f/?" + new URLSearchParams(q)));
const mandar = (body, headers = {}) => handler(new Request("https://f/", { method: "POST", headers, body }));
const ligar = async (loja, code = "certo") => abrir({ state: new URL((await meta.comecarLigacao(loja)).url).searchParams.get("state"), code });
const da = (loja) => contas.find((c) => c.loja === loja);

test("conecta a conta, e o pedido vale uma vez só", async () => {
  const { url } = await meta.comecarLigacao("canecafacil"), q = new URL(url).searchParams;
  assert.equal(q.get("redirect_uri"), "https://x.test/functions/v1/caneca-meta");
  assert.equal(q.get("force_reauth"), "true");
  assert.ok(!da("canecafacil").pedido.includes(q.get("state")), "o banco guarda só o resumo");
  const r = await abrir({ state: q.get("state"), code: "certo" });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get("location"), "https://www.canecafacil.com.br/admin/#divulgar");
  assert.equal(da("canecafacil").acesso, "longo");
  assert.equal(da("canecafacil").conta, "17841400000000001");
  assert.equal(da("canecafacil").avisos, false, "sem os avisos, a conta fica ligada do mesmo jeito");
  assert.equal((await abrir({ state: q.get("state"), code: "certo" })).status, 400);
  const tela = JSON.stringify(await meta.estadoDaMeta("canecafacil"));
  for (const v of ["longo", SEGREDO, DA_META]) assert.ok(!tela.includes(v), "segredo não vai para a tela");
  assert.ok(!JSON.stringify(await meta.estadoDaMeta("bendito3d")).includes("codigo"), "o aplicativo só aparece no admin da Caneca Fácil");
});
test("a mesma conta não serve às duas lojas", async () => {
  await ligar("canecafacil");
  const r = await ligar("bendito3d");
  assert.equal(r.headers.get("location"), "https://bendito3d.com.br/admin/#/divulgar");
  assert.equal(da("bendito3d").acesso, null);
  assert.match(da("bendito3d").erro, /já está ligada à outra loja/);
});
test("cancelar, código errado, pedido vencido e sem aplicativo", async () => {
  await ligar("canecafacil", "");
  assert.match(da("canecafacil").erro, /cancelada/);
  await ligar("canecafacil", "errado");
  assert.match(da("canecafacil").erro, /Matching code/);
  const { url } = await meta.comecarLigacao("canecafacil");
  da("canecafacil").pedido_vence = "2020-01-01T00:00:00.000Z";
  assert.equal((await abrir({ state: new URL(url).searchParams.get("state"), code: "certo" })).status, 400);
  app.segredo = "";
  await assert.rejects(meta.comecarLigacao("canecafacil"), /Falta o aplicativo/);
});
test("o teste diz o que funciona, e o acesso vencido pede para conectar de novo", async () => {
  await ligar("canecafacil");
  const { teste } = await meta.conferirMeta("canecafacil");
  assert.deepEqual([teste.publicar, teste.comentarios], ["", ""]);
  assert.match(teste.mensagens, /Sem permissão/);
  vencido = true;
  await assert.rejects(meta.conferirMeta("canecafacil"));
  assert.match(da("canecafacil").erro, /Conecte de novo/);
  assert.ok(!registro.join().includes("longo"), "o acesso não vai para o registro");
});
test("renova só o que já tem uma semana", async () => {
  await ligar("canecafacil");
  assert.deepEqual(await (await mandar('{"acao":"renovar"}')).json(), { renovados: 0 });
  da("canecafacil").renovado_em = "2026-01-01T00:00:00.000Z";
  assert.deepEqual(await (await mandar('{"acao":"renovar"}')).json(), { renovados: 1 });
  assert.equal(da("canecafacil").acesso, "renovado");
});
test("avisos: a Meta confere o endereço, e só vale o que ela assinou", async () => {
  await ligar("canecafacil");
  const verificar = (v) => abrir({ "hub.mode": "subscribe", "hub.challenge": "1158201444", "hub.verify_token": v });
  assert.equal(await (await verificar("codigo")).text(), "1158201444");
  assert.equal((await verificar("outro")).status, 403);
  const corpo = JSON.stringify({ object: "instagram", entry: [{ id: "17841400000000001", time: 1, changes: [{ field: "comments", value: { text: "quero uma caneca" } }] }] });
  const selo = (s) => ({ "x-hub-signature-256": "sha256=" + createHmac("sha256", s).update(corpo).digest("hex") });
  assert.equal((await mandar(corpo, selo("c".repeat(32)))).status, 401);
  assert.equal(da("canecafacil").aviso, null);
  for (const s of [SEGREDO, DA_META]) assert.equal((await mandar(corpo, selo(s))).status, 200);
  assert.equal(da("canecafacil").aviso.tipo, "comentário");
  assert.ok(!JSON.stringify([contas, app]).includes("quero uma caneca"), "o texto não é guardado");
  assert.equal((await mandar(corpo)).status, 401);
});
test("retirar o acesso ou pedir para apagar limpa a conta", async () => {
  await ligar("canecafacil");
  const dados = Buffer.from(JSON.stringify({ user_id: "555001", algorithm: "HMAC-SHA256" })).toString("base64url");
  const pedido = (s) => mandar(new URLSearchParams({ signed_request: `${createHmac("sha256", s).update(dados).digest("base64url")}.${dados}` }));
  assert.equal((await pedido("c".repeat(32))).status, 401);
  assert.equal(da("canecafacil").acesso, "longo");
  const r = await (await pedido(SEGREDO)).json();
  assert.equal(r.url, "https://www.canecafacil.com.br/privacidade/");
  assert.ok(r.confirmation_code);
  assert.equal(da("canecafacil").acesso, null);
});
test("o aplicativo: confere o formato e, em branco, mantém a chave", async () => {
  await assert.rejects(meta.salvarApp({ aplicativo: "abc" }), /só números/);
  await assert.rejects(meta.salvarApp({ aplicativo: "990602627938098", segredo: "curta" }), /32 letras/);
  const r = await meta.salvarApp({ aplicativo: " 123456789012345 ", segredo: "" });
  assert.equal(r.app.aplicativo, "123456789012345");
  assert.equal(app.segredo, SEGREDO);
});
