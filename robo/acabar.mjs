// Acaba as artes que o robô criou: fotos e vídeo da caneca, feitos num navegador sem tela, no GitHub.
// Teste no computador: node robo/acabar.mjs arte.webp pasta-de-saida (no lugar da arte, modelos.json: uma lista de { id, dados } de modelos de empresa)
import { createServer } from "node:http";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { arquivoDaArte } from "../loja/artes-prontas.js";
import { logoDoModelo } from "../loja/modelos-empresas.js";
import { chamar as chamarFuncao, urlArquivo } from "../site/lib/nuvem.js";

const [entrada, saida] = process.argv.slice(2);
const raiz = new URL("../", import.meta.url);
const TIPOS = { html: "text/html", js: "text/javascript", png: "image/png", webp: "image/webp", woff2: "font/woff2" };

async function chamar(corpo) {
  const cracheiro = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const { value: cracha } = await (await fetch(cracheiro + "&audience=caneca-robo", { headers: { Authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } })).json();
  const doSite = (url, opcoes) => fetch(url, { ...opcoes, headers: { ...opcoes.headers, Origin: "https://www.canecafacil.com.br" } });
  return chamarFuncao({ ...corpo, cracha }, doSite, "caneca-robo");
}

async function abrirPagina() {
  const servidor = createServer(async (req, res) => {
    try {
      const caminho = new URL(req.url, "http://x").pathname;
      const arquivo = await readFile(new URL("." + caminho.replace(/^\/fontes\//, "/loja/fontes/"), raiz)); // na loja, as letras ficam na raiz
      res.writeHead(200, { "Content-Type": TIPOS[caminho.split(".").pop()] || "application/octet-stream" }).end(arquivo);
    } catch { res.writeHead(404).end(); }
  }).listen(0, "127.0.0.1");
  await new Promise((ok) => servidor.once("listening", ok));
  const { chromium } = await import("playwright-core").catch(async () => (await import("node:module")).createRequire(import.meta.url)("playwright"));
  const navegador = await chromium.launch({ channel: process.env.CI ? "chrome" : undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const pagina = await navegador.newPage();
  pagina.on("console", (m) => { if (m.type() === "error") console.log("página:", m.text()); });
  await pagina.goto(`http://127.0.0.1:${servidor.address().port}/robo/pagina.html`);
  await pagina.waitForFunction(() => window.fazer);
  pagina.setDefaultTimeout(0);
  return {
    fazer: (arte, medidas) => pagina.evaluate(([a, m]) => window.fazer(a, m), [arte.toString("base64"), medidas]),
    fazerEmpresa: (dados, logo, arte) => pagina.evaluate((v) => window.fazerEmpresa(...v), [dados, logo.toString("base64"), arte?.toString("base64")]),
    fechar: async () => { await navegador.close(); servidor.close(); },
  };
}

const MINUTOS_DE_ESPERA = 5;
const HORAS = 4; // no ritmo acelerado a execução fica de plantão; antes de o crachá vencer, passa a vez para outra
const comeco = Date.now();

async function acabar(itens) {
  const pagina = await abrirPagina();
  try {
    for (const { id, medidas, arte } of itens) {
      const inicio = Date.now();
      try {
        const bytes = entrada ? await readFile(entrada) : Buffer.from(await (await fetch(urlArquivo(arte))).arrayBuffer());
        const pecas = await pagina.fazer(bytes, medidas);
        if (saida) {
          await mkdir(saida, { recursive: true });
          for (const [nome, b64] of Object.entries({ ...pecas, ...Object.fromEntries(pecas.fotos.map((f, i) => [`loja-${i + 1}`, f])) })) {
            if (typeof b64 === "string") await writeFile(`${saida}/${nome}.${nome === "video" ? "mp4" : "webp"}`, Buffer.from(b64, "base64"));
          }
        } else await chamar({ acao: "concluir", id, ...pecas });
        console.log(id, "pronta em", Math.round((Date.now() - inicio) / 1000), "s");
      } catch (erro) { console.error(id, erro.message); process.exitCode = 1; } // a próxima execução tenta de novo
    }
  } finally { await pagina.fechar(); }
}

async function baixar(caminho) {
  const r = await fetch(urlArquivo(caminho));
  if (!r.ok) throw new Error(`${caminho}: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
/** Modelos da página de empresas: só duas fotos, uma de cada lado. Leva segundos. */
async function acabarEmpresas(modelos) {
  const pagina = await abrirPagina();
  try {
    for (const { id, dados } of modelos) {
      try {
        const fotos = await pagina.fazerEmpresa(dados, await baixar(logoDoModelo(id)), dados.lado2 === "arte" ? await baixar(arquivoDaArte(dados.arteId)) : undefined);
        if (saida) { await mkdir(saida, { recursive: true }); for (const [i, f] of fotos.entries()) await writeFile(`${saida}/${id}-${i + 1}.webp`, Buffer.from(f, "base64")); }
        else await chamar({ acao: "concluir_empresa", id, fotos });
        console.log(id, "modelo de empresa pronto");
      } catch (erro) { console.error(id, erro.message); process.exitCode = 1; }
    }
  } finally { await pagina.fechar(); }
}

/** De plantão, uma queda de rede não pode encerrar a execução. */
async function pendentes(vezes = 5) {
  try { return await chamar({ acao: "pendentes", empresas: true }); }
  catch (erro) {
    if (vezes <= 1) throw erro;
    console.log("pendentes:", erro.message);
    await new Promise((ok) => setTimeout(ok, 60e3));
    return pendentes(vezes - 1);
  }
}

for (;;) {
  const deTeste = async () => (entrada.endsWith(".json") ? { itens: [], empresas: JSON.parse(await readFile(entrada, "utf8")) } : { itens: [{ id: "teste", medidas: { largura: 230, altura: 95 } }] });
  const { itens, esperar, empresas = [] } = entrada ? await deTeste() : await pendentes();
  if (empresas.length) await acabarEmpresas(empresas);
  console.log(itens.length ? `${itens.length} arte(s) para acabar` : "Nada para fazer.");
  if (itens.length) await acabar(itens);
  if (entrada || (!itens.length && !esperar)) break;
  if (Date.now() - comeco > HORAS * 3600e3) { // ainda há trabalho: a próxima execução continua
    if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, "continuar=sim\n");
    break;
  }
  if (!itens.length) await new Promise((ok) => setTimeout(ok, MINUTOS_DE_ESPERA * 60e3));
}
