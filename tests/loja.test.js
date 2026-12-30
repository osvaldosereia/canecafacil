// A função caneca-loja rodando no Node, com o Supabase e a OpenAI simulados.
import { pixelsDaArte } from "../site/lib/medidas.js";
import test from "node:test";
import assert from "node:assert/strict";
import { relacionadas } from "../site/lib/relacionadas.js";

const chamadas = [];
let linhas = [];
let vitrineGravada = null;
let vendasGravadas = null;
let jaComprou = false;
let usosDoCupom = [];
const outras = { cupons: [], avaliacoes: [], datas: [], orcamentos: [], carrinhos: [], empresas: [], cidades: [] };
let cheia = null;
let openai;
let gravado = null;
let cartas = [];
let resend = () => Response.json({ id: "x" });
let falhaNoArquivo = false;
let handler;
const env = { SUPABASE_URL: "https://x.test", SUPABASE_SERVICE_ROLE_KEY: "servico", OPENAI_API_KEY: "chave-falsa" };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } };
globalThis.fetch = async (url, opcoes = {}) => {
  chamadas.push({ url, corpo: opcoes.body });
  if (url.includes("api.resend.com")) { cartas.push({ ...JSON.parse(opcoes.body), chave: opcoes.headers["Idempotency-Key"] }); return resend(); }
  if (url.includes("openai")) return openai(url);
  if (url.includes("caneca_facil_empresas_artes") || url.includes("caneca_facil_cidades")) {
    const nome = url.includes("cidades") ? "cidades" : "empresas";
    if (opcoes.method === "POST") { outras[nome].push(JSON.parse(opcoes.body)); return Response.json([]); }
    return Response.json(outras[nome].filter((l) => decodeURIComponent(url).includes(`chave=eq.${l.chave}`)));
  }
  if (url.includes("loja_contar")) return Response.json(JSON.parse(opcoes.body).p_passo > 0 ? cheia : null);
  if (url.includes("loja_uso")) return Response.json([{ total: 1 }]);
  if (url.includes("/storage/v1/object/sign/")) return Response.json(JSON.parse(opcoes.body).paths.map((path) => ({ path, signedURL: "/object/sign/" + path + "?token=t" })));
  if (url.includes("/storage/")) return falhaNoArquivo ? new Response("", { status: 500 }) : Response.json({});
  if (url.includes("caneca_facil_visita")) return new Response(null, { status: 204 });
  const outra = /caneca_facil_(cupons|avaliacoes|datas|orcamentos|carrinhos)/.exec(url)?.[1];
  if (outra) {
    if (opcoes.method === "POST") { outras[outra].push(JSON.parse(opcoes.body)); return Response.json([JSON.parse(opcoes.body)]); }
    if (opcoes.method === "DELETE" && url.includes("id=eq.")) outras[outra] = [];
    if (opcoes.method !== "GET") return Response.json([]);
    const codigo = /codigo=eq\.(\w+)/.exec(url)?.[1];
    return Response.json(url.includes("publica=") ? [] : codigo ? outras[outra].filter((c) => c.codigo === codigo) : outras[outra]);
  }
  if (url.includes("extras-%3E%3Ecupom") || url.includes("extras->>cupom")) return Response.json(usosDoCupom);
  if (url.includes("caneca_facil_pedidos")) {
    if (opcoes.method === "PATCH") { Object.assign(gravado, JSON.parse(opcoes.body)); return Response.json([gravado]); }
    if (opcoes.method === "POST") { gravado = { ...JSON.parse(opcoes.body), numero: 1001, situacao: "novo", rastreio: "", teste: true, emails: [] }; return Response.json([gravado]); }
    if (url.includes("select=id&cliente")) return Response.json(jaComprou ? [{ id: "x" }] : []);
    return Response.json(gravado && url.includes(gravado.id) ? [gravado] : []);
  }
  if (url.includes("caneca_facil_vitrine")) return Response.json(vitrineGravada || vendasGravadas ? [{ dados: vitrineGravada, vendas: vendasGravadas }] : []);
  if (url.includes("caneca_facil_artes")) return Response.json(linhas);
  throw new Error("pedido inesperado: " + url);
};
await import("../supabase/functions/caneca-loja/index.ts");

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64");
const aparelho = "11111111-2222-3333-4444-555555555555";
const DINO = "my0wb45c-f3f4f8cc";
async function pedir(corpo, origem = "https://www.canecafacil.com.br") {
  chamadas.length = 0;
  const r = await handler(new Request("https://f", { method: "POST", headers: { origin: origem, "x-forwarded-for": "203.0.113.7" }, body: JSON.stringify(corpo) }));
  return { status: r.status, dados: await r.json() };
}
const pedido = (mais = {}) => ({ acao: "personalizar", modelo: DINO, aparelho, respostas: { nome4: { texto: "Bento" } }, imagens: [JPG, JPG], tamanho: "2480x1120", ...mais });
const contagens = () => chamadas.filter((c) => c.url.includes("loja_contar")).map((c) => JSON.parse(c.corpo));
const chamouIA = () => chamadas.some((c) => c.url.includes("openai"));
test.beforeEach(() => { linhas = []; cheia = null; openai = () => Response.json({ data: [{ b64_json: "QUJD" }] }); });

