// Loja pública do Caneca Fácil: mostra os modelos e personaliza a arte.
// O pedido para a IA é montado aqui, com os campos que o admin assinalou: o site só manda as respostas e as imagens.
// As regras de modelo e de pedido são as mesmas do site, importadas de lá.

import { MAX_TOTAL } from "../../../site/lib/medidas.js"; // o mesmo teto que o site usa ao calcular o tamanho
import { erroNasRespostas, montarPersonalizacao, normalizarCampos } from "../../../site/lib/modelo.js";
import { SUA_MARCA, ajustarQtd } from "../../../loja/carrinho.js";
import { dataValida } from "../../../loja/datas.js";
import { MAX_MENSAGEM, calcular, codigoDeCupom } from "../../../loja/ofertas.js";
import { ARTES_POR_DIA, arquivoDaArte, lerChave, lerPedidoDeArte } from "../../../loja/artes-prontas.js";
import { CIDADES } from "../../../loja/cidades.js";
import { contarNomes, normalizarNomes } from "../../../loja/nomes.js";
import { PIXELS, lerCidade, perguntaDaCidade, promptDaArte } from "./artes.js";
import { MAX_ARTES, conferirDados, digitos, lojaNoRodape, paraCliente } from "../../../loja/pedido.js";
import { autorizada } from "../../../loja/nota.js";
import { Erro, atender, banco, bancoTudo, chaveOpenAI, conexao, contar, env, guardarArte, guardarPublico, linksDasArtes, sortear, texto } from "../_comum/base.ts";
import { acoesDaConta } from "../_comum/conta.ts";
import { avisarCliente, avisarLoja } from "../_comum/email.ts";
import { cotar } from "../_comum/frete.ts";
import { linksDaNota } from "../_comum/nota.ts";
import { type Cartao, chaveDoCartao, conferirPagamento, criarCobranca, gerarPix, pagarComCartao, pixValendo, pagamentoLigado } from "../_comum/pagamento.ts";
import { lerAjustes, lerVendidas } from "../_comum/vitrine.ts";
import { precoDe } from "../../../site/lib/vitrine.js";

const MODELO_IA = "gpt-image-2.6-flare";
const MODELO_DE_TEXTO = "gpt-6-luna";
const LIMITES_EMPRESAS = { conexao: 12, loja: 60 }; // artes novas para empresas por dia, além do limite de cada aparelho
const LIMITES = { aparelho: 3, conexao: 9, loja: 60 }; // personalizações por dia
const LIMITES_PEDIDO = { aparelho: 5, conexao: 15, loja: 100 }; // pedidos por dia
const MAX_BYTES_IMAGEM = 8 * 1024 * 1024;
const campo = (tipo: string, rotulo: string, atual: string, [x, y, w, h]: number[], instrucao: string, obrigatorio = true) =>
  ({ id: tipo + rotulo.length, tipo, rotulo, atual, instrucao, obrigatorio, area: { x, y, w, h } });
const FOTO = "Envie uma foto de rosto, de frente e bem iluminada, ou descreva.";
const exemplo = (id: string, titulo: string, categoria: string, tags: string[], personalizar: unknown[]) =>
  ({ id, titulo, categoria, tags, personalizar, medidas: { largura: 210, altura: 95 }, arte: `geradas/${id}.webp`, miniatura: null });

/** Aparecem só enquanto nenhuma arte da Vitrine estiver marcada como modelo. */
const EXEMPLOS = [
  exemplo("my0wbzbd-3739c91d", "Te amo, pet", "Pets", ["cachorro", "gato"], [
    campo("frase", "Frase", "Te amo, Thor", [0.47, 0.2, 0.48, 0.66], "Curta fica melhor, como: Te amo, Thor."),
    campo("personagem", "Seu pet", "vira-lata caramelo de coleira azul", [0.09, 0.04, 0.35, 0.96], "Envie uma foto bem iluminada do seu pet ou descreva.")]),
  exemplo("my0wb42x-17cb59cf", "Mãe com flores", "Família", ["mãe", "filha", "dia das mães"], [
    campo("nome", "Nome do filho ou da filha", "Alice", [0.51, 0.58, 0.44, 0.4], "Vai depois de “Mãe da”."),
    campo("personagem", "Mãe e filha", "mãe abraçando a filha", [0.04, 0, 0.42, 1], FOTO, false)]),
  exemplo("my0wb41d-9d3ebee8", "Professora nota 10", "Profissões", ["professora", "escola"], [
    campo("nome", "Nome", "Camila", [0.43, 0.47, 0.48, 0.34], "Vai depois de “Profe”."),
    campo("personagem", "Professora ou professor", "professora de óculos e casaco amarelo", [0.02, 0, 0.3, 1], FOTO, false)]),
  exemplo("my0wb45c-f3f4f8cc", "Festa dos dinossauros", "Infantil", ["aniversário", "criança"], [
    campo("nome", "Nome", "Davi", [0.27, 0.34, 0.51, 0.52], "Nomes curtos ficam maiores.")]),
  exemplo("my0wb4p8-477b6055", "Rei do churrasco", "Família", ["avô", "pai", "dia dos pais"], [
    campo("nome", "Nome", "Zeca", [0.38, 0.33, 0.47, 0.42], "Vai depois de “Vô”."),
    campo("personagem", "Churrasqueiro", "senhor de bigode branco, chapéu e avental vermelho", [0, 0, 0.38, 1], FOTO, false)]),
];

