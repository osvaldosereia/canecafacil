// Admin do Caneca Fácil: login da equipe e pedidos. A equipe é só deste sistema (não usa o auth do Supabase).

import { SITUACOES, conferirDados, normalizarLoja } from "../../../loja/pedido.js";
import { MAX_IDEIAS, MAX_POR_IDEIA, andamento, normalizarDetalhes, normalizarOpcoes, orientacoesDe } from "../../../site/lib/robo.js";
import { normalizarCampos, normalizarTags } from "../../../site/lib/modelo.js";
import { normalizarVitrine, precoValido } from "../../../site/lib/vitrine.js";
import { lerVendas, lerVendidas, lerVitrine } from "../_comum/vitrine.ts";
import { Erro, apagarArte, atender, banco, bancoTudo, conexao, contar, env, guardarArte, linksDasArtes, resumo, sortear, texto } from "../_comum/base.ts";
import { avisarCliente, emailLigado } from "../_comum/email.ts";

const DIAS_SESSAO = 30;
const DIAS_CONVITE = 7;
const VOLTAS = 310_000;
const TENTATIVAS = { pessoa: 10, conexao: 40, email: 100 }; // senhas erradas por dia

type Pessoa = { id: string; nome: string; email: string; dono: boolean; senha: string | null; convite_vence: string | null };
type Pedido = Record<string, unknown>;
const daqui = (dias: number) => new Date(Date.now() + dias * 864e5).toISOString();
const publica = ({ id, nome, email, dono }: Pessoa) => ({ id, nome, email, dono });

// ---------- senha ----------
const emTexto = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const emBytes = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

async function derivar(senha: string, sal: Uint8Array, voltas: number) {
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal as BufferSource, iterations: voltas }, chave, 256));
}
async function embaralhar(senha: string) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return `${VOLTAS}$${emTexto(sal)}$${emTexto(await derivar(senha, sal, VOLTAS))}`;
}
async function senhaConfere(senha: string, guardada: string | null | undefined) {
  // sem cadastro, faz a mesma conta: o tempo da resposta não diz se o e-mail existe
  const [voltas, sal, certo] = (guardada || `${VOLTAS}$AAAAAAAAAAAAAAAAAAAAAA==$${btoa("\0".repeat(32))}`).split("$");
  const [a, b] = [await derivar(senha, emBytes(sal), Number(voltas)), emBytes(certo)];
  let diferenca = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diferenca |= a[i] ^ b[i];
  return diferenca === 0 && Boolean(guardada);
}

// ---------- sessão ----------
async function abrirSessao(pessoa: Pessoa) {
  const sessao = sortear();
  await banco(`caneca_facil_sessoes?vence=lt.${new Date().toISOString()}`, undefined, "DELETE");
  await banco("caneca_facil_sessoes", { chave: await resumo(sessao), pessoa: pessoa.id, vence: daqui(DIAS_SESSAO) });
  return { sessao, pessoa: publica(pessoa) };
}

async function quem(pedido: Pedido): Promise<Pessoa> {
  const sessao = typeof pedido.sessao === "string" && /^[0-9a-f]{48}$/.test(pedido.sessao) ? pedido.sessao : "";
  const [linha] = sessao
    ? await banco(`caneca_facil_sessoes?select=pessoa:caneca_facil_equipe(*)&chave=eq.${await resumo(sessao)}&vence=gt.${new Date().toISOString()}`) : [];
  if (!linha?.pessoa) throw new Erro(401, "Entre de novo.");
  return linha.pessoa;
}
const comLogin = (fn: (pedido: Pedido, pessoa: Pessoa) => Promise<unknown>) => async (pedido: Pedido) => fn(pedido, await quem(pedido));
const soDono = (fn: (pedido: Pedido, pessoa: Pessoa) => Promise<unknown>) => comLogin((pedido, pessoa) => {
  if (!pessoa.dono) throw new Erro(403, "Só o dono da loja pode fazer isso.");
  return fn(pedido, pessoa);
});