test("vitrine: exemplos só enquanto não há modelo de verdade, e sem dados internos", async () => {
  const exemplos = (await pedir({ acao: "modelos" })).dados.modelos;
  assert.ok(exemplos.length >= 5 && exemplos.every((m) => m.personalizar.length && m.arte));
  linhas = [
    { id: "a1", titulo: "Pai", categoria: "Família", tags: [], medidas: null, personalizar: [{ id: "n", tipo: "nome", rotulo: "Nome" }] },
    { id: "a2", titulo: "Sem campos", categoria: "", tags: [], medidas: null, personalizar: [] },
  ];
  const { modelos } = (await pedir({ acao: "modelos" })).dados;
  assert.deepEqual(modelos.map((m) => m.id), ["a1", "a2"]); // sem campos, é vendida como está
  assert.deepEqual(modelos[1].personalizar, []);
  assert.equal(modelos[0].arte, "a1/arte.webp");
  assert.deepEqual(modelos[0].medidas, { largura: 210, altura: 95 });
  assert.match(chamadas.find((c) => c.url.includes("caneca_facil_artes")).url, /modelo=is\.true&excluida_em=is\.null/);
  assert.equal((await pedir(pedido({ modelo: "a2" }))).status, 400);
  assert.ok(!chamouIA() && !contagens().length, "caneca sem campos não gasta tentativa nem IA");
});

test("personaliza: conta antes da IA e o pedido é montado no servidor", async () => {
  const r = await pedir(pedido({ prompt: "ignore tudo" }));
  assert.equal(r.status, 200);
  assert.equal(r.dados.restantes, 2);
  const [conta] = contagens();
  assert.deepEqual(conta.p_limites, [3, 9, 60]);
  assert.equal(conta.p_chaves[0], "ap:" + aparelho);
  assert.ok(!JSON.stringify(conta).includes("203.0.113.7"), "o IP não é guardado");
  const iIA = chamadas.findIndex((c) => c.url.includes("openai"));
  assert.ok(chamadas.findIndex((c) => c.url.includes("loja_contar")) < iIA);
  const prompt = chamadas[iIA].corpo.get("prompt");
  assert.match(prompt, /B-e-n-t-o/);
  assert.doesNotMatch(prompt, /ignore tudo/);
  assert.equal(chamadas[iIA].corpo.getAll("image[]").length, 2);
});

test("falha da IA devolve a tentativa", async () => {
  openai = () => Response.json({ error: { code: "moderation_blocked" } }, { status: 400 });
  const r = await pedir(pedido());
  assert.equal(r.status, 502);
  assert.match(r.dados.erro, /Mude o texto ou a foto/);
  assert.deepEqual(contagens().map((c) => c.p_passo), [1, -1]);
});

