// Depois de montar-loja.mjs: cria a página própria de cada caneca (caneca/<nome>/), o sitemap.xml e o catalogo.xml,
// que o Google e a Meta leem. Roda na publicação e de tempos em tempos, porque as canecas e os preços mudam no admin.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { emReais } from "../loja/carrinho.js";
import { relacionadas } from "../site/lib/relacionadas.js";
import { SUPABASE } from "../site/lib/nuvem.js";

const SITE = "https://www.canecafacil.com.br/";
const saida = new URL("../loja-pronta/", import.meta.url);
const { descricaoDa, paginaDaCaneca } = await import(new URL("endereco.js", saida)); // já montado, com lib/ no lugar

const seguro = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const arquivo = (caminho) => `${SUPABASE}/storage/v1/object/public/caneca-facil/${caminho}`;
const fotoDa = (m) => m.fotos?.[0] ?? m.miniatura ?? m.arte;

async function insistir(fn, vezes = 3) {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (erro) { if (i === vezes) throw erro; await new Promise((ok) => setTimeout(ok, 3000 * i)); }
  }
}
const dados = await insistir(async () => {
  const r = await fetch(`${SUPABASE}/functions/v1/caneca-loja`, { method: "POST", headers: { Origin: SITE.slice(0, -1), "Content-Type": "application/json" }, body: '{"acao":"modelos"}' });
  if (!r.ok) throw new Error(`A loja respondeu ${r.status}`);
  return r.json();
});
const { modelos, avaliacoes = [] } = dados;

// O WhatsApp, o Instagram e o Google preferem JPG. Sem a biblioteca sharp, vale a foto original.
const sharp = await import("sharp").then((m) => m.default, () => null);
const guardadas = new URL("../.fotos/", import.meta.url);
if (sharp) await mkdir(guardadas, { recursive: true });
async function fotoEmJpg(m) {
  const guardada = new URL(`${fotoDa(m).replace(/[^a-z0-9.-]/gi, "_")}.jpg`, guardadas); // o nome da foto muda quando ela é trocada
  try { return await readFile(guardada); } catch { /* ainda não foi feita */ }
  const jpg = await insistir(async () => {
    const r = await fetch(arquivo(fotoDa(m)));
    if (!r.ok) throw new Error(`Foto de ${m.id}: ${r.status}`);
    return sharp(Buffer.from(await r.arrayBuffer())).resize(800, 800, { fit: "contain", background: "#fff" }).flatten({ background: "#fff" }).jpeg({ quality: 82 }).toBuffer();
  });
  await writeFile(guardada, jpg);
  return jpg;
}

const inicio = await readFile(new URL("index.html", saida), "utf8");
const versao = /loja\.js\?v=(\w+)/.exec(inicio)[1];
const fechada = inicio.includes('name="robots" content="noindex"'); // em teste, nada aparece no Google
const logo = /<svg viewBox="0 0 36 36".*?<\/svg>/s.exec(inicio)[0];

/** O começo de cada página, até o fecho do <head>. `titulo` já vem seguro para o HTML. */
const cabecaDaPagina = ({ url, foto, titulo, descricao, produto, nome = titulo }) => `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} | Caneca Fácil</title>
<meta name="description" content="${seguro(descricao)}">
${fechada ? '<meta name="robots" content="noindex">\n' : ""}<link rel="canonical" href="${url}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="Caneca Fácil">
<meta property="og:title" content="${seguro(nome)}">
<meta property="og:description" content="${seguro(descricao)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${seguro(foto)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icone.svg">
<link rel="apple-touch-icon" href="/icone-180.png">
<link rel="preload" href="/fontes/figtree.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fontes/fredoka.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/estilo.css?v=${versao}">
<script type="application/ld+json">${JSON.stringify(produto).replaceAll("<", "\\u003c")}</script>`;
const topoDaPagina = `${fechada ? '<div class="aviso"><div class="dentro"><span>Loja em teste: os pedidos não são de verdade.</span></div></div>\n' : ""}<header><div class="dentro"><a class="logo" href="/">${logo}Caneca Fácil</a><a class="bt" href="/#modelos">Ver todas</a></div></header>`;
const rodapeDaPagina = `<footer><div class="dentro"><div><b>Caneca Fácil</b>Canecas de cerâmica de 350 ml, personalizadas.</div><div><b>Loja</b><a href="/#modelos">Modelos</a><a href="/empresas/">Para a sua empresa</a></div><div><b>Ajuda</b><a href="/#trocas">Trocas e devoluções</a><a href="/#entrega">Prazos e entrega</a><a href="/#privacidade">Privacidade</a></div></div></footer>`;