async function entrar(pedido: Pedido, req: Request) {
  const email = texto(pedido.email, 120).toLowerCase();
  const senha = typeof pedido.senha === "string" ? pedido.senha.slice(0, 200) : "";
  if (!email || !senha) throw new Erro(400, "Preencha o e-mail e a senha.");
  const [ip, e] = [await conexao(req), (await resumo(email)).slice(0, 24)];
  const limites = { [`ep:${ip}:${e}`]: TENTATIVAS.pessoa, ["ei:" + ip]: TENTATIVAS.conexao, ["ee:" + e]: TENTATIVAS.email };
  if (await contar(limites)) throw new Erro(429, "Muitas tentativas hoje. Tente amanhã ou peça um link novo ao dono da loja.");
  const [pessoa] = await banco(`caneca_facil_equipe?select=*&email=eq.${encodeURIComponent(email)}`);
  if (!await senhaConfere(senha, pessoa?.senha)) throw new Erro(401, "E-mail ou senha não conferem.");
  await contar(limites, -1); // entrou: não conta como tentativa
  return abrirSessao(pessoa);
}

// ---------- convite: a própria pessoa cria a senha ----------
async function lerConvite(pedido: Pedido): Promise<Pessoa> {
  const convite = typeof pedido.convite === "string" && /^[0-9a-f]{48}$/.test(pedido.convite) ? pedido.convite : "";
  const [pessoa] = convite
    ? await banco(`caneca_facil_equipe?select=*&convite=eq.${await resumo(convite)}&convite_vence=gt.${new Date().toISOString()}`) : [];
  if (!pessoa) throw new Erro(404, "Este link venceu ou já foi usado. Peça outro ao dono da loja.");
  return pessoa;
}

async function criarSenha(pedido: Pedido) {
  const pessoa = await lerConvite(pedido);
  const senha = typeof pedido.senha === "string" ? pedido.senha : "";
  if (senha.length < 8 || senha.length > 200) throw new Erro(400, "A senha precisa ter pelo menos 8 caracteres.");
  // o filtro pelo convite garante que o link só vale uma vez
  const feito = await banco(`caneca_facil_equipe?id=eq.${pessoa.id}&convite=eq.${await resumo(String(pedido.convite))}`,
    { senha: await embaralhar(senha), convite: null, convite_vence: null }, "PATCH");
  if (!feito.length) throw new Erro(404, "Este link já foi usado.");
  await banco(`caneca_facil_sessoes?pessoa=eq.${pessoa.id}`, undefined, "DELETE"); // senha nova sai dos outros aparelhos
  return abrirSessao(pessoa);
}

async function convidar(pedido: Pedido) {
  const email = texto(pedido.email, 120).toLowerCase();
  const nome = texto(pedido.nome, 60);
  if (!nome) throw new Erro(400, "Escreva o nome.");
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(email)) throw new Erro(400, "Confira o e-mail.");
  const convite = sortear();
  const mudanca = { nome, convite: await resumo(convite), convite_vence: daqui(DIAS_CONVITE) };
  const [existente] = await banco(`caneca_facil_equipe?email=eq.${encodeURIComponent(email)}`, mudanca, "PATCH");
  if (!existente) await banco("caneca_facil_equipe", { email, ...mudanca });
  return { convite };
}

async function equipe() {
  const linhas: Pessoa[] = await banco("caneca_facil_equipe?select=*&order=criado_em");
  return { equipe: linhas.map((p) => ({ ...publica(p), ativo: Boolean(p.senha) })) };
}

async function remover(pedido: Pedido, dono: Pessoa) {
  if (typeof pedido.id !== "string" || !/^[0-9a-f-]{36}$/.test(pedido.id)) throw new Erro(400, "Pessoa inválida.");
  if (pedido.id === dono.id) throw new Erro(400, "Você não pode remover o seu próprio acesso.");
  await banco(`caneca_facil_equipe?id=eq.${pedido.id}`, undefined, "DELETE"); // as sessões saem junto
  return equipe();
}

// ---------- pedidos ----------
type Item = { arte: string; foto: string | null };
type Linha = { id: string; itens: Item[]; historico: unknown[]; situacao: string };

async function comLinks(linhas: Linha[]) {
  const links = await linksDasArtes(linhas.flatMap((p) => p.itens.flatMap((i) => [i.arte, i.foto].filter((c): c is string => Boolean(c)))));
  return linhas.map((p) => ({ ...p, itens: p.itens.map((i) => ({ ...i, arte: links[i.arte] ?? null, foto: i.foto ? links[i.foto] ?? null : null })) }));
}

async function listar() {
  // sem os links das artes, que são muitos e vencem: eles vêm quando o pedido é aberto
  const pedidos = (await bancoTudo("caneca_facil_pedidos?select=*&order=criado_em.desc,id")).map((p: Linha) => ({ ...p, itens: p.itens.map((i) => ({ ...i, arte: null, foto: null })) }));
  return { pedidos, emailLigado: emailLigado() };
}