type Modelo = { id: string; titulo: string; categoria: string; tags: string[]; personalizar: unknown; medidas: { largura: number; altura: number }; arte: string; miniatura: string | null; fotos?: string[]; preco_proprio?: number | null };

async function lerModelos(): Promise<Modelo[]> {
  const linhas = await bancoTudo("caneca_facil_artes?select=id,titulo,categoria,outras_categorias,tags,personalizar,medidas,fotos:fotos_loja,preco_proprio:preco&modelo=is.true&excluida_em=is.null&order=criado_em.desc,id");
  if (!linhas.length) return EXEMPLOS;
  return linhas.map((l: Modelo) => ({ ...l, medidas: l.medidas ?? { largura: 210, altura: 95 }, arte: `${l.id}/arte.webp`, miniatura: `${l.id}/miniatura.webp` }));
}

/** Os modelos como o cliente vê, já com o preço de cada um. */
async function lerLoja() {
  const [linhas, { vitrine, vendas, loja }] = await Promise.all([lerModelos(), lerAjustes()]);
  const modelos = linhas.map((l) => {
    const { preco_proprio, ...m } = { ...l, personalizar: normalizarCampos(l.personalizar) };
    return { ...m, preco: precoDe({ ...m, preco_proprio }, vitrine) };
  });
  return { modelos, vitrine, vendas, loja };
}

/** Os filtros vão só com o que a loja usa; `padrao` é o preço de uma caneca que saiu da loja e ainda está num carrinho. */
async function mostrarLoja() {
  const [{ modelos, vitrine, vendas, loja }, vendidas, avaliacoes] = await Promise.all([lerLoja(), lerVendidas(),
    banco("caneca_facil_avaliacoes?select=modelo,titulo,nome,nota,texto,foto:foto_publica,em:criado_em&publica=is.true&order=criado_em.desc&limit=300")]);
  return { modelos, vendas, contato: lojaNoRodape(loja), pagamento: pagamentoLigado() ? { cartao: chaveDoCartao() } : null, avaliacoes, filtros: vitrine.filtros.filter((f: { ativo: boolean }) => f.ativo), vendidas: vendidas.slice(0, 200), padrao: vitrine.precos.dois };
}

function lerAparelho(v: unknown) {
  if (typeof v !== "string" || !/^[0-9a-f-]{36}$/.test(v)) throw new Erro(400, "Atualize a página e tente de novo.");
  return "ap:" + v;
}

async function restantes(aparelho: string) {
  const dia = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const [linha] = await banco(`caneca_facil_loja_uso?select=total&dia=eq.${dia}&chave=eq.${aparelho}`);
  return Math.max(0, LIMITES.aparelho - (linha?.total ?? 0));
}

function lerImagens(lista: unknown, quantas: number): File[] {
  if (!Array.isArray(lista) || lista.length !== quantas) throw new Erro(400, "Faltou uma imagem. Atualize a página e tente de novo.");
  return lista.map((base64, i) => {
    if (typeof base64 !== "string" || base64.length > MAX_BYTES_IMAGEM * 1.4) throw new Erro(400, "Foto grande demais.");
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)); } catch { throw new Erro(400, "Foto inválida."); }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Erro(400, "Foto inválida."); // o site sempre manda JPEG
    return new File([bytes as BlobPart], `imagem-${i + 1}.jpg`, { type: "image/jpeg" });
  });
}

function lerTamanho(tamanho: unknown): string {
  const m = typeof tamanho === "string" && /^(\d{3,4})x(\d{3,4})$/.exec(tamanho);
  if (!m || +m[1] % 16 || +m[2] % 16 || +m[1] * +m[2] > MAX_TOTAL) throw new Erro(400, "Tamanho inválido.");
  return m[0];
}

