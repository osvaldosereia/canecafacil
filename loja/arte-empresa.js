// A arte da caneca com a marca do cliente, montada aqui mesmo no aparelho, sempre em fundo branco. Tudo medido em milímetros.
// Lado esquerdo: a logo e, embaixo, as linhas de texto, cada uma com a sua letra, tamanho e cor. A IA não desenha nada nele. Lado direito: uma das opções de LADO_2.

import { CLIMAS, ENFEITES, ESTILOS_DA_FOTO, FRASES, MAX_IDEIA, idDeArte } from "./artes-prontas.js";
import { AREAS, DESENHOS } from "./temas-empresas.js";

export const MEDIDAS = { largura: 230, altura: 95 };
const MM = 300 / 25.4; // pontos por milímetro a 300 dpi
export const LETRAS = {
  moderna: { nome: "Moderna", familia: "Figtree", peso: 700, arquivo: "figtree", altura: 1 },
  classica: { nome: "Clássica", familia: "Playfair Display", peso: 700, arquivo: "playfair", altura: 1 },
  forte: { nome: "Forte", familia: "Oswald", peso: 600, arquivo: "oswald", altura: 1.08 },
  amigavel: { nome: "Amigável", familia: "Fredoka", peso: 600, arquivo: "fredoka", altura: 1.04 },
  reta: { nome: "Reta", familia: "Montserrat", peso: 700, arquivo: "montserrat", altura: 0.96 },
  cartaz: { nome: "Cartaz", familia: "Bebas Neue", peso: 400, arquivo: "bebas", altura: 1.2 },
  nobre: { nome: "Nobre", familia: "Cinzel", peso: 700, arquivo: "cinzel", altura: 0.96 },
  caderno: { nome: "Caderno", familia: "Caveat", peso: 700, arquivo: "caveat", altura: 1.28 },
  elegante: { nome: "Elegante", familia: "Great Vibes", peso: 400, arquivo: "greatvibes", altura: 1.3 },
  alegre: { nome: "Alegre", familia: "Pacifico", peso: 400, arquivo: "pacifico", altura: 0.92 },
  manuscrita: { nome: "Manuscrita", familia: "Dancing Script", peso: 700, arquivo: "dancing", altura: 1.16 },
};
/** O que pode ir no lado direito: [nome, explicação]. */
export const LADO_2 = {
  repetir: ["Repetir a logo e os textos", "Os dois lados ficam iguais"],
  soNome: ["Só um nome", "De um cliente ou colaborador, com a decoração que você escolher"],
  pessoa: ["Foto e nome", "A IA faz a arte a partir da foto, em desenho ou realista"],
  frase: ["Frase", "A sua, ou uma que a IA escreve"],
  cidade: ["Homenagear a cidade", "A IA pesquisa os lugares e a cultura de lá"],
  imagem: ["Enviar uma imagem", "A IA cria a arte a partir dela"],
};
export const CORES = ["#1d3557", "#0f766e", "#166534", "#c2410c", "#a61b1b", "#7c2d6b", "#6b4423", "#222222"];

/** As linhas de texto do lado esquerdo, na ordem em que aparecem embaixo da logo. */
export const LINHAS = ["nome", "faz", "registro", "telefone", "site", "instagram"];
/** Tamanho em pontos, como nos programas de texto. 0 é o tamanho automático. */
export const PONTOS = { menor: 8, maior: 150 };
const PONTO = 25.4 / 72; // em mm
const LIMITES = { nome: 50, faz: 60, registro: 40, telefone: 20, site: 60, instagram: 40 };
const texto = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trimStart().slice(0, n) : "");
export const areaDe = (d) => AREAS.find((a) => a.id === d.area) ?? AREAS[0];

