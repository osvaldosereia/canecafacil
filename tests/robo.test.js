// O robô de artes no Node, com o Supabase, a OpenAI e o GitHub simulados.
import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { camposComLugar, encomendar, lerEstrategias, lerIdeia, motivoDaRecusa, pedidoDaIdeia, pedidoDasEstrategias, pedidoDasPropostas, ideiaDaImagem, lerPlanoDaImagem, pedidoDaImagem, tamanhoDoTexto, visualDaIdeia } from "../supabase/functions/caneca-robo/ideias.js";
import { andamento, normalizarOpcoes, proximaEstrategia, proximaIdeia } from "../site/lib/robo.js";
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

let ate = null;
globalThis.fetch = async (url, { method = "GET", body, headers } = {}) => {
  feitos.push({ url, method, body, headers });
  if (url.includes("jwks")) return Response.json({ keys: [jwk] });
  if (url.endsWith("/responses")) return Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify(respostas.shift()) }] }], usage: { input_tokens: 9 } });
  if (/\/images\/(generations|edits)$/.test(url)) return Response.json({ data: [{ b64_json: WEBP }], usage: {} });
  if (url.includes("/object/sign/caneca-pedidos") && method === "POST") return Response.json(JSON.parse(body).paths.map((path) => ({ path, signedURL: "/object/sign/x/" + path })));
  if (url.includes("/storage/")) return Response.json({});
  if (url.includes("robo_vez")) return Response.json(vez);
  if (url.includes("robo_ideias")) { if (method === "PATCH") Object.assign(ideias[0], JSON.parse(body)); return Response.json(ideias); }
  if (url.includes("robo_ajustes")) return Response.json([{ chave: "certa", publicar, ligado: true, acelerado_ate: ate }]);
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
test.beforeEach(() => { feitos = []; linha = { id: ID, situacao: "criando", tentativas: 0 }; vez = ID; publicar = false; respostas = []; pedidas = []; ideias = [{ id: "g", texto: "Gato mandão", orientacoes: "Sempre em aquarela.", quantas: 3, ativa: true, estrategias: [caminho("e1"), caminho("e2", "nada")] }]; });
const caminho = (id, troca = "foto e nome") => ({ id, nome: "Rei " + id, para_quem: "tutor", caminho: "Conta " + id, frase: "mandona", visual: "azul", estilo: "Aquarela", jeito: "mundo em miniatura", troca });

const ideiaDaIA = (campos) => ({ titulo: "Dono do sofá", categoria: "Pet", tags: ["Pet", "sofá"], desenho: "Um gato no sofá.", textos: ["O sofá é do Tico"], campos });
const propostas = { propostas: [{ para_quem: "tutor de gato", ideia: "Gato no trono.", frase: "", cores: "azul", letras: "sem texto" }] };
const boa = (mais) => ({ texto_lido: ["O SOFÁ É DO TICO!"], problemas: [], cortado: false, marca_ou_famoso: false, defeito_no_desenho: false, e_so_a_arte: true, nota: 8, interesse: 8, areas: [], ...mais });

test("ajustes do admin valem nas perguntas, e o que vier errado vira o padrão", () => {
  const opcoes = normalizarOpcoes({ limite: 999, intervalo: 5, nota: "8", pedido: " cores vivas ", evitar: "preto", temas: ["Pets"], pesquisar: true });
  assert.deepEqual(opcoes, { intervalo: 1, limite: 24, nota: 8, pedido: "cores vivas", evitar: "preto" });
  const sorteio = encomendar({ pedida: ideias[0], estrategia: ideias[0].estrategias[0] });
  for (const { texto } of [pedidoDasEstrategias({ tema: "Gato mandão", orientacoes: "Sempre em aquarela.", quantas: 4, opcoes }), pedidoDasPropostas({ sorteio, titulos: [], opcoes }), pedidoDaIdeia({ sorteio, categorias: ["Pet"], propostas: [], opcoes })]) {
    assert.ok(texto.includes("cores vivas") && texto.includes("NÃO QUER: preto") && texto.includes("Sempre em aquarela.") && texto.includes("Gato mandão"));
  }
  assert.match(pedidoDasEstrategias({ tema: "x", quantas: 4, opcoes }).texto, /o robô não inventa frases/);
  const fixa = pedidoDasEstrategias({ tema: "x", quantas: 4, troca: "nome" });
  assert.deepEqual(fixa.esquema.properties.estrategias.items.properties.troca.enum, ["nome"]);
  assert.ok(/já decidiu: nome/.test(fixa.texto) && !/mire em/.test(fixa.texto));
  assert.match(motivoDaRecusa({ textos: [] }, boa(), 9), /Nota 8/);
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
  respostas = [propostas, { ...ideiaDaIA([]), cores: "azul e coral" }, boa({ desobedeceu: "não é aquarela" })];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  const [criador, ideia, revisao] = feitos.filter((f) => f.url.endsWith("/responses")).map((f) => JSON.parse(f.body).input[0].content);
  for (const [{ text }] of [criador, ideia]) assert.ok(text.includes("ESTRATÉGIA DESTA ARTE (fique nela): Rei e2") && text.includes("- Rei e1: Conta e1") && text.includes("Aqui mando eu"));
  assert.match(ideia[0].text, /1\. Para quem: tutor de gato/);
  assert.match(ideia[1].image_url, /velha\/arte\.webp$/);
  assert.match(revisao[0].text, /Gato mandão\. Sempre em aquarela\./);
  assert.match(revisao[2].image_url, /velha\/arte\.webp$/);
  assert.equal(linha.pedida, "g");
  assert.equal(linha.sorteio.estrategia.id, "e2");
  assert.match(linha.sorteio.comandos.join(), /aquarela.*mundo em miniatura.*azul e coral/i);
  assert.ok(!linha.sorteio.outras);
  assert.match(linha.motivo, /orientação: não é aquarela/);

  ideias[0].estrategias = []; pedidas = []; feitos = [];
  respostas = [{ analise: "", estrategias: [caminho("n", "nada")] }, propostas, ideiaDaIA([]), boa()];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  assert.equal(linha.situacao, "gerada", "sem estratégia pronta, planeja na hora: " + linha.motivo);

  ideias = []; feitos = [];
  assert.equal((await pedir({ acao: "criar" }, { "x-robo": "certa" })).dados.id, null);
  assert.equal((await pedir({ acao: "criar", agora: true }, { "x-robo": "certa" })).status, 409);
  assert.ok(!feitos.some((f) => /openai|robo_vez/.test(f.url)));
});