const idDoPedido = (v: unknown) => {
  if (typeof v !== "string" || !/^[0-9a-f]{48}$/.test(v)) throw new Erro(400, "Pedido inválido.");
  return v;
};

async function lerPedido(id: string) {
  const [linha] = await banco(`caneca_facil_pedidos?select=*&id=eq.${id}`);
  if (!linha) throw new Erro(404, "Pedido não encontrado.");
  return linha;
}

/** Um pedido com os links das artes e as medidas do papel, para imprimir. */
async function abrirPedido(pedido: Pedido) {
  const [linha, [ajustes]] = await Promise.all([lerPedido(idDoPedido(pedido.id)), banco("caneca_facil_ajustes?select=dados&id=eq.1")]);
  return { pedido: (await comLinks([linha]))[0], config: ajustes?.dados ?? null };
}

/** Apaga de vez: o pedido, as artes e as fotos do cliente. */
async function excluirPedido(pedido: Pedido) {
  const linha: Linha = await lerPedido(idDoPedido(pedido.id));
  await banco(`caneca_facil_pedidos?id=eq.${linha.id}`, undefined, "DELETE");
  const arquivos = linha.itens.flatMap((i) => [i.arte, i.foto]).filter((c): c is string => Boolean(c));
  await Promise.all(arquivos.map((c) => apagarArte(c).catch((e) => console.error("[caneca] arquivo do pedido", e))));
  return {};
}

async function mudar(pedido: Pedido, pessoa: Pessoa) {
  const atual = await lerPedido(idDoPedido(pedido.id));
  const mudancas: Record<string, unknown> = {};
  if (typeof pedido.rastreio === "string") mudancas.rastreio = texto(pedido.rastreio, 60);
  if (typeof pedido.observacao === "string") mudancas.observacao = texto(pedido.observacao, 1000);
  if (pedido.frete !== undefined) {
    const frete = pedido.frete as number | null;
    if (frete !== null && !(Number.isInteger(frete) && frete >= 0 && frete <= 100000)) throw new Erro(400, "Confira o valor do frete.");
    mudancas.frete = frete;
  }
  if (pedido.dados !== undefined) {
    const { cliente, endereco, erro } = conferirDados(pedido.dados as Record<string, unknown>);
    if (erro) throw new Erro(400, erro);
    Object.assign(mudancas, { cliente, endereco });
  }
  if (pedido.situacao !== undefined && pedido.situacao !== atual.situacao) {
    if (!Object.hasOwn(SITUACOES, String(pedido.situacao))) throw new Erro(400, "Situação inválida.");
    mudancas.situacao = pedido.situacao;
    mudancas.historico = [...atual.historico, { situacao: pedido.situacao, em: new Date().toISOString(), por: pessoa.nome }];
  }
  if (!Object.keys(mudancas).length) return { pedido: (await comLinks([atual]))[0] };
  // só muda se ninguém mudou a situação enquanto isso
  const linhas = await banco(`caneca_facil_pedidos?id=eq.${pedido.id}&situacao=eq.${atual.situacao}`, mudancas, "PATCH");
  if (!linhas.length) throw new Erro(409, "Outra pessoa acabou de mudar este pedido. Atualize a lista.");
  // avisa em situação nova, ou quando o rastreio chega depois do envio
  const novidade = mudancas.situacao || (atual.situacao === "enviado" && linhas[0].rastreio && linhas[0].rastreio !== atual.rastreio);
  const email = novidade && pedido.avisar === true ? await avisarCliente(linhas[0]) : null;
  return { pedido: (await comLinks(linhas))[0], email };
}

// ---------- robô que cria artes ----------
/** O tema sem o plano detalhado do ilustrador, que a tela não mostra e que pesa quando a fila é longa. */
const enxuto = ({ leitura: _l, estrategias, ...i }: Pedido) => ({ ...i, estrategias: (estrategias as Pedido[]).map(({ fiel: _f, ...e }) => e) });

