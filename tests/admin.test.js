// A função caneca-admin rodando no Node, com um banco de mentira na memória.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const resumo = (v) => createHash("sha256").update(v).digest("hex");
const CONVITE = "a".repeat(48);
const PEDIDO = "b".repeat(48);
const amanha = new Date(Date.now() + 864e5).toISOString();
const tabelas = {
  caneca_facil_equipe: [{ id: "00000000-0000-4000-8000-000000000001", nome: "Ana", email: "ana@exemplo.com", dono: true, senha: null, convite: resumo(CONVITE), convite_vence: amanha }],
  caneca_facil_robo_ajustes: [{ id: 1, ligado: false, publicar: false, chave: "segredo", opcoes: {} }], caneca_facil_robo: [], caneca_facil_robo_ideias: [], caneca_facil_robo_pesquisas: [],
  caneca_facil_sessoes: [], caneca_facil_ajustes: [],
  caneca_facil_pedidos: [{ id: PEDIDO, numero: 1001, situacao: "novo", historico: [], itens: [{ arte: "x/1-arte.webp", foto: null }], rastreio: "", observacao: "", total: 2990, frete: null, teste: false, emails: [], cliente: { nome: "Zé Silva", email: "ze@exemplo.com" }, endereco: { cidade: "Natal", uf: "RN" } }],
};
const contagem = {};
const filtros = (url) => [...url.searchParams].filter(([k]) => !["select", "order", "limit"].includes(k)).map(([k, v]) => {
  if (v === "not.is.null") return (l) => l[k] != null;
  const [, op, valor] = /^(eq|gt|lt)\.(.*)$/.exec(v);
  return (l) => (op === "eq" ? String(l[k]) === valor : op === "gt" ? l[k] > valor : l[k] < valor);
});
let handler;
let chamouRobo = false;
const segredos = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s" };
const cartas = [];
globalThis.Deno = { env: { get: (k) => segredos[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (endereco, { method, body }) => {
  const url = new URL(endereco);
  if (url.host === "api.resend.com") { cartas.push(JSON.parse(body)); return Response.json({ id: "x" }); }
  if (url.pathname.includes("/sign/")) return Response.json(JSON.parse(body).paths.map((path) => ({ path, signedURL: "/s/" + path })));
  const nome = url.pathname.split("/").at(-1);
  if (nome === "caneca_facil_loja_contar") {
    const { p_chaves: chaves, p_limites: limites, p_passo: passo } = JSON.parse(body);
    const cheia = passo > 0 ? chaves.find((c, i) => (contagem[c] || 0) >= limites[i]) : null;
    if (!cheia) for (const c of chaves) contagem[c] = (contagem[c] || 0) + passo;
    return Response.json(cheia ?? null);
  }
  if (nome === "caneca-robo") { chamouRobo = true; return Response.json({ id: "x" }); }
  const passa = filtros(url);
  const achadas = tabelas[nome].filter((l) => passa.every((f) => f(l)));
  if (method === "PATCH") achadas.forEach((l) => Object.assign(l, JSON.parse(body)));
  if (method === "DELETE") {
    tabelas[nome] = tabelas[nome].filter((l) => !achadas.includes(l));
    if (nome.endsWith("equipe")) tabelas.caneca_facil_sessoes = tabelas.caneca_facil_sessoes.filter((s) => !achadas.some((p) => p.id === s.pessoa));
  }
  if (method === "POST" && body.startsWith("[")) { const ls = JSON.parse(body).map((l) => ({ id: crypto.randomUUID(), ativa: true, ...l })); tabelas[nome].push(...ls); return Response.json(ls); }
  if (method === "POST") { const l = { id: crypto.randomUUID(), dono: false, senha: null, ...JSON.parse(body) }; tabelas[nome].push(l); return Response.json([l]); }
  if (nome.endsWith("sessoes") && method === "GET") return Response.json(achadas.map((s) => ({ pessoa: tabelas.caneca_facil_equipe.find((p) => p.id === s.pessoa) })));
  return Response.json(achadas);
};
await import("../supabase/functions/caneca-admin/index.ts");
const pedir = async (corpo, origem = "https://www.canecafacil.com.br") => {
  const r = await handler(new Request("https://f", { method: "POST", headers: { origin: origem, "cf-connecting-ip": "203.0.113.9" }, body: JSON.stringify(corpo) }));
  return { status: r.status, dados: await r.json() };
};
let sessao;

test("sem login nada aparece", async () => {
  for (const acao of ["pedidos", "mudar", "equipe", "convidar", "remover", "eu", "robo", "robo_mudar", "robo_agora", "robo_pesquisar", "robo_mostrar", "robo_ideias", "robo_ideia", "robo_ideia_apagar", "robo_achado"]) {
    for (const s of [undefined, "f".repeat(48), "x&vence=gt.0"]) assert.equal((await pedir({ acao, sessao: s, id: PEDIDO })).status, 401, acao);
  }
  assert.equal((await pedir({ acao: "pedidos" }, "https://outro.example")).status, 403);
});

test("convite cria a senha uma vez só, e a senha não fica legível no banco", async () => {
  assert.equal((await pedir({ acao: "criar_senha", convite: CONVITE, senha: "curta" })).status, 400);
  const r = await pedir({ acao: "criar_senha", convite: CONVITE, senha: "canecas azuis 9" });
  assert.equal(r.status, 200);
  sessao = r.dados.sessao;
  assert.equal((await pedir({ acao: "criar_senha", convite: CONVITE, senha: "outra senha 1" })).status, 404);
  assert.ok(!JSON.stringify(tabelas).includes("canecas azuis") && !JSON.stringify(tabelas).includes(sessao));
});

test("entrar: senha certa, errada e limite de tentativas", async () => {
  assert.equal((await pedir({ acao: "entrar", email: " ANA@exemplo.com", senha: "canecas azuis 9" })).status, 200);
  assert.ok(Object.values(contagem).every((n) => n === 0), "senha certa não gasta tentativa");
  const errada = await pedir({ acao: "entrar", email: "ana@exemplo.com", senha: "errada" });
  const desconhecida = await pedir({ acao: "entrar", email: "ninguem@exemplo.com", senha: "errada" });
  assert.deepEqual([errada.status, errada.dados], [desconhecida.status, desconhecida.dados]);
  for (let i = 0; i < 9; i++) await pedir({ acao: "entrar", email: "ana@exemplo.com", senha: "errada" });
  assert.equal((await pedir({ acao: "entrar", email: "ana@exemplo.com", senha: "canecas azuis 9" })).status, 429);
});

test("pedidos: lista com links, muda a situação com histórico e recusa situação inventada", async () => {
  const { pedidos } = (await pedir({ acao: "pedidos", sessao })).dados;
  assert.match(pedidos[0].itens[0].arte, /^https:\/\/x\.test\/storage\/v1\/s\//);
  const r = await pedir({ acao: "mudar", sessao, id: PEDIDO, situacao: "enviado", rastreio: " AB123 " });
  assert.equal(r.dados.pedido.situacao, "enviado");
  assert.equal(tabelas.caneca_facil_pedidos[0].rastreio, "AB123");
  assert.equal(tabelas.caneca_facil_pedidos[0].historico[0].por, "Ana");
  assert.equal(tabelas.caneca_facil_pedidos[0].itens[0].arte, "x/1-arte.webp"); // o banco guarda o caminho, não o link
  assert.equal((await pedir({ acao: "mudar", sessao, id: PEDIDO, situacao: "constructor" })).status, 400);
});

test("e-mail: avisa uma vez por situação, só quando a equipe pede, e de novo quando chega o rastreio", async () => {
  segredos.RESEND_API_KEY = "re_teste";
  const mudar = async (m) => (await pedir({ acao: "mudar", sessao, id: PEDIDO, ...m })).dados.email;
  assert.equal(await mudar({ situacao: "produzido" }), null);
  assert.equal(await mudar({ situacao: "enviado", rastreio: "", avisar: true }), "enviado");
  assert.equal(await mudar({ rastreio: "BR<9>", avisar: true }), "enviado");
  assert.match(cartas[1].html, /BR&#60;9&#62;/);
  assert.match(cartas[1].text, /Olá, Zé!/);
  assert.doesNotMatch(cartas[1].text, /teste/);
  assert.equal(await mudar({ observacao: "nada", avisar: true }), null);
  await mudar({ situacao: "produzido" });
  assert.equal(await mudar({ situacao: "enviado", avisar: true }), "repetido");
  assert.equal(cartas.length, 2);
});

test("robô: o dono liga, desliga e muda os ajustes, que são conferidos", async () => {
  const mudar = async (m) => (await pedir({ acao: "robo_mudar", sessao, ...m }));
  assert.equal((await mudar({ ligado: true })).dados.ajustes.ligado, true);
  assert.equal((await mudar({ ligado: false })).dados.ajustes.ligado, false);
  assert.equal((await mudar({})).status, 400);
  const { opcoes } = (await mudar({ opcoes: { intervalo: "2", limite: 500, temas: ["Pets"], chave: "x" } })).dados.ajustes;
  assert.deepEqual([opcoes.intervalo, opcoes.limite, opcoes.temas, opcoes.chave], [2, 24, ["Pets"], undefined]);
  assert.equal((await pedir({ acao: "robo_agora", sessao })).status, 200);
  assert.ok(chamouRobo);
  assert.equal((await pedir({ acao: "robo_mostrar", sessao, id: "x&id=gt.0" })).status, 400);
  chamouRobo = false;
});

test("robô: lista de ideias, uma por linha, com quantidade conferida", async () => {
  const r = (await pedir({ acao: "robo_ideias", sessao, textos: " Gato mandão \n\nGato mandão\nPescador", quantas: "99" })).dados.ideias;
  assert.deepEqual(r.map((i) => [i.texto, i.quantas, i.situacao]), [["Gato mandão", 20, "na fila"], ["Pescador", 20, "na fila"]]);
  assert.equal((await pedir({ acao: "robo_ideias", sessao, textos: " \n" })).status, 400);
  const m = (await pedir({ acao: "robo_ideia", sessao, id: r[0].id, quantas: 2, ativa: false })).dados.ideias[0];
  assert.deepEqual([m.quantas, m.situacao, m.texto], [2, "pausada", "Gato mandão"]);
  assert.equal((await pedir({ acao: "robo_ideia_apagar", sessao, id: "x" })).status, 400);
  assert.equal((await pedir({ acao: "robo_ideia_apagar", sessao, id: r[0].id })).dados.ideias.length, 1);
});

test("robô: edita e exclui achados da pesquisa, sem perder o que já foi achado", async () => {
  const achado = (assunto) => ({ assunto, publico: "p", visual: "v", fonte: "https://a.com" });
  tabelas.caneca_facil_robo_pesquisas = [{ id: 1, achados: [achado("Um"), achado("Dois"), achado("Três")] }];
  const mudar = async (m) => pedir({ acao: "robo_achado", sessao, pesquisa: 1, ...m });
  const vistos = (r) => r.dados.pesquisas.map((p) => p.achados.map((a) => a.assunto));
  assert.deepEqual(vistos(await mudar({ assunto: "Um", novo: { assunto: " Um novo ", publico: "x", visual: "", fonte: "https://b.com" } })), [["Um novo", "Dois", "Três"]]);
  assert.equal(tabelas.caneca_facil_robo_pesquisas[0].achados[0].fonte, "https://a.com");
  assert.equal((await mudar({ assunto: "Dois", novo: { assunto: "" } })).status, 400);
  assert.deepEqual(vistos(await mudar({ assunto: "Dois" })), [["Um novo", "Três"]]);
  assert.equal((await mudar({ assunto: "Dois" })).status, 404);
  assert.deepEqual(vistos(await mudar({})), []);
  assert.equal(tabelas.caneca_facil_robo_pesquisas[0].achados.length, 3);
  assert.equal((await mudar({ pesquisa: "1&id=gt.0" })).status, 404);
  tabelas.caneca_facil_robo_pesquisas = [];
});

test("equipe: só o dono convida; quem é removido perde o acesso na hora", async () => {
  const { convite } = (await pedir({ acao: "convidar", sessao, nome: "Beto", email: "beto@exemplo.com" })).dados;
  const beto = (await pedir({ acao: "criar_senha", convite, senha: "senha do beto" })).dados;
  assert.equal((await pedir({ acao: "pedidos", sessao: beto.sessao })).status, 200);
  assert.equal((await pedir({ acao: "convidar", sessao: beto.sessao, nome: "X", email: "x@exemplo.com" })).status, 403);
  assert.equal((await pedir({ acao: "robo", sessao: beto.sessao })).status, 200);
  assert.equal((await pedir({ acao: "robo_mudar", sessao: beto.sessao, ligado: true })).status, 403);
  assert.equal((await pedir({ acao: "robo_agora", sessao: beto.sessao })).status, 403);
  assert.ok(!tabelas.caneca_facil_robo_ajustes[0].ligado && !chamouRobo);
  assert.equal((await pedir({ acao: "remover", sessao, id: tabelas.caneca_facil_equipe[0].id })).status, 400);
  const r = await pedir({ acao: "remover", sessao, id: beto.pessoa.id });
  assert.equal(r.dados.equipe.length, 1);
  assert.ok(!("senha" in r.dados.equipe[0]));
  assert.equal((await pedir({ acao: "pedidos", sessao: beto.sessao })).status, 401);
  await pedir({ acao: "sair", sessao });
  assert.equal((await pedir({ acao: "eu", sessao })).status, 401);
});
