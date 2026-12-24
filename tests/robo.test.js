// O robô de artes no Node, com o Supabase, a OpenAI e o GitHub simulados.
import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { camposComLugar, datasPerto, lerIdeia, motivoDaRecusa, pedidoDaIdeia, pedidoDasPropostas, sortear, visualDaIdeia } from "../supabase/functions/caneca-robo/ideias.js";
import { focoDaVez, lerAchados, pedidoDaPesquisa } from "../supabase/functions/caneca-robo/pesquisa.js";
import { andamento, normalizarOpcoes, proximaIdeia } from "../site/lib/robo.js";
import { montarPersonalizacao } from "../site/lib/modelo.js";

const ID = "11111111-2222-3333-4444-555555555555";
let handler;
let linha;
let vez;
let publicar;
let respostas;
let feitos;
let recente = [];
let ideias = [];
let pedidas = [];
let pesquisas = [{ criada_em: new Date().toISOString(), achados: [] }];
const env = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "servico", OPENAI_API_KEY: "falsa" };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
const { publicKey, privateKey } = await webcrypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...await webcrypto.subtle.exportKey("jwk", publicKey), kid: "k1" };
const b64url = (v) => Buffer.from(v).toString("base64url");
async function cracha(mais = {}) {
  const corpo = { iss: "https://token.actions.githubusercontent.com", aud: "caneca-robo", repository: "osvaldosereia/canecafacil", event_name: "schedule", exp: Date.now() / 1000 + 300, ...mais };
  const t = `${b64url(JSON.stringify({ alg: "RS256", kid: "k1" }))}.${b64url(JSON.stringify(corpo))}`;
  return `${t}.${b64url(new Uint8Array(await webcrypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, Buffer.from(t))))}`;
}
const WEBP = Buffer.from("RIFF0000WEBPVP8 ").toString("base64");
const MP4 = Buffer.from("\0\0\0\x18ftypisom").toString("base64");

globalThis.fetch = async (url, { method = "GET", body, headers } = {}) => {
  feitos.push({ url, method, body, headers });
  if (url.includes("jwks")) return Response.json({ keys: [jwk] });
  if (url.endsWith("/responses")) return Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify(respostas.shift()) }] }, ...(body.includes("web_search") ? [{ type: "web_search_call", action: { sources: [{ url: "https://exemplo.com/a?x=1" }] } }] : [])], usage: { input_tokens: 9 } });
  if (url.endsWith("/images/generations")) return Response.json({ data: [{ b64_json: WEBP }], usage: {} });
  if (url.includes("/storage/")) return Response.json({});
  if (url.includes("robo_vez")) return Response.json(vez);
  if (url.includes("robo_pesquisas")) {
    if (method === "POST") { pesquisas.unshift({ id: 7, criada_em: new Date().toISOString(), achados: [], ...JSON.parse(body) }); return Response.json([pesquisas[0]]); }
    if (method === "PATCH") Object.assign(pesquisas[0], JSON.parse(body));
    return Response.json(pesquisas);
  }
  if (url.includes("robo_ideias")) return Response.json(ideias);
  if (url.includes("robo_ajustes")) return Response.json([{ chave: "certa", publicar }]);
  if (url.includes("caneca_facil_ajustes")) return Response.json([{ dados: { categorias: ["Pet", "Famosos"], arte: { largura: 230, altura: 95 } } }]);
  if (url.includes("caneca_facil_robo")) {
    if (method === "PATCH") { Object.assign(linha, JSON.parse(body)); return Response.json([linha]); }
    if (url.includes("pedida=not.is.null")) return Response.json(pedidas);
    if (url.includes("criado_em=gt.")) return Response.json(recente);
    return Response.json(url.includes("situacao=eq.gerada") && linha.situacao === "gerada" ? [linha] : []);
  }
  if (url.includes("caneca_facil_pedidos")) return Response.json([{ itens: [{ titulo: "Vendida" }] }]);
  if (url.includes("caneca_facil_artes")) return Response.json([]);
  throw new Error("pedido inesperado: " + url);
};
await import("../supabase/functions/caneca-robo/index.ts");
const pedir = async (corpo, headers = {}) => {
  const r = await handler(new Request("https://f", { method: "POST", headers: { origin: "https://www.canecafacil.com.br", ...headers }, body: JSON.stringify(corpo) }));
  return { status: r.status, dados: await r.json() };
};
test.beforeEach(() => { feitos = []; linha = { id: ID, situacao: "criando", tentativas: 0 }; vez = ID; publicar = false; respostas = []; });