async function robo() {
  const [[ajustes], linhas, ideias, pedidas] = await Promise.all([
    banco("caneca_facil_robo_ajustes?select=ligado,opcoes,acelerado_ate"),
    banco("caneca_facil_robo?select=id,criado_em,situacao,motivo,titulo:ideia->>titulo,porque:ideia->>porque,estilo:sorteio->>estilo,campos:ideia->campos&order=criado_em.desc&limit=48"),
    bancoTudo("caneca_facil_robo_ideias?select=*&order=criada_em,id"),
    bancoTudo("caneca_facil_robo?select=pedida,situacao,estrategia:sorteio->estrategia->>id&pedida=not.is.null&order=criado_em.desc,id"),
  ]);
  const prontas = linhas.filter((l: { situacao: string }) => l.situacao === "pronta").map((l: { id: string }) => l.id);
  const artes = prontas.length ? await banco(`caneca_facil_artes?select=id,titulo,categoria,tags,modelo,excluida_em&id=in.(${prontas.join(",")})`) : [];
  const links = await linksDasArtes(ideias.map((i: { imagem?: string }) => i.imagem).filter(Boolean)).catch(() => ({} as Record<string, string>));
  return { ajustes: { ...ajustes, opcoes: normalizarOpcoes(ajustes?.opcoes) }, ideias: andamento(ideias, pedidas).map(enxuto).map((i: Pedido) => (i.imagem ? { ...i, imagem: links[i.imagem as string] ?? "#" } : i)),
    itens: linhas.map((l: { id: string }) => ({ ...l, arte: artes.find((a: { id: string }) => a.id === l.id) ?? null })) };
}

async function mudarRobo(pedido: Pedido) {
  const mudancas: Record<string, unknown> = typeof pedido.ligado === "boolean" ? { ligado: pedido.ligado } : {};
  if (pedido.opcoes && typeof pedido.opcoes === "object") mudancas.opcoes = normalizarOpcoes(pedido.opcoes);
  if (pedido.acelerado === false) mudancas.acelerado_ate = null;
  if (!Object.keys(mudancas).length) throw new Erro(400, "Nada para mudar.");
  await banco("caneca_facil_robo_ajustes?id=eq.1", mudancas, "PATCH");
  return robo();
}

const quantasArtes = (v: unknown) => Math.min(MAX_POR_IDEIA, Math.max(1, Math.round(Number(v)) || 1));
const idDaIdeia = (v: unknown) => {
  if (typeof v !== "string" || !/^[0-9a-f-]{36}$/.test(v)) throw new Erro(400, "Ideia inválida.");
  return v;
};

/** O limite é só do que ainda vai ser criado: o que já terminou não ocupa lugar. */
async function cabeMais() {
  const [ideias, artes] = await Promise.all([bancoTudo("caneca_facil_robo_ideias?select=id,quantas,ativa&order=id"), bancoTudo("caneca_facil_robo?select=pedida,situacao&pedida=not.is.null&order=id")]);
  if (andamento(ideias, artes).filter((i: Pedido) => i.situacao !== "completa").length >= MAX_IDEIAS) throw new Erro(400, `A fila está cheia: cabem até ${MAX_IDEIAS} temas esperando. Espere o robô criar alguns ou apague os que não quer mais.`);
}

/** Um tema com as suas orientações; o robô analisa e planeja em segundo plano. */
async function novaIdeia(pedido: Pedido) {
  const detalhes = normalizarDetalhes(pedido.detalhes);
  const novo = { texto: texto(pedido.texto, 500), detalhes, orientacoes: orientacoesDe(detalhes), quantas: quantasArtes(pedido.quantas), ativa: true };
  if (novo.texto.length < 3) throw new Erro(400, "Escreva o tema.");
  await cabeMais();
  await banco("caneca_facil_robo_ideias", novo);
  return planejar();
}

const MAX_BYTES_IMAGEM = 2 * 1024 * 1024;
/** Uma imagem de inspiração na fila. O admin manda uma por vez e, no fim, chama `robo_planejar`. */
async function novaImagem(pedido: Pedido) {
  let bytes = new Uint8Array();
  if (typeof pedido.imagem === "string" && pedido.imagem.length < MAX_BYTES_IMAGEM * 1.4) try { bytes = emBytes(pedido.imagem); } catch { /* recusada abaixo */ }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Erro(400, "Imagem inválida."); // o admin sempre manda JPEG
  await cabeMais();
  const imagem = `robo/${sortear()}.jpg`;
  await guardarArte(imagem, bytes, "image/jpeg");
  await banco("caneca_facil_robo_ideias", { texto: "Imagem enviada", imagem, quantas: quantasArtes(pedido.quantas), ativa: true });
  return { ok: true };
}