function pagina(m, foto) {
  const url = SITE + paginaDaCaneca(m);
  const notas = avaliacoes.filter((a) => a.modelo === m.id);
  const produto = {
    "@context": "https://schema.org", "@type": "Product", name: m.titulo, description: descricaoDa(m), image: foto, sku: m.id, brand: { "@type": "Brand", name: "Caneca Fácil" },
    offers: { "@type": "Offer", url, priceCurrency: "BRL", price: (m.preco / 100).toFixed(2), availability: "https://schema.org/InStock" },
    ...(notas.length && { aggregateRating: { "@type": "AggregateRating", ratingValue: (notas.reduce((s, a) => s + a.nota, 0) / notas.length).toFixed(1), reviewCount: notas.length } }),
  };
  const titulo = `${seguro(m.titulo)}: caneca ${m.personalizar.length ? "personalizada" : "de cerâmica"}`;
  return `${cabecaDaPagina({ url, foto, titulo, descricao: descricaoDa(m), nome: m.titulo, produto })}
<script type="module" src="/pagina-caneca.js?v=${versao}"></script>
</head>
<body data-caneca data-id="${seguro(m.id)}">
${topoDaPagina}
<main class="dentro">
<div class="prod propria"><img class="foto-grande" src="${seguro(foto)}" alt="Caneca ${seguro(m.titulo)}" width="800" height="800">
<div><h1>${seguro(m.titulo)}</h1><p class="preco"><span id="preco">${emReais(m.preco)}</span> <small>caneca de cerâmica, 350 ml</small></p><p class="chamada">${seguro(descricaoDa(m))}</p>
<a class="bt forte largo" id="comprar" href="/#modelo/${seguro(m.id)}">${m.personalizar.length ? "Personalizar esta caneca" : "Ver esta caneca girando"}</a><p class="tent">Enviamos para todo o Brasil</p></div></div>
<section class="parecidas"><h2>Você também pode gostar</h2><div class="grade">${relacionadas(modelos, m).map((r) => `<a class="card" href="/${paginaDaCaneca(r)}"><span class="f plana"><img src="${seguro(arquivo(fotoDa(r)))}" alt="" loading="lazy"></span><h3>${seguro(r.titulo)}</h3><strong>${emReais(r.preco)}</strong></a>`).join("")}</div></section>
</main>
${rodapeDaPagina}
</body>
</html>
`;
}

// ---------- a página inicial já sai com as primeiras canecas, os filtros e as categorias ----------
// loja.js refaz tudo com a lista do momento, no mesmo desenho: assim a página aparece cheia e não pula.
const { filtrosComCaneca } = await import(new URL("lib/vitrine.js", saida));
const { categoriasDe } = await import(new URL("lib/categorias.js", saida));
const CORES = JSON.parse(/const CORES = (\[.*?\]);/.exec(await readFile(new URL("loja.js", saida), "utf8"))[1]);
const categorias = [...new Set(modelos.flatMap(categoriasDe))].sort((a, b) => a.localeCompare(b, "pt-BR"));
const primeiras = modelos.slice(0, 12).map((m, i) => {
  const troca = [...new Set(m.personalizar.map((c) => c.rotulo.toLowerCase()))].join(", ");
  return `<a class="card" href="#modelo/${seguro(m.id)}"><span class="f" style="background:${CORES[i % CORES.length]}"><img loading="lazy" src="${seguro(arquivo(fotoDa(m)))}" alt="Caneca ${seguro(m.titulo)}" width="560" height="560"></span><h3>${seguro(m.titulo)}</h3><span class="t">${troca ? `Troque: ${seguro(troca)}` : "Arte pronta"}</span><strong>${emReais(m.preco)}</strong></a>`;
}).join("");
const botoes = (lista, ligado) => lista.map((t, i) => `<button type="button" ${ligado(i)}>${t}</button>`).join("");
const chips = filtrosComCaneca(modelos, dados.filtros ?? [], dados.vendidas ?? []).map((f) => seguro(f.nome));
const trocas = [
  [/(id="grade">)<p class="vazio">.*?<\/p>/, primeiras],
  [/(id="quantos"[^>]*>)/, `${modelos.length} canecas`],
  [/(id="filtros"[^>]*>)/, chips.length ? botoes(["Todas", ...chips], (i) => `aria-pressed="${i === 0}"`) : ""],
  [/(id="categorias">)/, categorias.length ? botoes(["", ...categorias].map((c) => `<span>${seguro(c) || "Todas as canecas"}</span><small>${c ? modelos.filter((m) => categoriasDe(m).includes(c)).length : modelos.length}</small>`), (i) => (i ? "" : 'aria-current="true"')) : ""],
];
let cheia = inicio;
for (const [onde, conteudo] of modelos.length ? trocas : []) {
  if (!onde.test(cheia)) throw new Error(`loja/index.html mudou: não achei ${onde}`);
  cheia = cheia.replace(onde, (_, antes) => antes + conteudo);
}
if (categorias.length > 1) cheia = cheia.replace(/(<select id="categoria" aria-label="Categoria") hidden>/, "$1><option>Todas as categorias</option>");
await writeFile(new URL("index.html", saida), cheia);