const ideiaDaIA = (campos) => ({ titulo: "Dono do sofá", categoria: "Pet", tags: ["Pet", "sofá"], desenho: "Um gato no sofá.", textos: ["O sofá é do Tico"], campos });
const propostas = { propostas: [{ para_quem: "tutor de gato", ideia: "Gato no trono.", frase: "", estilo: "Aquarela", jeito: "x", cores: "azul", letras: "sem texto" }] };
const boa = (mais) => ({ texto_lido: ["O SOFÁ É DO TICO!"], problemas: [], cortado: false, marca_ou_famoso: false, defeito_no_desenho: false, e_so_a_arte: true, nota: 8, interesse: 8, areas: [], ...mais });

test("sorteio: personalizáveis são a maioria, sem repetir tema recente nem data fora de época", () => {
  const hoje = new Date("2026-04-20T12:00:00Z");
  const s = [];
  // quem escolhe o visual é a IA: aqui, a pior delas, que pega sempre o primeiro da lista
  for (let i = 0; i < 400; i++) { const x = sortear({ hoje, recentes: s }); s.unshift({ ...x, estilo: x.estilos[0], jeito: x.jeitos[0] }); }
  const trocam = s.filter((x) => x.campos.length).length / s.length;
  assert.ok(trocam > 0.75 && trocam < 0.95, String(trocam));
  assert.ok(new Set(s.map((x) => x.tema)).size > 100);
  for (const [chave, n] of [["estilo", 12], ["jeito", 5]]) assert.ok(s.every((x, i) => !s.slice(i + 1, i + 1 + n).some((y) => y[chave] === x[chave])), chave);
  assert.ok(s.some((x) => x.tema === "Dia das Mães") && !s.some((x) => /Natal|Halloween|Pet da foto|Torcedor/.test(x.tema)));
  assert.deepEqual(datasPerto(hoje), ["Dia do Trabalhador", "Dia das Mães", ]);
  assert.ok(datasPerto(new Date("2027-01-05")).includes("Carnaval") && datasPerto(new Date("2026-12-24")).includes("Ano Novo"));
});

test("ajustes do admin: temas, proporção e pedidos valem no sorteio e na ideia", () => {
  const opcoes = normalizarOpcoes({ temas: ["Pets", "Inventado"], personalizaveis: "100", limite: 999, intervalo: 5, nota: "8", pedido: " cores vivas ", evitar: "preto" });
  assert.deepEqual(opcoes, { intervalo: 1, limite: 24, personalizaveis: 100, nota: 8, lista: normalizarOpcoes(null).lista, temas: ["Pets"], pedido: "cores vivas", evitar: "preto", pesquisar: true });
  assert.equal(normalizarOpcoes(null).temas.length, 8);
  const s = [];
  for (let i = 0; i < 60; i++) s.unshift(sortear({ opcoes, recentes: s, hoje: new Date("2026-12-01") }));
  assert.ok(s.every((x) => x.campos.length && !/Natal|Professora/.test(x.tema)));
  assert.ok(sortear({ opcoes: { ...opcoes, temas: ["Datas comemorativas"] }, hoje: new Date("2026-12-01") }).tema.match(/Natal|Ano Novo/));
  assert.equal(sortear({ opcoes: { ...opcoes, personalizaveis: 0 } }).campos.length, 0);
  const comNome = { ...s[0], campos: ["nome"] };
  for (const { texto } of [pedidoDasPropostas({ sorteio: comNome, titulos: [], opcoes }), pedidoDaIdeia({ sorteio: comNome, categorias: ["Pet"], propostas: [], opcoes })]) {
    assert.ok(texto.includes("cores vivas") && texto.includes("NÃO QUER: preto") && texto.includes(s[0].pet));
  }
  assert.match(motivoDaRecusa({ textos: [] }, boa(), 9), /Nota 8/);
});

