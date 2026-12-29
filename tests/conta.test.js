// Área do cliente, com o banco e o Resend simulados.
import test from "node:test";
import assert from "node:assert/strict";

test("conta: só entra com o código do e-mail, e só mexe nos próprios pedidos", async () => {
  const env = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s", RESEND_API_KEY: "re_x" };
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: () => {} };
  const pedidos = [{ id: "a".repeat(48), numero: 1001, situacao: "pago", total: 1990, frete: 700, rastreio: "", cliente: { email: "ana@exemplo.com" }, endereco: { cep: "78005000", rua: "A", numero: "1", bairro: "B" } }];
  let linha = null, carta = "";
  globalThis.fetch = async (url, opcoes = {}) => {
    const u = new URL(url), corpo = opcoes.body && JSON.parse(opcoes.body);
    if (u.host === "api.resend.com") { carta = corpo.text; return Response.json({}); }
    if (u.pathname.includes("loja_contar")) return Response.json(null);
    if (u.pathname.endsWith("caneca_facil_pedidos")) {
      const email = u.searchParams.get("cliente->>email")?.slice(3);
      if (opcoes.method === "PATCH") { Object.assign(pedidos[0], corpo); return Response.json(pedidos); }
      return Response.json(pedidos.filter((p) => p.cliente.email === email));
    }
    if (opcoes.method === "POST") { linha = { sessoes: [], ...corpo }; return Response.json([linha]); }
    if (opcoes.method === "PATCH") {
      const t = u.searchParams.get("tentativas");
      if (t && `eq.${linha.tentativas}` !== t) return Response.json([]);
      Object.assign(linha, corpo); return Response.json([linha]);
    }
    return Response.json(linha && u.searchParams.get("email") === `eq.${linha.email}` ? [linha] : []);
  };
  const { acoesDaConta: conta } = await import("../supabase/functions/_comum/conta.ts");
  const req = new Request("https://x.test", { method: "POST" });
  await conta.conta_codigo({ email: "ninguem@exemplo.com" }, req);
  assert.equal(carta, "", "quem nunca comprou não recebe nada");
  await conta.conta_codigo({ email: "Ana@exemplo.com" }, req);
  const codigo = /: (\d{6})\./.exec(carta)[1];
  await assert.rejects(conta.conta_entrar({ email: "ana@exemplo.com", codigo: codigo === "000000" ? "000001" : "000000" }), /errado/);
  const { sessao } = await conta.conta_entrar({ email: "ana@exemplo.com", codigo });
  await assert.rejects(conta.conta_entrar({ email: "ana@exemplo.com", codigo }), /errado/, "o código vale uma vez");
  await assert.rejects(conta.conta({ sessao: { email: "ana@exemplo.com", chave: "x" } }), /Entre de novo/);
  assert.equal((await conta.conta({ sessao })).pedidos.length, 1);
  await assert.rejects(conta.conta_endereco({ sessao, id: "b".repeat(48), endereco: {} }), /não encontrado/);
  await conta.conta_endereco({ sessao, id: pedidos[0].id, endereco: { rua: "Nova", numero: "2", bairro: "C", cep: "01310100" } });
  assert.deepEqual([pedidos[0].endereco.rua, pedidos[0].endereco.cep], ["Nova", "78005000"]);
  Object.assign(pedidos[0], { situacao: "produzido", envio: { estado: "pronta" } });
  assert.equal((await conta.conta({ sessao })).pedidos[0].podeCorrigir, false);
  await assert.rejects(conta.conta_endereco({ sessao, id: pedidos[0].id, endereco: { rua: "R", numero: "3", bairro: "C" } }), /já foi embalado/, "a etiqueta já tem o endereço");
  Object.assign(pedidos[0], { situacao: "embalado", envio: null });
  assert.equal((await conta.conta({ sessao })).pedidos[0].situacao, "produzido", "a etapa só da equipe não aparece");
  pedidos[0].situacao = "enviado";
  await assert.rejects(conta.conta_endereco({ sessao, id: pedidos[0].id, endereco: { rua: "R", numero: "3", bairro: "C" } }), /já foi embalado/);
});
