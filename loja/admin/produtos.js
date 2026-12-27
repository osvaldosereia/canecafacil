// Produtos: as canecas da loja, com preço, categoria, tags e se aparecem no site.

import { categoriasDe } from "../lib/categorias.js";
import { aviso, el, icone, perguntar } from "./ui.js";
import { normalizarTags } from "../lib/modelo.js";
import { urlArquivo } from "../lib/nuvem.js";
import { semAcento } from "../lib/texto.js";
import { emPreco, lerPreco, precoDe } from "../lib/vitrine.js";
import { emReais } from "../carrinho.js";
import { abrirJanela, aosPoucos, botao, cabeca, campo, campoDeBusca, comBotao, comResultado, dia, link, mostrar, pedir, plural, uso, vazio } from "./base.js";

let produtos = [];
let vitrine;
let vendas = {};
const marcados = new Set();
const VER = { busca: "", categoria: "", situacao: "", tipo: "", ordem: "novos" };
const filtro = { ...VER };

const preco = (p) => precoDe(p, vitrine);
const tipos = (p) => new Set(p.personalizar.map((c) => c.tipo)).size;
const TIPOS = [["", "Com e sem personalização"], ["0", "Sem personalização"], ["1", "1 tipo de personalização"], ["2", "2 tipos ou mais"], ["proprio", "Com preço próprio"]];
const ORDENS = {
  novos: ["Mais novos primeiro", () => 0], vendidos: ["Mais vendidos primeiro", (a, b) => (vendas[b.id] || 0) - (vendas[a.id] || 0)],
  nome: ["Nome, de A a Z", (a, b) => a.titulo.localeCompare(b.titulo)], barato: ["Menor preço", (a, b) => preco(a) - preco(b)], caro: ["Maior preço", (a, b) => preco(b) - preco(a)],
};

async function lerProdutos() {
  ({ produtos, vitrine, vendas } = await pedir({ acao: "produtos" }));
}

function achados() {
  const palavras = semAcento(filtro.busca).split(/\s+/).filter(Boolean);
  return produtos.filter((p) => (!filtro.categoria || (filtro.categoria === "Sem categoria" ? !categoriasDe(p).length : categoriasDe(p).includes(filtro.categoria)))
    && (!filtro.situacao || (filtro.situacao === "site") === p.modelo)
    && (!filtro.tipo || (filtro.tipo === "proprio" ? p.preco_proprio : String(Math.min(2, tipos(p))) === filtro.tipo))
    && palavras.every((t) => semAcento([p.titulo, ...categoriasDe(p), ...(p.tags || [])].join(" ")).includes(t))).sort(ORDENS[filtro.ordem][1]);
}

/** Muda os produtos no servidor, de 100 em 100, e na lista que está na tela. */
async function mudar(ids, mudancas) {
  for (let i = 0; i < ids.length; i += 100) await pedir({ acao: "produtos_mudar", ids: ids.slice(i, i + 100), ...mudancas });
  const { preco: proprio, ...resto } = mudancas;
  for (const p of produtos) if (ids.includes(p.id)) Object.assign(p, resto, proprio !== undefined && { preco_proprio: proprio });
}
async function excluir(ids) {
  for (let i = 0; i < ids.length; i += 100) await pedir({ acao: "produtos_excluir", ids: ids.slice(i, i + 100) });
  produtos = produtos.filter((p) => !ids.includes(p.id));
  for (const id of ids) marcados.delete(id);
}

const categorias = () => [...new Set(produtos.flatMap(categoriasDe))].sort((a, b) => a.localeCompare(b));
const listaDeCategorias = () => el("datalist", { id: "categorias" }, categorias().map((c) => el("option", { value: c })));

export async function telaProdutos() {
  await lerProdutos();
  for (const id of marcados) if (!produtos.some((p) => p.id === id)) marcados.delete(id);
  renderProdutos();
}