async function desenhar(prompt: string, tamanho: string, imagens: File[]): Promise<string> {
  const opcoes = { model: MODELO_IA, prompt, size: tamanho, quality: "low", output_format: "webp", output_compression: "95", background: "opaque", n: "1" };
  const cabecalhos: Record<string, string> = { Authorization: "Bearer " + await chaveOpenAI() };
  let body: BodyInit;
  if (imagens.length) {
    const form = new FormData();
    for (const [nome, valor] of Object.entries(opcoes)) form.set(nome, valor);
    for (const img of imagens) form.append("image[]", img);
    body = form;
  } else {
    cabecalhos["Content-Type"] = "application/json";
    body = JSON.stringify({ ...opcoes, output_compression: 95, n: 1 });
  }
  const r = await fetch(`https://api.openai.com/v1/images/${imagens.length ? "edits" : "generations"}`, { method: "POST", headers: cabecalhos, body, signal: AbortSignal.timeout(110_000) })
    .catch(() => { throw new Erro(504, "O desenho demorou demais, e a tentativa não foi gasta. Tente de novo."); });
  const corpo = await r.json().catch(() => ({}));
  const imagem = corpo.data?.[0]?.b64_json;
  if (r.ok && imagem) return imagem;
  console.error("[caneca-loja] openai", r.status, r.headers.get("x-request-id"), corpo.error?.code);
  throw new Erro(502, corpo.error?.code === "moderation_blocked"
    ? `Não podemos criar essa arte. ${imagens.length ? "Mude o texto ou a foto." : "Mude a ideia."}`
    : "Não deu certo desta vez, e a tentativa não foi gasta. Tente de novo.");
}

async function personalizar(pedido: Record<string, unknown>, req: Request) {
  const modelo = (await lerModelos()).find((m) => m.id === pedido.modelo);
  if (!modelo) throw new Erro(404, "Este modelo saiu da loja.");
  const campos = normalizarCampos(modelo.personalizar);
  if (!campos.length) throw new Erro(400, "Esta caneca é vendida como está. Atualize a página.");
  const respostas = Object.fromEntries(campos.map((c: { id: string }) => {
    const r = (pedido.respostas as Record<string, { texto?: unknown; foto?: unknown; tirar?: unknown; quem?: unknown }> | undefined)?.[c.id];
    return [c.id, { texto: typeof r?.texto === "string" ? r.texto : "", foto: r?.foto === true, tirar: r?.tirar === true, quem: typeof r?.quem === "string" ? r.quem : "" }];
  }));
  const problema = erroNasRespostas(campos, respostas);
  if (problema) throw new Erro(400, problema);
  const { prompt, fotos, original } = montarPersonalizacao(campos, respostas);
  const imagens = lerImagens(pedido.imagens, 1 + fotos.length + (original ? 1 : 0));
  const tamanho = lerTamanho(pedido.tamanho);
  const aparelho = lerAparelho(pedido.aparelho);
  const limites = { [aparelho]: LIMITES.aparelho, ["ip:" + await conexao(req)]: LIMITES.conexao, loja: LIMITES.loja };
  const cheia = await contar(limites);
  if (cheia) throw new Erro(429, cheia === "loja" ? "A loja chegou ao limite de personalizações de hoje. Volte amanhã." : "Você usou as tentativas de hoje. Amanhã tem mais.");
  try {
    const imagem = await desenhar(prompt, tamanho, imagens);
    return { imagem, tipo: "image/webp", restantes: await restantes(aparelho).catch(() => null) };
  } catch (erro) {
    await contar(limites, -1).catch(() => {}); // sem arte, a tentativa volta
    throw erro;
  }
}

// ---------- artes para empresas ----------
/** As artes prontas de uma cidade, de uma área ou de um enfeite: [{ id, traco }], da mais nova para a mais antiga. */
async function artesDeEmpresas(pedido: Record<string, unknown>) {
  const chave = lerChave(pedido.tipo, pedido.chave, CIDADES);
  if (!chave) throw new Erro(400, "Escolha a arte de novo.");
  return { artes: await banco(`caneca_facil_empresas_artes?select=id,traco&tipo=eq.${pedido.tipo}&chave=eq.${chave}&escondida_em=is.null&order=criada_em.desc&limit=24`) };
}

/** Os modelos que o robô fez para a página de empresas (loja/modelos-empresas.js), do mais novo para o mais antigo. */
async function modelosDeEmpresas() {
  const linhas = await banco("caneca_facil_empresas_modelos?select=id,titulo,area:pauta->>area,formato:pauta->>formato,fotos,dados&situacao=eq.pronta&escondido_em=is.null&order=criado_em.desc&limit=120");
  return { modelos: linhas };
}