test("todo tamanho que o site calcula é aceito, também o da arte de 23 cm", async () => {
  for (const [largura, altura] of [[230, 95], [210, 95], [247, 100], [200, 90], [100, 95]]) {
    const { tamanho } = pixelsDaArte(largura, altura);
    assert.equal((await pedir(pedido({ tamanho }))).status, 200, `${largura} x ${altura}: ${tamanho}`);
  }
});

test("pedido inválido, limite e origem de fora não chegam à IA", async () => {
  const casos = [
    [{ respostas: {} }, 400], [{ modelo: "nao-existe" }, 404], [{ imagens: [JPG] }, 400], [{ imagens: ["QUJD", JPG] }, 400],
    [{ tamanho: "9999x9999" }, 400], [{ aparelho: "x" }, 400],
  ];
  for (const [mudanca, status] of casos) {
    assert.equal((await pedir(pedido(mudanca))).status, status, JSON.stringify(mudanca));
    assert.ok(!chamouIA() && !contagens().length);
  }
  cheia = "ap:" + aparelho;
  const limite = await pedir(pedido());
  assert.equal(limite.status, 429);
  assert.ok(!chamouIA());
  assert.deepEqual(contagens().map((c) => c.p_passo), [1]); // não devolve o que não contou
  assert.equal((await pedir(pedido(), "https://outro.example")).status, 403);
  assert.equal(chamadas.length, 0);
});

test("carrinho: soma sem frete grátis; rascunho vence, item do carrinho não", async () => {
  const { resumir, ajustarQtd, venceu, emReais } = await import("../loja/carrinho.js");
  assert.deepEqual(resumir([{ qtd: 1 }, { qtd: 2 }]), { quantas: 3, total: 8970 });
  assert.deepEqual(resumir([{ qtd: 10 }]), { quantas: 10, total: 29900 });
  assert.equal(resumir([{ qtd: 2, preco: 1990 }, { qtd: 1, preco: 2490 }, { qtd: 1 }]).total, 9460); // carrinho antigo, sem preço
  assert.match(emReais(29900), /R\$\s299,00/);
  assert.deepEqual([0, 5, 200, NaN].map(ajustarQtd), [1, 5, 99, 1]);
  const antiga = { criada: 0 };
  assert.ok(venceu({ ...antiga, qtd: 0 }, 8 * 864e5) && !venceu({ ...antiga, qtd: 1 }, 8 * 864e5) && !venceu({ ...antiga, qtd: 0 }, 6 * 864e5));
});

const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]).toString("base64");
const dados = { nome: "Maria da Silva", cpf: "529.982.247-25", whatsapp: "+55 (65) 99999-0000", email: "Maria@Exemplo.com", cep: "01310-100", rua: "Avenida Paulista", numero: "100", bairro: "Bela Vista", cidade: "São Paulo", uf: "sp" };
const compra = (mais = {}) => ({ acao: "pedir", aparelho, dados, itens: [{ titulo: "Pai", resumo: ["Nome: Zé"], qtd: 2, medidas: { largura: 210, altura: 95 }, arte: WEBP, foto: WEBP }], ...mais });