function renderProdutos() {
  const lote = el("div", { class: "lote", role: "region", "aria-label": "Produtos marcados", hidden: true });
  const depois = (texto) => { atualizar(); renderLote(); aviso(texto); };
  const linha = (p) => el("div", { class: "linha-produto" },
    el("input", { type: "checkbox", checked: marcados.has(p.id), "aria-label": `Marcar ${p.titulo}`, onchange: (e) => { if (e.target.checked) marcados.add(p.id); else marcados.delete(p.id); renderLote(); } }),
    el("button", { type: "button", class: "abrir-produto", onclick: () => editar(p, depois) },
      el("img", { src: urlArquivo(`${p.id}/miniatura.webp`), alt: "", loading: "lazy" }),
      el("span", { class: "quem" }, el("strong", {}, p.titulo), el("span", { class: "mini" }, [categoriasDe(p).join(" + ") || "Sem categoria", tipos(p) ? `cliente troca ${plural(tipos(p), "coisa", "coisas")}` : "arte pronta", vendas[p.id] && plural(vendas[p.id], "vendida", "vendidas")].filter(Boolean).join(", "))),
      el("span", { class: "valor" }, emReais(preco(p)), p.preco_proprio && el("span", { class: "mini" }, "preço próprio"))),
    el("button", { type: "button", class: `st ${p.modelo ? "entregue" : "cancelado"}`, title: p.modelo ? "Tocar para esconder da loja" : "Tocar para mostrar na loja", "aria-label": `${p.titulo}: ${p.modelo ? "no site, esconder" : "escondida, mostrar no site"}`,
      onclick: (e) => comBotao(e.currentTarget, async () => { await mudar([p.id], { modelo: !p.modelo }); depois(p.modelo ? `"${p.titulo}" está na loja.` : `"${p.titulo}" saiu da loja.`); }) }, icone(p.modelo ? "olho" : "esconder"), p.modelo ? "No site" : "Escondida"));

  const { lugar, atualizar } = comResultado(() => {
    const lista = achados();
    if (!lista.length) return produtos.length ? el("p", { class: "mini" }, "Nenhum produto com esses filtros.") : vazio("Nenhum produto ainda", "As artes salvas viram produtos.", link("Criar arte", "artes/#criar"));
    const todos = el("input", { type: "checkbox", checked: lista.every((p) => marcados.has(p.id)), onchange: (e) => {
      for (const p of lista) if (e.target.checked) marcados.add(p.id); else marcados.delete(p.id);
      atualizar(); renderLote();
    } });
    return [el("label", { class: "marcar todos" }, todos, `${plural(lista.length, "produto", "produtos")}. Marcar todos`), el("div", { class: "cartao lista" }, aosPoucos(lista, linha))];
  });
  function renderLote() {
    const ids = [...marcados];
    lote.hidden = !ids.length;
    if (!ids.length) return;
    const n = plural(ids.length, "produto", "produtos");
    lote.replaceChildren(...[el("strong", {}, `${plural(ids.length, "marcado", "marcados")}`),
      botao("Mostrar no site", async () => { await mudar(ids, { modelo: true }); depois(`${n} no site.`); }),
      botao("Esconder", async () => { await mudar(ids, { modelo: false }); depois(`${n} fora do site.`); }),
      botao("Mudar categoria", async () => {
        const nova = await perguntar({ titulo: `Categoria de ${n}`, texto: "Escreva uma que já existe ou uma nova.", campo: "", maximo: 60, ok: "Salvar" });
        if (nova) { await mudar(ids, { categoria: nova }); depois(`${n} em "${nova}".`); renderFiltros(); }
      }),
      uso.pessoa.dono && botao("Mudar preço", async () => {
        const v = await perguntar({ titulo: `Preço de ${n}`, texto: "Em reais, como 34,90. Deixe vazio para voltar ao preço pela personalização.", campo: "", maximo: 12, ok: "Salvar" });
        if (v === null) return;
        const novo = v ? lerPreco(v) : null;
        if (v && !novo) throw new Error("Escreva um preço como 34,90.");
        await mudar(ids, { preco: novo });
        depois(novo ? `${n} por ${emPreco(novo)}.` : `${n} com o preço pela personalização.`);
      }),
      botao("Excluir", async () => {
        if (!await perguntar({ titulo: `Excluir ${n}?`, texto: "Saem da loja e do acervo de artes. Pedidos já feitos não mudam.", ok: "Excluir", perigo: true })) return;
        await excluir(ids);
        depois(`${n} excluídos.`.replace("1 produto excluídos", "1 produto excluído"));
      }, { desenho: "lixo" }),
      botao("Desmarcar", () => { marcados.clear(); atualizar(); renderLote(); })].filter(Boolean));
  }

  const filtros = el("div", { class: "filtros-lista" });
  const lista = (nome, rotulo, opcoes) => el("select", { "aria-label": rotulo, onchange: (e) => { filtro[nome] = e.target.value; atualizar(); } }, opcoes.map(([v, t]) => el("option", { value: v, selected: v === filtro[nome] }, t)));
  function renderFiltros() {
    const conta = (c) => produtos.filter((p) => (c === "Sem categoria" ? !categoriasDe(p).length : categoriasDe(p).includes(c))).length;
    const todas = [...categorias(), ...(produtos.some((p) => !p.categoria) ? ["Sem categoria"] : [])];
    if (!todas.includes(filtro.categoria)) filtro.categoria = "";
    filtros.replaceChildren(campoDeBusca("Buscar produto ou tag", filtro.busca, (v) => { filtro.busca = v; atualizar(); }),
      lista("categoria", "Categoria", [["", "Todas as categorias"], ...todas.map((c) => [c, `${c} (${conta(c)})`])]),
      lista("situacao", "Situação", [["", "No site e escondidas"], ["site", "Só no site"], ["fora", "Só escondidas"]]),
      lista("tipo", "Personalização", TIPOS), lista("ordem", "Ordem", Object.entries(ORDENS).map(([v, [t]]) => [v, t])));
  }
  renderFiltros();
  renderLote();
  mostrar("produtos", "Produtos", cabeca("Produtos", uso.pessoa.dono && link("Preços e promoção", "#precos", { desenho: "preco" }), link("Criar arte", "artes/#criar", { classe: "primario", desenho: "criar" })), filtros, lote, lugar);
}

