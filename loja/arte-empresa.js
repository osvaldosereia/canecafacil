// A arte da caneca com a marca do cliente, montada aqui mesmo no aparelho, sempre em fundo branco. Tudo medido em milímetros.
// Lado esquerdo: a logo e o contato, iguais aos enviados, com o desenho da IA em volta. Lado direito: uma das opções de LADO_2.

import { MAX_IDEIA, idDeArte } from "./artes-prontas.js";
import { AREAS, DESENHOS } from "./temas-empresas.js";

export const MEDIDAS = { largura: 230, altura: 95 };
const MM = 300 / 25.4; // pontos por milímetro a 300 dpi
export const LETRAS = {
  moderna: { nome: "Moderna", familia: "Figtree", peso: 700, arquivo: "figtree", altura: 1 },
  classica: { nome: "Clássica", familia: "Playfair Display", peso: 700, arquivo: "playfair", altura: 1 },
  forte: { nome: "Forte", familia: "Oswald", peso: 600, arquivo: "oswald", altura: 1.08 },
  amigavel: { nome: "Amigável", familia: "Fredoka", peso: 600, arquivo: "fredoka", altura: 1.04 },
};
/** Só para o nome das pessoas e a frase da arte: miúdas, ficam difíceis de ler. */
export const LETRAS_DO_NOME = {
  elegante: { nome: "Elegante", familia: "Great Vibes", peso: 400, arquivo: "greatvibes", altura: 1.3 },
  alegre: { nome: "Alegre", familia: "Pacifico", peso: 400, arquivo: "pacifico", altura: 0.92 },
  manuscrita: { nome: "Manuscrita", familia: "Dancing Script", peso: 700, arquivo: "dancing", altura: 1.16 },
  ...LETRAS,
};
/** O que pode ir no lado direito: [nome, explicação]. */
export const LADO_2 = {
  repetir: ["Repetir a arte da logo", "Os dois lados ficam iguais"],
  pessoa: ["Foto e nome de um cliente ou colaborador", "A foto vira um desenho, com o nome em cima"],
  cidade: ["Homenagear a cidade", "A IA pesquisa os lugares e a cultura de lá"],
  frase: ["Frase", "A sua, ou uma que a IA encontra pelo tema"],
  imagem: ["Enviar uma imagem", "A IA cria a arte a partir dela"],
};
export const CORES = ["#1d3557", "#0f766e", "#166534", "#c2410c", "#a61b1b", "#7c2d6b", "#6b4423", "#222222"];

const LIMITES = { nome: 50, faz: 60, registro: 40, telefone: 20, site: 60, instagram: 40 };
const texto = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trimStart().slice(0, n) : "");
export const areaDe = (d) => AREAS.find((a) => a.id === d.area) ?? AREAS[0];