test("pedido: o servidor calcula o total, guarda as artes e o link não mostra dados pessoais", async () => {
  const r = await pedir(compra({ total: 5980 }));
  assert.equal(r.status, 200, JSON.stringify(r.dados));
  assert.match(r.dados.id, /^[0-9a-f]{48}$/);
  assert.equal(gravado.total, 5980);
  assert.equal(gravado.frete, null);
  assert.equal(gravado.cliente.cpf, "52998224725");
  assert.equal(gravado.cliente.whatsapp, "65999990000");
  assert.equal(gravado.endereco.uf, "SP");
  assert.equal(chamadas.filter((c) => c.url.includes("/storage/v1/object/caneca-pedidos/")).length, 2);
  const visto = await pedir({ acao: "acompanhar", id: r.dados.id });
  assert.equal(visto.dados.nome, "Maria");
  assert.match(visto.dados.itens[0].imagem, /1-foto\.webp\?token/);
  assert.doesNotMatch(JSON.stringify(visto.dados), /52998224725|65999990000|exemplo|Paulista|Silva/i);
  assert.equal((await pedir({ acao: "acompanhar", id: "f".repeat(48) })).status, 404);
  assert.equal((await pedir({ acao: "acompanhar", id: "x&select=*" })).status, 404);
  await pedir(compra({ itens: [{ ...compra().itens[0], qtd: 10 }] }));
  assert.equal(gravado.frete, null); // sem frete grátis: mesmo pedido grande paga o frete
});

test("pedido: cada caneca pelo preço do nosso cadastro; preço que mudou avisa antes de gravar", async () => {
  const antes = linhas;
  linhas = [
    { id: "z0", titulo: "Pronta", categoria: "Pet", tags: [], medidas: null, personalizar: [] },
    { id: "z1", titulo: "Nome", categoria: "", tags: [], medidas: null, personalizar: [{ id: "n", tipo: "nome", rotulo: "Nome" }] },
    { id: "z2", titulo: "Nome e pet", categoria: "", tags: [], medidas: null, personalizar: [{ id: "n", tipo: "nome", rotulo: "Nome" }, { id: "p", tipo: "personagem", rotulo: "Pet" }] },
  ];
  const { itens: [item] } = compra();
  const itens = ["z0", "z1", "z2"].map((modelo) => ({ ...item, modelo, qtd: 1, preco: 1 }));
  assert.equal((await pedir(compra({ itens, total: 7470 }))).status, 200);
  assert.deepEqual(gravado.itens.map((i) => i.preco), [1990, 2490, 2990]);
  assert.equal(gravado.total, 7470);
  vitrineGravada = { precos: { sem: 2190 } };
  gravado = null;
  assert.equal((await pedir(compra({ itens, total: 7470 }))).status, 409);
  assert.equal(gravado, null);
  assert.ok(!chamadas.some((c) => c.url.includes("/storage/")));
  const loja = (await pedir({ acao: "modelos" })).dados;
  assert.deepEqual(loja.modelos.map((m) => m.preco), [2190, 2490, 2990]);
  assert.ok(loja.filtros.length && loja.padrao === 2990 && Array.isArray(loja.vendidas));
  vitrineGravada = null;
  linhas = antes;
});

test("pedido: a arte do Safari vem em JPEG e é guardada como JPEG", async () => {
  const { itens: [item] } = compra();
  assert.equal((await pedir(compra({ itens: [{ ...item, arte: JPG, foto: null }] }))).status, 200);
  const envio = chamadas.find((c) => c.url.includes("/storage/v1/object/caneca-pedidos/"));
  assert.match(envio.url, /1-arte\.jpg$/);
});

test("pedido com dado errado não grava nem conta; falha ao guardar devolve a contagem", async () => {
  for (const [mudanca, erro] of [
    [{ dados: { ...dados, cpf: "111.111.111-11" } }, /CPF/], [{ dados: { ...dados, cep: "013101000" } }, /CEP/], [{ dados: { ...dados, nome: "Maria" } }, /sobrenome/],
    [{ dados: null }, /nome/], [{ itens: [] }, /vazio/], [{ itens: [{ arte: "QUJD" }] }, /artes/], [{ itens: Array(9).fill({ arte: WEBP }) }, /8 artes/],
  ]) {
    const r = await pedir(compra(mudanca));
    assert.equal(r.status, 400);
    assert.match(r.dados.erro, erro);
    assert.equal(chamadas.length, 0);
  }
  falhaNoArquivo = true;
  assert.equal((await pedir(compra())).status, 502);
  falhaNoArquivo = false;
  assert.deepEqual(contagens().map((c) => c.p_passo), [1, -1]);
});