test("temas da equipe: inclui, exclui e usa no sorteio e na pesquisa", () => {
  const o = normalizarOpcoes({ lista: ["Pets", " Pescaria ", "pescaria", "profissoes", "", 7], temas: ["Pescaria", "Infantil"] });
  assert.deepEqual([o.lista, o.temas], [["Pets", "Pescaria", "Profissões"], ["Pescaria"]]);
  assert.equal(normalizarOpcoes({ lista: [] }).lista.length, 8, "nunca fica sem temas");
  assert.match(sortear({ opcoes: o }).assunto, /^Pescaria\. Escolha/);
  assert.deepEqual(pedidoDaPesquisa({ foco: focoDaVez(0), temas: o.temas }).esquema.properties.achados.items.properties.grupo.enum, ["Pescaria"]);
  const achado = { assunto: "Mentira de pescador", publico: "", grupo: "Pescaria", visual: "", fonte: "" };
  assert.equal(lerAchados({ achados: [achado] }, [], o.temas).length, 1);
  assert.ok(sortear({ opcoes: o, achados: [achado], acaso: () => 0 }).pesquisado);
  assert.ok(!sortear({ opcoes: o, achados: [{ ...achado, excluido: true }], acaso: () => 0 }).pesquisado);
});

test("ideias da equipe: alternam, param no combinado e cada arte sai por um caminho diferente", async () => {
  const lista = [{ id: "a", quantas: 2, ativa: true }, { id: "b", quantas: 1, ativa: true }, { id: "c", quantas: 5, ativa: false }];
  const feitas = [];
  for (let p; (p = proximaIdeia(lista, feitas));) feitas.push({ pedida: p.id, situacao: "pronta" });
  assert.deepEqual(feitas.map((f) => f.pedida), ["a", "b", "a"]);
  assert.deepEqual(andamento(lista, Array(6).fill({ pedida: "a", situacao: "reprovada" })).map((i) => i.situacao), ["esgotada", "na fila", "pausada"]);
  const irmas = [];
  for (let i = 0; i < 9; i++) { const x = sortear({ pedida: { texto: "Gato mandão" }, irmas }); irmas.push({ ...x, jeito: x.jeitos[0] }); }
  assert.equal(new Set(irmas.map((s) => s.jeito)).size, 9);
  assert.ok(irmas.every((s) => s.assunto === "Gato mandão" && s.estilos.includes("Aquarela")), "a ideia pode pedir um estilo já usado");

  ideias = [{ id: "g", texto: "Gato mandão em aquarela", quantas: 3, ativa: true }];
  pedidas = [{ id: "velha", pedida: "g", situacao: "pronta", sorteio: irmas[0], ideia: { titulo: "Rei do sofá", desenho: "Gato de coroa.", textos: ["Aqui mando eu"] } }];
  const areas = [1, 2].map((campo) => ({ campo, x1: 500, y1: 100, x2: 900, y2: 400 }));
  const todos = ["nome", "personagem", "frase", "data"].map((tipo) => ({ tipo, rotulo: tipo, instrucao: "", atual: "Tico" }));
  respostas = [propostas, { ...ideiaDaIA(todos), estilo: "Aquarela", jeito: "mundo em miniatura", cores: "azul e coral" }, boa({ areas, parecida: true })];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  const [criador, ideia, revisao] = feitos.filter((f) => f.url.endsWith("/responses")).map((f) => JSON.parse(f.body).input[0].content);
  for (const [{ text }] of [criador, ideia]) assert.ok(text.includes("Rei do sofá") && text.includes("Aqui mando eu"));
  assert.match(ideia[0].text, /1\. Para quem: tutor de gato/);
  assert.match(ideia[1].image_url, /velha\/arte\.webp$/);
  assert.match(revisao[2].image_url, /velha\/arte\.webp$/);
  assert.equal(linha.pedida, "g");
  assert.match(linha.sorteio.comandos.join(), /aquarela.*mundo em miniatura.*azul e coral/i);
  assert.ok(!linha.sorteio.estilos);
  assert.match(linha.motivo, /Parecida/);
  ideias = []; pedidas = [];
});