/** O tamanho da arte de cada lado, em %. Em 100 o lado esquerdo sai como foi montado, e a arte da IA quase enche o lado dela. */
export const ESCALA = { menor: 40, maior: 110 };
/** Cada opção guarda as artes dela: `arteId` é a escolhida; `feitas`, as já criadas; `escrito`, o texto que a IA desenhou; `frases`, outras que ela sugeriu. */
const MAX_FEITAS = 8;
const lerFrases = (v) => (Array.isArray(v) ? v : []).map((f) => ({ texto: texto(f?.texto, 90), autor: texto(f?.autor, 40) })).filter((f) => f.texto).slice(0, 5);
function lerArte(v) {
  // sem `escrito` é uma arte antiga, feita sem as letras: não serve mais
  const feitas = (Array.isArray(v?.feitas) ? v.feitas : []).filter((f) => idDeArte(f?.id) && typeof f.escrito === "string").slice(0, MAX_FEITAS).map((f) => ({ id: f.id, escrito: texto(f.escrito, 90), frases: lerFrases(f.frases) }));
  return { arteId: feitas.some((f) => f.id === v?.arteId) ? v.arteId : "", feitas, pedido: typeof v?.pedido === "string" ? v.pedido.slice(0, MAX_IDEIA) : "" };
}
/** O que veio guardado do aparelho pode ser antigo ou estar estragado: só passa o que tem o formato certo. */
export function normalizarMarca(v) {
  const d = v && typeof v === "object" ? v : {}, um = (valor, lista, padrao) => (Object.hasOwn(lista, typeof valor === "string" ? valor : "") ? valor : padrao);
  const lado = (k) => (d[k] && typeof d[k] === "object" ? d[k] : {}), escala = (n) => (Number.isFinite(d.escala?.[n]) ? Math.min(ESCALA.maior, Math.max(ESCALA.menor, d.escala[n])) : 100);
  return {
    ...Object.fromEntries(Object.entries(LIMITES).map(([k, n]) => [k, d.exemplo?.[k] && d.exemplo[k] === d[k] ? "" : texto(d[k], n)])), // rascunho antigo, feito a partir de um modelo: o dado inventado sai
    area: areaDe(d).id, modo: d.modo === "nome" ? "nome" : "logo", tamanho: Number.isFinite(d.tamanho) ? Math.min(100, Math.max(25, d.tamanho)) : 80, escala: { 1: escala(1), 2: escala(2) },
    estilos: Object.fromEntries(LINHAS.map((k) => {
      // rascunho antigo: a letra e a cor eram uma só para tudo
      const e = d.estilos?.[k] ?? { letra: d.letra, cor: k === "nome" ? d.cor : "" };
      return [k, { letra: um(e.letra, LETRAS, "moderna"), tam: e.tam >= PONTOS.menor && e.tam <= PONTOS.maior ? Math.round(e.tam) : 0, cor: /^#[0-9a-f]{6}$/i.test(e.cor ?? "") ? e.cor : "" }];
    })),
    lado2: um(d.lado2, LADO_2, ""),
    soNome: { ...lerArte(lado("soNome")), nome: texto(lado("soNome").nome, 30), enfeite: um(lado("soNome").enfeite, ENFEITES, "") },
    pessoa: { ...lerArte(lado("pessoa")), nome: texto(lado("pessoa").nome, 30), estilo: um(lado("pessoa").estilo, ESTILOS_DA_FOTO, "desenho"), clima: um(lado("pessoa").clima, CLIMAS, ""), trabalho: texto(lado("pessoa").trabalho, 80) },
    cidade: { ...lerArte(lado("cidade")), uf: /^[A-Z]{2}$/.test(lado("cidade").uf ?? "") ? lado("cidade").uf : "", cidade: texto(lado("cidade").cidade, 50) },
    frase: { ...lerArte(lado("frase")), frase: texto(lado("frase").frase, 90), assunto: um(lado("frase").assunto, FRASES, ""), tema: texto(lado("frase").tema, 160) },
    imagem: { ...lerArte(lado("imagem")), escrever: texto(lado("imagem").escrever, 60) },
  };
}
/** Guarda uma arte nova na opção dela e já a escolhe. */
export const comArte = (lado, nova) => ({ ...lado, arteId: nova.id, feitas: [{ id: nova.id, escrito: nova.escrito, frases: nova.frases }, ...lado.feitas].slice(0, MAX_FEITAS) });
/** A arte escolhida de uma opção: { id, escrito, frases } ou undefined. */
export const arteDe = (lado) => lado?.feitas?.find((f) => f.id === lado.arteId);
/** O que a pessoa escreveu para a IA desenhar: o nome da chave em d[opção], ou undefined. */
export const ESCRITO = { soNome: "nome", pessoa: "nome", frase: "frase", imagem: "escrever" };
/** O texto mudou depois que a arte foi feita? Então ela está com o texto antigo. */
export function textoMudou(d, opcao = d.lado2) {
  const arte = arteDe(d[opcao]), agora = d[opcao]?.[ESCRITO[opcao]]?.replace(/\s+/g, " ").trim();
  return Boolean(arte && agora && agora !== arte.escrito);
}

// ---------- contato ----------
export const digitos = (v) => String(v ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
export const telefoneBonito = (v) => { const n = digitos(v); return n.length === 10 || n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}` : v.trim(); };
export const siteLimpo = (v) => v.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
export const instagramLimpo = (v) => v.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@+/, "").replace(/[/?].*$/, "");
/** Os contatos: o símbolo que vai na frente, se tiver, e como o texto sai escrito. */
const CONTATOS = { telefone: ["whatsapp-logo", telefoneBonito], site: ["", siteLimpo], instagram: ["instagram-logo", (v) => `@${instagramLimpo(v)}`] };
const comoSai = (d, campo) => CONTATOS[campo]?.[1](d[campo]) ?? d[campo].trim();

/** O que falta para a caneca poder ir para o carrinho: { campo, erro } ou null. */
export function oQueFalta(d, temLogo) {
  if (d.modo === "logo" && !temLogo) return { campo: "logo", erro: "Envie a sua logo." };
  if (d.modo === "nome" && !d.nome.trim()) return { campo: "nome", erro: "Escreva o nome da empresa ou o seu." };
  if (!d.lado2) return { campo: "lado2", erro: "Escolha o que vai no lado direito." };
  if (d.lado2 !== "repetir" && !d[d.lado2].arteId) return { campo: `criar_${d.lado2}`, erro: "Toque em “Gerar a arte” para criar o lado direito." };
  if (textoMudou(d)) return { campo: `criar_${d.lado2}`, erro: `Você mudou o texto, e a arte ainda está com “${arteDe(d[d.lado2]).escrito}”. Toque em “Gerar outra arte”.` };
  return null;
}

/** As linhas que aparecem no carrinho, no pedido e na oficina. */
export function resumoDaMarca(d) {
  const entre = (t) => (t?.trim() ? `“${t.replace(/\s+/g, " ").trim().slice(0, 200)}”` : ""), junto = (...partes) => partes.filter(Boolean).join(", "), pedido = (v, nome = "pedido") => v.pedido.trim() && `${nome}: ${entre(v.pedido)}`;
  const escrito = arteDe(d[d.lado2])?.escrito ?? "";
  const lado2 = {
    repetir: () => "igual ao esquerdo", soNome: () => junto(`o nome ${escrito}`, ENFEITES[d.soNome.enfeite] && `decoração: ${ENFEITES[d.soNome.enfeite].toLowerCase()}`),
    pessoa: () => junto(`arte da foto de ${escrito}`, CLIMAS[d.pessoa.clima]?.toLowerCase(), d.pessoa.clima === "trabalhando" && d.pessoa.trabalho.trim(), pedido(d.pessoa)),
    cidade: () => junto(`homenagem a ${d.cidade.cidade}, ${d.cidade.uf}`, pedido(d.cidade, "destaque")), frase: () => entre(escrito), imagem: () => junto("arte da imagem enviada", entre(escrito), pedido(d.imagem)),
  }[d.lado2]?.() ?? "em branco";
  return [`Lado esquerdo: ${junto(d.modo === "logo" && "logo enviada", ...LINHAS.filter((k) => d[k].trim()).map((k) => comoSai(d, k)))}`, `Lado direito: ${lado2}`];
}

// ---------- cores ----------
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luz = (hex) => { const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** A cor como letra no branco: se for clara demais para ler, sai escura. */
const noBranco = (cor) => (contraste(cor, "#ffffff") >= 3 ? cor : "#1b1b1b");

// ---------- logo ----------
const FOLGA = 38; // quanto a cor pode mudar e ainda ser o fundo
/** Apaga o fundo liso de uma imagem, a partir das bordas: o branco de dentro da logo fica. Devolve se achou um fundo. */
export function apagarFundo({ data, width: w, height: h }, folga = FOLGA) {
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

/** Os ajustes que a pessoa faz na logo (logo-da-empresa.js). `riscos`: o que ela apagou com o dedo, [{ r, p: [x, y, …] }], em fração da largura. */
export function normalizarAjuste(v) {
  const riscos = (Array.isArray(v?.riscos) ? v.riscos : []).filter((x) => x?.r > 0 && x.r < 1 && Array.isArray(x.p) && x.p.length > 1 && x.p.length % 2 === 0 && x.p.every(Number.isFinite)).map(({ r, p }) => ({ r, p }));
  return { semFundo: v?.semFundo !== false, folga: v?.folga >= 5 && v.folga <= 160 ? v.folga : FOLGA, dentro: v?.dentro === true, cor: /^#[0-9a-f]{6}$/i.test(v?.cor ?? "") ? v.cor : "", riscos };
}
/** Tira também o que tem a cor do fundo por dentro da logo, como o miolo das letras. */
function apagarPorDentro({ data }, [r, g, b], folga) {
  for (let i = 0; i < data.length; i += 4) {
    const longe = Math.max(Math.abs(data[i] - r), Math.abs(data[i + 1] - g), Math.abs(data[i + 2] - b));
    if (longe <= folga) data[i + 3] = 0; else if (longe < folga + 40) data[i + 3] = Math.min(data[i + 3], ((longe - folga) / 40) * 255);
  }
}
/** A logo quase some na caneca branca? */
function muitoClara(data) {
  let tinta = 0, claros = 0;
  for (let i = 0; i < data.length; i += 16) if (data[i + 3] > 128) { tinta++; if (Math.min(data[i], data[i + 1], data[i + 2]) > 215) claros++; }
  return claros > tinta * 0.75;
}
/** Pinta a logo de uma cor só. O branco de dentro continua branco, a não ser que ela seja quase toda clara. */
export function pintarLogo(data, cor, tudo) {
  const nova = rgb(cor);
  for (let i = 0; i < data.length; i += 4) {
    const branco = tudo ? 0 : Math.min(1, Math.max(0, (Math.min(data[i], data[i + 1], data[i + 2]) - 190) / 50));
    for (let c = 0; c < 3; c++) data[i + c] = nova[c] + (255 - nova[c]) * branco;
  }
}
/** A logo ajustada, ainda do tamanho da imagem enviada: { tela, fundo, clara }. `fundo`: "tirado", "sem" ou "difícil", quando ele não é liso. */
export function tratarLogo(original, ajuste) {
  const { width: w, height: h } = original, dados = original.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h);
  const canto = [...dados.data.slice(0, 4)], semFundo = [0, w - 1, (h - 1) * w, h * w - 1].some((p) => dados.data[p * 4 + 3] < 250);
  const tirou = ajuste.semFundo && apagarFundo(dados, ajuste.folga);
  if (ajuste.dentro) apagarPorDentro(dados, semFundo ? [255, 255, 255] : canto, ajuste.folga);
  const c = tela(w, h), ctx = c.getContext("2d");
  ctx.putImageData(dados, 0, 0);
  ctx.globalCompositeOperation = "destination-out";
  for (const risco of ajuste.riscos) riscar(ctx, risco, w);
  ctx.globalCompositeOperation = "source-over";
  const pronta = ctx.getImageData(0, 0, w, h), clara = muitoClara(pronta.data);
  if (ajuste.cor) { pintarLogo(pronta.data, ajuste.cor, clara); ctx.putImageData(pronta, 0, 0); }
  return { tela: c, clara: clara && !ajuste.cor, fundo: tirou ? "tirado" : semFundo ? "sem" : "difícil" };
}
export function riscar(ctx, { r, p }, w) {
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = r * 2 * w;
  ctx.beginPath();
  ctx.moveTo(p[0] * w, p[1] * w);
  for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i] * w + 0.01, p[i + 1] * w);
  ctx.stroke();
}
/** A logo pronta para a arte, sem as sobras em volta: { imagem, cor, clara }, ou null se não sobrou nada. */
export function prepararLogo({ tela: tratada, clara }) {
  const dados = tratada.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, tratada.width, tratada.height), m = miolo(dados);
  if (!m) return null;
  const c = tela(m.w, m.h);
  c.getContext("2d").drawImage(tratada, -m.x, -m.y);
  return { imagem: c, cor: corDaLogo(dados), clara };
}

// ---------- letras ----------
const carregadas = new Map();
export function carregarLetra(id) {
  const { familia, peso, arquivo } = LETRAS[id];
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

/** Um bloco é uma parte da coluna de textos, que `empilhar` põe no lugar. `desenhar(cx, y)` devolve a largura que ocupou. */
function blocoDeTexto(ctx, escrito, letra, opcoes, cor, avisos) {
  const e = encaixar(ctx, escrito, letra, opcoes);
  if (!e.cabe) avisos.add("Um dos textos ficou longo demais e foi cortado. Escreva mais curto.");
  return { altura: e.altura, depois: opcoes.depois ?? 0, t: e.t, cor, desenhar: (cx, y) => {
    ctx.font = `${letra.peso} ${e.t * letra.altura}px "${letra.familia}", sans-serif`;
    ctx.fillStyle = cor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    e.linhas.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.5) * e.t * 1.18));
    return Math.max(...e.linhas.map((l) => ctx.measureText(l).width));
  } };
}

function blocoDeContato(ctx, desenho, escrito, letra, { tamanho, largura, depois }, cor, avisos) {
  const e = encaixar(ctx, escrito, letra, { tamanho, menor: 2.8, largura: largura - (desenho ? tamanho * 1.5 : 0) });
  if (!e.cabe) avisos.add("Um dos textos ficou longo demais e foi cortado. Escreva mais curto.");
  return { altura: e.t * 1.36, depois, t: e.t, cor, desenhar: (cx, y) => {
    ctx.font = `${letra.peso} ${e.t * letra.altura}px "${letra.familia}", sans-serif`;
    const w = ctx.measureText(e.linhas[0]).width, lado = desenho ? e.t * 1.15 : 0, vao = desenho ? e.t * 0.24 : 0, x = cx - (w + lado + vao) / 2;
    if (desenho) icone(ctx, desenho, x, y + (e.t * 1.36 - lado) / 2, lado, cor);
    ctx.fillStyle = cor;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(e.linhas[0], x + lado + vao, y + e.t * 0.7);
    return w + lado + vao;
  } };
}

const alturaDe = (blocos) => blocos.reduce((s, b, i) => s + b.altura + (i < blocos.length - 1 ? b.depois : 0), 0);
/** Desenha os blocos em coluna, no meio de `altura`. Devolve onde cada um ficou: [{ campo, x, y, w, h, pontos, cor }]. */
function empilhar(blocos, cx, topo, altura) {
  let y = topo + (altura - alturaDe(blocos)) / 2;
  return blocos.map((b) => {
    const w = b.desenhar(cx, y), lugar = { campo: b.campo, x: cx - w / 2, y, w, h: b.altura, pontos: b.t / PONTO, cor: b.cor };
    y += b.altura + b.depois;
    return lugar;
  });
}
/**
 * O mesmo, com a coluna toda no tamanho `escala` (1 é o natural). Se passar do lugar, tudo diminui junto.
 * `pontos` continua sendo o da linha, antes da escala: é o número que a pessoa escolheu.
 */
function empilharNoLugar(ctx, blocos, { x, y, w, h }, escala, avisos) {
  ctx.save();
  ctx.globalAlpha = 0; // só para medir
  const largura = Math.max(...empilhar(blocos, 0, 0, h).map((l) => l.w)), altura = alturaDe(blocos), cx = x + w / 2;
  ctx.restore();
  const k = Math.min(escala, h / altura, w / largura), sobrou = Math.min(1, k / Math.min(escala, 1));
  if (sobrou < 0.97) avisos.add("Os textos não cabiam neste tamanho, e diminuímos tudo junto. Diminua ou apague uma linha.");
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(k, k);
  const lugares = empilhar(blocos, 0, 0, h / k);
  ctx.restore();
  return lugares.map((l) => ({ ...l, x: cx + l.x * k, y: y + l.y * k, w: l.w * k, h: l.h * k, pontos: l.pontos * sobrou }));
}

// ---------- a arte da IA ----------
const CELULA = 8; // pixels
/** Onde há desenho numa arte de fundo claro: { x, y, w, h } em pixels, ou null se ela está vazia. */
export function caixaDaArte({ data, width: w, height: h }) {
  const cw = Math.ceil(w / CELULA), ch = Math.ceil(h / CELULA), tinta = new Uint8Array(cw * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (Math.min(data[i], data[i + 1], data[i + 2]) < 238) tinta[(y / CELULA | 0) * cw + (x / CELULA | 0)]++;
  }
  let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (tinta[y * cw + x] > 2) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; } // um pontinho solto não conta
  return x1 < 0 ? null : { x: x0 * CELULA, y: y0 * CELULA, w: Math.min(w - x0 * CELULA, (x1 - x0 + 1) * CELULA), h: Math.min(h - y0 * CELULA, (y1 - y0 + 1) * CELULA) };
}
/** Prepara a arte que chegou, já com o fundo clareado: devolve um canvas sem as sobras brancas em volta. */
export function prepararArte(canvas) {
  const caixa = caixaDaArte(canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height));
  if (!caixa) throw new Error("Esta arte veio vazia. Escolha outra.");
  const imagem = tela(caixa.w, caixa.h);
  imagem.getContext("2d").drawImage(canvas, -caixa.x, -caixa.y);
  return imagem;
}

// ---------- pedidos antigos, com uma lista de nomes ----------
/** Só para os pedidos com uma lista de nomes. Escreve o nome no lugar dele: { x, y, w, h, letra, letra2, cor, cor2, frase }. É a conta que a loja usou quando o pedido foi feito: não mude. */
export function escreverNome(ctx, lugar, { nome, cargo = "" }, avisos = new Set()) {
  const { x, y, w, h, frase = "" } = lugar, letra2 = LETRAS[lugar.letra2], miudos = [cargo, frase].filter(Boolean);
  const embaixo = miudos.map((t, i) => blocoDeTexto(ctx, t, letra2, { tamanho: Math.min(5, h * 0.18), menor: 2.6, largura: w * 0.86, maximo: 2, teto: h * (miudos.length > 1 ? 0.27 : 0.4), depois: i ? 0 : 0.6, equilibrar: true }, lugar.cor2, avisos));
  const resto = h - embaixo.reduce((s, b) => s + b.altura + b.depois, 0) - (embaixo.length ? 1 : 0);
  // o nome nunca é cortado: diminui até caber inteiro, em uma ou mais linhas
  const grande = blocoDeTexto(ctx, nome, LETRAS[lugar.letra], { tamanho: Math.min(24, resto / 1.4), menor: 1.6, largura: w, maximo: 3, teto: resto, depois: 1, equilibrar: true }, lugar.cor, avisos);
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

const ESPACO = { w: 106, y: 5, h: 85 }; // o que dá para usar de cada lado
/** Desenha a arte da IA no meio do lado dela. */
function porArte(ctx, imagem, cx, escala) {
  const k = Math.min(ESPACO.w / imagem.width, ESPACO.h / imagem.height) * (escala * 100 / ESCALA.maior), w = imagem.width * k, h = imagem.height * k;
  ctx.drawImage(imagem, cx - w / 2, ESPACO.y + (ESPACO.h - h) / 2, w, h);
}

const ESCURO = "#333333";
/** A logo e as linhas de texto, cada uma com o estilo dela. */
function ladoDaMarca(ctx, d, logo, cx, escala, avisos) {
  const lugar = { x: cx - ESPACO.w / 2, y: ESPACO.y, ...ESPACO }, larguraMaxima = 100, comLogo = d.modo === "logo" && logo, blocos = [];
  for (const campo of LINHAS) {
    if (!d[campo].trim()) continue;
    const { letra, tam, cor } = d.estilos[campo], l = LETRAS[letra], contato = CONTATOS[campo];
    const automatico = { nome: comLogo ? 9 : 17, faz: 6, registro: 5 }[campo] ?? 6, tamanho = tam ? tam * PONTO : automatico, largura = larguraMaxima;
    blocos.push({ campo, ...(contato ? blocoDeContato(ctx, contato[0], comoSai(d, campo), l, { tamanho, largura, depois: 0.6 }, cor || ESCURO, avisos)
      : blocoDeTexto(ctx, d[campo], l, { tamanho, menor: 2.8, largura, maximo: 2, depois: 1.2, equilibrar: true }, cor || (campo === "nome" ? noBranco(logo?.cor ?? CORES[0]) : ESCURO), avisos)) });
  }
  const contato = blocos.findIndex((b) => CONTATOS[b.campo]);
  if (contato > 0) blocos[contato - 1].depois = 3; // um respiro antes do contato
  if (comLogo) {
    const { imagem } = logo, sobra = Math.max(14, lugar.h - alturaDe(blocos) - 4), k = Math.min(larguraMaxima / imagem.width, sobra / imagem.height) * (d.tamanho / 100), w = imagem.width * k, h = imagem.height * k;
    if (imagem.width / ((w * escala) / 25.4) < 110) avisos.add("Esta logo é pequena e pode sair borrada na caneca. Mande uma maior ou toque em “Ajustar a logo” e em “Refazer com a IA”.");
    if (logo.clara) avisos.add("Esta logo é muito clara e quase some na caneca branca. Toque em “Ajustar a logo” e troque a cor.");
    blocos.unshift({ campo: "logo", altura: h, depois: 4, t: 0, desenhar: (x, y) => { ctx.drawImage(imagem, x - w / 2, y, w, h); return w; } });
  }
  return blocos.length ? empilharNoLugar(ctx, blocos, lugar, escala, avisos) : [];
}

/**
 * Desenha a arte inteira. `logo`: o que `prepararLogo` devolve. `arte`: a da IA no lado direito, que `prepararArte` devolve. `escala` 1 é a de impressão (300 dpi).
 * Devolve { canvas, avisos, lugares }; `lugares` diz onde ficou cada parte, em mm, com o tamanho e a cor que saíram: [{ lado, campo, x, y, w, h, pontos, cor }].
 */
export function desenharMarca(d, logo, arte, escala = 1) {
  const { largura, altura } = MEDIDAS, c = tela(Math.round(largura * MM * escala), Math.round(altura * MM * escala)), ctx = c.getContext("2d"), avisos = new Set();
  ctx.scale(c.width / largura, c.height / altura);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, largura, altura);
  const no = (lado, lugares) => lugares.map((l) => ({ lado, ...l })), cx = [largura / 4, (largura * 3) / 4];
  const lugares = [...no(1, ladoDaMarca(ctx, d, logo, cx[0], d.escala[1] / 100, avisos)), ...no(2, d.lado2 === "repetir" ? ladoDaMarca(ctx, d, logo, cx[1], d.escala[2] / 100, avisos) : [])];
  if (arte && d.lado2 && d.lado2 !== "repetir") porArte(ctx, arte, cx[1], d.escala[2] / 100);
  return { canvas: c, avisos: [...avisos], lugares };
}
/** As letras que a arte usa agora. */
export const letrasDaMarca = (d) => [...new Set(Object.values(d.estilos).map((e) => e.letra))];