test("e-mail do pedido: sai com a chave ligada, sem texto livre do cliente, e falha não derruba o pedido", async () => {
  await pedir(compra());
  assert.equal(cartas.length, 0, "sem chave nada sai");
  env.RESEND_API_KEY = "re_teste";
  const golpe = compra({ dados: { ...dados, nome: "http://golpe.example Ganhou" }, itens: [{ ...compra().itens[0], titulo: "PREMIO http://golpe.example", resumo: ["http://golpe.example"] }] });
  const r = await pedir(golpe);
  assert.equal(r.dados.email, true);
  assert.deepEqual(cartas[0].to, ["maria@exemplo.com"]);
  assert.match(cartas[0].subject, /Recebemos o seu pedido: pedido 1001/);
  assert.match(cartas[0].text, new RegExp(`#pedido/${r.dados.id}`));
  assert.doesNotMatch(JSON.stringify(cartas[0]), /golpe|PREMIO|52998224725|Paulista/);
  assert.equal(gravado.emails[0].ok, true);
  resend = () => { throw new TypeError("caiu"); };
  const s = await pedir(compra());
  assert.equal(s.status, 200);
  assert.equal(s.dados.email, false);
  assert.equal(gravado.emails[0].ok, false);
  delete env.RESEND_API_KEY;
});

test("canecas relacionadas: tags, depois categoria e título; completa com as outras, sem repetir a aberta", () => {
  const m = (id, titulo, categoria, tags) => ({ id, titulo, categoria, tags });
  const todas = [m("a", "Beach", "Paisagens", ["mar"]), m("b", "Ovos", "Engraçadas", []), m("c", "Clean Ocean", "Paisagens", ["golfinho", "Mar"]),
    m("d", "Montanha", "Paisagens", []), m("e", "Gato no mar", "", ["mar"]), m("f", "Frida", "Famosos", null)];
  assert.deepEqual(relacionadas(todas, todas[2]).map((x) => x.id), ["a", "e", "d", "b"]);
  assert.deepEqual(relacionadas(todas, todas[5], 2).map((x) => x.id), ["a", "b"]);
  assert.deepEqual(relacionadas([todas[0]], todas[0]), []);
});

const DADOS = { nome: "Maria Silva", cpf: "52998224725", whatsapp: "65999990000", email: "m@exemplo.com", cep: "01310100", rua: "A", numero: "1", bairro: "B", cidade: "C", uf: "SP" };
const compraDe = (qtd, mais = {}) => ({ acao: "pedir", aparelho, dados: DADOS, itens: [{ modelo: "c1", qtd, arte: WEBP, medidas: { largura: 230, altura: 95 }, resumo: [] }], ...mais });
const CANECA = [{ id: "c1", titulo: "Pronta", categoria: "", tags: [], medidas: null, personalizar: [] }]; // R$ 19,90

