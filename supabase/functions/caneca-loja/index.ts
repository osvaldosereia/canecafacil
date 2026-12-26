// Loja pública do Caneca Fácil: mostra os modelos e personaliza a arte.
// O pedido para a IA é montado aqui, com os campos que o admin assinalou: o site só manda as respostas e as imagens.
// As regras de modelo e de pedido são as mesmas do site, importadas de lá.

import { MAX_TOTAL } from "../../../site/lib/medidas.js"; // o mesmo teto que o site usa ao calcular o tamanho
import { erroNasRespostas, montarPersonalizacao, normalizarCampos } from "../../../site/lib/modelo.js";
import { resumir, ajustarQtd } from "../../../loja/carrinho.js";
import { MAX_ARTES, conferirDados } from "../../../loja/pedido.js";
import { Erro, atender, banco, bancoTudo, chaveOpenAI, conexao, contar, env, guardarArte, linksDasArtes, sortear, texto } from "../_comum/base.ts";
import { avisarCliente } from "../_comum/email.ts";
import { lerVendidas, lerVitrine } from "../_comum/vitrine.ts";
import { precoDe } from "../../../site/lib/vitrine.js";

const MODELO_IA = "gpt-image-2.6-flare";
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
  const linhas = await bancoTudo("caneca_facil_artes?select=id,titulo,categoria,tags,personalizar,medidas,fotos:fotos_loja,preco_proprio:preco&modelo=is.true&excluida_em=is.null&order=criado_em.desc,id");
  if (!linhas.length) return EXEMPLOS;
  return linhas.map((l: Modelo) => ({ ...l, medidas: l.medidas ?? { largura: 210, altura: 95 }, arte: `${l.id}/arte.webp`, miniatura: `${l.id}/miniatura.webp` }));
}

/** Os modelos como o cliente vê, já com o preço de cada um. */
async function lerLoja() {
  const [linhas, vitrine] = await Promise.all([lerModelos(), lerVitrine()]);
  const modelos = linhas.map((l) => {
    const { preco_proprio, ...m } = { ...l, personalizar: normalizarCampos(l.personalizar) };
    return { ...m, preco: precoDe({ ...m, preco_proprio }, vitrine) };
  });
  return { modelos, vitrine };
}

/** Os filtros vão só com o que a loja usa; `padrao` é o preço de uma caneca que saiu da loja e ainda está num carrinho. */
async function mostrarLoja() {
  const [{ modelos, vitrine }, vendidas] = await Promise.all([lerLoja(), lerVendidas()]);
  return { modelos, filtros: vitrine.filtros.filter((f: { ativo: boolean }) => f.ativo), vendidas: vendidas.slice(0, 200), padrao: vitrine.precos.dois };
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
  const form = new FormData();
  const opcoes = { model: MODELO_IA, prompt, size: tamanho, quality: "low", output_format: "webp", output_compression: "95", background: "opaque", n: "1" };
  for (const [nome, valor] of Object.entries(opcoes)) form.set(nome, valor);
  for (const img of imagens) form.append("image[]", img);
  const r = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: "Bearer " + await chaveOpenAI() }, body: form });
  const corpo = await r.json().catch(() => ({}));
  const imagem = corpo.data?.[0]?.b64_json;
  if (r.ok && imagem) return imagem;
  console.error("[caneca-loja] openai", r.status, r.headers.get("x-request-id"), corpo.error?.code);
  throw new Erro(502, corpo.error?.code === "moderation_blocked"
    ? "Não podemos criar essa arte. Mude o texto ou a foto."
    : "Não deu certo desta vez, e a tentativa não foi gasta. Tente de novo.");
}

