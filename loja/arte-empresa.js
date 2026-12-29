// A arte da caneca com a marca do cliente, montada aqui mesmo no aparelho. Tudo medido em milímetros.
// Lado 1: a marca e o contato, sem inteligência artificial, para a logo sair igual.
// Lado 2: uma arte da IA (artes-prontas.js), desenhos da área, QR Code, a marca de novo ou nada. Por cima, uma frase ou o nome de cada pessoa.

import { ENFEITES, MAX_IDEIA, TIPOS_DE_ARTE, TRACOS, idDeArte } from "./artes-prontas.js";
import { lerLista, nomesNoResumo } from "./nomes.js";
import { AREAS, DESENHOS } from "./temas-empresas.js";
import { qrcode } from "./qrcode.js";

export const MEDIDAS = { largura: 230, altura: 95 };
const MM = 300 / 25.4; // pontos por milímetro a 300 dpi
export const ESTILOS = { limpo: "Fundo branco", faixa: "Faixa de cor", cheio: "Fundo colorido", moldura: "Moldura" };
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
export const CORES_DO_NOME = { arte: "Da arte", marca: "Da marca", escura: "Escura" };
export const LADO_2 = { arte: "Arte que eu imaginar", tema: "Só uma frase", contato: "O contato", qr: "QR Code", marca: "A marca de novo", nada: "Em branco" };
export const CORES = ["#1d3557", "#0f766e", "#166534", "#c2410c", "#a61b1b", "#7c2d6b", "#6b4423", "#222222"];

export const VAZIA = {
  area: "empresa", modo: "logo", nome: "", faz: "", registro: "", telefone: "", site: "", instagram: "", tamanho: 100, semFundo: true,
  lado2: "arte", arte: "livre", enfeite: "cafe", cidade: "", nomeDaCidade: "", traco: "aquarela", ideia: "", arteId: "", frasesDoTema: [],
  escrita: "frase", lista: "", fraseDoNome: "", letraDoNome: "elegante", corDoNome: "arte", frase: AREAS[0].frases[0], desenho: "", qr: "whatsapp", chamada: "Fale com a gente", estilo: "faixa", cor: CORES[0], letra: "moderna",
};
const LIMITES = { nome: 50, faz: 60, registro: 40, telefone: 20, site: 60, instagram: 40, frase: 70, fraseDoNome: 70, nomeDaCidade: 60, chamada: 40 };
const texto = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trimStart().slice(0, n) : "");
/** O que veio de exemplo num modelo do robô (modelos-empresas.js): o cliente troca antes de comprar. */
const DO_EXEMPLO = ["nome", "faz", "registro", "telefone", "site", "instagram"];
function normalizarExemplo(e) {
  if (!idDeArte(e?.modelo)) return null;
  return { modelo: e.modelo, logo: e.logo === true, arteId: idDeArte(e.arteId), pessoa: texto(e.pessoa, 30), ...Object.fromEntries(DO_EXEMPLO.map((k) => [k, texto(e[k], LIMITES[k])])) };
}
/** Se o campo ainda está com o dado inventado do modelo. */
export const ehExemplo = (d, campo) => Boolean(d.exemplo && d[campo].trim() && d[campo].trim() === d.exemplo[campo].trim());
export const areaDe = (d) => AREAS.find((a) => a.id === d.area) ?? AREAS[0];