const itens = [];
let semFoto = 0;
async function fazer(m) {
  const endereco = paginaDaCaneca(m);
  const pasta = new URL(endereco, saida);
  await mkdir(pasta, { recursive: true });
  let foto = arquivo(fotoDa(m));
  if (sharp) {
    try { await writeFile(new URL("foto.jpg", pasta), await fotoEmJpg(m)); foto = `${SITE}${endereco}foto.jpg`; } catch (erro) { semFoto++; console.warn(erro.message); } // uma foto ruim não segura o site
  }
  await writeFile(new URL("index.html", pasta), pagina(m, foto));
  itens.push([m, SITE + endereco, foto]);
}
const fila = [...modelos];
await Promise.all(Array.from({ length: 8 }, async () => { while (fila.length) await fazer(fila.shift()); }));
itens.sort(([a], [b]) => modelos.indexOf(a) - modelos.indexOf(b));

// ---------- página para quem procura no Google "caneca com a logo da empresa" ----------
const { AREAS } = await import(new URL("temas-empresas.js", saida));
const daMarca = {
  url: `${SITE}empresas/`, foto: `${SITE}img/empresas.jpg`, preco: dados.padrao, titulo: "Canecas personalizadas para empresas e profissionais",
  descricao: "A sua logo de um lado e, do outro, o nome de cada pessoa da equipe ou uma arte do jeito que você imaginar, como a da sua cidade. Monte você mesmo e veja pronta na hora. A partir de 1 caneca, com desconto por quantidade.",
};
const faixas = (dados.vendas?.faixas ?? []).map((f) => `<li>A partir de ${f.quantas} canecas: ${f.desconto}% de desconto</li>`).join("");
await mkdir(new URL("empresas/", saida), { recursive: true });
await writeFile(new URL("empresas/index.html", saida), `${cabecaDaPagina({ ...daMarca, produto: { "@context": "https://schema.org", "@type": "Product", name: "Caneca com a sua marca", description: daMarca.descricao, image: daMarca.foto, sku: "sua-marca", brand: { "@type": "Brand", name: "Caneca Fácil" }, offers: { "@type": "Offer", url: daMarca.url, priceCurrency: "BRL", price: (daMarca.preco / 100).toFixed(2), availability: "https://schema.org/InStock" } } })}
</head>
<body>
${topoDaPagina}
<main class="dentro">
<div class="prod propria"><img class="foto-grande" src="/img/empresas.jpg" alt="Caneca com a marca e o contato de uma confeitaria de um lado e uma frase do outro" width="1200" height="800">
<div><h1>${daMarca.titulo}</h1><p class="preco">${emReais(daMarca.preco)} <small>caneca de cerâmica, 350 ml</small></p><p class="chamada">${daMarca.descricao}</p>
<a class="bt forte largo" href="/#empresas">Criar a minha caneca</a><p class="tent">Enviamos para todo o Brasil</p></div></div>
<section class="texto"><h2>Como funciona</h2><p>Envie a logo ou escreva o nome da empresa, preencha o WhatsApp, o site e o Instagram e escolha a cor. Do outro lado vai uma arte bonita, um QR Code para o seu WhatsApp ou a marca de novo. Você aprova a arte antes de comprar.</p>
<h2>Um nome em cada caneca</h2><p>Para a equipe, para clientes ou para um evento: cole a lista de nomes e cada caneca sai com o nome de uma pessoa dentro da arte. Dá para pôr o cargo e uma frase, e conferir todas antes de comprar.</p>
<h2>A arte que você imaginar</h2><p>Escreva como quer a arte do outro lado, com as suas palavras. A inteligência artificial pesquisa e desenha em aquarela, colorido, traço fino ou cordel. Se você escrever o nome da sua cidade, ela procura os lugares, a cultura e as tradições de lá, e o nome da cidade entra na arte.</p>
${faixas ? `<h2>Desconto por quantidade</h2><ul>${faixas}</ul>` : ""}
<h2>Temas prontos para a sua área</h2><p>${AREAS.slice(1).map((a) => seguro(a.nome)).join(", ")}.</p></section>
</main>
${rodapeDaPagina}
</body>
</html>
`);