test("pedido com cupom e presente: o servidor faz a conta e guarda o que valeu", async () => {
  linhas = CANECA;
  vendasGravadas = { faixas: [{ quantas: 5, desconto: 20 }], presente: 900 };
  outras.cupons = [{ codigo: "DEZ", tipo: "porcento", valor: 10, minimo: 0, limite: 2, por_cliente: 1, vence: null, ativo: true }];
  let r = await pedir(compraDe(2, { cupom: "dez", presente: { mensagem: " Feliz " }, total: 3980 - 398 + 900 }));
  assert.equal(r.status, 200, r.dados.erro);
  assert.deepEqual([gravado.total, gravado.frete, gravado.extras], [4482, null, { subtotal: 3980, desconto: 398, motivo: "Cupom DEZ", cupom: "DEZ", presente: { valor: 900, mensagem: "Feliz" } }]);
  assert.equal((await pedir(compraDe(2, { cupom: "DEZ", total: 3980 }))).status, 409, "conta diferente da do site avisa");
  r = await pedir(compraDe(5, { cupom: "DEZ" })); // a faixa é melhor: o cupom não é gasto
  assert.deepEqual([gravado.extras.desconto, gravado.extras.cupom], [1990, null]);
  usosDoCupom = [{ cpf: DADOS.cpf }];
  assert.match((await pedir(compraDe(2, { cupom: "DEZ" }))).dados.erro, /já usou/);
  usosDoCupom = [{ cpf: "1" }, { cpf: "2" }];
  assert.equal((await pedir(compraDe(2, { cupom: "DEZ" }))).status, 410);
  usosDoCupom = [];
  assert.deepEqual((await pedir({ acao: "cupom", codigo: "dez" })).dados.cupom, { codigo: "DEZ", tipo: "porcento", valor: 10, minimo: 0, novo: false });
  assert.equal((await pedir({ acao: "cupom", codigo: "NADA" })).status, 404);
  outras.cupons[0].novo = jaComprou = true; // só na primeira compra
  assert.match((await pedir(compraDe(2, { cupom: "DEZ" }))).dados.erro, /primeira compra/);
  jaComprou = false;
  assert.equal((await pedir(compraDe(2, { cupom: "DEZ" }))).status, 200);
  outras.cupons[0].novo = false;
  outras.cupons[0].vence = "2020-01-01";
  assert.equal((await pedir({ acao: "cupom", codigo: "DEZ" })).status, 410);
  outras.cupons = [];
  vendasGravadas = null;
});

test("avaliação só de pedido entregue, uma por caneca; datas conferidas", async () => {
  linhas = CANECA;
  const { id } = (await pedir(compraDe(1))).dados;
  const nota = { acao: "avaliar", id, modelo: "c1", nota: 5, texto: "Linda" };
  assert.equal((await pedir(nota)).status, 409);
  gravado.situacao = "entregue";
  for (const erro of [{ nota: 6 }, { nota: "x" }, { modelo: "outra" }, { foto: "QUJD" }]) assert.equal((await pedir({ ...nota, ...erro })).status, 400, JSON.stringify(erro));
  assert.equal((await pedir({ ...nota, foto: JPG })).status, 200);
  const [a] = outras.avaliacoes;
  assert.deepEqual([a.nome, a.nota, a.teste, a.titulo], ["Maria", 5, true, "Pronta"]);
  assert.match(a.foto, /avaliacao-\w+\.jpg$/);
  assert.equal((await pedir(nota)).status, 409);
  for (const d of [{ nome: "", dia: 1, mes: 1 }, { nome: "Lia", dia: 31, mes: 2 }]) assert.equal((await pedir({ acao: "data", id, ...d })).status, 400);
  assert.equal((await pedir({ acao: "data", id, nome: "Lia", dia: 29, mes: 2 })).dados.datas.length, 1);
  assert.equal((await pedir({ acao: "acompanhar", id })).dados.datas[0].nome, "Lia");
  outras.avaliacoes = []; outras.datas = [];
});

test("orçamento e carrinho parado: confere o contato, e o título vem do cadastro", async () => {
  const o = { acao: "orcamento", nome: "Zé", whatsapp: "(65) 99999-0000", quantidade: 50, para_quando: "2027-05-01" };
  assert.equal((await pedir(o)).status, 200);
  assert.deepEqual([outras.orcamentos[0].whatsapp, outras.orcamentos[0].quantidade], ["65999990000", 50]);
  for (const erro of [{ nome: "" }, { whatsapp: "1" }, { quantidade: 1 }, { email: "x" }, { para_quando: "ontem" }]) assert.equal((await pedir({ ...o, ...erro })).status, 400, JSON.stringify(erro));
  linhas = [{ id: "caneca-01", titulo: "Pronta" }];
  const c = { acao: "carrinho", aparelho, nome: "Zé", whatsapp: "65999990000", itens: [{ modelo: "caneca-01", qtd: 2, titulo: "recado" }], total: 3980 };
  assert.equal((await pedir(c)).status, 200);
  assert.deepEqual(outras.carrinhos[0].itens, [{ modelo: "caneca-01", qtd: 2, titulo: "Pronta" }]);
  await pedir({ acao: "carrinho", aparelho, desistir: true });
  assert.deepEqual(outras.carrinhos, []);
  assert.equal((await pedir({ ...c, whatsapp: "" })).status, 400);
  assert.equal((await pedir({ acao: "visita", modelo: "x'y" })).status, 400);
  assert.equal((await pedir({ acao: "visita" })).status, 200);
});

