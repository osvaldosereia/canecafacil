// Monta o site inteiro em loja-pronta/: a loja na raiz, os pedidos em admin/ e a ferramenta de artes (site/) em admin/artes/.
import { createHash } from "node:crypto";
import { cp, readFile, readdir, rm, writeFile } from "node:fs/promises";

const raiz = new URL("../", import.meta.url);
const saida = new URL("loja-pronta/", raiz);
const ler = (caminho) => readFile(new URL(caminho, raiz), "utf8");
await rm(saida, { recursive: true, force: true });
await cp(new URL("loja/", raiz), saida, { recursive: true });
for (const pasta of ["lib/", "vendor/"]) await cp(new URL("site/" + pasta, raiz), new URL(pasta, saida), { recursive: true });

// o admin de pedidos usa o visual, os ícones e a janela de impressão da ferramenta de artes
const ferramenta = await ler("site/index.html");
const trecho = (inicio, fim) => {
  const i = ferramenta.indexOf(inicio);
  const f = ferramenta.indexOf(fim, i);
  if (i < 0 || f < 0) throw new Error(`site/index.html mudou: não achei ${inicio}`);
  return ferramenta.slice(i, f + fim.length);
};
const pagina = (await ler("loja/admin/index.html"))
  .replace("<!-- ICONES -->", () => trecho("<svg hidden>", "\n  </svg>"))
  .replace("<!-- IMPRESSAO -->", () => trecho('<dialog id="impressao"', "</dialog>"))
  .replace("<!-- PERGUNTA -->", () => trecho('<dialog id="pergunta"', "</dialog>"));
await writeFile(new URL("admin/index.html", saida), pagina);
for (const arquivo of ["style.css", "ui.js", "impressao.js", "menu.js"]) {
  await writeFile(new URL("admin/" + arquivo, saida), (await ler("site/" + arquivo)).replaceAll('"./lib/', '"../lib/'));
}
await cp(new URL("site/", raiz), new URL("admin/artes/", saida), { recursive: true });

// Cada publicação muda o endereço dos programas e do visual (?v=...). Sem isso, o navegador mistura
// os arquivos guardados com os novos por até 10 minutos, e a página para no meio.
const arquivos = (await readdir(saida, { recursive: true })).filter((a) => /\.(js|css|html)$/.test(a)).sort();
const conteudos = await Promise.all(arquivos.map((a) => readFile(new URL(a, saida), "utf8")));
const versao = createHash("sha256").update(conteudos.join("\0")).digest("hex").slice(0, 10);
// se mesmo assim a página não abrir, busca tudo de novo no site, uma vez só
const socorro = `<script>
(() => {
  const socorrer = (e) => {
    if (e.target !== window && e.target.tagName !== "SCRIPT") return;
    try {
      if (Date.now() - (Number(sessionStorage.recarregada) || 0) < 60000) return;
      sessionStorage.recarregada = Date.now();
    } catch { return; }
    fetch(location.href, { cache: "reload" }).then(() => location.reload());
  };
  addEventListener("error", socorrer, true);
  addEventListener("load", () => removeEventListener("error", socorrer, true));
})();
</script>`;
// a loja avisa logo no começo todos os programas de que precisa: o navegador baixa todos juntos, e não em escada
const texto = (arquivo) => conteudos[arquivos.indexOf(arquivo)];
const usados = new Set(["loja.js"]);
for (const arquivo of usados) {
  for (const [, caminho] of texto(arquivo).matchAll(/^(?:import|export)\b[^;]*?from\s*"(\.[^"]+)";/gm)) {
    usados.add(new URL(caminho, "http://x/" + arquivo).pathname.slice(1));
  }
}
const adiantados = [...usados].map((a) => `<link rel="modulepreload" href="${a}">`).join("\n");
// o visual vai dentro da página inicial: ela aparece sem esperar outro arquivo
conteudos[arquivos.indexOf("index.html")] = texto("index.html").replace('<script type="module"', () => `${adiantados}\n<script type="module"`)
  .replace('<link rel="stylesheet" href="estilo.css">', () => `<style>${texto("estilo.css").replace(/\/\*.*?\*\//gs, "").replace(/\n+/g, "\n")}</style>`);

for (const [i, arquivo] of arquivos.entries()) {
  if (arquivo.includes("vendor/") || arquivo.endsWith(".css")) continue;
  const novo = arquivo.endsWith(".js")
    ? conteudos[i].replace(/((?:from|import|URL)\s*\(?\s*")(\.{1,2}\/[^"?]+\.js)"/g, `$1$2?v=${versao}"`)
    : conteudos[i]
      .replace(/((?:src|href)=")((?!https?:|\/\/)[^"?#]+\.(?:js|css))"/g, `$1$2?v=${versao}"`)
      .replace("</title>", () => `</title>\n${socorro}`);
  await writeFile(new URL(arquivo, saida), novo);
}
console.log("Loja montada em loja-pronta/");