test("pesquisador: uma vez por dia, com a fonte conferida, e os achados entram no sorteio", async () => {
  const achado = { assunto: "Quem rega planta de madrugada", publico: "mãe de planta", grupo: "Hobbies e paixões", por_que: "x", visual: "gravura", fonte: "https://exemplo.com/a" };
  assert.deepEqual(lerAchados({ achados: [{ ...achado, fonte: achado.fonte + "#p=1 | https://b.com" }, { ...achado, fonte: "https://inventada.com" }, { ...achado, grupo: "Outro" }] }, ["https://exemplo.com/a/"]).map((a) => a.fonte), ["https://exemplo.com/a#p=1", ""]);
  assert.notEqual(focoDaVez(1)[0], focoDaVez(2)[0]);
  assert.equal((await pedir({ acao: "pesquisar" }, { "x-robo": "errada" })).status, 403);
  await pedir({ acao: "pesquisar" }, { "x-robo": "certa" });
  assert.ok(!feitos.some((f) => f.url.includes("openai")), "já pesquisou há pouco");
  pesquisas = [];
  respostas = [{ achados: [achado] }];
  await pedir({ acao: "pesquisar" }, { "x-robo": "certa" });
  assert.equal(pesquisas[0].achados[0].fonte, "https://exemplo.com/a");
  assert.equal(pesquisas.length, 1);
  const s = Array.from({ length: 80 }, () => sortear({ achados: pesquisas[0].achados }));
  const usou = s.filter((x) => x.pesquisado);
  assert.ok(usou.length > 15 && usou.length < 60 && usou[0].tema === achado.assunto && /mãe de planta/.test(usou[0].assunto));
  assert.ok(!sortear({ achados: [achado], recentes: [{ tema: achado.assunto }], acaso: () => 0 }).pesquisado, "não repete o achado");
});

test("ideia: cria os campos sorteados, prontos para o cliente", () => {
  const base = { sorteio: sortear({ acaso: () => 0.3 }), categorias: ["Pet"] };
  base.sorteio.campos = ["personagem", "nome"];
  const ideia = lerIdeia({ ...ideiaDaIA([{ tipo: "nome", rotulo: "Nome do gato", instrucao: "Curto.", atual: "Tico" }, { tipo: "personagem", rotulo: "Seu gato", instrucao: "Foto.", atual: "gato laranja" }]), categoria: "Inventada" }, base);
  assert.deepEqual(ideia.campos.map((c) => [c.tipo, c.atual, c.obrigatorio, c.resposta]), [["personagem", "gato laranja", true, "ambos"], ["nome", "Tico", true, undefined]]);
  assert.equal(ideia.categoria, "");
  assert.deepEqual(ideia.textos, ["O sofá é do Tico"]);
  assert.match(montarPersonalizacao(camposComLugar(ideia.campos, [{ campo: 2, x1: 500, y1: 0, x2: 990, y2: 300 }]), { r2: { texto: "Mia" } }).prompt, /"Mia"/);
  assert.throws(() => lerIdeia(ideiaDaIA([]), base), /personalizável/);
  assert.match(pedidoDasPropostas({ ...base, titulos: ["Gato X"], recentes: [{ titulo: "Y", sorteio: visualDaIdeia({ estilo: "Bordado", cores: "verde" }, base.sorteio) }] }).texto, /Y \| Bordado \| verde[^]*Gato X/);
});

test("revisor: escrita errada, defeito ou nota baixa não passam", () => {
  const ideia = { textos: ["O sofá é do Tico"] };
  assert.equal(motivoDaRecusa(ideia, boa()), "");
  assert.match(motivoDaRecusa(ideia, boa({ texto_lido: ["O sofa é do Tico"] })), /Texto errado/);
  assert.match(motivoDaRecusa(ideia, boa({ cortado: true })), /cortada/);
  assert.match(motivoDaRecusa(ideia, boa({ marca_ou_famoso: true })), /marca/);
  assert.match(motivoDaRecusa({ ...ideia, campos: [{ tipo: "nome", rotulo: "Nome do pet" }] }, boa()), /Não apareceu.*Nome do pet/);
  assert.equal(motivoDaRecusa({ ...ideia, campos: [{ tipo: "personagem", rotulo: "Seu pet" }] }, boa()), "");
  assert.match(motivoDaRecusa(ideia, boa({ nota: 6, problemas: ["sem graça"] })), /Nota 6: sem graça/);
  assert.match(motivoDaRecusa(ideia, boa({ interesse: 5 })), /comum demais/);
});