/** O que veio guardado do aparelho pode ser antigo ou estar estragado: só passa o que tem o formato certo. */
export function normalizarMarca(v) {
  const d = v && typeof v === "object" ? v : {}, um = (valor, lista, padrao) => (Object.hasOwn(lista, valor ?? "") ? valor : padrao);
  const area = AREAS.find((a) => a.id === d.area) ?? AREAS[0];
  return {
    ...Object.fromEntries(Object.entries(LIMITES).map(([k, n]) => [k, texto(d[k] ?? VAZIA[k], n)])),
    area: area.id, modo: d.modo === "nome" ? "nome" : "logo", semFundo: d.semFundo !== false, tamanho: Number.isFinite(d.tamanho) ? Math.min(130, Math.max(50, d.tamanho)) : 100,
    lado2: um(d.lado2, LADO_2, "arte"),
    arte: um(d.arte, TIPOS_DE_ARTE, "livre"), enfeite: um(d.enfeite, ENFEITES, "cafe"), traco: um(d.traco, TRACOS, "aquarela"), cidade: /^[a-z]{2}(-[a-z0-9]+)+$/.test(d.cidade ?? "") ? d.cidade : "",
    ideia: typeof d.ideia === "string" ? d.ideia.slice(0, MAX_IDEIA) : "", arteId: idDeArte(d.arteId), frasesDoTema: (Array.isArray(d.frasesDoTema) ? d.frasesDoTema : []).map((f) => texto(f, LIMITES.frase)).filter(Boolean).slice(0, 4), lista: typeof d.lista === "string" ? d.lista.slice(0, 8000) : "",
    // quem já tinha um rascunho de antes dos nomes continua com a frase que escreveu
    escrita: d.escrita === "nomes" ? "nomes" : "frase", letraDoNome: um(d.letraDoNome, LETRAS_DO_NOME, "elegante"), corDoNome: um(d.corDoNome, CORES_DO_NOME, "arte"),
    estilo: um(d.estilo, ESTILOS, "faixa"), letra: um(d.letra, LETRAS, "moderna"),
    cor: /^#[0-9a-f]{6}$/i.test(d.cor ?? "") ? d.cor : VAZIA.cor, desenho: area.desenhos.includes(d.desenho) ? d.desenho : area.desenhos[0], qr: ["whatsapp", "site", "instagram"].includes(d.qr) ? d.qr : "whatsapp",
    exemplo: normalizarExemplo(d.exemplo),
  };
}

// ---------- contato ----------
export const digitos = (v) => String(v ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
export const telefoneBonito = (v) => { const n = digitos(v); return n.length === 10 || n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}` : v.trim(); };
export const siteLimpo = (v) => v.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
export const instagramLimpo = (v) => v.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@+/, "").replace(/[/?].*$/, "");
/** O endereço que o QR Code abre. "" se falta o dado. */
export function enderecoDoQr(d) {
  if (d.qr === "whatsapp") return /^[1-9]\d{9,10}$/.test(digitos(d.telefone)) ? `https://wa.me/55${digitos(d.telefone)}` : "";
  if (d.qr === "site") return /^[^\s/]+\.[a-z]{2,}(\/\S*)?$/i.test(siteLimpo(d.site)) ? `https://${siteLimpo(d.site)}` : "";
  return /^[\w.]{2,30}$/.test(instagramLimpo(d.instagram)) ? `https://www.instagram.com/${instagramLimpo(d.instagram)}` : "";
}
const contatos = (d) => [d.telefone.trim() && ["whatsapp-logo", telefoneBonito(d.telefone)], d.site.trim() && ["globe", siteLimpo(d.site)], d.instagram.trim() && ["instagram-logo", `@${instagramLimpo(d.instagram)}`]].filter(Boolean);

/** O contato fica no lado 1, ou só no lado 2 quando a pessoa escolhe assim. */
const contatosDaMarca = (d) => (d.lado2 === "contato" ? [] : contatos(d));

/** Se cada caneca sai com o nome de uma pessoa. */
export const comNomes = (d) => d.escrita === "nomes" && (d.lado2 === "arte" || d.lado2 === "tema");