function editar(p, depois) {
  const automatico = precoDe({ ...p, preco_proprio: null }, vitrine);
  const naLoja = el("input", { type: "checkbox", name: "modelo", checked: p.modelo });
  const form = el("form", { onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const mudancas = { titulo: form.titulo.value.trim(), categoria: form.categoria.value.trim(), tags: normalizarTags(form.tags.value), modelo: naLoja.checked,
      outras_categorias: [...form.querySelectorAll("[name=outra]:checked")].map((c) => c.value).filter((c) => c !== form.categoria.value.trim()) };
    if (form.preco) {
      const v = form.preco.value.trim();
      mudancas.preco = v ? lerPreco(v) : null;
      if (v && !mudancas.preco) { form.preco.focus(); throw new Error("Escreva um preço como 34,90."); }
    }
    await mudar([p.id], mudancas);
    fechar();
    depois(`"${p.titulo}" salvo.`);
  }); } },
  el("div", { class: "grade-campos" }, campo("Nome do produto", { name: "titulo", value: p.titulo, maxlength: 120 }), campo("Categoria", { name: "categoria", value: p.categoria || "", maxlength: 60, list: "categorias", required: false })),
  el("details", { class: "outras-categorias" }, el("summary", {}, `Também aparece em: ${p.outras_categorias?.join(", ") || "nenhuma outra"}`),
    el("div", { class: "marcas" }, categorias().map((c) => el("label", {}, el("input", { type: "checkbox", name: "outra", value: c, checked: p.outras_categorias?.includes(c) }), c)))),
  uso.pessoa.dono && el("label", { class: "campo" }, "Preço deste produto (R$)", el("input", { name: "preco", inputmode: "decimal", maxlength: 12, value: p.preco_proprio ? emPreco(p.preco_proprio).slice(3) : "", placeholder: `Automático: ${emPreco(automatico).slice(3)}` }),
    el("span", { class: "mini" }, `Vazio, vale o preço pela personalização: ${emPreco(automatico)}. Os preços gerais ficam em Preços e promoção.`)),
  el("label", { class: "campo" }, "Tags, separadas por vírgula", el("input", { name: "tags", value: (p.tags || []).join(", "), maxlength: 300 })),
  el("label", { class: "marcar" }, naLoja, "Mostrar na loja"),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar produto")), listaDeCategorias());
  const fechar = abrirJanela(p.titulo, el("div", { class: "produto-janela" },
    el("div", {}, el("img", { src: urlArquivo(`${p.id}/arte.webp`), alt: "Arte aberta" }), el("p", { class: "mini" }, `Criado em ${dia(p.criado_em)}. ${p.personalizar.length ? `O cliente troca: ${p.personalizar.map((c) => c.rotulo.toLowerCase()).join(", ")}.` : "Vendido como está."}`),
      el("div", { class: "botoes" }, link("Personalização e impressão", `artes/#arte=${p.id}`, { desenho: "marcar" }), p.modelo && link("Ver na loja", `../#modelo/${p.id}`, { desenho: "abrir", fora: true }),
        botao("Excluir produto", async () => {
          if (!await perguntar({ titulo: `Excluir "${p.titulo}"?`, texto: "Sai da loja e do acervo de artes. Pedidos já feitos não mudam.", ok: "Excluir", perigo: true })) return;
          await excluir([p.id]);
          fechar();
          depois(`"${p.titulo}" excluído.`);
        }, { classe: "texto-perigo", desenho: "lixo" }))), form));
}
