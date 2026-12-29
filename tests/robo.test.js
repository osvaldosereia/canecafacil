// O robô de artes no Node, com o Supabase, a OpenAI e o GitHub simulados.
import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { camposComLugar, encomendar, lerEstrategias, lerIdeia, pedidoDaIdeia, pedidoDasEstrategias, pedidoDasPropostas, ideiaDaImagem, lerPlanoDaImagem, pedidoDaImagem, semLetraGrande, visualDaIdeia } from "../supabase/functions/caneca-robo/ideias.js";
import { andamento, empresasDevidas, normalizarOpcoes, proximaEstrategia, proximaIdeia } from "../site/lib/robo.js";
import { montarPersonalizacao } from "../site/lib/modelo.js";

const ID = "11111111-2222-3333-4444-555555555555";
let handler;
let linha;
let vez;
let respostas;
let feitos;
let recente = [];
let ideias = [];
let pedidas = [];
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

let ate = null, vezDaEmpresa = null, modelo = null;
globalThis.fetch = async (url, { method = "GET", body, headers } = {}) => {
  feitos.push({ url, method, body, headers });
  if (url.includes("jwks")) return Response.json({ keys: [jwk] });
  if (url.endsWith("/responses") && JSON.parse(body).text?.format?.name === "tema") return Response.json({ output: [{ content: [{ type: "output_text", text: '{"lugar":"Cuiabá","cena":"a river","frases":[]}' }] }] });
  if (url.endsWith("/responses")) return Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify(respostas.shift()) }] }], usage: { input_tokens: 9 } });
  if (/\/images\/(generations|edits)$/.test(url)) return Response.json({ data: [{ b64_json: WEBP }], usage: {} });
  if (url.includes("/object/sign/caneca-pedidos") && method === "POST") return Response.json(JSON.parse(body).paths.map((path) => ({ path, signedURL: "/object/sign/x/" + path })));
  if (url.includes("/storage/")) return Response.json({});
  if (url.includes("empresas_vez")) return Response.json(vezDaEmpresa);
  if (url.includes("caneca_facil_empresas_modelos")) {
    if (url.includes("situacao=eq.criando")) return Response.json([]);
    if (method === "PATCH") { Object.assign(modelo, JSON.parse(body)); return Response.json([modelo]); }
    return Response.json(url.includes("situacao=eq.gerada") && modelo?.situacao === "gerada" ? [modelo] : []);
  }
  if (url.includes("caneca_facil_cidades")) return Response.json([]);
  if (url.includes("caneca_facil_empresas_artes")) return Response.json([]);
  if (url.includes("robo_vez")) return Response.json(vez);
  if (url.includes("robo_ideias")) { if (method === "PATCH") Object.assign(ideias[0], JSON.parse(body)); return Response.json(ideias); }
  if (url.includes("robo_ajustes")) return Response.json([{ chave: "certa", ligado: true, acelerado_ate: ate }]);
  if (url.includes("caneca_facil_ajustes")) return Response.json([{ dados: { categorias: ["Pet", "Famosos"], arte: { largura: 230, altura: 95 } } }]);
  if (url.includes("caneca_facil_robo")) {
    if (url.includes("situacao=eq.criando")) return Response.json([]);
    if (method === "PATCH") { Object.assign(linha, JSON.parse(body)); return Response.json([linha]); }
    if (/pedida=(not\.is\.null|eq\.)/.test(url)) return Response.json(pedidas);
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
test.beforeEach(() => { feitos = []; linha = { id: ID, situacao: "criando", tentativas: 0 }; vez = ID; respostas = []; pedidas = []; ideias = [{ id: "g", texto: "Gato mandão", orientacoes: "Sempre em aquarela.", quantas: 3, ativa: true, estrategias: [caminho("e1"), caminho("e2", "nada")] }]; });
const caminho = (id, troca = "foto e nome") => ({ id, nome: "Rei " + id, para_quem: "tutor", caminho: "Conta " + id, frase: "mandona", visual: "azul", estilo: "Aquarela", jeito: "mundo em miniatura", troca });

const ideiaDaIA = (campos) => ({ titulo: "Dono do sofá", categoria: "Pet", tags: ["Pet", "sofá"], desenho: "Um gato no sofá.", textos: ["O sofá é do Tico"], campos });
const propostas = { propostas: [{ para_quem: "tutor de gato", ideia: "Gato no trono.", frase: "", cores: "azul", letras: "sem texto" }] };

test("ajustes do admin valem nas perguntas, e o que vier errado vira o padrão", () => {
  const opcoes = normalizarOpcoes({ limite: 999, intervalo: 5, pedido: " cores vivas ", evitar: "preto", temas: ["Pets"], pesquisar: true });
  assert.deepEqual(opcoes, { intervalo: 1, limite: 300, empresas: 3, pedido: "cores vivas", evitar: "preto" });
  const sorteio = encomendar({ pedida: ideias[0], estrategia: ideias[0].estrategias[0] });
  for (const { texto } of [pedidoDasEstrategias({ tema: "Gato mandão", orientacoes: "Sempre em aquarela.", quantas: 4, opcoes }), pedidoDasPropostas({ sorteio, titulos: [], opcoes }), pedidoDaIdeia({ sorteio, categorias: ["Pet"], propostas: [], opcoes })]) {
    assert.ok(texto.includes("cores vivas") && texto.includes("NÃO QUER: preto") && texto.includes("Sempre em aquarela.") && texto.includes("Gato mandão"));
  }
  assert.match(pedidoDasEstrategias({ tema: "x", quantas: 4, opcoes }).texto, /o robô não inventa frases/);
  const fixa = pedidoDasEstrategias({ tema: "x", quantas: 4, troca: "nome" });
  assert.deepEqual(fixa.esquema.properties.estrategias.items.properties.troca.enum, ["nome"]);
  assert.ok(/já decidiu: nome/.test(fixa.texto) && !/mire em/.test(fixa.texto));
  assert.equal(semLetraGrande("Letras pretas, grandes e irregulares, de tamanho grande"), "Letras pretas e irregulares");
  assert.equal(semLetraGrande("Um gato grande à esquerda. À direita, o texto grande em amarelo.", true), "Um gato grande à esquerda. À direita, o texto em amarelo.");
});

test("temas: alternam, param no combinado e cada arte segue uma estratégia", () => {
  const e = (id) => ({ id });
  const lista = [{ id: "a", quantas: 2, ativa: true, estrategias: [e("a1"), e("a2")] }, { id: "b", quantas: 1, ativa: true }, { id: "c", quantas: 5, ativa: false }];
  const feitas = [];
  for (let p; (p = proximaIdeia(lista, feitas));) feitas.push({ pedida: p.id, situacao: "pronta", estrategia: proximaEstrategia(p)?.id });
  assert.deepEqual(feitas.map((f) => [f.pedida, f.estrategia]), [["a", "a1"], ["b", undefined], ["a", "a2"]]);
  assert.deepEqual(andamento(lista, Array(6).fill({ pedida: "a", situacao: "reprovada" })).map((i) => i.situacao), ["esgotada", "na fila", "pausada"]);
  assert.deepEqual(andamento(lista, []).map((i) => i.planejar), [0, 1, 5]);
  const [a] = andamento(lista, [{ pedida: "a", situacao: "reprovada", estrategia: "a1" }]);
  assert.equal(proximaEstrategia(a).id, "a2", "a reprovada volta depois das que ainda não foram tentadas");
  assert.equal(a.planejar, 0);
  const lidas = lerEstrategias({ analise: "ok", estrategias: [{ ...caminho(1), nome: "Um" }, { ...caminho(2), nome: "um!" }, { ...caminho(3), nome: "Dois", troca: "x" }, {}] }, 5).estrategias;
  assert.deepEqual(lidas.map((x) => [x.nome, x.troca]), [["Um", "foto e nome"], ["Dois", "nada"]]);
  assert.throws(() => lerEstrategias({ estrategias: [] }, 1));
});

test("planejar: pensa só o que falta e não apaga o que o dono mudou no meio", async () => {
  assert.equal((await pedir({ acao: "planejar" }, { "x-robo": "errada" })).status, 403);
  respostas = [{ analise: "Gatos", estrategias: [{ ...caminho("n"), nome: "Novo" }] }];
  await pedir({ acao: "planejar" }, { "x-robo": "certa" });
  assert.match(JSON.parse(feitos.find((f) => f.url.endsWith("/responses")).body).input[0].content[0].text, /exatamente 1\.[^]*Rei e1: Conta e1/);
  assert.deepEqual(ideias[0].estrategias.map((e) => e.nome), ["Rei e1", "Rei e2", "Novo"]);
  assert.ok(!("feita" in ideias[0].estrategias[0]) && ideias[0].analise === "Gatos");
  feitos = [];
  await pedir({ acao: "planejar" }, { "x-robo": "certa" });
  assert.ok(!feitos.some((f) => f.url.includes("openai")), "nada a planejar, nada a gastar");
  ideias[0].estrategias = [];
  respostas = [{ get analise() { ideias = [{ ...ideias[0], texto: "Cachorro" }]; return ""; }, estrategias: [caminho("z")] }];
  await pedir({ acao: "planejar" }, { "x-robo": "certa" });
  assert.deepEqual(ideias[0].estrategias, []);
});

test("criar segue a estratégia da vez, com as irmãs à vista; sem tema, espera", async () => {
  ideias[0].quantas = 2;
  pedidas = [{ id: "velha", pedida: "g", estrategia: "e1", situacao: "pronta", sorteio: {}, ideia: { titulo: "Rei do sofá", desenho: "Gato de coroa.", textos: ["Aqui mando eu"] } }];
  respostas = [propostas, { ...ideiaDaIA([]), cores: "azul e coral" }];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  const [criador, ideia, ...resto] = feitos.filter((f) => f.url.endsWith("/responses")).map((f) => JSON.parse(f.body).input[0].content);
  for (const [{ text }] of [criador, ideia]) assert.ok(text.includes("ESTRATÉGIA DESTA ARTE (fique nela): Rei e2") && text.includes("- Rei e1: Conta e1") && text.includes("Aqui mando eu"));
  assert.match(ideia[0].text, /1\. Para quem: tutor de gato/);
  assert.match(ideia[1].image_url, /velha\/arte\.webp$/);
  assert.deepEqual(resto, [], "nada para o cliente trocar: não pergunta mais nada");
  assert.equal(linha.pedida, "g");
  assert.equal(linha.sorteio.estrategia.id, "e2");
  assert.match(linha.sorteio.comandos.join(), /aquarela.*mundo em miniatura.*azul e coral/i);
  assert.ok(!linha.sorteio.outras);
  assert.equal(linha.situacao, "gerada");

  ideias[0].estrategias = []; pedidas = []; feitos = [];
  respostas = [{ analise: "", estrategias: [caminho("n", "nada")] }, propostas, ideiaDaIA([])];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  assert.equal(linha.situacao, "gerada", "sem estratégia pronta, planeja na hora: " + linha.motivo);

  ideias = []; feitos = [];
  assert.equal((await pedir({ acao: "criar" }, { "x-robo": "certa" })).dados.id, null);
  assert.equal((await pedir({ acao: "criar", agora: true }, { "x-robo": "certa" })).status, 409);
  assert.ok(!feitos.some((f) => /openai|robo_vez/.test(f.url)));
});

test("imagem do dono: copia a frase que já existe, não inventa nenhuma e pede um desenho novo", async () => {
  const plano = (mais = {}) => ({ assunto: "Ema de botas", leitura: "Ema de óculos.", textos: ["CADA UM COM\nSEUS PROBLEMA"], nome: "", letras: "pretas, grandes", cores: "rosa", estilo: "cartum", categoria: "Humor", tags: ["ema"], artes: [{ titulo: "Ema de Botas", muda: "Está de costas.", desenho: "Ema de costas à esquerda, o texto à direita." }], ...mais });
  ideias = [{ id: "i", texto: "Imagem enviada", imagem: "robo/a.jpg", quantas: 1, ativa: true, estrategias: [] }];
  respostas = [plano()];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  assert.deepEqual([ideias[0].texto, ideias[0].estrategias.length, ideias[0].estrategias[0].frase], ["Ema de botas", 1, "CADA UM COM SEUS PROBLEMA"]);
  const perguntas = feitos.filter((f) => f.url.endsWith("/responses")).map((f) => JSON.parse(f.body).input[0].content);
  assert.equal(perguntas.length, 1, "só lê a imagem: ninguém propõe frase nem julga a arte");
  assert.match(perguntas[0][1].image_url, /robo\/a\.jpg$/);
  const { url, body } = feitos.find((f) => f.url.includes("/images/"));
  assert.ok(url.endsWith("/images/edits") && body.get("quality") === "low" && body.getAll("image[]").length === 1);
  const prompt = body.get("prompt");
  for (const trecho of [/exatamente assim[^\n]*"CADA UM COM SEUS PROBLEMA"/, /Ema de costas/, /visibly different from the reference/, /LETTERS: every letter is one complete/, /no máximo 70% da largura e da altura desse lado/, /24% of the canvas width by 36%/, /Letras: pretas\n/, /ORGANIC EDGES/]) assert.match(prompt, trecho);
  assert.doesNotMatch(prompt, /pretas, grandes|fills the whole canvas/);
  assert.equal(linha.situacao, "gerada");
  assert.deepEqual(linha.ideia.campos, []);

  // sem texto na imagem: arte sem texto; com nome, frase do dono ou troca pedida: o que foi pedido, e só
  const pronta = (r, detalhes = {}, campos = []) => ideiaDaImagem({ fiel: lerPlanoDaImagem(plano(r), { quantas: 1, detalhes }).estrategias[0].fiel, campos, pessoa: "Bento" }, ["Humor"]);
  const troca = (r, detalhes) => lerPlanoDaImagem(plano(r), { quantas: 1, detalhes }).estrategias[0].troca;
  assert.deepEqual(pronta({ textos: [] }).textos, []);
  assert.equal(troca({ textos: ["Café da Bia"], nome: "Bia" }), "nome");
  assert.equal(troca({ textos: ["Café"], nome: "Bia" }), "nada", "nome que não está no texto não vale");
  assert.equal(pronta({ textos: ["Café da Bia"], nome: "Bia" }, {}, ["nome"]).campos[0].atual, "Bia");
  assert.deepEqual(pronta({}, { frase: "Bom dia" }).textos, ["Bom dia"]);
  assert.deepEqual(pronta({ textos: [] }, { troca: "nome" }, ["nome"]).textos, ["Bento"]);
  assert.match(pedidoDaImagem({ quantas: 2, categorias: ["Humor"], detalhes: { frase: "Bom dia" } }).texto, /exatamente 2\.[\s\S]*O DONO ESCREVEU A FRASE[^\n]*Bom dia/);
});

test("ritmo acelerado: a cada 20 minutos até a data, depois volta aos ajustes", async () => {
  const pedido = async () => {
    feitos = [];
    vez = null;
    await pedir({ acao: "criar" }, { "x-robo": "certa" });
    const desde = new Date(feitos.find((f) => f.url.includes("criado_em=gt.")).url.match(/gt\.([^&]+)/)[1]);
    return [Math.round((Date.now() - desde) / 60e3), JSON.parse(feitos.find((f) => f.url.includes("robo_vez")).body).p_limite];
  };
  ate = new Date(Date.now() + 60e3).toISOString();
  assert.deepEqual(await pedido(), [15, 300]);
  assert.equal((await pedir({ acao: "pendentes", cracha: await cracha() })).dados.esperar, true);
  ate = new Date(Date.now() - 60e3).toISOString();
  assert.deepEqual(await pedido(), [45, 300]);
  assert.equal((await pedir({ acao: "pendentes", cracha: await cracha() })).dados.esperar, false);
  ate = null;
});

test("ideia: cria os campos sorteados, prontos para o cliente", () => {
  const base = { sorteio: encomendar({ pedida: ideias[0], estrategia: ideias[0].estrategias[0] }), categorias: ["Pet"] };
  const ideia = lerIdeia({ ...ideiaDaIA([{ tipo: "nome", rotulo: "Nome do gato", instrucao: "Curto.", atual: "Tico" }, { tipo: "personagem", rotulo: "Seu gato", instrucao: "Foto.", atual: "gato laranja" }]), categoria: "Inventada" }, base);
  assert.deepEqual(ideia.campos.map((c) => [c.tipo, c.atual, c.obrigatorio, c.resposta]), [["personagem", "gato laranja", true, "ambos"], ["nome", "Tico", true, undefined]]);
  assert.equal(ideia.categoria, "");
  assert.deepEqual(ideia.textos, ["O sofá é do Tico"]);
  assert.match(montarPersonalizacao(camposComLugar(ideia.campos, [{ campo: 2, x1: 500, y1: 0, x2: 990, y2: 300 }]), { r2: { texto: "Mia" } }).prompt, /"Mia"/);
  assert.throws(() => lerIdeia(ideiaDaIA([]), base), /personalizável/);
  assert.match(pedidoDasPropostas({ ...base, titulos: ["Gato X"], recentes: [{ titulo: "Y", sorteio: visualDaIdeia({ cores: "verde" }, base.sorteio) }] }).texto, /Y \| Aquarela \| mundo em miniatura \| verde[^]*Gato X/);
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
  respostas = [propostas, ideiaDaIA(todos), { areas }];
  assert.equal((await pedir({ acao: "criar" }, { "x-robo": "certa" })).status, 200);
  assert.equal(linha.situacao, "gerada", linha.motivo);
  const parada = feitos.find((f) => f.url.includes("situacao=eq.criando&criado_em=lt."));
  assert.equal(JSON.parse(parada.body).situacao, "falhou", "a que travou libera o tema");
  const pedido = JSON.parse(feitos.find((f) => f.url.endsWith("/images/generations")).body);
  assert.equal(pedido.quality, "low");
  assert.equal(pedido.size, "2720x1120");
  assert.match(pedido.prompt, /O sofá é do Tico/);
  assert.match(pedido.prompt, /TWO CENTERED SIDES.*continuous scene follows the same rule/);
  assert.ok(!feitos.some((f) => f.body?.includes?.("Famosos")));
  assert.equal(linha.ideia.campos[0].area.y, 0.07);
  respostas = [propostas, ideiaDaIA(todos)];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  assert.deepEqual([linha.situacao, linha.ideia.campos[0].area], ["gerada", null], "sem achar o lugar, a arte não se perde");
  respostas = [propostas, {}];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  assert.equal(linha.situacao, "falhou");
});

test("concluir: só com o crachá do nosso repositório; guarda vídeo e campos, e já entra publicada", async () => {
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
  assert.equal(gravada.modelo, true);
  assert.match(gravada.video, /video-.*\.mp4$/);
  assert.equal(gravada.fotos_loja.length, 2);
  assert.equal(gravada.personalizar.length, 1);
  assert.equal(linha.situacao, "pronta");
  assert.equal((await pedir({ ...pecas, cracha: await cracha() })).status, 404, "não guarda duas vezes");
});

test("letra na medida: linhas prontas, sem perder palavra, e bloco dentro do limite", async () => {
  const { letraNaMedida } = await import("../supabase/functions/caneca-robo/ideias.js");
  assert.equal(letraNaMedida([]), "");
  for (const frase of ["Que haja Deus em tudo o que for meu.", "JESUS TE AMA", "OFFLINE", "Never Forget How Amazing You Are"]) {
    const pedido = letraNaMedida([frase]);
    const linhas = [...pedido.split(". Each slash")[0].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    assert.equal(linhas.join(" "), frase);
    const altura = Number(pedido.match(/\((\d+) px/)[1]);
    assert.ok(altura <= 90 && linhas.length * altura * 1.35 <= 410, frase);
    assert.ok(Math.max(...linhas.map((l) => l.length)) * altura * 0.6 <= 660, frase);
  }
  const px = (p) => Number(p.match(/\((\d+) px/)[1]);
  for (const t of ["JESUS TE AMA", "LOVE", "Que haja Deus em tudo o que for meu."]) assert.ok(px(letraNaMedida([t], "", true)) <= 64 && px(letraNaMedida([t], "", true)) < px(letraNaMedida([t])), t);
  assert.match(letraNaMedida(["LOVE"], "", true), /NEVER its scale/);
  assert.match(letraNaMedida(["Oi", "Tudo bem?"]), /"Oi"; then "Tudo bem\?"/);
});

test("fila pronta: cada tema já traz o plano completo, com a frase inteira, e a estampa tem as próprias regras", async () => {
  const { execFileSync } = await import("node:child_process");
  const { ideiaDaImagem, comandosDaImagem, instrucoesDaArte } = await import("../supabase/functions/caneca-robo/ideias.js");
  const { montarPromptArte } = await import("../site/lib/prompt.js");
  const temas = JSON.parse(execFileSync("node", [new URL("../ferramentas/temas/montar.mjs", import.meta.url).pathname], { maxBuffer: 1e8 }));
  assert.equal(temas.length, 270);
  const categorias = ["Católicas", "Frases", "Engraçadas", "Desenhos Diversos", "Amor", "Pet", "Infantil", "Paisagens", "Times e esportes", "Profissões"];
  for (const t of temas) {
    const [e] = t.estrategias;
    assert.equal(andamento([{ ...t, id: "x" }], [])[0].planejar, 0);
    const sorteio = encomendar({ pedida: { ...t, imagem: "" }, estrategia: e });
    const ideia = ideiaDaImagem(sorteio, categorias);
    assert.ok(ideia.categoria && ideia.titulo && ideia.desenho.length < 1500, t.texto);
    assert.doesNotMatch(JSON.stringify(e) + comandosDaImagem(e.fiel).join(), /undefined|referência:/);
    if (e.troca === "nada") assert.deepEqual(ideia.textos, e.fiel.textos);
    else { assert.deepEqual(ideia.campos.map((c) => c.tipo), ["personagem", "nome"]); assert.deepEqual(ideia.textos, [e.fiel.textos[0], e.fiel.nome]); }
    if (!e.fiel.padrao) continue;
    const p = montarPromptArte({ comandos: comandosDaImagem(e.fiel), extra: instrucoesDaArte(ideia, true), arte: { largura: 230, altura: 95 }, pixels: { largura: 2720, altura: 1120 }, solta: "padrao", textoLivre: true });
    assert.match(p, /SCATTERED MINI PATTERN/);
    assert.doesNotMatch(p, /ORGANIC EDGES|TYPE SIZE|BOTTOM|FIGURA SÓ/);
  }
});

test("sem texto e com uma figura só: figura na esquerda e cenário até o fim da direita; o fundo de cor nunca acaba em corte reto", async () => {
  const { instrucoesDaArte } = await import("../supabase/functions/caneca-robo/ideias.js");
  const { montarPromptArte } = await import("../site/lib/prompt.js");
  assert.match(instrucoesDaArte({ desenho: "Um pato", textos: [] }), /FIGURA SÓ[^\n]*metade esquerda[^\n]*até o fim do lado direito/);
  assert.doesNotMatch(instrucoesDaArte({ desenho: "Um pato", textos: ["Oi"] }), /FIGURA SÓ/);
  const { texto } = pedidoDaImagem({ quantas: 1, categorias: ["Pet"] });
  assert.match(texto, /FIGURA SÓ/); assert.doesNotMatch(texto, /segunda pose ou/);
  assert.match(montarPromptArte({ arte: { largura: 230, altura: 95 }, pixels: { largura: 2720, altura: 1120 }, solta: "base" }), /HANDLE ENDS[^\n]*Never a straight vertical line/);
});

test("canecas de presente: título, nome e frase; o cliente troca a foto e o nome, e o nome aparece mais", async () => {
  const { execFileSync } = await import("node:child_process");
  const { ideiaDaImagem, letraNaMedida } = await import("../supabase/functions/caneca-robo/ideias.js");
  const temas = JSON.parse(execFileSync("node", [new URL("../ferramentas/temas/montar.mjs", import.meta.url).pathname, "presentes"], { maxBuffer: 1e8 }));
  assert.equal(temas.length, 295);
  assert.equal(new Set(temas.map((t) => t.texto)).size, 295);
  const categorias = ["Profissões", "Família", "Amizade", "Amor", "Colegas de Trabalho", "Datas comemorativas", "Hobbies"];
  for (const t of temas) {
    const [e] = t.estrategias;
    const ideia = ideiaDaImagem(encomendar({ pedida: { ...t, imagem: "" }, estrategia: e }), categorias);
    assert.ok(ideia.categoria && ideia.desenho.length < 1500 && ideia.titulo.length <= 60, t.texto);
    assert.deepEqual(ideia.campos.map((c) => c.tipo), ["personagem", "nome"]);
    assert.ok(ideia.textos.length === 3 && ideia.textos[1] === e.fiel.nome, t.texto);
    assert.ok(ideia.tags.includes("com foto"));
    assert.match(e.fiel.letras, /mesma cor chapada.*(escur|marinho)/);
    assert.doesNotMatch(JSON.stringify(t), /undefined/);
    assert.match(letraNaMedida(ideia.textos, e.fiel.nome), new RegExp(`Only the name "${e.fiel.nome}" is taller`));
  }
  assert.doesNotMatch(letraNaMedida(["Oi", "Ana"], "Ana"), /is taller/);
});

test("imagem que é só uma frase desenhada não vai anexada; a de figura com texto vai", async () => {
  const { soLetra } = await import("../supabase/functions/caneca-robo/ideias.js");
  const f = (assunto, estilo, textos = ["Oi"]) => soLetra({ assunto, estilo, textos });
  assert.ok(f("Frase sobre Deus e fé", "doodles") && f("Palavra LOVE com flores", "vetor") && f("Coração com Jesus", "formas chapadas, com lettering retrô") && f("Saudação Hi", "3D"));
  assert.ok(!f("Gato preto com café", "Ilustração cartoon") && !f("Frase", "lettering", []));
});

for (const [leva, quantos] of [["inspiradas", 200], ["inspiradas2", 200], ["fotos", 100]]) test(`${leva} em cerâmica: ${quantos} temas prontos; a estampa cheia e o letreiro têm as próprias regras`, async () => {
  const { execFileSync } = await import("node:child_process");
  const { ideiaDaImagem, comandosDaImagem, instrucoesDaArte, letraNaMedida, acabamentoDe } = await import("../supabase/functions/caneca-robo/ideias.js");
  const { montarPromptArte } = await import("../site/lib/prompt.js");
  const temas = JSON.parse(execFileSync("node", [new URL("../ferramentas/temas/montar.mjs", import.meta.url).pathname, leva], { maxBuffer: 1e8 }));
  assert.equal(temas.length, quantos);
  assert.equal(new Set(temas.map((t) => t.estrategias[0].id)).size, quantos);
  const categorias = ["Desenhos Diversos", "Infantil", "Pet", "Pop Art", "Engraçadas", "Mal Humoradas", "Paisagens", "Família", "Frases"];
  for (const t of temas) {
    const [e] = t.estrategias;
    const ideia = ideiaDaImagem(encomendar({ pedida: { ...t, imagem: "" }, estrategia: e }), categorias);
    assert.ok(ideia.categoria && ideia.titulo && ideia.desenho.length < 1500, t.texto);
    assert.doesNotMatch(JSON.stringify(t) + comandosDaImagem(e.fiel).join(), /undefined/);
    assert.deepEqual(ideia.textos, e.fiel.textos);
    if (e.fiel.arrumada) assert.doesNotMatch(instrucoesDaArte(ideia, true) + acabamentoDe(false, true), /FIGURA SÓ|continuous scene/);
    if (e.fiel.letreiro) assert.match(letraNaMedida(ideia.textos, "", false, e.fiel.letreiro), /main drawing of its half/);
    if (e.fiel.padrao !== "faixa") continue;
    const p = montarPromptArte({ comandos: comandosDaImagem(e.fiel), extra: instrucoesDaArte(ideia, true), arte: { largura: 230, altura: 95 }, pixels: { largura: 2720, altura: 1120 }, solta: "faixa", textoLivre: true }) + acabamentoDe("faixa", false, ideia.textos.length > 0);
    assert.equal(/half-drawn shapes, letters/.test(p), !ideia.textos.length);
    assert.match(p, /BOLD WRAP PATTERN/);
    assert.doesNotMatch(p, /ORGANIC EDGES|SCATTERED MINI|TYPE SIZE|FIGURA SÓ/);
  }
});

test("letras: o pedido perde os efeitos que parecem falha de impressão e ganha a regra da letra inteira", async () => {
  const { letraLimpa, comandosDaImagem, LETRA_SEM_FALHA } = await import("../supabase/functions/caneca-robo/ideias.js");
  for (const t of ["Letras pretas, altas, pesadas e irregulares, com textura gasta", "Letras vermelhas, com aparência de pincel", "Letras brancas e arredondadas, com sombra marrom deslocada.", "LOVE vermelho-escuro, com ornamentos florais", "Letras volumétricas e brilhantes, de adesivo recortado"])
    assert.doesNotMatch(letraLimpa(t), /textura|gasta|pincel|sombra|deslocad|ornament|brilh|adesivo|irregular|volum/i);
  assert.equal(letraLimpa("Letras maiúsculas, arredondadas, em azul-marinho"), "Letras maiúsculas, arredondadas, em azul-marinho");
  assert.match(comandosDaImagem({ assunto: "a", leitura: "", estilo: "e", cores: "c", textos: ["Oi"], letras: "pretas, com textura gasta" }).join(), /Letras: pretas\.?$/);
  const { descricaoLimpa } = await import("../supabase/functions/caneca-robo/ideias.js");
  assert.equal(descricaoLimpa("Escreva o texto em creme, com contorno e sombra pretos. A flor tem contorno preto."), "Escreva o texto em cor escura da paleta. A flor tem contorno preto.");
  assert.equal(descricaoLimpa("O texto fica à esquerda, sem contorno."), "O texto fica à esquerda, sem contorno.");
  assert.match(comandosDaImagem({ assunto: "Frase", leitura: "", estilo: "lettering", cores: "c", textos: ["Oi"], letras: "Letras cursivas, em creme claro" }).join(), /cursivas, em cor escura da paleta/);
  assert.match(comandosDaImagem({ assunto: "Abacate", leitura: "", estilo: "kawaii", cores: "c", textos: ["Oi"], letras: "Letras brancas, no caroço marrom" }).join(), /Letras brancas, no caroço/);
  assert.match(LETRA_SEM_FALHA, /printing defect/);
});

test("modelos para empresas: 3 por dia, espalhados, sem tomar a vez das outras artes; as fotos publicam", async () => {
  const as = (h) => Date.parse(`2026-12-29T${h}:00-03:00`);
  assert.deepEqual(["00:05", "07:50", "08:11", "15:59", "16:11", "23:59"].map((h) => empresasDevidas(3, as(h))), [1, 1, 2, 2, 3, 3]);
  assert.equal(empresasDevidas(0, as("23:00")), 0);
  const marca = { nome: "Doce Lia", faz: "Bolos", simbolo: "a cupcake", tipografia: "rounded", apoio: "#ffcc00", pessoa: "Bia" };
  recente = [{ id: "outra" }];
  vezDaEmpresa = ID;
  for (const [escrito, comNome] of [["DOCE LIA", true], ["Doce Lla", false]]) {
    modelo = { id: ID, situacao: "criando", tentativas: 0 };
    feitos = [];
    respostas = [marca, { escrito }];
    assert.equal((await pedir({ acao: "criar" }, { "x-robo": "certa" })).dados.id, null, "as outras artes seguem esperando o intervalo");
    assert.equal(modelo.situacao, "gerada", modelo.motivo);
    assert.equal(modelo.dados.nome, comNome ? "" : "Doce Lia", "se a logo saiu com o nome errado, o nome vai em letra de verdade");
    assert.equal(modelo.dados.exemplo.logo, true);
    assert.equal(modelo.dados.cor, modelo.pauta.cor);
    assert.equal(feitos.filter((f) => f.url.endsWith("/images/generations")).length, (comNome ? 1 : 2) + (modelo.pauta.arte ? 1 : 0));
    assert.ok(feitos.some((f) => f.url.endsWith(`empresas/modelos/${ID}-logo.webp`)));
  }
  vezDaEmpresa = null;
  recente = [];
  assert.equal((await pedir({ acao: "criar_empresa" }, { "x-robo": "errada" })).status, 403);
  assert.equal((await pedir({ acao: "criar_empresa" }, { "x-robo": "certa" })).status, 429);
  assert.deepEqual((await pedir({ acao: "pendentes", cracha: await cracha() })).dados.empresas, [], "a execução antiga do GitHub não sabe fazer");
  assert.equal((await pedir({ acao: "pendentes", empresas: true, cracha: await cracha() })).dados.empresas[0].dados.exemplo.modelo, ID);
  assert.equal((await pedir({ acao: "concluir_empresa", id: ID, fotos: [WEBP, WEBP] })).status, 403);
  assert.equal((await pedir({ acao: "concluir_empresa", id: ID, fotos: [WEBP], cracha: await cracha() })).status, 400);
  assert.equal((await pedir({ acao: "concluir_empresa", id: ID, fotos: [WEBP, WEBP], cracha: await cracha() })).status, 200);
  assert.deepEqual([modelo.situacao, modelo.fotos.length], ["pronta", 2]);
});