/** O que falta para a caneca poder ir para o carrinho: { campo, erro } ou null. */
export function oQueFalta(d, temLogo, temArte = true) {
  if (d.modo === "logo" && !temLogo) return { campo: "logo", erro: "Envie a sua logo ou escolha “Escrever o nome”." };
  if (d.modo === "nome" && !d.nome.trim()) return { campo: "nome", erro: "Escreva o nome da empresa ou o seu." };
  const deExemplo = Object.entries({ nome: "o nome", registro: "o registro", telefone: "o telefone", site: "o site", instagram: "o Instagram" }).find(([k]) => ehExemplo(d, k));
  if (deExemplo) return { campo: deExemplo[0], erro: `Troque ${deExemplo[1]} do exemplo pelo seu, ou apague.` };
  if (/^0{8,}$/.test(digitos(d.telefone))) return { campo: "telefone", erro: "Escreva o seu telefone, ou apague." };
  if (d.lado2 === "contato" && !contatos(d).length) return { campo: "telefone", erro: "Escreva pelo menos um contato: WhatsApp, site ou Instagram." };
  if (d.lado2 === "qr" && !enderecoDoQr(d)) {
    const [campo, erro] = { whatsapp: ["telefone", "Escreva o WhatsApp com o DDD para o QR Code funcionar."], site: ["site", "Escreva o site para o QR Code funcionar, como suaempresa.com.br."], instagram: ["instagram", "Escreva o seu Instagram para o QR Code funcionar."] }[d.qr];
    return { campo, erro };
  }
  if (d.lado2 === "arte" && !temArte) return { campo: "ideia", erro: "Escreva como você imagina a arte do lado 2 e toque em “Criar a arte”." };
  if (comNomes(d) && !lerLista(d.lista).length) return { campo: "lista", erro: "Escreva os nomes, um em cada linha." };
  if (d.lado2 === "arte" && d.arte === "enfeite" && !comNomes(d) && !d.frase.trim()) return { campo: "frase", erro: "Escreva a frase que vai no meio do enfeite." };
  return null;
}

/** As linhas que aparecem no carrinho, no pedido e na oficina. */
export function resumoDaMarca(d) {
  const lado1 = [d.modo === "logo" && "logo enviada", d.nome.trim(), d.faz.trim(), d.registro.trim(), ...contatosDaMarca(d).map(([, t]) => t)].filter(Boolean).join(", ");
  const daArte = { cidade: `arte de ${d.nomeDaCidade}`, area: `arte de ${areaDe(d).nome.toLowerCase()}`, enfeite: `enfeite: ${ENFEITES[d.enfeite].toLowerCase()}`, livre: `arte da ideia “${d.ideia.trim().slice(0, 200)}”` }[d.arte];
  if (comNomes(d)) return [`Lado 1: ${lado1}`, `Lado 2: ${d.lado2 === "arte" ? daArte : `desenho de ${areaDe(d).nome.toLowerCase()}`}, com um nome em cada caneca${d.fraseDoNome.trim() ? ` e “${d.fraseDoNome.trim()}”` : ""}`, ...nomesNoResumo(lerLista(d.lista))];
  const lado2 = { arte: `${daArte}${d.frase.trim() ? `, “${d.frase.trim()}”` : ""}`, tema: d.frase.trim() ? `“${d.frase.trim()}”` : `desenho de ${areaDe(d).nome.toLowerCase()}`, qr: `QR Code para ${enderecoDoQr(d).replace(/^https:\/\/(www\.)?/, "")}`, contato: `o contato${d.chamada.trim() ? `, “${d.chamada.trim()}”` : ""}: ${contatos(d).map(([, t]) => t).join(", ")}`, marca: "a mesma marca", nada: "em branco" }[d.lado2];
  return [`Lado 1: ${lado1}`, `Lado 2: ${lado2}`];
}