/** O que existe na cidade. Perguntado uma vez só; se a IA de texto falhar, o desenho sai com o que a de imagem sabe. */
async function conhecerCidade(chave: string) {
  const { nome, uf } = CIDADES.get(chave)!;
  const [guardada] = await banco(`caneca_facil_cidades?select=dados&chave=eq.${chave}`);
  if (guardada) return { nome, uf, ...lerCidade(guardada.dados) };
  try {
    const { texto: pergunta, esquema } = perguntaDaCidade(nome, uf);
    const r = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { Authorization: "Bearer " + await chaveOpenAI(), "Content-Type": "application/json" }, signal: AbortSignal.timeout(40_000),
      body: JSON.stringify({ model: MODELO_DE_TEXTO, store: false, reasoning: { effort: "low" }, input: pergunta, text: { format: { type: "json_schema", name: "cidade", strict: true, schema: esquema } } }),
    });
    const corpo = await r.json();
    if (!r.ok) throw new Error(`${r.status} ${corpo.error?.code}`);
    const saida = (corpo.output ?? []).flatMap((o: { content?: Array<{ type: string; text?: string }> }) => o.content ?? []).find((c: { type: string }) => c.type === "output_text")?.text;
    const dados = lerCidade(JSON.parse(saida));
    await banco("caneca_facil_cidades", { chave, dados }).catch(() => {}); // dois pedidos juntos: vale o primeiro
    return { nome, uf, ...dados };
  } catch (erro) {
    console.error("[caneca-loja] cidade", chave, (erro as Error).message);
    return { nome, uf, marcos: [], clima: "" };
  }
}

async function criarArteDeEmpresa(pedido: Record<string, unknown>, req: Request) {
  const p = lerPedidoDeArte(pedido, CIDADES);
  if (!p) throw new Erro(400, pedido.tipo === "livre" ? "Escreva a sua ideia com mais detalhes." : "Escolha a arte de novo.");
  const aparelho = "emp" + lerAparelho(pedido.aparelho);
  const limites = { [aparelho]: ARTES_POR_DIA, ["empip:" + await conexao(req)]: LIMITES_EMPRESAS.conexao, empresas: LIMITES_EMPRESAS.loja };
  const cheia = await contar(limites);
  if (cheia) throw new Erro(429, cheia === "empresas" ? "A loja chegou ao limite de artes novas de hoje. Escolha uma das prontas ou volte amanhã." : "Você já criou as artes novas de hoje. Escolha uma das prontas ou volte amanhã.");
  try {
    const imagem = await desenhar(promptDaArte(p, p.tipo === "cidade" ? await conhecerCidade(p.chave!) : undefined), PIXELS.tamanho, []);
    const id = crypto.randomUUID();
    await guardarPublico(arquivoDaArte(id), Uint8Array.from(atob(imagem), (c) => c.charCodeAt(0)));
    await banco("caneca_facil_empresas_artes", { id, tipo: p.tipo, chave: p.chave, traco: p.traco });
    return { arte: { id, traco: p.traco } };
  } catch (erro) {
    await contar(limites, -1).catch(() => {});
    throw erro;
  }
}

// ---------- frete ----------
async function verFrete(pedido: Record<string, unknown>, req: Request) {
  const cep = String(pedido.cep ?? "").replace(/\D/g, "");
  if (cep.length !== 8) throw new Erro(400, "Confira o CEP: são 8 números.");
  if (await contar({ ["fip:" + await conexao(req)]: 100 })) throw new Erro(429, "Muitas consultas de frete hoje. Tente de novo amanhã.");
  const { vitrine, loja } = await lerAjustes();
  return { opcoes: await cotar(cep, ajustarQtd(Number(pedido.quantas)), vitrine.precos.sem, loja), pagamento: pagamentoLigado() };
}

// ---------- pedidos ----------
/** Arte em WebP, ou em JPEG quando vem do Safari. */
function lerArte(base64: unknown): { bytes: Uint8Array; tipo: string } {
  try {
    if (typeof base64 !== "string" || base64.length > 5 * 1024 * 1024 * 1.33) throw 0;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return { bytes, tipo: "image/jpeg" };
    if (String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12)) !== "RIFFWEBP") throw 0;
    return { bytes, tipo: "image/webp" };
  } catch { throw new Erro(400, "Uma das artes não pôde ser enviada. Tire ela do carrinho e crie de novo."); }
}