// ---------- privacidade com endereço próprio: a Meta e o Google pedem um que abra sem a loja ----------
const { lerPagina, textoDaPagina } = await import(new URL("paginas.js", saida));
const { email = "", telefone = "" } = dados.contato ?? {};
await mkdir(new URL("privacidade/", saida), { recursive: true });
await writeFile(new URL("privacidade/index.html", saida), `${cabecaDaPagina({ url: `${SITE}privacidade/`, foto: `${SITE}img/empresas.jpg`, titulo: "Privacidade", descricao: "Que dados a Caneca Fácil guarda, para quê, e como pedir para ver, corrigir ou apagar os seus.", produto: { "@context": "https://schema.org", "@type": "WebPage", name: "Privacidade", url: `${SITE}privacidade/` } })}
</head>
<body>
${topoDaPagina}
<main class="dentro" style="padding-block:28px 48px"><h1 style="margin-bottom:20px">Privacidade</h1><section class="texto">
${lerPagina(textoDaPagina("privacidade", dados.vendas)).map(([marca, t]) => `<${marca}>${seguro(t)}</${marca}>`).join("\n")}
<h2>Contato</h2><p>${[email && `<a href="mailto:${seguro(email)}">${seguro(email)}</a>`, telefone && `<a href="https://wa.me/55${seguro(telefone)}">WhatsApp</a>`].filter(Boolean).join(" ou ")}</p></section></main>
${rodapeDaPagina}
</body>
</html>
`);

await writeFile(new URL("sitemap.xml", saida), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[SITE, daMarca.url, `${SITE}privacidade/`, ...itens.map(([, url]) => url)].map((u) => `<url><loc>${u}</loc></url>`).join("\n")}
</urlset>
`);
await writeFile(new URL("robots.txt", saida), `User-agent: *\nDisallow: /admin/\nSitemap: ${SITE}sitemap.xml\n`);
await writeFile(new URL("catalogo.xml", saida), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Caneca Fácil</title><link>${SITE}</link><description>Canecas personalizadas</description>
${itens.map(([m, url, foto]) => `<item><g:id>${seguro(m.id)}</g:id><g:title>${seguro(`Caneca ${m.titulo}`.slice(0, 150))}</g:title><g:description>${seguro(descricaoDa(m))}</g:description><g:link>${url}</g:link><g:image_link>${seguro(foto)}</g:image_link><g:availability>in_stock</g:availability><g:condition>new</g:condition><g:price>${(m.preco / 100).toFixed(2)} BRL</g:price><g:brand>Caneca Fácil</g:brand><g:identifier_exists>no</g:identifier_exists><g:product_type>${seguro(m.categoria || "Canecas")}</g:product_type></item>`).join("\n")}
</channel></rss>
`);
console.log(`${itens.length} páginas de canecas${sharp ? "" : ", com as fotos originais"}${semFoto ? `, ${semFoto} sem JPG` : ""}`);