// ---------- cores ----------
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luz = (hex) => { const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** A letra por cima da cor. */
export const letraSobre = (cor) => (contraste(cor, "#ffffff") >= 3 ? "#ffffff" : "#1b1b1b");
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

const LARGURA_DO_LADO = 82, FAIXA = 22;

// ---------- a arte da IA e o nome por cima ----------
const CELULA = 8; // pixels
/**
 * Onde há desenho numa arte de fundo branco: `caixa` em pixels e `meio`, o maior vazio no centro da caixa (em fração dela),
 * ou null se o desenho não deixa lugar para o nome no meio.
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
  if (x1 < 0) return { caixa: null, meio: null };
  const L = x1 - x0 + 1, A = y1 - y0 + 1, centro = x0 + (L >> 1);
  const metade = Array.from({ length: A }, (_, i) => { let n = 0; while (centro - n >= x0 && centro + n <= x1 && !tem(centro - n, y0 + i) && !tem(centro + n, y0 + i)) n++; return n; });
  let meio = null, nota = 0;
  for (let a = 0; a < A; a++) for (let b = a; b < A && metade[b]; b++) {
    // o texto fica no centro: em cima e embaixo o desenho pode entrar um pouco nos cantos
    const lh = b - a + 1, beira = Math.floor(lh / 4);
    let lado = Infinity;
    for (let i = a; i <= b; i++) lado = Math.min(lado, i < a + beira || i > b - beira ? metade[i] / 0.72 : metade[i]);
    lado = Math.floor(lado);
    if (!lado) continue;
    const lw = 2 * lado - 1, vale = Math.min(lw, lh * 2.4) + (lw + lh) / 10; // nome e frase juntos: mais largos que altos
    if (vale > nota) { nota = vale; meio = { x: (centro - lado + 1 - x0) / L, y: a / A, w: lw / L, h: lh / A }; }
  }
  const miolo = meio && meio.y + meio.h / 2;
  return {
    caixa: { x: x0 * CELULA, y: y0 * CELULA, w: Math.min(w - x0 * CELULA, L * CELULA), h: Math.min(h - y0 * CELULA, A * CELULA) },
    meio: meio && meio.w >= 0.42 && meio.h >= 0.26 && miolo > 0.3 && miolo < 0.7 ? meio : null,
  };
}

/** Prepara a arte que chegou, já com o fundo clareado: sem as sobras brancas em volta, com o lugar do nome e a cor mais forte. */
export function prepararArte(canvas) {
  const dados = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height), { caixa, meio } = lerVazio(dados);
  if (!caixa) throw new Error("Esta arte veio vazia. Escolha outra.");
  const imagem = tela(caixa.w, caixa.h);
  imagem.getContext("2d").drawImage(canvas, -caixa.x, -caixa.y);
  return { imagem, meio, cor: corDaLogo(dados, 130) ?? corDaLogo(dados) }; // a cor mais viva fica melhor na letra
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

/** Onde a arte da IA cabe em cada fundo. */
function espacoDaArte(d, cx) {
  const [w, y, h] = { limpo: [106, 5, 85], faixa: [106, 5, MEDIDAS.altura - FAIXA - 8], moldura: [88, 11, MEDIDAS.altura - 22], cheio: [98, 9, MEDIDAS.altura - 18] }[d.estilo];
  return { x: cx - w / 2, y, w, h };
}

/** Desenha a arte e devolve o lugar do nome, que é o mesmo para todas as pessoas. */
function ladoDaArte(ctx, d, arte, cx) {
  const e = espacoDaArte(d, cx), temTexto = comNomes(d) || Boolean(d.frase.trim());
  if (d.estilo === "cheio") { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.roundRect(e.x - 4, e.y - 4, e.w + 8, e.h + 8, 5); ctx.fill(); }
  const cor = { arte: paraLer(arte?.cor ?? "#222222"), marca: noBranco(d.cor), escura: "#222222" }[d.corDoNome];
  const estilo = { letra: d.letraDoNome, letra2: d.letra, cor, cor2: "#333333", frase: comNomes(d) ? d.fraseDoNome.trim() : "" };
  if (!arte) return { x: e.x + 8, y: e.y + e.h / 4, w: e.w - 16, h: e.h / 2, ...estilo };
  const { imagem, meio } = arte, acima = temTexto && !meio ? Math.min(24, e.h * 0.29) : 0; // sem vazio no meio, o texto vai por cima do desenho
  const k = Math.min(e.w / imagem.width, (e.h - acima) / imagem.height), w = imagem.width * k, h = imagem.height * k;
  const x = cx - w / 2, y = e.y + (e.h - acima - h) / 2 + acima;
  ctx.drawImage(imagem, x, y, w, h);
  if (!meio) return { x: cx - Math.min(e.w, 90) / 2, y: y - acima, w: Math.min(e.w, 90), h: acima - 1.5, ...estilo };
  return { x: x + meio.x * w + 2.5, y: y + meio.y * h + 1.5, w: meio.w * w - 5, h: meio.h * h - 3, ...estilo };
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

function ladoDaMarca(ctx, d, logo, cx, avisos) {
  const letra = LETRAS[d.letra], cheio = d.estilo === "cheio", naFaixa = d.estilo === "faixa";
  const cor = cheio ? letraSobre(d.cor) : noBranco(d.cor), suave = cheio ? cor : "#333333";
  const altura = MEDIDAS.altura - (naFaixa ? FAIXA : 0), util = altura - (d.estilo === "moldura" ? 26 : naFaixa ? 14 : 20), largura = d.estilo === "moldura" ? LARGURA_DO_LADO - 6 : LARGURA_DO_LADO;
  const lista = contatosDaMarca(d), textos = [], comLogo = d.modo === "logo" && logo;
  if (d.nome.trim()) textos.push(blocoDeTexto(ctx, d.nome, letra, comLogo ? { tamanho: 9, menor: 5, largura, maximo: 1, depois: 1.2 } : { tamanho: 17, menor: 7, largura, maximo: 2, depois: 2 }, cor, avisos));
  if (d.faz.trim()) textos.push(blocoDeTexto(ctx, d.faz, letra, { tamanho: 5.6, menor: 3.6, largura, maximo: 2, depois: 1 }, suave, avisos));
  if (d.registro.trim()) textos.push(blocoDeTexto(ctx, d.registro, letra, { tamanho: 4.6, menor: 3.4, largura, depois: 1 }, suave, avisos));
  if (!naFaixa && lista.length) {
    if (textos.length) textos.at(-1).depois = 3.4;
    textos.push(...lista.map((c) => blocoDeContato(ctx, c, letra, suave, largura, avisos)));
  }
  if (comLogo) {
    const ocupado = textos.reduce((s, b) => s + b.altura + b.depois, 0), folga = cheio ? 8 : 0;
    const k = Math.min(largura / logo.width, Math.max(16, Math.min(textos.length ? 50 : 60, util - ocupado - 4)) / logo.height) * (d.tamanho / 100), teto = Math.min(k, (largura - folga) / logo.width, Math.max(16, util - ocupado - 4 - folga) / logo.height);
    const w = logo.width * teto, h = logo.height * teto;
    if (logo.width / (w / 25.4) < 110) avisos.add("Esta logo é pequena e pode sair borrada na caneca. Se tiver, mande uma maior.");
    textos.unshift({ altura: h + folga, depois: 4, desenhar: (x, y) => {
      if (cheio) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.roundRect(x - w / 2 - folga / 2, y, w + folga, h + folga, 3); ctx.fill(); } // a logo fica sempre no branco, para as cores dela não sumirem
      ctx.drawImage(logo, x - w / 2, y + folga / 2, w, h);
    } });
  }
  empilhar(textos, cx, 0, altura);
  if (naFaixa && lista.length) {
    const cor2 = letraSobre(d.cor), tamanho = lista.length > 2 ? 4 : 5.4;
    empilhar(lista.map((c) => blocoDeContato(ctx, c, letra, cor2, largura, avisos, tamanho)), cx, MEDIDAS.altura - FAIXA, FAIXA - 2);
  }
}

function ladoDoTema(ctx, d, cx, avisos) {
  const letra = LETRAS[d.letra], area = areaDe(d), cheio = d.estilo === "cheio", naFaixa = d.estilo === "faixa", cor = cheio ? letraSobre(d.cor) : noBranco(d.cor);
  const altura = MEDIDAS.altura - (naFaixa ? FAIXA : 0), largura = LARGURA_DO_LADO - (d.estilo === "moldura" ? 6 : 0);
  // desenhos pequenos e claros em volta, sempre nos mesmos lugares
  ctx.save();
  ctx.globalAlpha = 0.14;
  const lugares = [[-44, 0.10], [-24, 0.05], [22, 0.05], [42, 0.12], [-46, 0.44], [45, 0.46], [-43, 0.80], [-22, 0.87], [23, 0.87], [43, 0.80]];
  lugares.forEach(([dx, y], i) => icone(ctx, area.desenhos[(area.desenhos.indexOf(d.desenho) + 1 + i) % area.desenhos.length], cx + dx * (d.estilo === "moldura" ? 0.86 : 1) - 5.5, (d.estilo === "moldura" ? 5 : 1) + y * (altura - (d.estilo === "moldura" ? 14 : 6)), 11, cor, ((i * 37) % 50 - 25) * Math.PI / 180));
  ctx.restore();
  if (comNomes(d)) { // o desenho fica parado em cima, e o nome muda embaixo
    icone(ctx, d.desenho, cx - 13, altura * 0.12, 26, cor);
    const topo = altura * 0.12 + 29, corDele = d.corDoNome === "escura" && !cheio ? "#222222" : cor;
    return { x: cx - largura / 2, y: topo, w: largura, h: altura * 0.94 - topo, letra: d.letraDoNome, letra2: d.letra, cor: corDele, cor2: cheio ? cor : "#333333", frase: d.fraseDoNome.trim() };
  }
  const lado = d.frase.trim() ? 27 : 44, blocos = [{ altura: lado, depois: 3, desenhar: (x, y) => icone(ctx, d.desenho, x - lado / 2, y, lado, cor) }];
  if (d.frase.trim()) blocos.push(blocoDeTexto(ctx, d.frase, letra, { tamanho: 10, menor: 5, largura: largura - 12, maximo: 3 }, cheio ? cor : "#222222", avisos));
  empilhar(blocos, cx, 0, altura);
}

/** O contato grande, para achar sem procurar. */
function ladoDoContato(ctx, d, cx, avisos) {
  const letra = LETRAS[d.letra], cheio = d.estilo === "cheio", cor = cheio ? letraSobre(d.cor) : noBranco(d.cor), suave = cheio ? cor : "#222222";
  const altura = MEDIDAS.altura - (d.estilo === "faixa" ? FAIXA : 0), largura = LARGURA_DO_LADO - (d.estilo === "moldura" ? 6 : 0), lista = contatos(d);
  const montar = (comDesenho, tamanho) => [
    comDesenho && { altura: 15, depois: 2, desenhar: (x, y) => icone(ctx, d.desenho, x - 7.5, y, 15, cor) },
    d.chamada.trim() && blocoDeTexto(ctx, d.chamada, letra, { tamanho: tamanho + 3, menor: 5, largura, maximo: 2, depois: 2.4, equilibrar: true }, cor, avisos),
    { altura: 0.8, depois: 3.6, desenhar: (x, y) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.roundRect(x - 9, y, 18, 0.8, 0.4); ctx.fill(); } },
    ...lista.map((c) => ({ ...blocoDeContato(ctx, c, letra, suave, largura, avisos, tamanho), depois: 1 })),
  ].filter(Boolean);
  // se não couber folgado, sai o desenho e depois a letra diminui
  const cabe = (blocos) => blocos.reduce((s, b) => s + b.altura + b.depois, 0) <= altura - (d.estilo === "moldura" ? 26 : 12);
  const blocos = [[true, 7], [true, 6.2], [false, 7], [false, 6.2]].map((v) => montar(...v)).find(cabe) ?? montar(false, 5.4);
  empilhar(blocos, cx, 0, altura);
}