async function fazerPedido(pedido: Record<string, unknown>, req: Request) {
  const { cliente, endereco, erro } = conferirDados(pedido.dados);
  if (erro) throw new Erro(400, erro);
  const lista = Array.isArray(pedido.itens) ? pedido.itens : [];
  if (!lista.length) throw new Erro(400, "O carrinho está vazio.");
  if (lista.length > MAX_ARTES) throw new Erro(400, `São no máximo ${MAX_ARTES} artes diferentes por pedido.`);
  const id = sortear();
  const arquivos: Array<[string, { bytes: Uint8Array; tipo: string }]> = [];
  const itens = lista.map((i, n) => {
    const daArte = lerArte(i?.arte);
    const arte = `${id}/${n + 1}-arte.${daArte.tipo === "image/jpeg" ? "jpg" : "webp"}`;
    arquivos.push([arte, daArte]);
    const foto = i.foto ? `${id}/${n + 1}-foto.webp` : null;
    if (foto) arquivos.push([foto, lerArte(i.foto)]);
    const { largura, altura } = i.medidas ?? {};
    const nomes = i.nomes ? normalizarNomes(i.nomes) : null;
    if (i.nomes && !nomes) throw new Erro(400, "Não consegui ler a lista de nomes. Tire ela do carrinho e monte de novo.");
    let base = null; // a arte sem o nome: a oficina imprime uma caneca para cada pessoa
    if (nomes) {
      const daBase = lerArte(i.nomes.base);
      base = `${id}/${n + 1}-base.${daBase.tipo === "image/jpeg" ? "jpg" : "webp"}`;
      arquivos.push([base, daBase]);
    }
    const medidas = [largura, altura].every((v) => Number.isFinite(v) && v >= 20 && v <= 400) ? { largura, altura } : { largura: 210, altura: 95 };
    return {
      modelo: texto(i.modelo, 40), titulo: "Caneca personalizada", qtd: nomes ? contarNomes(nomes.lista) : ajustarQtd(i.qtd), medidas, arte, foto,
      ...(nomes && { nomes: { base, ...nomes } }),
      resumo: (Array.isArray(i.resumo) ? i.resumo : []).slice(0, 12).map((r: unknown) => texto(r, 400)).filter(Boolean),
    };
  });
  // o título e o preço vêm do nosso cadastro, não do navegador
  const { modelos, vitrine, vendas } = await lerLoja();
  const prontos = itens.map((i) => {
    const m = modelos.find((x) => x.id === i.modelo);
    return { ...i, titulo: m?.titulo ?? (i.modelo === SUA_MARCA.modelo ? SUA_MARCA.titulo : i.titulo), preco: m?.preco ?? vitrine.precos.dois };
  });
  const cupom = pedido.cupom ? await lerCupom(pedido.cupom, cliente) : null;
  const querPresente = pedido.presente && typeof pedido.presente === "object" && vendas.presente !== null;
  const conta = calcular(prontos, { vendas, cupom, presente: Boolean(querPresente) });
  const { total } = conta;
  if (Number.isFinite(pedido.total) && pedido.total !== total) throw new Erro(409, "Um preço ou desconto mudou. Atualize a página para ver o valor novo antes de finalizar.");
  // o frete é cotado de novo aqui; se o Melhor Envio não responder, o pedido entra com o frete a calcular
  const opcoes = (await cotar(endereco.cep, prontos.reduce((s, i) => s + i.qtd, 0), vitrine.precos.sem, (await lerAjustes()).loja) ?? []).map((o) => ({ ...o, valor: o.preco }));
  const pedida = pedido.frete as { id?: unknown; valor?: unknown } | undefined;
  const escolhida = opcoes.find((o) => o.id === pedida?.id);
  if (opcoes.length && (!escolhida || escolhida.valor !== pedida?.valor)) throw new Erro(409, "O frete mudou. Confira o valor do frete e finalize de novo.");
  const extras = {
    ...(escolhida && { frete: { id: escolhida.id, nome: escolhida.nome, prazo: escolhida.prazo } }),
    subtotal: conta.subtotal, desconto: conta.desconto, motivo: conta.motivo,
    // só conta como usado o cupom que deu alguma coisa
    cupom: cupom && conta.motivo === `Cupom ${cupom.codigo}` ? cupom.codigo : null,
    presente: querPresente ? { valor: conta.embalagem, mensagem: texto((pedido.presente as Record<string, unknown>).mensagem, MAX_MENSAGEM) } : null,
  };
  const limites = {
    ["p" + lerAparelho(pedido.aparelho)]: LIMITES_PEDIDO.aparelho, ["pip:" + await conexao(req)]: LIMITES_PEDIDO.conexao, pedidos: LIMITES_PEDIDO.loja,
  };
  if (await contar(limites)) throw new Erro(429, "Muitos pedidos hoje. Tente de novo amanhã.");
  try {
    await Promise.all(arquivos.map(([caminho, { bytes, tipo }]) => guardarArte(caminho, bytes, tipo)));
    const [linha] = await banco("caneca_facil_pedidos", {
      id, cliente, endereco, itens: prontos, total, frete: escolhida ? escolhida.valor : null, extras,
      historico: [{ situacao: "novo", em: new Date().toISOString() }],
    });
    await banco(`caneca_facil_carrinhos?id=eq.${pedido.aparelho}`, undefined, "DELETE").catch(() => {});
    // sem o valor do frete não há o que cobrar ainda: a equipe combina
    const cobranca = linha.frete === null ? null : await criarCobranca(id, linha.numero, linha.total + linha.frete, `https://www.canecafacil.com.br/#pedido/${id}`);
    if (cobranca) linha.extras = { ...linha.extras, pagamento: cobranca };
    const [email] = await Promise.all([avisarCliente(linha), !cobranca && avisarLoja(linha)]); // sem cobrança, a equipe precisa agir
    return { id, numero: linha.numero, email: email === "enviado" };
  } catch (erro) {
    await contar(limites, -1).catch(() => {});
    throw erro;
  }
}