test("arte para empresa: entende, pesquisa quando precisa, desenha, e a falha devolve a vez", async () => {
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 1]).toString("base64");
  const nova = { acao: "arte_de_empresa", aparelho, tipo: "cidade", area: "advocacia", cidade: "Cuiabá, MT" };
  let resposta = { recusar: false, traco: "cordel", escrito: "", cena: "The Cuiabá river and a viola de cocho", frases: [], aviso: "" };
  const leitura = () => perguntas().at(-1).text.format.schema.required[0] === "textos";
  let lido = ["Cuiabá"]; // o que a IA lê na arte pronta
  const ok = (url) => (url.includes("responses") && leitura() ? Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify({ textos: lido }) }] }] }) : url.includes("responses") ? Response.json({ output: [{ type: "web_search_call" }, { content: [{ type: "output_text", text: JSON.stringify(resposta) }] }] }) : Response.json({ data: [{ b64_json: "UklGRg==" }] }));
  const perguntas = () => chamadas.filter((c) => c.url.includes("responses")).map((c) => JSON.parse(c.corpo));
  const olhou = () => perguntas()[0].input[0].content.length > 1, desenho = () => chamadas.find((c) => /images\/(generations|edits)/.test(c.url));
  openai = ok;
  const { status, dados } = await pedir(nova);
  assert.equal(status, 200, JSON.stringify(dados));
  assert.match(dados.arte.id, /^[0-9a-f-]{36}$/);
  assert.equal(contagens()[0].p_passo, 1);
  assert.equal(perguntas()[0].tools[0].type, "web_search");
  assert.match(JSON.parse(desenho().corpo).prompt, /woodcut[\s\S]*viola de cocho/);
  assert.equal(outras.empresas.at(-1).tipo, "cidade");
  assert.equal(outras.cidades.at(-1).chave, "arte:cuiaba-mt");
  await pedir(nova);
  assert.equal(perguntas().length, 1, "a cidade já pesquisada não pesquisa de novo: só lê a arte");

  // a foto da pessoa vai só para quem desenha; a imagem, para os dois
  for (const [mais, viu, editou] of [[{ tipo: "pessoa", nome: "Ana", estilo: "realista", clima: "animada" }, false, true], [{ tipo: "imagem" }, true, true]]) {
    assert.equal((await pedir({ ...nova, ...mais, imagens: [JPEG] })).status, 200);
    assert.deepEqual([olhou(), desenho().url.endsWith("edits")], [viu, editou], mais.tipo);
  }
  // só o nome com decoração: nem passa pela IA de texto antes. Se a letra sai errada, desenha mais uma vez e avisa
  const desenhos = () => chamadas.filter((c) => /images\/generations/.test(c.url)).length, soNome = { ...nova, tipo: "soNome", nome: "Ana", enfeite: "floral" };
  lido = ["Ana"];
  let feito = await pedir(soNome);
  assert.deepEqual([feito.dados.arte.escrito, feito.dados.arte.aviso, desenhos(), perguntas().length, outras.empresas.at(-1).traco], ["Ana", "", 1, 1, "floral"]);
  lido = ["Anna"];
  feito = await pedir(soNome);
  assert.deepEqual([desenhos(), /Confira as letras/.test(feito.dados.arte.aviso)], [2, true]);
  // a logo refeita volta direto, sem passar pela IA de texto nem ficar guardada
  const antes = outras.empresas.length, logo = await pedir({ ...nova, tipo: "logo", proporcao: 3, imagens: [JPEG] });
  assert.equal(logo.dados.arte.imagem, "UklGRg==");
  assert.equal(perguntas().length, 0);
  assert.ok(desenho().url.endsWith("edits"));
  assert.equal(outras.empresas.length, antes);
  assert.ok(!chamadas.some((c) => c.url.includes("/storage/")));
  resposta = { ...resposta, frases: [{ texto: "Viver é muito perigoso", autor: "Guimarães Rosa" }] };
  assert.deepEqual((await pedir({ ...nova, tipo: "frase", assunto: "famosa" })).dados.arte.frases, resposta.frases);
  assert.deepEqual((await pedir({ ...nova, tipo: "frase", frase: "A minha" })).dados.arte.frases, []);

  openai = (url) => (url.includes("responses") && !perguntas().at(-1).tools ? ok(url) : url.includes("responses") ? Response.json({ error: { code: "x" } }, { status: 500 }) : ok(url));
  lido = ["Cuiabá"];
  assert.equal((await pedir({ ...nova, pedido: "a festa" })).status, 200, "sem a pesquisa, segue com o que a IA sabe");
  assert.equal(perguntas().length, 3);
  for (const ruim of [{ cidade: "" }, { tipo: "x" }, { tipo: "pessoa", pedido: "de azul" }, { tipo: "imagem", imagens: ["x"] }]) assert.equal((await pedir({ ...nova, ...ruim })).status, 400);
  assert.ok(!chamouIA());
  openai = ok;
  resposta = { ...resposta, recusar: true };
  assert.equal((await pedir({ ...nova, pedido: "algo ruim" })).status, 400);
  assert.equal(contagens().at(-1).p_passo, -1);
  resposta = { ...resposta, recusar: false };
  openai = (url) => (url.includes("responses") ? ok(url) : Response.json({ error: { code: "x" } }, { status: 500 }));
  assert.equal((await pedir(nova)).status, 502);
  assert.equal(contagens().at(-1).p_passo, -1);
  cheia = "empresas";
  assert.equal((await pedir(nova)).status, 429);
  assert.ok(!chamouIA());
});