test("criar: só o relógio chama, respeita o limite do dia e usa a qualidade low", async () => {
  assert.equal((await pedir({ acao: "criar" }, { "x-robo": "errada" })).status, 403);
  assert.ok(!feitos.some((f) => f.url.includes("openai")));
  recente = [{ id: "outra" }];
  assert.equal((await pedir({ acao: "criar" }, { "x-robo": "certa" })).dados.id, null, "espera o intervalo");
  recente = [];
  vez = null;
  assert.equal((await pedir({ acao: "criar" }, { "x-robo": "certa" })).status, 429);
  vez = ID;
  const areas = [1, 2].map((campo) => ({ campo, x1: 500, y1: 100, x2: 900, y2: 400 }));
  const todos = ["nome", "personagem", "frase", "data"].map((tipo) => ({ tipo, rotulo: tipo, instrucao: "", atual: "Tico" }));
  respostas = [propostas, ideiaDaIA(todos), boa({ areas })];
  assert.equal((await pedir({ acao: "criar" }, { "x-robo": "certa" })).status, 200);
  assert.equal(linha.situacao, "gerada", linha.motivo);
  const pedido = JSON.parse(feitos.find((f) => f.url.endsWith("/images/generations")).body);
  assert.equal(pedido.quality, "low");
  assert.equal(pedido.size, "2720x1120");
  assert.match(pedido.prompt, /O sofá é do Tico/);
  assert.ok(!feitos.some((f) => f.body?.includes?.("Famosos")));
  respostas = [propostas, ideiaDaIA(todos), boa({ areas, nota: 3 })];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  assert.equal(linha.situacao, "reprovada");
  respostas = [propostas, {}];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  assert.equal(linha.situacao, "falhou");
});

test("concluir: só com o crachá do nosso repositório; guarda vídeo e campos, escondida até liberar", async () => {
  linha = { id: ID, situacao: "gerada", tentativas: 0, sorteio: { comandos: ["a"] }, ideia: { titulo: "T", categoria: "Pet", tags: ["pet"], desenho: "d", textos: [], medidas: { largura: 230, altura: 95 }, campos: [{ id: "r1", tipo: "nome" }] } };
  const pecas = { acao: "concluir", id: ID, mockup: WEBP, mockup_dir: WEBP, miniatura: WEBP, fotos: [WEBP, WEBP], video: MP4 };
  for (const errado of [{ repository: "outro/canecafacil" }, { aud: "outra" }, { exp: 1 }, { event_name: "pull_request" }]) {
    assert.equal((await pedir({ ...pecas, cracha: await cracha(errado) })).status, 403);
  }
  assert.equal((await pedir({ ...pecas, cracha: (await cracha()).slice(0, -8) + "AAAAAAAA" })).status, 403);
  assert.equal((await pedir({ ...pecas, cracha: await cracha(), video: WEBP })).status, 400);
  assert.equal((await pedir({ acao: "pendentes", cracha: await cracha() })).dados.itens[0].arte, `${ID}/arte.webp`);
  assert.equal((await pedir({ ...pecas, cracha: await cracha() })).status, 200);
  const gravada = JSON.parse(feitos.find((f) => f.method === "POST" && f.url.endsWith("caneca_facil_artes")).body);
  assert.equal(gravada.modelo, false);
  assert.match(gravada.video, /video-.*\.mp4$/);
  assert.equal(gravada.fotos_loja.length, 2);
  assert.equal(gravada.personalizar.length, 1);
  assert.equal(linha.situacao, "pronta");
  assert.equal((await pedir({ ...pecas, cracha: await cracha() })).status, 404, "não guarda duas vezes");
});
