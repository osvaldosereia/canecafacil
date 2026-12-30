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
  caneca_facil_cupons: [], caneca_facil_avaliacoes: [], caneca_facil_carrinhos: [], caneca_facil_orcamentos: [], caneca_facil_datas: [], caneca_facil_visitas: [],
  caneca_facil_sessoes: [], caneca_facil_ajustes: [], caneca_facil_vitrine: [], caneca_facil_artes: [],
  caneca_facil_pedidos: [{ id: PEDIDO, numero: 1001, situacao: "novo", historico: [], itens: [{ arte: "x/1-arte.webp", foto: null }], rastreio: "", observacao: "", total: 2990, frete: null, teste: false, emails: [], cliente: { nome: "Zé Silva", email: "ze@exemplo.com" }, endereco: { cidade: "Natal", uf: "RN" } }],
};
const contagem = {};
const filtros = (url) => [...url.searchParams].filter(([k]) => !["select", "order", "limit", "offset"].includes(k)).map(([k, v]) => {
  if (v === "not.is.null" && !k.includes("->>")) return (l) => l[k] != null;
  if (v === "is.null") return (l) => l[k] == null;
  if (k.includes("->>")) { const [c, d] = k.split("->>"); return (l) => (v === "not.is.null" ? l[c]?.[d] != null : String(l[c]?.[d]) === v.slice(3)); }
  if (v.startsWith("neq.")) return (l) => String(l[k]) !== v.slice(4);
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
globalThis.fetch = async (endereco, { method, body } = {}) => {
  const url = new URL(endereco);
  if (url.host === "api.resend.com") { cartas.push(JSON.parse(body)); return Response.json({ id: "x" }); }
  if (url.pathname.startsWith("/storage/v1/s/")) return new Response(new Uint8Array([1, 2]));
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
  for (const acao of ["pedidos", "mudar", "equipe", "convidar", "remover", "eu", "vitrine", "vitrine_salvar", "pedido", "pedido_excluir", "produtos", "produtos_mudar", "produtos_excluir", "loja", "loja_salvar", "vendas", "vendas_salvar", "cupons", "cupom_salvar", "cupom_excluir", "avaliacoes", "avaliacao_publicar", "avaliacao_excluir", "orcamentos", "orcamento_mudar", "orcamento_excluir", "lembretes", "lembrete_mudar", "visitas", "robo", "robo_mudar", "robo_agora", "robo_mostrar", "robo_ideia_nova", "robo_imagem", "robo_planejar", "robo_ideia", "robo_ideia_apagar", "trocar_senha"]) {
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

test("trocar a própria senha: pede a atual, derruba os outros aparelhos e a antiga deixa de valer", async () => {
  for (const chave of Object.keys(contagem)) delete contagem[chave];
  const trocar = (m) => pedir({ acao: "trocar_senha", sessao, atual: "canecas azuis 9", nova: "xicaras verdes 7", ...m });
  assert.equal((await trocar({ atual: "errada" })).status, 400);
  assert.equal((await trocar({ nova: "curta" })).status, 400);
  const antiga = sessao;
  const r = await trocar({});
  assert.equal(r.status, 200);
  sessao = r.dados.sessao;
  assert.equal((await pedir({ acao: "eu", sessao: antiga })).status, 401);
  assert.equal((await pedir({ acao: "eu", sessao })).status, 200);
  assert.equal((await pedir({ acao: "entrar", email: "ana@exemplo.com", senha: "canecas azuis 9" })).status, 401);
  assert.equal((await pedir({ acao: "entrar", email: "ana@exemplo.com", senha: "xicaras verdes 7" })).status, 200);
  assert.ok(!JSON.stringify(tabelas).includes("xicaras verdes"));
  for (let i = 0; i < 10; i++) await trocar({ atual: "errada" });
  assert.equal((await trocar({ atual: "xicaras verdes 7", nova: "outra senha 123" })).status, 429);
  for (const chave of Object.keys(contagem)) delete contagem[chave];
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

test("etapas da produção: despachar não avisa o cliente, e a caneca com defeito volta sem mexer no pedido", async () => {
  const p = tabelas.caneca_facil_pedidos[0], antes = cartas.length;
  const acao = (a) => pedir({ sessao, id: PEDIDO, ...a });
  p.itens[0].qtd = 2;
  await acao({ acao: "mudar", situacao: "pago" });
  assert.equal((await acao({ acao: "refazer", item: 0, qtd: 1 })).status, 400);
  assert.equal((await acao({ acao: "mudar", situacao: "producao", avisar: true })).dados.email, "enviado");
  assert.match(cartas.at(-1).subject, /em produção/);
  assert.equal((await acao({ acao: "refazer", item: 0, qtd: 1, motivo: "mancha" })).dados.pedido.refazer.length, 1);
  await acao({ acao: "mudar", situacao: "produzido" });
  assert.ok(p.refazer[0].feita_em); // terminou a produção, fechou a pendência
  await acao({ acao: "mudar", situacao: "embalado", avisar: true });
  assert.equal(cartas.length, antes + 1);
  for (const ruim of [{ item: 9, qtd: 1 }, { item: 0, qtd: 3 }, { item: 0, qtd: 0 }, { item: "constructor", qtd: 1 }]) assert.equal((await acao({ acao: "refazer", ...ruim })).status, 400);
  assert.equal((await acao({ acao: "refazer", item: 0, qtd: 2 })).dados.pedido.situacao, "embalado");
  assert.equal((await acao({ acao: "refazer", feita: 1 })).status, 200);
  assert.equal((await acao({ acao: "refazer", feita: 1 })).status, 409);
  assert.equal((await pedir({ acao: "refazer", id: PEDIDO, item: 0, qtd: 1 })).status, 401);
  assert.equal((await acao({ acao: "pedidos" })).dados.prazo, null);
  // num lote de nomes, a equipe diz de quem é a caneca; a arte sem nome chega como link
  p.itens[0].nomes = { base: "x/1-base.webp", lugar: {}, lista: [{ nome: "Ana", cargo: "", qtd: 1 }, { nome: "Bia", cargo: "", qtd: 1 }] };
  assert.equal((await acao({ acao: "refazer", item: 0, qtd: 1 })).status, 400);
  assert.equal((await acao({ acao: "refazer", item: 0, qtd: 1, nome: 2 })).status, 400);
  assert.equal((await acao({ acao: "refazer", item: 0, qtd: 1, nome: 1 })).dados.pedido.refazer.at(-1).nome, 1);
  assert.match((await acao({ acao: "pedido" })).dados.pedido.itens[0].nomes.base, /^https:.*1-base\.webp/);
  assert.equal(p.itens[0].nomes.base, "x/1-base.webp");
  delete p.itens[0].nomes;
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

test("cupons: grava, edita, não duplica, conta os usos dos pedidos que valem e recusa o que está errado", async () => {
  const cupom = { codigo: " volte-10 ", tipo: "porcento", valor: 10, minimo: 5000, por_cliente: 1 };
  const { cupons } = (await pedir({ acao: "cupom_salvar", sessao, novo: true, cupom })).dados;
  assert.deepEqual([cupons[0].codigo, cupons[0].usos, cupons[0].ativo, cupons[0].limite], ["VOLTE10", 0, true, null]);
  assert.equal((await pedir({ acao: "cupom_salvar", sessao, novo: true, cupom })).status, 409);
  tabelas.caneca_facil_pedidos.push({ id: "1", situacao: "pago", extras: { cupom: "VOLTE10" }, itens: [] }, { id: "2", situacao: "cancelado", extras: { cupom: "VOLTE10" }, itens: [] });
  // o banco de verdade devolve só a coluna pedida; aqui a conta confere o filtro
  tabelas.caneca_facil_pedidos.at(-2).cupom = "VOLTE10";
  assert.equal((await pedir({ acao: "cupom_salvar", sessao, cupom: { ...cupom, codigo: "VOLTE10", valor: 15 } })).dados.cupons[0].usos, 1);
  assert.equal(tabelas.caneca_facil_cupons[0].valor, 15);
  assert.equal((await pedir({ acao: "cupom_salvar", sessao, cupom: { ...cupom, codigo: "VOLTE10", novo: true } })).dados.cupons[0].novo, true);
  for (const erro of [{ codigo: "A" }, { tipo: "constructor" }, { valor: 95 }, { tipo: "valor", valor: 5 }]) assert.equal((await pedir({ acao: "cupom_salvar", sessao, novo: true, cupom: { ...cupom, codigo: "OUTRO", ...erro } })).status, 400, JSON.stringify(erro));
  assert.equal((await pedir({ acao: "cupom_excluir", sessao, codigo: "x&codigo=neq.y" })).status, 400);
  assert.deepEqual((await pedir({ acao: "cupom_excluir", sessao, codigo: "VOLTE10" })).dados.cupons, []);
  tabelas.caneca_facil_pedidos.splice(-2);
});

test("ofertas: cada tela grava a parte dela sem apagar a das outras", async () => {
  await pedir({ acao: "vendas_salvar", sessao, vendas: { faixas: [{ quantas: 5, desconto: 10 }] } });
  const { vendas } = (await pedir({ acao: "vendas_salvar", sessao, vendas: { presente: 0, medicao: { google: "g-ab12cd34ef", meta: "<script>" } } })).dados;
  assert.deepEqual([vendas.faixas, vendas.presente, vendas.medicao], [[{ quantas: 5, desconto: 10 }], 0, { google: "G-AB12CD34EF", meta: "" }]);
  assert.equal((await pedir({ acao: "vitrine", sessao })).dados.vitrine.precos.sem, 2290);
});

test("avaliação: publicar copia a foto, esconder apaga a cópia, e a de teste não vai para a loja", async () => {
  const [id, teste] = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
  tabelas.caneca_facil_avaliacoes.push({ id, foto: "z/avaliacao-1.jpg", foto_publica: null, publica: false, teste: false, pedido: PEDIDO }, { id: teste, foto: null, foto_publica: null, publica: false, teste: true, pedido: null });
  arquivos.length = 0;
  assert.equal((await pedir({ acao: "avaliacao_publicar", sessao, id, publica: true })).status, 200);
  assert.deepEqual([tabelas.caneca_facil_avaliacoes[0].publica, tabelas.caneca_facil_avaliacoes[0].foto_publica, arquivos[0].slice(0, 2)], [true, `avaliacoes/${id}.jpg`, ["POST", `/storage/v1/object/caneca-facil/avaliacoes/${id}.jpg`]]);
  await pedir({ acao: "avaliacao_publicar", sessao, id, publica: false });
  assert.deepEqual([tabelas.caneca_facil_avaliacoes[0].foto_publica, arquivos.at(-1)[2]], [null, [`avaliacoes/${id}.jpg`]]);
  assert.equal((await pedir({ acao: "avaliacao_publicar", sessao, id: teste, publica: true })).status, 409);
  assert.equal((await pedir({ acao: "avaliacao_excluir", sessao, id })).dados.avaliacoes.length, 1);
});

test("orçamentos e lembretes: muda, marca, tira e recusa tabela inventada", async () => {
  const id = "33333333-3333-4333-8333-333333333333";
  tabelas.caneca_facil_orcamentos.push({ id, situacao: "novo", anotacao: "" });
  tabelas.caneca_facil_carrinhos.push({ id, mudou_em: new Date().toISOString(), itens: [] }, { id: "velho", mudou_em: "2020-01-01T00:00:00Z", itens: [] });
  assert.equal((await pedir({ acao: "visitas", sessao })).dados.esperando.orcamentos, 1);
  assert.equal((await pedir({ acao: "orcamento_mudar", sessao, id, situacao: "fechado", anotacao: "ok" })).dados.orcamentos[0].situacao, "fechado");
  assert.equal((await pedir({ acao: "orcamento_mudar", sessao, id, situacao: "outra" })).status, 400);
  const r = (await pedir({ acao: "lembrete_mudar", sessao, tipo: "carrinho", id })).dados;
  assert.ok(r.carrinhos.length === 1 && r.carrinhos[0].lembrado_em, "o de mais de 30 dias some");
  for (const tipo of ["constructor", "pedidos"]) assert.equal((await pedir({ acao: "lembrete_mudar", sessao, tipo, id })).status, 400);
  assert.deepEqual((await pedir({ acao: "lembrete_mudar", sessao, tipo: "carrinho", id, tirar: true })).dados.carrinhos, []);
  await pedir({ acao: "mudar", sessao, id: PEDIDO, lembrado: true });
  assert.ok(tabelas.caneca_facil_pedidos.find((p) => p.id === PEDIDO).extras.lembrado_em);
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

test("outro servidor da empresa: só com a chave de serviço, e com o papel que ele diz", async () => {
  const chamar = async (chave, corpo) => {
    const r = await handler(new Request("https://f", { method: "POST", headers: { origin: "https://www.canecafacil.com.br", ...(chave && { "x-servico": chave }) }, body: JSON.stringify(corpo) }));
    return { status: r.status, dados: await r.json() };
  };
  assert.equal((await chamar("outra", { acao: "eu" })).status, 401);
  assert.equal((await chamar(null, { acao: "eu", dono: true })).status, 401);
  const r = await chamar("s", { acao: "eu", por: "Balcão" });
  assert.deepEqual([r.status, r.dados.pessoa.nome, r.dados.pessoa.dono], [200, "Balcão", false]);
  assert.equal((await chamar("s", { acao: "equipe" })).status, 403);
});
