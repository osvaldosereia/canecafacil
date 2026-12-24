// Vídeo da caneca girando: uma caneca 3D, em milímetros, com a arte exata enrolada nela.
// Tudo acontece no aparelho de quem usa; nada passa pela IA.

import { clarearFundo } from "./branco.js";

const QUADROS = 240;
const POR_SEGUNDO = 30;
const LADO = 1080; // vídeo quadrado, em pixels
const BITS = 3_500_000;
const RAIO = 41; // caneca de 350 ml: 82 mm de diâmetro e 95 mm de altura
const ALTURA = 95;
const FAIXA = { de: 3.5, ate: ALTURA - 2 }; // parte reta da parede, onde a arte aparece

// o H.264 abre em qualquer lugar (WhatsApp, Instagram); o VP9 fica para quem não tiver H.264
const CODECS = [
  { codec: "avc1.640028", mp4: "avc", avc: { format: "avc" } },
  { codec: "avc1.42002a", mp4: "avc", avc: { format: "avc" } },
  { codec: "vp09.00.40.08", mp4: "vp9" },
];

/** Tela de desenho; em segundo plano não existe página, só a OffscreenCanvas. */
const novaTela = (width, height) => (globalThis.document
  ? Object.assign(document.createElement("canvas"), { width, height })
  : new OffscreenCanvas(width, height));

/**
 * Onde a arte fica em volta da caneca, em radianos (0 = oposto à alça), e o giro inicial.
 * A arte inteira começa mostrando o começo dela; a de um lado só começa de frente.
 */
export function voltaDaArte(larguraMm, lado = "unica") {
  const arco = Math.min(larguraMm / RAIO, Math.PI * 2);
  const centro = lado === "esq" ? -arco / 2 : lado === "dir" ? arco / 2 : 0;
  return { arco, centro, inicio: lado === "unica" ? arco / 4 : -centro };
}

async function texturaDaArte(T, blob, alturaMm) {
  const img = await createImageBitmap(blob);
  const l = Math.min(img.width, 3072);
  const canvas = novaTela(l, Math.round((img.height * l) / img.width));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  clarearFundo(pixels.data);
  ctx.putImageData(pixels, 0, 0);
  // a arte é centralizada na altura; o que passa da parte reta não aparece
  const base = (ALTURA - alturaMm) / 2;
  const de = Math.max(FAIXA.de, base);
  const ate = Math.min(FAIXA.ate, base + alturaMm);
  const textura = new T.CanvasTexture(canvas);
  textura.colorSpace = T.SRGBColorSpace;
  textura.repeat.y = (ate - de) / alturaMm;
  textura.offset.y = (de - base) / alturaMm;
  return { textura, de, ate };
}

/** Estúdio que se reflete no esmalte: paredes claras e três painéis de luz. */
function estudio(T) {
  const cena = new T.Scene();
  cena.background = new T.Color(0.62, 0.62, 0.63);
  const painel = (w, h, x, y, z, brilho) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(brilho, brilho, brilho), side: T.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    cena.add(m);
  };
  painel(3, 8, -7, 3, 5, 6);
  painel(1.6, 7, 8, 2, 3, 3);
  painel(8, 8, 0, 9, 0, 2.2);
  const chao = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: new T.Color(0.5, 0.49, 0.48) }));
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -3;
  cena.add(chao);
  return cena;
}

function degrade(T, lado, centro, raio, cores) {
  const c = novaTela(lado, lado);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(lado / 2, centro, 0, lado / 2, centro, raio);
  for (const [onde, cor] of cores) g.addColorStop(onde, cor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, lado, lado);
  return new T.CanvasTexture(c);
}

function corpoDaCaneca(T, material) {
  const pontos = [];
  const p = (x, y) => pontos.push(new T.Vector2(x, y));
  p(0, 2); p(34, 2); p(35, 0); p(37.5, 0);
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; p(37.5 + 3.5 * Math.sin(a), 3.5 - 3.5 * Math.cos(a)); }
  p(RAIO, ALTURA - 2);
  for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; p(RAIO - 2 + 2 * Math.cos(a), ALTURA - 2 + 2 * Math.sin(a)); }
  p(RAIO - 4, 10);
  for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; p(RAIO - 9 + 5 * Math.cos(a), 10 - 5 * Math.sin(a)); }
  p(0, 5);
  return new T.Mesh(new T.LatheGeometry(pontos, 160), material);
}