/** Cada lado guarda a arte dele: `arteId` é a escolhida; `feitas`, as já criadas; `texto` e `autor`, o que a IA sugeriu escrever. */
const MAX_FEITAS = 8;
const lerFrases = (v) => (Array.isArray(v) ? v : []).map((f) => ({ texto: texto(f?.texto, 90), autor: texto(f?.autor, 40) })).filter((f) => f.texto).slice(0, 5);
function lerArte(v) {
  const feitas = (Array.isArray(v?.feitas) ? v.feitas : []).filter((f) => idDeArte(f?.id)).slice(0, MAX_FEITAS).map((f) => ({ id: f.id, texto: texto(f.texto, 90), autor: texto(f.autor, 40), frases: lerFrases(f.frases) }));
  return { arteId: feitas.some((f) => f.id === v?.arteId) ? v.arteId : "", feitas, texto: texto(v?.texto, 90), autor: texto(v?.autor, 40), pedido: typeof v?.pedido === "string" ? v.pedido.slice(0, MAX_IDEIA) : "" };
}
/** O que veio guardado do aparelho pode ser antigo ou estar estragado: só passa o que tem o formato certo. */
export function normalizarMarca(v) {
  const d = v && typeof v === "object" ? v : {}, um = (valor, lista, padrao) => (Object.hasOwn(lista, typeof valor === "string" ? valor : "") ? valor : padrao);
  const lado = (k) => (d[k] && typeof d[k] === "object" ? d[k] : {});
  return {
    ...Object.fromEntries(Object.entries(LIMITES).map(([k, n]) => [k, d.exemplo?.[k] && d.exemplo[k] === d[k] ? "" : texto(d[k], n)])), // rascunho antigo, feito a partir de um modelo: o dado inventado sai
    area: areaDe(d).id, modo: d.modo === "nome" ? "nome" : "logo", semFundo: d.semFundo !== false, tamanho: Number.isFinite(d.tamanho) ? Math.min(100, Math.max(50, d.tamanho)) : 100,
    letra: um(d.letra, LETRAS, "moderna"), letraDoNome: um(d.letraDoNome, LETRAS_DO_NOME, "elegante"), cor: /^#[0-9a-f]{6}$/i.test(d.cor ?? "") ? d.cor : CORES[0],
    lado2: um(d.lado2, LADO_2, ""),
    marca: { ...lerArte(lado("marca")), semArte: lado("marca").semArte === true }, // `semArte`: a IA falhou, e a logo pode ir sozinha
    pessoa: { ...lerArte(lado("pessoa")), nome: texto(lado("pessoa").nome, 30) },
    cidade: { ...lerArte(lado("cidade")), uf: /^[A-Z]{2}$/.test(lado("cidade").uf ?? "") ? lado("cidade").uf : "", cidade: texto(lado("cidade").cidade, 50) },
    frase: { ...lerArte(lado("frase")), frase: texto(lado("frase").frase, 90), tema: texto(lado("frase").tema, 160) },
    imagem: lerArte(lado("imagem")),
  };
}
/** Guarda uma arte nova no lado dela e já a escolhe. */
export const comArte = (lado, nova) => ({ ...lado, arteId: nova.id, texto: nova.texto, autor: nova.autor, feitas: [nova, ...lado.feitas].slice(0, MAX_FEITAS) });

/** O que vai escrito no lado direito: { nome, cargo } (o grande e o miúdo) ou null. */
export function textoDoLado2(d) {
  const lado = d[d.lado2] ?? {}, [nome, cargo] = {
    pessoa: () => [lado.nome, lado.texto], cidade: () => [lado.cidade, lado.texto], imagem: () => [lado.texto, ""],
    frase: () => (lado.frase.trim() ? [lado.frase, ""] : [lado.texto, lado.autor]),
  }[d.lado2]?.() ?? [];
  return nome?.trim() ? { nome: nome.trim(), cargo: cargo.trim() } : null;
}

