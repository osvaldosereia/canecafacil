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
  caneca_facil_robo_ajustes: [{ id: 1, ligado: false, publicar: false, chave: "segredo", opcoes: {} }], caneca_facil_robo: [], caneca_facil_robo_ideias: [],
  caneca_facil_sessoes: [], caneca_facil_ajustes: [], caneca_facil_vitrine: [], caneca_facil_artes: [],
  caneca_facil_pedidos: [{ id: PEDIDO, numero: 1001, situacao: "novo", historico: [], itens: [{ arte: "x/1-arte.webp", foto: null }], rastreio: "", observacao: "", total: 2990, frete: null, teste: false, emails: [], cliente: { nome: "Zé Silva", email: "ze@exemplo.com" }, endereco: { cidade: "Natal", uf: "RN" } }],
};
const contagem = {};
const filtros = (url) => [...url.searchParams].filter(([k]) => !["select", "order", "limit", "offset"].includes(k)).map(([k, v]) => {
  if (v === "not.is.null") return (l) => l[k] != null;
  if (v === "is.null") return (l) => l[k] == null;
  if (v.startsWith("in.(")) return (l) => v.slice(4, -1).split(",").includes(l[k]);
  const [, op, valor] = /^(eq|gt|lt)\.(.*)$/.exec(v);
  return (l) => (op === "eq" ? String(l[k]) === valor : op === "gt" ? l[k] > valor : l[k] < valor);
});
let handler;
let chamouRobo = false;
const segredos = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "s" };
const cartas = [];
const arquivos = [];
globalThis.Deno = { env: { get: (k) => segredos[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (endereco, { method, body }) => {
  const url = new URL(endereco);
  if (url.host === "api.resend.com") { cartas.push(JSON.parse(body)); return Response.json({ id: "x" }); }
  if (url.pathname.includes("/sign/")) return Response.json(JSON.parse(body).paths.map((path) => ({ path, signedURL: "/s/" + path })));
  if (url.pathname.includes("/storage/")) { arquivos.push([method, url.pathname, method === "DELETE" ? JSON.parse(body).prefixes : body.length]); return Response.json({}); }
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
  const desde = Number(url.searchParams.get("offset") || 0);
  return Response.json(achadas.slice(desde, desde + Number(url.searchParams.get("limit") || 1000)));
};
await import("../supabase/functions/caneca-admin/index.ts");
const pedir = async (corpo, origem = "https://www.canecafacil.com.br") => {
  const r = await handler(new Request("https://f", { method: "POST", headers: { origin: origem, "cf-connecting-ip": "203.0.113.9" }, body: JSON.stringify(corpo) }));
  return { status: r.status, dados: await r.json() };
};
let sessao;

test("sem login nada aparece", async () => {
  for (const acao of ["pedidos", "mudar", "equipe", "convidar", "remover", "eu", "vitrine", "vitrine_salvar", "pedido", "pedido_excluir", "produtos", "produtos_mudar", "produtos_excluir", "loja", "loja_salvar", "robo", "robo_mudar", "robo_agora", "robo_mostrar", "robo_ideia_nova", "robo_imagem", "robo_planejar", "robo_ideia", "robo_ideia_apagar"]) {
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
  assert.equal(pedidos[0].itens[0].arte, null); // o link só vem ao abrir o pedido
  const aberto = (await pedir({ acao: "pedido", sessao, id: PEDIDO })).dados.pedido;
  assert.match(aberto.itens[0].arte, /^https:\/\/x\.test\/storage\/v1\/s\//);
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
  const { opcoes } = (await mudar({ opcoes: { intervalo: "2", limite: 500, chave: "x" } })).dados.ajustes;
  assert.deepEqual([opcoes.intervalo, opcoes.limite, opcoes.chave], [2, 300, undefined]);
  assert.equal((await pedir({ acao: "robo_agora", sessao })).status, 200);
  assert.ok(chamouRobo);
  assert.equal((await pedir({ acao: "robo_mostrar", sessao, id: "x&id=gt.0" })).status, 400);
  chamouRobo = false;
});

test("robô: temas com orientações; mudar o texto refaz só as estratégias que não viraram arte", async () => {
  const nova = (m) => pedir({ acao: "robo_ideia_nova", sessao, ...m });
  assert.equal((await nova({ texto: " " })).status, 400);
  chamouRobo = false;
  const [t] = (await nova({ texto: " Gato mandão ", detalhes: { estilo: " aquarela ", troca: "nome", cores: "", xis: "y" }, quantas: "99" })).dados.ideias;
  assert.deepEqual([t.texto, t.detalhes, t.orientacoes, t.quantas, t.situacao, chamouRobo], ["Gato mandão", { estilo: "aquarela", troca: "nome" }, "Estilo do desenho: aquarela\nO que o cliente troca: o nome", 20, "na fila", true]);
  const guardada = tabelas.caneca_facil_robo_ideias[0];
  const mudar = async (m) => (await pedir({ acao: "robo_ideia", sessao, id: t.id, ...m }));
  const encher = () => { guardada.estrategias = tabelas.caneca_facil_robo_ideias[0].estrategias = [{ id: "e1", nome: "Um" }, { id: "e2", nome: "Dois" }]; };
  const nomes = () => tabelas.caneca_facil_robo_ideias[0].estrategias.map((e) => e.nome);
  tabelas.caneca_facil_robo.push({ id: "x", pedida: t.id, situacao: "pronta", estrategia: "e1" });
  encher();
  assert.deepEqual([(await mudar({ quantas: 2, ativa: false, texto: "Gato mandão" })).dados.ideias[0].situacao, nomes()], ["pausada", ["Um", "Dois"]]);
  await mudar({ detalhes: { estilo: "nanquim", troca: "inventada" } });
  assert.deepEqual(nomes(), ["Um"]);
  encher();
  await mudar({ refazer: true });
  assert.deepEqual(nomes(), ["Um"]);
  assert.equal((await mudar({ texto: "" })).status, 400);
  assert.equal((await pedir({ acao: "robo_ideia_apagar", sessao, id: "x" })).status, 400);
  assert.equal((await pedir({ acao: "robo_ideia_apagar", sessao, id: t.id })).dados.ideias.length, 0);
  tabelas.caneca_facil_robo = []; chamouRobo = false;
});

test("robô: imagem de inspiração entra na fila, fica no bucket privado e some com o tema", async () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 1]).toString("base64");
  assert.equal((await pedir({ acao: "robo_imagem", sessao, imagem: Buffer.from("GIF8").toString("base64") })).status, 400);
  assert.equal((await pedir({ acao: "robo_imagem", sessao, imagem: "%%%" })).status, 400);
  assert.equal(arquivos.length, 0);
  chamouRobo = false;
  assert.equal((await pedir({ acao: "robo_imagem", sessao, imagem: jpg, quantas: 6 })).status, 200);
  assert.ok(!chamouRobo, "só planeja no fim do envio");
  const [t] = (await pedir({ acao: "robo_planejar", sessao })).dados.ideias;
  assert.ok(chamouRobo && t.quantas === 6 && /^https.*robo\/\w+\.jpg$/.test(t.imagem));
  assert.match(arquivos[0][1], /caneca-pedidos\/robo\//);
  await pedir({ acao: "robo_ideia_apagar", sessao, id: t.id });
  assert.deepEqual([arquivos[1][0], arquivos[1][2].length], ["DELETE", 1]);
  // o que já virou arte não ocupa lugar na fila; o que ainda espera, sim
  const antes = [tabelas.caneca_facil_robo_ideias, tabelas.caneca_facil_robo];
  tabelas.caneca_facil_robo_ideias = Array.from({ length: 2000 }, (_, i) => ({ id: "t" + i, quantas: 1, ativa: true, estrategias: [] }));
  const cheia = await pedir({ acao: "robo_imagem", sessao, imagem: jpg });
  assert.ok(cheia.status === 400 && /fila está cheia/.test(cheia.dados.erro));
  tabelas.caneca_facil_robo = [{ id: "a", pedida: "t0", situacao: "pronta" }];
  assert.equal((await pedir({ acao: "robo_imagem", sessao, imagem: jpg })).status, 200);
  [tabelas.caneca_facil_robo_ideias, tabelas.caneca_facil_robo] = antes;
  chamouRobo = false;
});

test("vitrine: o dono muda preços e filtros, e o que vem errado não é gravado", async () => {
  const inicial = (await pedir({ acao: "vitrine", sessao })).dados;
  assert.equal(inicial.vitrine.precos.sem, 1990);
  assert.ok(Array.isArray(inicial.canecas) && Array.isArray(inicial.vendidas));
  for (const sem of [2190, 2290]) { // a primeira vez cria a linha, a segunda muda
    const r = await pedir({ acao: "vitrine_salvar", sessao, vitrine: { precos: { sem }, filtros: [{ id: "1", nome: "Fé", regra: "tag", valor: "Jesus" }, { id: "2", nome: "X", regra: "nada" }] } });
    assert.deepEqual(r.dados.vitrine.filtros, [{ id: "1", nome: "Fé", regra: "tag", valor: "jesus", ativo: true }]);
    assert.equal(tabelas.caneca_facil_vitrine.length, 1);
    assert.equal((await pedir({ acao: "vitrine", sessao })).dados.vitrine.precos.sem, sem);
  }
  assert.equal((await pedir({ acao: "vitrine_salvar", sessao })).status, 400);
});

test("pedido: frete, correção dos dados e exclusão com as artes", async () => {
  const id = "c".repeat(48);
  tabelas.caneca_facil_pedidos.push({ id, numero: 1009, situacao: "novo", historico: [], itens: [{ arte: "y/1-arte.webp", foto: "y/1-foto.webp" }], rastreio: "", observacao: "", total: 1990, frete: null, cliente: {}, endereco: {} });
  assert.equal((await pedir({ acao: "mudar", sessao, id, frete: 1890 })).dados.pedido.frete, 1890);
  assert.equal((await pedir({ acao: "mudar", sessao, id, frete: null })).dados.pedido.frete, null);
  for (const frete of [-1, "10", 1.5]) assert.equal((await pedir({ acao: "mudar", sessao, id, frete })).status, 400);
  const dados = { nome: "Maria Silva", cpf: "529.982.247-25", whatsapp: "65999990000", email: "m@exemplo.com", cep: "01310100", rua: "Rua A", numero: "1", bairro: "Centro", cidade: "Cuiabá", uf: "mt" };
  assert.equal((await pedir({ acao: "mudar", sessao, id, dados })).dados.pedido.endereco.uf, "MT");
  assert.equal((await pedir({ acao: "mudar", sessao, id, dados: { ...dados, cpf: "1" } })).status, 400);
  arquivos.length = 0;
  assert.equal((await pedir({ acao: "pedido_excluir", sessao, id: "c&x=1" })).status, 400);
  assert.equal((await pedir({ acao: "pedido_excluir", sessao, id })).status, 200);
  assert.ok(!tabelas.caneca_facil_pedidos.some((p) => p.id === id) && tabelas.caneca_facil_pedidos.some((p) => p.id === PEDIDO));
  assert.deepEqual(arquivos.map((a) => a[2][0]).sort(), ["y/1-arte.webp", "y/1-foto.webp"]);
  assert.equal((await pedir({ acao: "pedido", sessao, id })).status, 404);
});

test("produtos: muda um ou vários, com preço próprio, e exclui; loja: guarda o remetente", async () => {
  const antes = tabelas.caneca_facil_artes;
  tabelas.caneca_facil_artes = ["aaaaaaaa-1", "aaaaaaaa-2"].map((id) => ({ id, titulo: id, categoria: "", tags: [], personalizar: [], modelo: true, excluida_em: null, preco: null }));
  const [um, dois] = tabelas.caneca_facil_artes;
  assert.equal((await pedir({ acao: "produtos_mudar", sessao, ids: [um.id], titulo: " Novo ", tags: "#Café, café", preco: 3490 })).status, 200);
  assert.deepEqual([um.titulo, um.tags, um.preco, dois.preco], ["Novo", ["café"], 3490, null]);
  await pedir({ acao: "produtos_mudar", sessao, ids: [um.id, dois.id], modelo: false, categoria: "Pet", preco: null });
  assert.deepEqual([um.modelo, dois.modelo, dois.categoria, um.preco], [false, false, "Pet", null]);
  for (const erro of [{ ids: [um.id, dois.id], titulo: "X" }, { ids: [um.id], preco: 5 }, { ids: [], modelo: true }, { ids: ["x)&id=gt.0"], modelo: true }, { ids: [um.id] }, { ids: Array(101).fill(um.id), modelo: true }])
    assert.equal((await pedir({ acao: "produtos_mudar", sessao, ...erro })).status, 400, JSON.stringify(erro).slice(0, 60));
  await pedir({ acao: "produtos_excluir", sessao, ids: [dois.id] });
  assert.deepEqual((await pedir({ acao: "produtos", sessao })).dados.produtos.map((p) => p.id), [um.id]);
  tabelas.caneca_facil_artes = antes;
  await pedir({ acao: "loja_salvar", sessao, loja: { nome: "Loja", cep: "01310-100", uf: "sp", outro: "x" } });
  const { loja } = (await pedir({ acao: "loja", sessao })).dados;
  assert.deepEqual([loja.nome, loja.cep, loja.uf, loja.outro], ["Loja", "01310100", "SP", undefined]);
  assert.equal((await pedir({ acao: "vitrine", sessao })).dados.vitrine.precos.sem, 2290); // os preços continuam lá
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