test("imagem do dono: copia a frase que já existe, não inventa nenhuma e pede um desenho novo", async () => {
  const plano = (mais = {}) => ({ assunto: "Ema de botas", leitura: "Ema de óculos.", textos: ["CADA UM COM\nSEUS PROBLEMA"], nome: "", letras: "pretas", cores: "rosa", estilo: "cartum", categoria: "Humor", tags: ["ema"], artes: [{ titulo: "Ema de Botas", muda: "Está de costas.", desenho: "Ema de costas à esquerda, o texto à direita." }], ...mais });
  ideias = [{ id: "i", texto: "Imagem enviada", imagem: "robo/a.jpg", quantas: 1, ativa: true, estrategias: [] }];
  respostas = [plano(), boa({ inspiracao: "copia", texto_lido: ["Cada um com seus problema"], desobedeceu: "nada disso" })];
  await pedir({ acao: "criar" }, { "x-robo": "certa" });
  assert.deepEqual([ideias[0].texto, ideias[0].estrategias.length, ideias[0].estrategias[0].frase], ["Ema de botas", 1, "CADA UM COM SEUS PROBLEMA"]);
  const perguntas = feitos.filter((f) => f.url.endsWith("/responses")).map((f) => JSON.parse(f.body).input[0].content);
  assert.equal(perguntas.length, 2, "só lê a imagem e revisa: ninguém propõe frase");
  perguntas.forEach((c, n) => assert.match(c[n + 1].image_url, /robo\/a\.jpg$/));
  const { url, body } = feitos.find((f) => f.url.includes("/images/"));
  assert.ok(url.endsWith("/images/edits") && body.get("quality") === "low" && body.getAll("image[]").length === 1);
  const prompt = body.get("prompt");
  for (const trecho of [/exatamente assim[^\n]*"CADA UM COM SEUS PROBLEMA"/, /Ema de costas/, /visibly different from the reference/, /LETTERS: every letter is one complete/, /no wider than 38%/, /ORGANIC EDGES/]) assert.match(prompt, trecho);
  assert.doesNotMatch(prompt, /no wider than 32%|fills the whole canvas/);
  assert.match(linha.motivo, /igual demais/);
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

test("revisor: motivos de recusa do acabamento", () => {
  const motivo = (r) => motivoDaRecusa({ textos: [] }, boa(r));
  assert.match(motivo({ letras_falhadas: true, problemas: ["Riscos em Sofia"] }), /Letras com falhas: Riscos em Sofia/);
  assert.match(motivo({ borda: "cortada" }), /Laterais ou topo sem acabamento/);
  assert.equal(motivo({ borda: "encosta" }), "");
  assert.match(motivo({ texto_exagerado: true }), /Texto grande demais/);
  assert.match(motivo({ partes_falhadas: true }), /Partes da arte/);
  assert.match(motivo({ inspiracao: "longe" }), /longe da imagem/);
  assert.equal(motivo({ inspiracao: "perto" }), "");
  assert.match(tamanhoDoTexto({ jeito: "letras grandes como protagonistas, com poucos desenhos em volta" }), /lettering leads/);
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
  assert.deepEqual(await pedido(), [15, 72]);
  assert.equal((await pedir({ acao: "pendentes", cracha: await cracha() })).dados.esperar, true);
  ate = new Date(Date.now() - 60e3).toISOString();
  assert.deepEqual(await pedido(), [45, 24]);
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