// ---------- contato ----------
export const digitos = (v) => String(v ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
export const telefoneBonito = (v) => { const n = digitos(v); return n.length === 10 || n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}` : v.trim(); };
export const siteLimpo = (v) => v.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
export const instagramLimpo = (v) => v.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@+/, "").replace(/[/?].*$/, "");
const contatos = (d) => [d.telefone.trim() && ["whatsapp-logo", telefoneBonito(d.telefone)], d.site.trim() && ["globe", siteLimpo(d.site)], d.instagram.trim() && ["instagram-logo", `@${instagramLimpo(d.instagram)}`]].filter(Boolean);

/** O que falta para a caneca poder ir para o carrinho: { campo, erro } ou null. */
export function oQueFalta(d, temLogo) {
  if (d.modo === "logo" && !temLogo) return { campo: "logo", erro: "Envie a sua logo." };
  if (d.modo === "nome" && !d.nome.trim()) return { campo: "nome", erro: "Escreva o nome da empresa ou o seu." };
  if (!d.marca.arteId && !d.marca.semArte) return { campo: "criar_marca", erro: "Toque em “Gerar a arte” para criar o lado esquerdo." };
  if (!d.lado2) return { campo: "lado2", erro: "Escolha o que vai no lado direito." };
  if (d.lado2 === "pessoa" && !d.pessoa.nome.trim()) return { campo: "pessoa_nome", erro: "Escreva o nome da pessoa." };
  if (d.lado2 !== "repetir" && !d[d.lado2].arteId) return { campo: `criar_${d.lado2}`, erro: "Toque em “Gerar a arte” para criar o lado direito." };
  if (d.lado2 === "frase" && !textoDoLado2(d)) return { campo: "frase", erro: "Escreva a frase." };
  return null;
}

/** As linhas que aparecem no carrinho, no pedido e na oficina. */
export function resumoDaMarca(d) {
  const entre = (t) => (t.trim() ? `“${t.replace(/\s+/g, " ").trim().slice(0, 200)}”` : ""), junto = (...partes) => partes.filter(Boolean).join(", "), escrito = textoDoLado2(d);
  const lado2 = {
    repetir: () => "igual ao esquerdo", pessoa: () => junto(`desenho da foto de ${d.pessoa.nome.trim()}`, entre(d.pessoa.texto), d.pessoa.pedido.trim() && `pedido: ${entre(d.pessoa.pedido)}`),
    cidade: () => junto(`homenagem a ${d.cidade.cidade}, ${d.cidade.uf}`, entre(d.cidade.texto), d.cidade.pedido.trim() && `destaque: ${entre(d.cidade.pedido)}`),
    frase: () => junto(entre(escrito?.nome ?? ""), escrito?.cargo), imagem: () => junto("arte da imagem enviada", entre(d.imagem.texto), d.imagem.pedido.trim() && `pedido: ${entre(d.imagem.pedido)}`),
  }[d.lado2]?.() ?? "em branco";
  return [`Lado esquerdo: ${junto(d.modo === "logo" && "logo enviada", d.nome.trim(), d.faz.trim(), d.registro.trim(), ...contatos(d).map(([, t]) => t))}`, `Lado direito: ${lado2}`];
}

// ---------- cores ----------
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luz = (hex) => { const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** A mesma cor, escurecida até dar para ler no branco. */
const paraLer = (cor) => { let c = cor; while (contraste(c, "#ffffff") < 3.6) c = `#${rgb(c).map((v) => Math.floor(v * 0.92).toString(16).padStart(2, "0")).join("")}`; return c; };
/** A cor como letra no branco: se for clara demais para ler, sai escura. */
const noBranco = (cor) => (contraste(cor, "#ffffff") >= 3 ? cor : "#1b1b1b");

// ---------- logo ----------
/** Apaga o fundo liso de uma imagem, a partir das bordas: o branco de dentro da logo fica. Devolve se achou um fundo. */
export function apagarFundo({ data, width: w, height: h }, folga = 38) {
  const cantos = [0, w - 1, (h - 1) * w, h * w - 1].map((p) => [...data.slice(p * 4, p * 4 + 4)]);
  if (cantos.some((c) => c[3] < 250)) return false; // já veio sem fundo
  const [r, g, b] = cantos[0], longe = (p) => Math.max(Math.abs(data[p * 4] - r), Math.abs(data[p * 4 + 1] - g), Math.abs(data[p * 4 + 2] - b));
  if (cantos.some((c) => Math.max(Math.abs(c[0] - r), Math.abs(c[1] - g), Math.abs(c[2] - b)) > folga)) return false; // é uma foto, não uma logo em fundo liso
  const visto = new Uint8Array(w * h), fila = [];
  const olhar = (p) => { if (!visto[p] && longe(p) <= folga) { visto[p] = 1; fila.push(p); } };
  for (let x = 0; x < w; x++) { olhar(x); olhar((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { olhar(y * w); olhar(y * w + w - 1); }
  while (fila.length) {
    const p = fila.pop(), x = p % w;
    if (x) olhar(p - 1);
    if (x < w - 1) olhar(p + 1);
    if (p >= w) olhar(p - w);
    if (p < (h - 1) * w) olhar(p + w);
  }
  for (let p = 0; p < w * h; p++) {
    if (visto[p]) { data[p * 4 + 3] = 0; continue; }
    // a beirada é meio logo, meio fundo: fica meio transparente, para não sobrar um contorno claro
    const x = p % w;
    if ((x && visto[p - 1]) || (x < w - 1 && visto[p + 1]) || (p >= w && visto[p - w]) || (p < (h - 1) * w && visto[p + w])) data[p * 4 + 3] = Math.min(255, Math.max(60, longe(p) * 3));
  }
  return true;
}

/** O pedaço que tem desenho: { x, y, w, h } ou null. */
export function miolo({ data, width: w, height: h }) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** A cor forte que mais aparece na logo, ou null se ela for só preta, branca ou cinza. */
export function corDaLogo({ data }, viva = 60) {
  const somas = new Map();
  for (let i = 0; i < data.length; i += 16) {
    const [r, g, b, a] = data.slice(i, i + 4), alto = Math.max(r, g, b), baixo = Math.min(r, g, b);
    if (a < 200 || alto - baixo < viva) continue;
    const chave = `${r >> 5},${g >> 5},${b >> 5}`, s = somas.get(chave) ?? [0, 0, 0, 0];
    s[0] += r; s[1] += g; s[2] += b; s[3]++;
    somas.set(chave, s);
  }
  const m = [...somas.values()].sort((a, b) => b[3] - a[3])[0];
  return m && m[3] > 20 ? `#${m.slice(0, 3).map((v) => Math.round(v / m[3]).toString(16).padStart(2, "0")).join("")}` : null;
}

const tela = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
export async function lerLogo(arquivo) {
  if (!/^image\//.test(arquivo.type) || /heic|heif|tiff/.test(arquivo.type)) throw new Error("Mande a logo em PNG, JPG ou SVG. Se ela está em PDF, tire uma foto da tela e envie.");
  const url = URL.createObjectURL(arquivo), img = new Image();
  try {
    img.src = url;
    await img.decode();
  } catch { URL.revokeObjectURL(url); throw new Error("Não consegui abrir essa imagem. Tente outra, em PNG ou JPG."); }
  // desenho em SVG não tem tamanho certo: sai grande
  const vetor = arquivo.type.includes("svg"), l = img.naturalWidth || 600, a = img.naturalHeight || 600, k = vetor ? 1600 / Math.max(l, a) : Math.min(1, 1600 / Math.max(l, a));
  const c = tela(Math.max(1, Math.round(l * k)), Math.max(1, Math.round(a * k)));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c;
}

/** A logo pronta para a arte: sem o fundo (se pedido) e sem as sobras em volta. */
export function prepararLogo(original, semFundo) {
  const dados = original.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, original.width, original.height);
  const tinhaFundo = semFundo && apagarFundo(dados), m = miolo(dados);
  if (!m) throw new Error("Esta imagem está vazia. Tente outra.");
  const inteira = tela(original.width, original.height), c = tela(m.w, m.h);
  inteira.getContext("2d").putImageData(dados, 0, 0);
  c.getContext("2d").drawImage(inteira, -m.x, -m.y);
  return { imagem: c, tinhaFundo, cor: corDaLogo(dados) };
}

// ---------- letras ----------
const carregadas = new Map();
export function carregarLetra(id) {
  const { familia, peso, arquivo } = LETRAS_DO_NOME[id];
  if (!carregadas.has(id)) {
    const f = new FontFace(familia, `url(/fontes/${arquivo}.woff2)`, { weight: String(peso) });
    carregadas.set(id, f.load().then(() => document.fonts.add(f)).catch(() => carregadas.delete(id)));
  }
  return carregadas.get(id);
}

// ---------- desenhar ----------
const linhasDe = (ctx, escrito, largura) => {
  const linhas = [""];
  for (const palavra of escrito.trim().split(/\s+/)) {
    const junto = linhas.at(-1) ? `${linhas.at(-1)} ${palavra}` : palavra;
    if (ctx.measureText(junto).width <= largura || !linhas.at(-1)) linhas[linhas.length - 1] = junto; else linhas.push(palavra);
  }
  return linhas;
};

/** Escolhe o maior tamanho em que o texto cabe em `largura`, em `teto` de altura e em até `maximo` linhas. Medidas em mm. */
function encaixar(ctx, escrito, letra, { tamanho, menor, largura, maximo = 1, teto = Infinity, equilibrar = false }) {
  for (let t = tamanho; ; t -= 0.25) {
    ctx.font = `${letra.peso} ${t * letra.altura}px "${letra.familia}", sans-serif`;
    let linhas = linhasDe(ctx, escrito, largura);
    // linhas de tamanho parecido, e não uma palavra sozinha embaixo
    if (equilibrar) for (let l = largura * 0.96; linhas.length > 1 && l > largura * 0.4; l *= 0.96) { const outras = linhasDe(ctx, escrito, l); if (outras.length > linhas.length || outras.some((x) => ctx.measureText(x).width > l)) break; linhas = outras; }
    const cabe = linhas.length <= maximo && linhas.length * t * 1.18 <= teto && linhas.every((l) => ctx.measureText(l).width <= largura);
    if (cabe || t <= menor) return { t, linhas: linhas.slice(0, cabe ? undefined : maximo), altura: Math.min(linhas.length, maximo) * t * 1.18, cabe };
  }
}

function icone(ctx, nome, x, y, lado, cor, giro = 0) {
  ctx.save();
  ctx.translate(x + lado / 2, y + lado / 2);
  ctx.rotate(giro);
  ctx.scale(lado / 256, lado / 256);
  ctx.translate(-128, -128);
  ctx.fillStyle = cor;
  ctx.fill(new Path2D(DESENHOS[nome]));
  ctx.restore();
}

function blocoDeTexto(ctx, escrito, letra, opcoes, cor, avisos) {
  const e = encaixar(ctx, escrito, letra, opcoes);
  if (!e.cabe) avisos.add("Um dos textos ficou longo demais e foi cortado. Escreva mais curto.");
  return { altura: e.altura, depois: opcoes.depois ?? 0, desenhar: (cx, y) => {
    ctx.font = `${letra.peso} ${e.t * letra.altura}px "${letra.familia}", sans-serif`;
    ctx.fillStyle = cor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    e.linhas.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.5) * e.t * 1.18));
  } };
}

function blocoDeContato(ctx, [desenho, escrito], letra, cor, largura, avisos, tamanho = 5) {
  const e = encaixar(ctx, escrito, letra, { tamanho, menor: 3, largura: largura - tamanho * 1.5 });
  if (!e.cabe) avisos.add("Um dos textos ficou longo demais e foi cortado. Escreva mais curto.");
  return { altura: e.t * 1.36, depois: 0, desenhar: (cx, y) => {
    ctx.font = `${letra.peso} ${e.t * letra.altura}px "${letra.familia}", sans-serif`;
    const w = ctx.measureText(e.linhas[0]).width, lado = e.t * 1.15, x = cx - (w + lado + 1.2) / 2;
    icone(ctx, desenho, x, y + (e.t * 1.36 - lado) / 2, lado, cor);
    ctx.fillStyle = cor;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(e.linhas[0], x + lado + 1.2, y + e.t * 0.7);
  } };
}

function empilhar(blocos, cx, topo, altura) {
  const soma = blocos.reduce((s, b, i) => s + b.altura + (i < blocos.length - 1 ? b.depois : 0), 0);
  let y = topo + (altura - soma) / 2;
  for (const b of blocos) { b.desenhar(cx, y); y += b.altura + b.depois; }
}

// ---------- a arte da IA e o nome por cima ----------
const CELULA = 8; // pixels
/**
 * Onde há desenho numa arte de fundo branco: `caixa` em pixels e `meio`, o maior vazio no centro da caixa (em fração dela),
 * ou null se o desenho não deixa lugar para o nome no meio. `alto`: o mesmo, de forma mais quadrada, para a logo com os dados embaixo.
 */
export function lerVazio({ data, width: w, height: h }) {
  const cw = Math.ceil(w / CELULA), ch = Math.ceil(h / CELULA), tinta = new Uint8Array(cw * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (Math.min(data[i], data[i + 1], data[i + 2]) < 238) tinta[(y / CELULA | 0) * cw + (x / CELULA | 0)]++;
  }
  const tem = (x, y) => tinta[y * cw + x] > 2; // um pontinho solto não conta
  let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (tem(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; }
  if (x1 < 0) return { caixa: null, meio: null, alto: null };
  const L = x1 - x0 + 1, A = y1 - y0 + 1, centro = x0 + (L >> 1);
  const metade = Array.from({ length: A }, (_, i) => { let n = 0; while (centro - n >= x0 && centro + n <= x1 && !tem(centro - n, y0 + i) && !tem(centro + n, y0 + i)) n++; return n; });
  const maior = (forma) => {
    let meio = null, nota = 0;
    for (let a = 0; a < A; a++) for (let b = a; b < A && metade[b]; b++) {
      // o texto fica no centro: em cima e embaixo o desenho pode entrar um pouco nos cantos
      const lh = b - a + 1, beira = Math.floor(lh / 4);
      let lado = Infinity;
      for (let i = a; i <= b; i++) lado = Math.min(lado, i < a + beira || i > b - beira ? metade[i] / 0.72 : metade[i]);
      lado = Math.floor(lado);
      if (!lado) continue;
      const lw = 2 * lado - 1, vale = Math.min(lw, lh * forma) + (lw + lh) / 10;
      if (vale > nota) { nota = vale; meio = { x: (centro - lado + 1 - x0) / L, y: a / A, w: lw / L, h: lh / A }; }
    }
    const miolo = meio && meio.y + meio.h / 2;
    return meio && meio.w >= 0.42 && meio.h >= 0.26 && miolo > 0.3 && miolo < 0.7 ? meio : null;
  };
  return {
    caixa: { x: x0 * CELULA, y: y0 * CELULA, w: Math.min(w - x0 * CELULA, L * CELULA), h: Math.min(h - y0 * CELULA, A * CELULA) },
    meio: maior(2.4), // nome e frase são mais largos que altos
    alto: maior(1),
  };
}

/** Prepara a arte que chegou, já com o fundo clareado: sem as sobras brancas em volta, com o lugar do nome e a cor mais forte. */
export function prepararArte(canvas) {
  const dados = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height), { caixa, meio, alto } = lerVazio(dados);
  if (!caixa) throw new Error("Esta arte veio vazia. Escolha outra.");
  const imagem = tela(caixa.w, caixa.h);
  imagem.getContext("2d").drawImage(canvas, -caixa.x, -caixa.y);
  return { imagem, meio, alto, cor: corDaLogo(dados, 130) ?? corDaLogo(dados) }; // a cor mais viva fica melhor na letra
}

/** Escreve o nome (ou a frase) no lugar dele: { x, y, w, h, letra, letra2, cor, cor2, frase }. É a mesma conta na loja e na impressão. */
export function escreverNome(ctx, lugar, { nome, cargo = "" }, avisos = new Set()) {
  const { x, y, w, h, frase = "" } = lugar, letra2 = LETRAS_DO_NOME[lugar.letra2], miudos = [cargo, frase].filter(Boolean);
  const embaixo = miudos.map((t, i) => blocoDeTexto(ctx, t, letra2, { tamanho: Math.min(5, h * 0.18), menor: 2.6, largura: w * 0.86, maximo: 2, teto: h * (miudos.length > 1 ? 0.27 : 0.4), depois: i ? 0 : 0.6, equilibrar: true }, lugar.cor2, avisos));
  const resto = h - embaixo.reduce((s, b) => s + b.altura + b.depois, 0) - (embaixo.length ? 1 : 0);
  // o nome nunca é cortado: diminui até caber inteiro, em uma ou mais linhas
  const grande = blocoDeTexto(ctx, nome, LETRAS_DO_NOME[lugar.letra], { tamanho: Math.min(24, resto / 1.4), menor: 1.6, largura: w, maximo: 3, teto: resto, depois: 1, equilibrar: true }, lugar.cor, avisos);
  empilhar([grande, ...embaixo], x + w / 2, y, h);
}

/** A arte de uma pessoa do lote, a partir da arte sem nome que veio no pedido. Devolve um JPEG. */
export async function arteComNome(base, lugar, pessoa, medidas = MEDIDAS) {
  const [bitmap] = await Promise.all([createImageBitmap(base), carregarLetra(lugar.letra), carregarLetra(lugar.letra2)]);
  const c = tela(bitmap.width, bitmap.height), ctx = c.getContext("2d");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  if (![lugar.letra, lugar.letra2].every((l) => carregadas.has(l))) throw new Error("Não consegui abrir a letra do nome. Confira a internet e tente de novo.");
  ctx.scale(c.width / medidas.largura, c.height / medidas.altura);
  escreverNome(ctx, lugar, pessoa);
  return new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error("Não consegui escrever o nome na arte. Tente de novo."))), "image/jpeg", 0.95));
}