async function personalizar(pedido: Record<string, unknown>, req: Request) {
  const modelo = (await lerModelos()).find((m) => m.id === pedido.modelo);
  if (!modelo) throw new Erro(404, "Este modelo saiu da loja.");
  const campos = normalizarCampos(modelo.personalizar);
  if (!campos.length) throw new Erro(400, "Esta caneca é vendida como está. Atualize a página.");
  const respostas = Object.fromEntries(campos.map((c: { id: string }) => {
    const r = (pedido.respostas as Record<string, { texto?: unknown; foto?: unknown; tirar?: unknown }> | undefined)?.[c.id];
    return [c.id, { texto: typeof r?.texto === "string" ? r.texto : "", foto: r?.foto === true, tirar: r?.tirar === true }];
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
    const medidas = [largura, altura].every((v) => Number.isFinite(v) && v >= 20 && v <= 400) ? { largura, altura } : { largura: 210, altura: 95 };
    return {
      modelo: texto(i.modelo, 40), titulo: "Caneca personalizada", qtd: ajustarQtd(i.qtd), medidas, arte, foto,
      resumo: (Array.isArray(i.resumo) ? i.resumo : []).slice(0, 12).map((r: unknown) => texto(r, 400)).filter(Boolean),
    };
  });
  // o título e o preço vêm do nosso cadastro, não do navegador
  const { modelos, vitrine } = await lerLoja();
  const prontos = itens.map((i) => {
    const m = modelos.find((x) => x.id === i.modelo);
    return { ...i, titulo: m?.titulo ?? i.titulo, preco: m?.preco ?? vitrine.precos.dois };
  });
  const { total, falta } = resumir(prontos);
  if (Number.isFinite(pedido.total) && pedido.total !== total) throw new Erro(409, "O preço de uma das canecas mudou. Atualize a página para ver o valor novo antes de finalizar.");
  const limites = {
    ["p" + lerAparelho(pedido.aparelho)]: LIMITES_PEDIDO.aparelho, ["pip:" + await conexao(req)]: LIMITES_PEDIDO.conexao, pedidos: LIMITES_PEDIDO.loja,
  };
  if (await contar(limites)) throw new Erro(429, "Muitos pedidos hoje. Tente de novo amanhã.");
  try {
    await Promise.all(arquivos.map(([caminho, { bytes, tipo }]) => guardarArte(caminho, bytes, tipo)));
    const [linha] = await banco("caneca_facil_pedidos", {
      id, cliente, endereco, itens: prontos, total, frete: falta ? null : 0,
      historico: [{ situacao: "novo", em: new Date().toISOString() }],
    });
    return { id, numero: linha.numero, email: await avisarCliente(linha) === "enviado" };
  } catch (erro) {
    await contar(limites, -1).catch(() => {});
    throw erro;
  }
}

/** O que mostra a página do pedido: nada de CPF, contato nem endereço completo. */
async function acompanhar(pedido: Record<string, unknown>) {
  if (typeof pedido.id !== "string" || !/^[0-9a-f]{48}$/.test(pedido.id)) throw new Erro(404, "Pedido não encontrado.");
  const [p] = await banco(`caneca_facil_pedidos?select=*&id=eq.${pedido.id}`);
  if (!p) throw new Erro(404, "Pedido não encontrado.");
  const links = await linksDasArtes(p.itens.map((i: { foto: string; arte: string }) => i.foto || i.arte));
  return {
    numero: p.numero, situacao: p.situacao, total: p.total, frete: p.frete, rastreio: p.rastreio,
    historico: p.historico.map(({ situacao, em }: { situacao: string; em: string }) => ({ situacao, em })),
    nome: p.cliente.nome.split(" ")[0], destino: `${p.endereco.cidade}, ${p.endereco.uf}`,
    itens: p.itens.map((i: { titulo: string; resumo: string[]; qtd: number; foto: string; arte: string }) => ({ titulo: i.titulo, resumo: i.resumo, qtd: i.qtd, imagem: links[i.foto || i.arte] ?? null })),
  };
}

atender({
  modelos: mostrarLoja,
  restantes: async (pedido) => ({ restantes: await restantes(lerAparelho(pedido.aparelho)) }),
  personalizar,
  pedir: fazerPedido,
  acompanhar,
});