// ---------- cupom ----------
type Cupom = { codigo: string; tipo: string; valor: number; minimo: number; limite: number | null; por_cliente: number | null; vence: string | null; novo?: boolean; ativo: boolean };

const hojeEmBrasilia = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
/** O cupom, se ainda vale. Os usos são contados nos pedidos: cancelou ou excluiu, o uso volta. */
async function lerCupom(digitado: unknown, cliente?: { cpf: string; email: string; whatsapp: string }): Promise<Cupom> {
  const codigo = codigoDeCupom(digitado), cpf = cliente?.cpf ?? "";
  const [c]: Cupom[] = codigo.length >= 3 ? await banco(`caneca_facil_cupons?select=*&codigo=eq.${codigo}`) : [];
  if (!c?.ativo) throw new Erro(404, "Este cupom não existe ou não vale mais.");
  if (c.vence && c.vence < hojeEmBrasilia()) throw new Erro(410, "Este cupom venceu.");
  if (c.limite || (c.por_cliente && cpf)) {
    const usos: Array<{ cpf: string }> = await bancoTudo(`caneca_facil_pedidos?select=cpf:cliente->>cpf&extras->>cupom=eq.${codigo}&situacao=neq.cancelado&order=criado_em,id`);
    if (c.limite && usos.length >= c.limite) throw new Erro(410, "Este cupom já foi usado por todos os clientes que podiam usar.");
    if (c.por_cliente && cpf && usos.filter((u) => u.cpf === cpf).length >= c.por_cliente) throw new Erro(410, "Você já usou este cupom.");
  }
  if (c.novo && cliente) {
    const jaComprou = await Promise.all([["cpf", cliente.cpf], ["email", cliente.email], ["whatsapp", cliente.whatsapp]].filter(([, v]) => v)
      .map(([campo, v]) => banco(`caneca_facil_pedidos?select=id&cliente->>${campo}=eq.${encodeURIComponent(v)}&situacao=neq.cancelado&limit=1`)));
    if (jaComprou.some((l) => l.length)) throw new Erro(410, `O cupom ${codigo} é só para a primeira compra, e você já tem um pedido aqui.`);
  }
  return c;
}

async function verCupom(pedido: Record<string, unknown>, req: Request) {
  if (await contar({ ["cup:" + await conexao(req)]: 60 })) throw new Erro(429, "Muitas tentativas de cupom. Tente de novo amanhã.");
  const { codigo, tipo, valor, minimo, novo } = await lerCupom(pedido.codigo);
  return { cupom: { codigo, tipo, valor, minimo, novo: Boolean(novo) } };
}

// ---------- contato, orçamento, carrinho e visitas ----------
function lerContato(p: Record<string, unknown>) {
  const nome = texto(p.nome, 100);
  const whatsapp = digitos(p.whatsapp).replace(/^55(?=\d{10,11}$)/, "");
  const email = texto(p.email, 120).toLowerCase();
  return { nome, whatsapp: /^[1-9]\d{9,10}$/.test(whatsapp) ? whatsapp : "", email: /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(email) ? email : "" };
}

async function pedirOrcamento(pedido: Record<string, unknown>, req: Request) {
  const contato = lerContato(pedido);
  if (!contato.nome) throw new Erro(400, "Escreva o seu nome.");
  if (!contato.whatsapp) throw new Erro(400, "Confira o WhatsApp, com o DDD.");
  if (pedido.email && !contato.email) throw new Erro(400, "Confira o e-mail.");
  const quantidade = Number(pedido.quantidade);
  if (!Number.isInteger(quantidade) || quantidade < 2 || quantidade > 100000) throw new Erro(400, "Escreva quantas canecas você quer.");
  const dia = texto(pedido.para_quando, 10);
  if (dia && !(/^\d{4}-\d\d-\d\d$/.test(dia) && !Number.isNaN(Date.parse(dia)))) throw new Erro(400, "Confira a data.");
  if (await contar({ ["orc:" + await conexao(req)]: 5, orcamentos: 60 })) throw new Erro(429, "Recebemos muitos pedidos de orçamento hoje. Tente de novo amanhã.");
  await banco("caneca_facil_orcamentos", { ...contato, empresa: texto(pedido.empresa, 100), quantidade, para_quando: dia || null, mensagem: texto(pedido.mensagem, 1500) });
  return {};
}