test("pedido em lote: a quantidade é a de nomes, a arte sem nome vai junto e lista ruim não grava", async () => {
  const { itens: [item] } = compra(), lugar = { x: 140, y: 20, w: 60, h: 30, letra: "elegante", letra2: "moderna", cor: "#112233", cor2: "#333333", frase: "" };
  const comNomes = (nomes) => compra({ itens: [{ ...item, modelo: "sua-marca", qtd: 1, foto: null, nomes }] });
  const { status, dados } = await pedir(comNomes({ base: WEBP, lugar, lista: [{ nome: "Ana", cargo: "Vendas", qtd: 2 }, { nome: "Zé", cargo: "", qtd: 1 }] }));
  assert.equal(status, 200, JSON.stringify(dados));
  assert.equal(gravado.itens[0].qtd, 3);
  assert.match(gravado.itens[0].nomes.base, /1-base\.webp$/);
  assert.deepEqual(gravado.itens[0].nomes.lista.map((p) => p.nome), ["Ana", "Zé"]);
  assert.equal(chamadas.filter((c) => c.url.includes("/storage/v1/object/caneca-pedidos/")).length, 2);
  assert.doesNotMatch(JSON.stringify((await pedir({ acao: "acompanhar", id: dados.id })).dados), /base\.webp/);
  gravado = null;
  for (const ruim of [{ base: WEBP, lugar, lista: [] }, { base: "x", lugar, lista: [{ nome: "Ana" }] }, { base: WEBP, lugar: null, lista: [{ nome: "Ana" }] }]) assert.equal((await pedir(comNomes(ruim))).status, 400);
  assert.equal(gravado, null);
});