function alca(T, material) {
  const curva = new T.CatmullRomCurve3([
    [77.5, -36], [78.5, -46], [77, -58], [68, -67.5], [53, -70.5], [37, -67.5], [24, -58], [18.5, -47], [16.5, -36],
  ].map(([y, z]) => new T.Vector3(0, y, z)));
  const N = 140, M = 36, posicoes = [], faces = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, o = curva.getPointAt(t);
    const n = new T.Vector3(1, 0, 0).cross(curva.getTangentAt(t)).normalize();
    const ponta = Math.min(t, 1 - t);
    const grossura = 1 + 0.3 * Math.exp((-ponta * ponta) / 0.004); // engrossa onde encontra o corpo
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * 2 * Math.PI, x = Math.cos(a) * 7 * grossura, y = Math.sin(a) * 4.3 * grossura;
      posicoes.push(x, o.y + n.y * y, o.z + n.z * y);
      if (i < N && j < M) { const k = i * (M + 1) + j; faces.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(posicoes, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  const dosDoisLados = material.clone();
  dosDoisLados.side = T.DoubleSide;
  return new T.Mesh(g, dosDoisLados);
}

/** Números de 0 a 1 sempre na mesma ordem: todas as fotos saem com a mesma mesa. */
function sorteio(semente) {
  let a = semente;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 2 ** 32; };
}

function mancha(ctx, x, y, raio, cor, forca) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, raio);
  g.addColorStop(0, `rgba(${cor},${forca})`);
  g.addColorStop(1, `rgba(${cor},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - raio, y - raio, raio * 2, raio * 2);
}

/** Parede clara e desfocada, com a luz vindo da esquerda. */
function parede(T) {
  const c = novaTela(1024, 1024);
  const ctx = c.getContext("2d"), n = sorteio(7);
  const g = ctx.createLinearGradient(0, 0, 1024, 500);
  g.addColorStop(0, "#e9ddcd");
  g.addColorStop(1, "#cdbda9");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 60; i++) mancha(ctx, n() * 1024, n() * 1024, 90 + n() * 220, n() > 0.5 ? "255,246,232" : "158,136,112", 0.07 + n() * 0.07);
  return new T.CanvasTexture(c);
}

const MESA = { largura: 1100, fundo: -190, frente: 330 }; // milímetros
/** Tampo de pedra clara, que some aos poucos no fundo, como fora de foco. */
function pedra(T) {
  const c = novaTela(2048, Math.round((2048 * (MESA.frente - MESA.fundo)) / MESA.largura));
  const ctx = c.getContext("2d"), n = sorteio(21), { width: w, height: h } = c;
  ctx.fillStyle = "#d9ccbb";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) mancha(ctx, n() * w, n() * h, 20 + n() * 130, n() > 0.5 ? "247,239,227" : "160,136,112", 0.1 + n() * 0.17);
  for (let i = 0; i < 2600; i++) mancha(ctx, n() * w, n() * h, 1.5 + n() * 7, n() > 0.45 ? "250,244,235" : "140,118,97", 0.1 + n() * 0.25);
  for (let i = 0; i < 16; i++) { // veios
    let x = n() * w, y = n() * h, rumo = n() * 6.28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 40; k++) { rumo += (n() - 0.5) * 0.7; x += Math.cos(rumo) * 14; y += Math.sin(rumo) * 9; ctx.lineTo(x, y); }
    ctx.strokeStyle = n() > 0.4 ? "rgba(250,244,234,.3)" : "rgba(140,118,98,.2)";
    ctx.lineWidth = 1 + n() * 2.5;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "destination-in";
  const some = ctx.createLinearGradient(0, 0, 0, h);
  some.addColorStop(0, "rgba(0,0,0,0)");
  some.addColorStop(0.12, "rgba(0,0,0,.45)");
  some.addColorStop(0.24, "#000");
  ctx.fillStyle = some;
  ctx.fillRect(0, 0, w, h);
  return new T.CanvasTexture(c);
}

/** `mesa`: foto pronta, com tampo de pedra, reflexo e parede. `transparente`: sem fundo nem piso, com a caneca ocupando o quadro (para pôr sobre qualquer cor). */
async function montarCena(T, { arte, largura, altura, lado, base = true, transparente = false, mesa = false, px = LADO }) {
  let volta, reflexo;
  const render = new T.WebGLRenderer({ canvas: novaTela(px, px), antialias: true, alpha: transparente });
  render.setPixelRatio(1);
  render.setSize(px, px, false);
  render.toneMapping = T.NeutralToneMapping;
  render.shadowMap.enabled = true;
  render.shadowMap.type = T.VSMShadowMap;

  const cena = new T.Scene();
  cena.environment = new T.PMREMGenerator(render).fromScene(estudio(T), 0.015).texture;
  cena.environmentIntensity = 0.8;
  if (mesa) cena.background = parede(T);
  else if (!transparente) cena.background = degrade(T, 1024, 470, 820, [[0, "#e9e7e4"], [0.55, "#d3d0cc"], [1, "#aeaaa6"]]);
  if (cena.background) cena.background.colorSpace = T.SRGBColorSpace;
  else render.setClearColor(0, 0);
  const camera = new T.PerspectiveCamera(21, 1, 1, 2000);
  camera.position.set(0, 128, 455);
  camera.lookAt(0, 42, 0);
  if (transparente) camera.setViewOffset(LADO, LADO, 85, 78, 910, 910);

  const luz = new T.DirectionalLight(0xffffff, 1.1);
  luz.position.set(-160, 300, 200);
  luz.castShadow = true;
  luz.shadow.mapSize.set(2048, 2048);
  Object.assign(luz.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 50, far: 700 });
  luz.shadow.radius = 14;
  luz.shadow.blurSamples = 20;
  luz.shadow.bias = -0.0005;
  cena.add(luz);

  const giro = new T.Group();
  cena.add(giro);
  const por = (peca) => { peca.castShadow = peca.receiveShadow = true; giro.add(peca); return peca; };
  const esmalte = { color: 0xffffff, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 };
  const ceramica = new T.MeshPhysicalMaterial(esmalte);
  por(corpoDaCaneca(T, ceramica));
  por(alca(T, ceramica));

  let estampa;
  async function vestir(nova) {
    const { textura, de, ate } = await texturaDaArte(T, nova.arte, nova.altura);
    if (estampa) {
      giro.remove(estampa);
      estampa.geometry.dispose();
      estampa.material.map.dispose();
      estampa.material.dispose();
    }
    volta = voltaDaArte(nova.largura, nova.lado);
    textura.anisotropy = render.capabilities.getMaxAnisotropy();
    estampa = new T.Mesh(
      new T.CylinderGeometry(RAIO + 0.06, RAIO + 0.06, ate - de, 200, 1, true, volta.centro - volta.arco / 2, volta.arco),
      new T.MeshPhysicalMaterial({ ...esmalte, map: textura }),
    );
    estampa.position.y = (de + ate) / 2;
    estampa.receiveShadow = true;
    giro.add(estampa);
  }
  await vestir({ arte, largura, altura, lado });

  if (base) por(new T.Mesh(
    new T.LatheGeometry([[0, -8], [58.5, -8], [60, -6.5], [60, -1.5], [58.5, 0], [0, 0]].map((v) => new T.Vector2(...v)), 160),
    new T.MeshPhysicalMaterial({ color: 0xf0eeeb, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
  ));
  const piso = new T.Mesh(new T.PlaneGeometry(900, 900), new T.ShadowMaterial({ opacity: 0.3 }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.y = base ? -10 : 0;
  piso.receiveShadow = true;
  if (!transparente) cena.add(piso);
  const sombra = (raio, y, forca) => {
    const cor = `rgba(0,0,0,${forca})`;
    const m = new T.Mesh(new T.PlaneGeometry(raio * 2, raio * 2), new T.MeshBasicMaterial({
      map: degrade(T, 256, 128, 128, [[0, cor], [0.62, cor], [1, "rgba(0,0,0,0)"]]), transparent: true, depthWrite: false,
    }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    cena.add(m);
  };
  sombra(54, 0.15, 0.34);
  if (base) sombra(96, -9.8, 0.38);

  if (mesa) {
    // o reflexo é uma caneca de cabeça para baixo sob o tampo, que some com a distância
    const espelho = new T.Group();
    espelho.scale.y = -1;
    reflexo = giro.clone();
    reflexo.traverse((peca) => { peca.castShadow = peca.receiveShadow = false; });
    espelho.add(reflexo);
    cena.add(espelho);
    const plano = (y, material, ordem) => {
      const m = new T.Mesh(new T.PlaneGeometry(MESA.largura, MESA.frente - MESA.fundo), material);
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, y, (MESA.frente + MESA.fundo) / 2);
      m.renderOrder = ordem;
      cena.add(m);
    };
    const map = pedra(T);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = render.capabilities.getMaxAnisotropy();
    const tampo = (opacity) => new T.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false });
    for (let i = 14; i > 0; i--) plano(-i * 3, tampo(0.13), -i - 1);
    plano(-0.2, tampo(0.76), -1);
  }

  return {
    canvas: render.domElement,
    /** Troca a arte da mesma caneca: { arte, largura, altura, lado }. */
    vestir,
    /** Ângulo que deixa de frente um ponto da arte (0 = começo, 1 = fim). */
    anguloDe: (fracao) => volta.arco / 2 - volta.centro - fracao * volta.arco,
    /** Tamanho da imagem e zoom (só na caneca transparente); `y` desce o enquadramento, em pixels da tela. */
    enquadrar({ largura: l, altura: a, zoom = 1, y = 0 }) {
      const nitidez = Math.min(2, globalThis.devicePixelRatio || 1);
      render.setSize(Math.round(l * nitidez), Math.round(a * nitidez), false);
      const escala = 910 / zoom / Math.min(l, a); // unidades da cena por pixel da tela
      camera.setViewOffset(LADO, LADO, 540 - l * escala / 2, 533 - (a / 2 + y) * escala, l * escala, a * escala);
      render.render(cena, camera);
    },
    angulo(a) { giro.rotation.y = a; render.render(cena, camera); },
    /** Para no lado esquerdo ou direito da arte (ou de frente, se ela é de um lado só). */
    parar(qual) {
      giro.rotation.y = lado === "unica" ? (qual === "esq" ? 1 : -1) * volta.arco / 4 : -volta.centro;
      if (mesa) {
        reflexo.rotation.y = giro.rotation.y;
        camera.setViewOffset(LADO, LADO, qual === "esq" ? -18 : 99, 42, 1000, 1000); // caneca e alça no centro
      }
      render.render(cena, camera);
    },
    desenhar(fracao) {
      // gira para a esquerda: a arte passa na ordem em que se lê
      giro.rotation.y = volta.inicio - fracao * 2 * Math.PI;
      render.render(cena, camera);
    },
    fechar() { render.dispose(); render.forceContextLoss(); },
  };
}

async function gravar({ Muxer, ArrayBufferTarget }, cena, opcao, config, progresso, folga) {
  const destino = new ArrayBufferTarget();
  const mp4 = new Muxer({ target: destino, fastStart: "in-memory", video: { codec: opcao.mp4, width: LADO, height: LADO, frameRate: POR_SEGUNDO } });
  let falha = null;
  const codificador = new VideoEncoder({ output: (trecho, meta) => mp4.addVideoChunk(trecho, meta), error: (e) => { falha = e; } });
  const duracao = 1e6 / POR_SEGUNDO;
  try {
    codificador.configure(config);
    for (let i = 0; i < QUADROS; i++) {
      cena.desenhar(i / QUADROS);
      const quadro = new VideoFrame(cena.canvas, { timestamp: Math.round(i * duracao), duration: Math.round(duracao) });
      codificador.encode(quadro, { keyFrame: i % 60 === 0 });
      quadro.close();
      progresso(i / QUADROS);
      // devolve a vez à tela e espera o codificador alcançar
      do { await new Promise((ok) => setTimeout(ok, folga)); } while (!falha && codificador.encodeQueueSize > 3);
      if (falha) throw falha;
    }
    await codificador.flush();
    if (falha) throw falha;
  } finally {
    if (codificador.state !== "closed") codificador.close();
  }
  mp4.finalize();
  return new Blob([destino.buffer], { type: "video/mp4" });
}

/**
 * Cria o vídeo MP4 de uma volta completa, que emenda o fim com o começo.
 * arte: Blob; largura e altura em mm; lado: "unica", "esq" ou "dir"; progresso(0 a 1);
 * folga: milissegundos de descanso entre os quadros, para não pesar no aparelho.
 */
export async function criarVideo({ arte, largura, altura, lado = "unica", progresso = () => {}, folga = 0 }) {
  if (!globalThis.VideoEncoder) throw new Error("Este navegador não cria vídeos. Atualize-o ou use o Chrome ou o Edge.");
  const comum = { width: LADO, height: LADO, bitrate: BITS, framerate: POR_SEGUNDO };
  const opcoes = [];
  for (const o of CODECS) {
    const config = { codec: o.codec, ...comum, ...(o.avc && { avc: o.avc }) };
    const { supported } = await VideoEncoder.isConfigSupported(config).catch(() => ({}));
    if (supported) opcoes.push([o, config]);
  }
  if (!opcoes.length) throw new Error("Este aparelho não consegue gravar vídeo pelo navegador. Tente em outro.");
  const libs = await import("../vendor/giro-libs.js");
  const acordado = await navigator.wakeLock?.request("screen").catch(() => null); // a tela não apaga no meio
  let cena;
  try {
    try { cena = await montarCena(libs, { arte, largura, altura, lado }); }
    catch (erro) { console.error(erro); throw new Error("Não consegui montar a caneca 3D neste aparelho. Tente em outro."); }
    for (const [i, [opcao, config]] of opcoes.entries()) {
      try { return await gravar(libs, cena, opcao, config, progresso, folga); }
      catch (erro) { console.error(opcao.codec, erro); if (i === opcoes.length - 1) throw new Error("Não consegui gravar o vídeo neste aparelho. Tente em outro."); }
    }
  } finally {
    cena?.fechar();
    acordado?.release();
  }
}

/** O mesmo vídeo, sem travar a tela. `sinal` (AbortSignal) interrompe. */
export async function criarVideoEmSegundoPlano({ progresso = () => {}, sinal, ...dados }) {
  const parar = () => { if (sinal?.aborted) throw new DOMException("Vídeo cancelado.", "AbortError"); };
  parar();
  let processo;
  try {
    processo = new Worker(new URL("./giro-fundo.js", import.meta.url), { type: "module" });
    return await new Promise((ok, falha) => {
      sinal?.addEventListener("abort", falha, { once: true });
      processo.addEventListener("error", falha);
      processo.addEventListener("message", ({ data }) => {
        if (data.video) ok(data.video);
        else if (data.erro) falha(new Error(data.erro));
        else progresso(data.progresso);
      });
      processo.postMessage(dados);
    });
  } catch (erro) {
    parar();
    // navegador sem 3D em segundo plano: cria na própria página, com mais descanso entre os quadros
    console.warn("Vídeo em segundo plano:", erro.message);
    return await criarVideo({ ...dados, folga: 25, progresso: (p) => { parar(); progresso(p); } });
  } finally { processo?.terminate(); }
}

/** Caneca 3D para mostrar na tela, sem fundo. Quem usa desenha com angulo() e fecha no fim. */
export async function montarCaneca(opcoes) {
  return montarCena(await import("../vendor/giro-libs.js"), { ...opcoes, base: false, transparente: true });
}

/** Fotos sem fundo de uma caneca já montada, para a vitrine da loja: os dois lados, ou só o que tem arte. */
export async function fotosDaCena(cena, lado) {
  const fotos = [];
  for (const ponto of lado === "unica" ? [0.25, 0.75] : [0.5]) {
    cena.angulo(cena.anguloDe(ponto));
    fotos.push(await new Promise((ok, falha) => cena.canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Foto vazia."))), "image/webp", 0.88)));
  }
  return fotos;
}

export const PX_VITRINE = 560;

/** As mesmas fotos, a partir da arte: { arte, largura, altura, lado }. */
export async function fotosDeVitrine(pecas) {
  const cena = await montarCaneca({ ...pecas, px: PX_VITRINE });
  try { return await fotosDaCena(cena, pecas.lado); } finally { cena.fechar(); }
}

/** Adianta o download do 3D quando ele vai ser usado logo. */
export const aquecer3d = () => import("../vendor/giro-libs.js").catch(() => {});

/**
 * Uma imagem da caneca 3D parada em cada lado pedido. Sem `mesa`, é a referência (PNG) da foto com IA;
 * com `mesa`, é a foto pronta, feita no aparelho e sem custo.
 */
export async function fotosDaCaneca({ arte, largura, altura }, lados, { mesa = false } = {}) {
  const libs = await import("../vendor/giro-libs.js");
  const cena = await montarCena(libs, { arte, largura, altura, lado: "unica", base: false, mesa, px: mesa ? 1536 : LADO });
  const formato = mesa ? ["image/webp", 0.92] : ["image/png"];
  try {
    const fotos = [];
    for (const lado of lados) {
      cena.parar(lado);
      // toBlob logo depois de desenhar: a tela 3D é apagada quando o navegador retoma a vez
      fotos.push(await new Promise((ok, falha) => cena.canvas.toBlob((b) => (b ? ok(b) : falha(new Error("Foto vazia."))), ...formato)));
    }
    return fotos;
  } finally { cena.fechar(); }
}