function ladoDoQr(ctx, d, cx, avisos) {
  const letra = LETRAS[d.letra], cheio = d.estilo === "cheio", altura = MEDIDAS.altura - (d.estilo === "faixa" ? FAIXA : 0), campo = d.qr === "whatsapp" ? "telefone" : d.qr;
  const endereco = ehExemplo(d, campo) ? "https://www.canecafacil.com.br" : enderecoDoQr(d); // o endereço do exemplo é inventado: enquanto isso, abre a loja
  const lado = 40, chamada = { whatsapp: "Chame no WhatsApp", site: "Visite o nosso site", instagram: "Siga no Instagram" }[d.qr];
  empilhar([blocoDeTexto(ctx, chamada, letra, { tamanho: 7, menor: 5, largura: LARGURA_DO_LADO - 8, depois: 3 }, cheio ? letraSobre(d.cor) : noBranco(d.cor), avisos),
    { altura: lado, depois: 0, desenhar: (x, y) => {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.roundRect(x - lado / 2, y, lado, lado, 2); ctx.fill();
      if (!endereco) { ctx.strokeStyle = "#999999"; ctx.lineWidth = 0.4; ctx.setLineDash([2, 1.5]); ctx.stroke(); ctx.setLineDash([]); icone(ctx, "scan", x - 10, y + 10, 20, "#999999"); return; }
      const qr = qrcode(0, "M"); // corrige até 15% de falha na impressão
      qr.addData(endereco);
      qr.make();
      const n = qr.getModuleCount(), m = lado / (n + 8); // 4 quadrinhos de borda, como manda o padrão
      ctx.fillStyle = "#000000"; // preto no branco, para todo celular ler
      for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) if (qr.isDark(l, c)) ctx.fillRect(x - lado / 2 + (c + 4) * m, y + (l + 4) * m, m * 1.03, m * 1.03);
    } }], cx, 0, altura);
}