const ESPACO = { w: 106, y: 5, h: 85 }; // onde a arte da IA cabe, em cada lado
/** Desenha a arte e devolve o lugar vazio dela: no meio ou, com `acima`, por cima. Sem arte, o lado inteiro. */
function porArte(ctx, arte, cx, acima = 0) {
  const e = { ...ESPACO, x: cx - ESPACO.w / 2 };
  if (!arte) return { x: e.x + 8, y: e.y + 2, w: e.w - 16, h: e.h - 4, meio: false };
  const { imagem, meio } = arte, topo = meio ? 0 : acima;
  const k = Math.min(e.w / imagem.width, (e.h - topo) / imagem.height), w = imagem.width * k, h = imagem.height * k, x = cx - w / 2, y = e.y + (e.h - topo - h) / 2 + topo;
  ctx.drawImage(imagem, x, y, w, h);
  if (meio) return { x: x + meio.x * w, y: y + meio.y * h, w: meio.w * w, h: meio.h * h, meio: true };
  return topo ? { x: cx - 45, y: y - topo, w: 90, h: topo - 1.5, meio: false } : null;
}

/** A logo e os dados, no lugar que o desenho deixou. Se não couber folgado, tudo diminui junto. */
function ladoDaMarca(ctx, d, logo, arte, cx, avisos) {
  let lugar = porArte(ctx, arte && { ...arte, meio: arte.alto }, cx);
  if (!lugar) { // o desenho invadiu o meio: abre um espaço branco para a logo não ficar por cima dele
    lugar = { x: cx - 34, y: ESPACO.y + ESPACO.h / 2 - 27, w: 68, h: 54, meio: true };
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.roundRect(lugar.x, lugar.y, lugar.w, lugar.h, 6); ctx.fill();
  }
  if (lugar.meio) lugar = { x: lugar.x + 2, y: lugar.y + 2, w: lugar.w - 4, h: lugar.h - 4 };
  const letra = LETRAS[d.letra], cor = noBranco(d.cor), lista = contatos(d), comLogo = d.modo === "logo" && logo;
  const montar = (k) => {
    const avisos = new Set(), largura = Math.min(84, lugar.w / k), altura = lugar.h / k, textos = [];
    if (d.nome.trim()) textos.push(blocoDeTexto(ctx, d.nome, letra, comLogo ? { tamanho: 9, menor: 5, largura, maximo: 1, depois: 1.2 } : { tamanho: 17, menor: 7, largura, maximo: 2, depois: 2, equilibrar: true }, cor, avisos));
    if (d.faz.trim()) textos.push(blocoDeTexto(ctx, d.faz, letra, { tamanho: 5.6, menor: 3.6, largura, maximo: 2, depois: 1, equilibrar: true }, "#333333", avisos));
    if (d.registro.trim()) textos.push(blocoDeTexto(ctx, d.registro, letra, { tamanho: 4.6, menor: 3.4, largura, depois: 1 }, "#333333", avisos));
    if (lista.length && textos.length) textos.at(-1).depois = 3.4;
    textos.push(...lista.map((c) => blocoDeContato(ctx, c, letra, "#333333", largura, avisos)));
    return { k, largura, altura, textos, avisos, ocupado: textos.reduce((s, b) => s + b.altura + b.depois, 0) };
  };
  let m = montar(1);
  while (m.k > 0.55 && m.ocupado + (comLogo ? Math.max(30, m.altura * 0.42) : 0) > m.altura) m = montar(m.k - 0.05);
  const { k, largura, altura, textos, ocupado } = m;
  m.avisos.forEach((a) => avisos.add(a));
  if (comLogo) {
    const sobra = Math.max(14, Math.min(textos.length ? 50 : 64, altura - ocupado - (textos.length ? 3 : 0))), t = Math.min(largura / logo.width, sobra / logo.height) * (d.tamanho / 100), w = logo.width * t, h = logo.height * t;
    if (logo.width / ((w * k) / 25.4) < 110) avisos.add("Esta logo é pequena e pode sair borrada na caneca. Se tiver, mande uma maior.");
    textos.unshift({ altura: h, depois: 3, desenhar: (x, y) => ctx.drawImage(logo, x - w / 2, y, w, h) });
  }
  ctx.save();
  ctx.translate(lugar.x + lugar.w / 2, lugar.y);
  ctx.scale(k, k);
  empilhar(textos, 0, 0, altura);
  ctx.restore();
}