/** Compra começada e não terminada, para a equipe lembrar o cliente. `desistir` apaga. */
async function guardarCarrinho(pedido: Record<string, unknown>, req: Request) {
  const id = lerAparelho(pedido.aparelho).slice(3);
  if (pedido.desistir === true) { await banco(`caneca_facil_carrinhos?id=eq.${id}`, undefined, "DELETE"); return {}; }
  const contato = lerContato(pedido);
  const itens = (Array.isArray(pedido.itens) ? pedido.itens : []).slice(0, 20).map((i) => ({ modelo: texto(i?.modelo, 40), qtd: ajustarQtd(i?.qtd) })).filter((i) => /^[0-9a-z-]{8,40}$/.test(i.modelo));
  if (!contato.nome || !(contato.whatsapp || contato.email) || !itens.length) throw new Erro(400, "Nada para guardar.");
  if (await contar({ ["car:" + id]: 20, ["carip:" + await conexao(req)]: 60 })) return {};
  const artes: Array<{ id: string; titulo: string }> = await banco(`caneca_facil_artes?select=id,titulo&id=in.(${itens.map((i) => i.modelo).join(",")})`);
  const total = Number.isInteger(pedido.total) && (pedido.total as number) >= 0 ? Math.min(pedido.total as number, 10_000_000) : 0;
  const linha = { ...contato, total, mudou_em: new Date().toISOString(), itens: itens.map((i) => ({ ...i, titulo: artes.find((a) => a.id === i.modelo)?.titulo ?? (i.modelo === SUA_MARCA.modelo ? SUA_MARCA.titulo : "Caneca") })) };
  const mudou = await banco(`caneca_facil_carrinhos?id=eq.${id}`, linha, "PATCH");
  // dois salvamentos ao mesmo tempo: o que chegar depois encontra a linha já criada e só atualiza
  if (!mudou.length) await banco("caneca_facil_carrinhos", { id, ...linha }).catch(() => banco(`caneca_facil_carrinhos?id=eq.${id}`, linha, "PATCH"));
  await banco(`caneca_facil_carrinhos?mudou_em=lt.${new Date(Date.now() - 30 * 864e5).toISOString()}`, undefined, "DELETE");
  return {};
}

async function contarVisita(pedido: Record<string, unknown>) {
  const modelo = texto(pedido.modelo, 40);
  if (modelo && !/^[0-9a-z-]{8,40}$/.test(modelo)) throw new Erro(400, "Modelo inválido.");
  await banco("rpc/caneca_facil_visita", { p_modelo: modelo });
  return {};
}

// ---------- depois da compra ----------
async function lerPedido(id: unknown) {
  if (typeof id !== "string" || !/^[0-9a-f]{48}$/.test(id)) throw new Erro(404, "Pedido não encontrado.");
  const [p] = await banco(`caneca_facil_pedidos?select=*&id=eq.${id}`);
  if (!p) throw new Erro(404, "Pedido não encontrado.");
  return p;
}

/** Só quem tem o link de um pedido entregue avalia, uma vez por caneca. A equipe publica depois. */
async function avaliar(pedido: Record<string, unknown>) {
  const p = await lerPedido(pedido.id);
  if (p.situacao !== "entregue") throw new Erro(409, "A avaliação abre depois da entrega.");
  const item = p.itens.find((i: { modelo: string }) => i.modelo === pedido.modelo);
  if (!item) throw new Erro(400, "Esta caneca não é deste pedido.");
  const nota = Number(pedido.nota);
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) throw new Erro(400, "Escolha de 1 a 5 estrelas.");
  if ((await banco(`caneca_facil_avaliacoes?select=id&pedido=eq.${p.id}&modelo=eq.${item.modelo}`)).length) throw new Erro(409, "Você já avaliou esta caneca. Obrigado!");
  let foto = null;
  if (pedido.foto) {
    const { bytes, tipo } = lerArte(pedido.foto);
    foto = `${p.id}/avaliacao-${sortear().slice(0, 8)}.${tipo === "image/jpeg" ? "jpg" : "webp"}`;
    await guardarArte(foto, bytes, tipo);
  }
  await banco("caneca_facil_avaliacoes", { pedido: p.id, modelo: item.modelo, titulo: item.titulo, nome: p.cliente.nome.split(" ")[0], nota, texto: texto(pedido.texto, 600), foto, teste: p.teste });
  return {};
}

const datasDoPedido = (id: string) => banco(`caneca_facil_datas?select=id,nome,dia,mes&pedido=eq.${id}&order=mes,dia`);
async function guardarData(pedido: Record<string, unknown>) {
  const { id } = await lerPedido(pedido.id);
  if (typeof pedido.tirar === "string" && /^[0-9a-f-]{36}$/.test(pedido.tirar)) {
    await banco(`caneca_facil_datas?id=eq.${pedido.tirar}&pedido=eq.${id}`, undefined, "DELETE");
    return { datas: await datasDoPedido(id) };
  }
  const [nome, dia, mes] = [texto(pedido.nome, 60), Number(pedido.dia), Number(pedido.mes)];
  if (!nome) throw new Erro(400, "Escreva de quem é a data.");
  if (!dataValida(dia, mes)) throw new Erro(400, "Confira o dia e o mês.");
  if ((await datasDoPedido(id)).length >= 10) throw new Erro(400, "São no máximo 10 datas.");
  await banco("caneca_facil_datas", { pedido: id, nome, dia, mes });
  return { datas: await datasDoPedido(id) };
}

