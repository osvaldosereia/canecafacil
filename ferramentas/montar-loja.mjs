// Monta o site inteiro em loja-pronta/: a loja na raiz, os pedidos em admin/ e a ferramenta de artes (site/) em admin/artes/.
import { cp, readFile, rm, writeFile } from "node:fs/promises";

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
  .replace("<!-- IMPRESSAO -->", () => trecho('<dialog id="impressao"', "</dialog>"));
await writeFile(new URL("admin/index.html", saida), pagina);
for (const arquivo of ["style.css", "ui.js", "impressao.js"]) {
  await writeFile(new URL("admin/" + arquivo, saida), (await ler("site/" + arquivo)).replaceAll('"./lib/', '"../lib/'));
}
await cp(new URL("site/", raiz), new URL("admin/artes/", saida), { recursive: true });
console.log("Loja montada em loja-pronta/");
