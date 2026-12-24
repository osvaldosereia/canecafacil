// Junta a loja com as bibliotecas do admin em loja-pronta/, a pasta que vai para o Cloudflare.
import { cp, rm } from "node:fs/promises";

const raiz = new URL("../", import.meta.url);
const saida = new URL("loja-pronta/", raiz);
await rm(saida, { recursive: true, force: true });
await cp(new URL("loja/", raiz), saida, { recursive: true });
for (const pasta of ["lib/", "vendor/"]) await cp(new URL("site/" + pasta, raiz), new URL(pasta, saida), { recursive: true });
console.log("Loja montada em loja-pronta/");