/** Muda um tema. Com texto ou orientações novas, ou com `refazer`, as estratégias que ainda não viraram arte são pensadas de novo. */
async function mudarIdeia(pedido: Pedido) {
  const id = idDaIdeia(pedido.id);
  const [[antes], artes] = await Promise.all([banco(`caneca_facil_robo_ideias?select=*&id=eq.${id}`), banco(`caneca_facil_robo?select=pedida,situacao,estrategia:sorteio->estrategia->>id&pedida=eq.${id}`)]);
  if (!antes) throw new Erro(404, "Este tema foi apagado.");
  const mudancas: Record<string, unknown> = {};
  if (typeof pedido.ativa === "boolean") mudancas.ativa = pedido.ativa;
  if (pedido.quantas !== undefined) mudancas.quantas = quantasArtes(pedido.quantas);
  if (pedido.detalhes !== undefined) {
    const detalhes = normalizarDetalhes(pedido.detalhes);
    Object.assign(mudancas, { detalhes, orientacoes: orientacoesDe(detalhes) });
  }
  if (pedido.texto !== undefined) {
    mudancas.texto = texto(pedido.texto, 500);
    if (String(mudancas.texto).length < 3) throw new Erro(400, "Escreva o tema.");
  }
  if (pedido.refazer === true || ["texto", "orientacoes"].some((c) => mudancas[c] !== undefined && mudancas[c] !== antes[c])) {
    const feitas = andamento([antes], artes)[0].estrategias.filter((e: Pedido) => e.feita).map((e: Pedido) => e.id);
    mudancas.estrategias = (antes.estrategias ?? []).filter((e: Pedido) => feitas.includes(e.id));
    mudancas.analise = "";
  }
  if (Object.keys(mudancas).length) await banco(`caneca_facil_robo_ideias?id=eq.${id}`, mudancas, "PATCH");
  return planejar();
}

/** Apaga só o tema: as artes que ele já rendeu continuam. */
async function apagarIdeia(pedido: Pedido) {
  const [apagada] = await banco(`caneca_facil_robo_ideias?id=eq.${idDaIdeia(pedido.id)}`, undefined, "DELETE") ?? [];
  if (apagada?.imagem) await apagarArte(apagada.imagem).catch(() => {}); // sem ela o tema já saiu da fila
  return robo();
}

/** Chama o robô como o relógio chama. `criar` agora funciona com ele desligado, dentro do limite do dia. */
const chamarRobo = (corpo: Pedido) => async () => {
  const [ajustes] = await banco("caneca_facil_robo_ajustes?select=chave&id=eq.1");
  const r = await fetch(env("SUPABASE_URL") + "/functions/v1/caneca-robo", {
    method: "POST", headers: { "Content-Type": "application/json", Origin: "https://www.canecafacil.com.br", "x-robo": ajustes.chave }, body: JSON.stringify(corpo),
  });
  if (!r.ok) throw new Erro(r.status === 429 ? 429 : 502, (await r.json().catch(() => null))?.erro || "O robô não respondeu. Tente de novo.");
  return robo();
};
/** Se o robô não responder agora, ele planeja sozinho na hora de criar. */
const planejar = () => chamarRobo({ acao: "planejar" })().catch(robo);

// ---------- vitrine: preços e filtros ----------
async function vitrine() {
  const [dados, vendidas, canecas] = await Promise.all([lerVitrine(), lerVendidas(),
    bancoTudo("caneca_facil_artes?select=id,titulo,categoria,tags,personalizar,preco_proprio:preco&modelo=eq.true&excluida_em=is.null&order=criado_em.desc,id")]);
  return { vitrine: dados, vendidas, canecas: canecas.map((c: Pedido) => ({ ...c, personalizar: normalizarCampos(c.personalizar) })) };
}

async function salvarVitrine(pedido: Pedido) {
  if (!pedido.vitrine || typeof pedido.vitrine !== "object") throw new Erro(400, "Nada para salvar.");
  const dados = normalizarVitrine(pedido.vitrine);
  const linhas = await banco("caneca_facil_vitrine?id=eq.1", { dados }, "PATCH");
  if (!linhas.length) await banco("caneca_facil_vitrine", { id: 1, dados });
  return { vitrine: dados };
}

// ---------- produtos ----------
async function produtos() {
  const [vitrine, vendas, linhas] = await Promise.all([lerVitrine(), lerVendas(),
    bancoTudo("caneca_facil_artes?select=id,titulo,categoria,tags,personalizar,modelo,criado_em,preco_proprio:preco&excluida_em=is.null&order=criado_em.desc,id")]);
  return { vitrine, vendas: Object.fromEntries(vendas), produtos: linhas.map((p: Pedido) => ({ ...p, personalizar: normalizarCampos(p.personalizar) })) };
}