/** O desenho da opção escolhida, com o nome ou a frase por cima. */
function ladoDaOpcao(ctx, d, arte, cx, avisos) {
  const escrito = textoDoLado2(d), l = porArte(ctx, arte, cx, escrito ? Math.min(24, ESPACO.h * 0.29) : 0);
  if (!escrito || !l) return;
  const lugar = l.meio ? { x: l.x + 2.5, y: l.y + 1.5, w: l.w - 5, h: l.h - 3 } : l;
  escreverNome(ctx, { ...lugar, letra: d.letraDoNome, letra2: d.letra, cor: paraLer(arte?.cor ?? "#222222"), cor2: "#333333" }, escrito, avisos);
}

/** Desenha a arte inteira. `escala` 1 é a de impressão (300 dpi). `artes`: { marca, lado2 }, as da IA já preparadas. Devolve { canvas, avisos }. */
export function desenharMarca(d, logo, escala = 1, artes = {}) {
  const { largura, altura } = MEDIDAS, c = tela(Math.round(largura * MM * escala), Math.round(altura * MM * escala)), ctx = c.getContext("2d"), avisos = new Set();
  ctx.scale(c.width / largura, c.height / altura);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largura, altura);
  ladoDaMarca(ctx, d, logo, artes.marca, largura / 4, avisos);
  if (d.lado2 === "repetir") ladoDaMarca(ctx, d, logo, artes.marca, (largura * 3) / 4, avisos);
  else if (d.lado2) ladoDaOpcao(ctx, d, artes.lado2, (largura * 3) / 4, avisos);
  return { canvas: c, avisos: [...avisos] };
}