/** O que mostra a página do pedido: nada de CPF, contato nem endereço completo. */
async function acompanhar(pedido: Record<string, unknown>) {
  const p = await conferirPagamento(await lerPedido(pedido.id));
  const { pagamento, ...extras } = p.extras ?? {};
  const emAnalise = p.situacao === "novo" && p.emAnalise === true;
  // o link só vale enquanto o pedido espera o pagamento e o valor é o mesmo
  const pix = p.situacao === "novo" && p.frete !== null && pagamentoLigado();
  const pagar = p.situacao === "novo" && pagamento?.valor === p.total + (p.frete ?? 0) ? pagamento.url : null;
  const [avaliadas, datas] = await Promise.all([banco(`caneca_facil_avaliacoes?select=modelo,nota&pedido=eq.${p.id}`), datasDoPedido(p.id)]);
  const links = await linksDasArtes(p.itens.map((i: { foto: string; arte: string }) => i.foto || i.arte));
  return {
    avaliadas, datas, extras, pagar, pix, emAnalise, cartao: pix ? chaveDoCartao() : "",
    nota: autorizada(p.nota) && p.nota.arquivos === true,
    numero: p.numero, situacao: paraCliente(p.situacao), total: p.total, frete: p.frete, rastreio: p.rastreio,
    historico: p.historico.filter(({ situacao }: { situacao: string }) => paraCliente(situacao) === situacao).map(({ situacao, em }: { situacao: string; em: string }) => ({ situacao, em })),
    nome: p.cliente.nome.split(" ")[0], destino: `${p.endereco.cidade}, ${p.endereco.uf}`,
    itens: p.itens.map((i: { modelo: string; titulo: string; resumo: string[]; qtd: number; foto: string; arte: string }) => ({ modelo: i.modelo, titulo: i.titulo, resumo: i.resumo, qtd: i.qtd, imagem: links[i.foto || i.arte] ?? null })),
  };
}

/** A nota tem CPF e endereço: além do link do pedido, pede o fim do CPF. */
async function baixarNota(pedido: Record<string, unknown>, req: Request) {
  const p = await lerPedido(pedido.id);
  if (await contar({ ["nota:" + await conexao(req)]: 30, ["nota:" + p.id]: 15 })) throw new Erro(429, "Muitas tentativas hoje. A nota também está no seu e-mail.");
  if (texto(pedido.cpf, 4) !== p.cliente.cpf.slice(-4)) throw new Erro(403, "Esses números não batem com o CPF da compra.");
  return linksDaNota(p);
}

async function verPix(pedido: Record<string, unknown>, req: Request) {
  const p = await lerPedido(pedido.id);
  if (!pixValendo(p) && await contar({ ["pix:" + await conexao(req)]: 30 })) throw new Erro(429, "Muitas tentativas hoje. Use o botão de cartão ou tente amanhã.");
  const pix = await gerarPix(p);
  if (!pix) throw new Erro(502, "Não consegui gerar o Pix agora. Use o outro botão de pagamento ou fale com a gente.");
  return { copia: pix.copia, imagem: pix.imagem };
}

async function verCartao(pedido: Record<string, unknown>, req: Request) {
  const p = await lerPedido(pedido.id);
  // limite curto: é o que impede usar a loja para testar cartões roubados
  if (await contar({ ["cartao:" + await conexao(req)]: 10, ["cartao:" + p.id]: 6 })) throw new Erro(429, "Muitas tentativas com cartão hoje. Pague com Pix ou tente amanhã.");
  try {
    return await pagarComCartao(p, (pedido.cartao ?? {}) as Cartao);
  } catch (erro) {
    console.error("[pagamento] cartão", (erro as Error).message);
    throw new Erro(502, "Não consegui cobrar o cartão agora. Confira se não houve cobrança antes de tentar de novo, ou pague com Pix.");
  }
}

atender({
  modelos: mostrarLoja,
  restantes: async (pedido) => ({ restantes: await restantes(lerAparelho(pedido.aparelho)) }),
  personalizar,
  artes_de_empresas: artesDeEmpresas,
  modelos_de_empresas: modelosDeEmpresas,
  arte_de_empresa: criarArteDeEmpresa,
  frete: verFrete,
  pedir: fazerPedido,
  acompanhar,
  nota: baixarNota,
  pix: verPix,
  cartao: verCartao,
  cupom: verCupom,
  orcamento: pedirOrcamento,
  carrinho: guardarCarrinho,
  visita: contarVisita,
  avaliar,
  data: guardarData,
  ...acoesDaConta,
});