async function mudarProdutos(ids: unknown, mudancas: Record<string, unknown>) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every((id) => typeof id === "string" && /^[0-9a-z-]{8,40}$/.test(id))) throw new Erro(400, "Escolha de 1 a 100 produtos.");
  const linhas = await banco(`caneca_facil_artes?id=in.(${ids.join(",")})&excluida_em=is.null`, mudancas, "PATCH");
  if (!linhas.length) throw new Erro(404, "Estes produtos foram excluídos.");
  return {};
}

/** Muda um produto ou vários de uma vez. O título é de um só. */
function editarProdutos(pedido: Pedido, pessoa: Pessoa) {
  const mudancas: Record<string, unknown> = {};
  if (pedido.titulo !== undefined) {
    mudancas.titulo = texto(pedido.titulo, 120);
    if (!mudancas.titulo || (pedido.ids as unknown[])?.length !== 1) throw new Erro(400, "Escreva o título do produto.");
  }
  if (pedido.categoria !== undefined) mudancas.categoria = texto(pedido.categoria, 60);
  if (pedido.tags !== undefined) mudancas.tags = normalizarTags(pedido.tags);
  if (pedido.modelo !== undefined) mudancas.modelo = pedido.modelo === true;
  if (pedido.preco !== undefined) {
    if (!pessoa.dono) throw new Erro(403, "Só o dono da loja muda preços.");
    if (pedido.preco !== null && !precoValido(pedido.preco)) throw new Erro(400, "Confira o preço.");
    mudancas.preco = pedido.preco;
  }
  if (!Object.keys(mudancas).length) throw new Erro(400, "Nada para mudar.");
  return mudarProdutos(pedido.ids, mudancas);
}

// ---------- dados da loja ----------
async function lerLoja() {
  const [linha] = await banco("caneca_facil_vitrine?select=loja&id=eq.1");
  return { loja: normalizarLoja(linha?.loja) };
}

async function salvarLoja(pedido: Pedido) {
  const loja = normalizarLoja(pedido.loja);
  const linhas = await banco("caneca_facil_vitrine?id=eq.1", { loja }, "PATCH");
  if (!linhas.length) await banco("caneca_facil_vitrine", { id: 1, loja });
  return { loja };
}

/** Mostra ou esconde do site uma caneca feita pelo robô. */
async function mostrarDoRobo(pedido: Pedido) {
  if (typeof pedido.id !== "string" || !/^[0-9a-f-]{36}$/.test(pedido.id)) throw new Erro(400, "Arte inválida.");
  const linhas = await banco(`caneca_facil_artes?id=eq.${pedido.id}&excluida_em=is.null`, { modelo: pedido.modelo === true }, "PATCH");
  if (!linhas.length) throw new Erro(404, "Esta arte foi excluída.");
  return {};
}

atender({
  entrar,
  convite: async (pedido) => publica(await lerConvite(pedido)),
  criar_senha: criarSenha,
  eu: comLogin(async (_, pessoa) => ({ pessoa: publica(pessoa) })),
  sair: async (pedido) => { await banco(`caneca_facil_sessoes?chave=eq.${await resumo(String(pedido.sessao))}`, undefined, "DELETE"); return {}; },
  pedidos: comLogin(listar),
  pedido: comLogin(abrirPedido),
  mudar: comLogin(mudar),
  pedido_excluir: soDono(excluirPedido),
  produtos: comLogin(produtos),
  produtos_mudar: comLogin(async (pedido, pessoa) => editarProdutos(pedido, pessoa)),
  produtos_excluir: comLogin((pedido) => mudarProdutos(pedido.ids, { excluida_em: new Date().toISOString() })),
  loja: comLogin(lerLoja),
  loja_salvar: soDono(salvarLoja),
  robo: comLogin(robo),
  robo_mudar: soDono(mudarRobo),
  robo_agora: soDono(chamarRobo({ acao: "criar", agora: true })),
  robo_ideia_nova: soDono(novaIdeia),
  robo_imagem: soDono(novaImagem),
  robo_planejar: soDono(planejar),
  robo_ideia: soDono(mudarIdeia),
  robo_ideia_apagar: soDono(apagarIdeia),
  robo_mostrar: comLogin(mostrarDoRobo),
  vitrine: soDono(vitrine),
  vitrine_salvar: soDono(salvarVitrine),
  equipe: soDono(equipe),
  convidar: soDono(convidar),
  remover: soDono(remover),
});