/**
 * Desenha a arte inteira. `escala` 1 é a de impressão (300 dpi). `arte`: a da IA, já preparada. `pessoa`: { nome, cargo }; sem ela, o lote sai sem nome.
 * Devolve { canvas, avisos, lugar }; `lugar` é onde entra o nome, ou null se a caneca não leva nome.
 */
export function desenharMarca(d, logo, escala = 1, { arte = null, pessoa = null } = {}) {
  const { largura, altura } = MEDIDAS, c = tela(Math.round(largura * MM * escala), Math.round(altura * MM * escala)), ctx = c.getContext("2d"), avisos = new Set();
  ctx.scale(c.width / largura, c.height / altura);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = d.estilo === "cheio" ? d.cor : "#ffffff";
  ctx.fillRect(0, 0, largura, altura);
  if (d.estilo === "faixa") { ctx.fillStyle = d.cor; ctx.fillRect(0, altura - FAIXA, largura, FAIXA); }
  const meios = [largura / 4, (largura * 3) / 4];
  ladoDaMarca(ctx, d, logo, meios[0], avisos);
  if (d.lado2 === "marca") ladoDaMarca(ctx, d, logo, meios[1], avisos);
  let lugar = null;
  if (d.lado2 === "arte") lugar = ladoDaArte(ctx, d, arte, meios[1]);
  if (d.lado2 === "tema") lugar = ladoDoTema(ctx, d, meios[1], avisos) ?? null;
  if (comNomes(d)) { if (pessoa) escreverNome(ctx, lugar, pessoa); } else if (lugar && d.frase.trim()) escreverNome(ctx, lugar, { nome: d.frase }, avisos);
  if (d.lado2 === "contato") ladoDoContato(ctx, d, meios[1], avisos);
  if (d.lado2 === "qr") ladoDoQr(ctx, d, meios[1], avisos);
  if (d.estilo === "moldura") for (const [i, x] of meios.entries()) if (!i || d.lado2 !== "nada") {
    ctx.strokeStyle = d.cor;
    for (const [fora, grossura] of [[0, 1.1], [2.2, 0.4]]) { ctx.lineWidth = grossura; ctx.beginPath(); ctx.roundRect(x - 49 + fora, 6 + fora, 98 - 2 * fora, altura - 12 - 2 * fora, 4); ctx.stroke(); }
  }
  return { canvas: c, avisos: [...avisos], lugar: comNomes(d) ? lugar : null };
}
