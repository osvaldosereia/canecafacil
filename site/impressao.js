// Janela de impressão: escolhe o que vai em cada posição da folha, mostra a prévia e imprime.

import { planoFolha, formatarCm, escalaParaCobrir } from "./lib/medidas.js";
import { montarFolha, montarFolhaTeste, canvasParaPng, baixar } from "./lib/imagem.js";
import { pngComDpi } from "./lib/png.js";

const $ = (s) => document.querySelector(s);
const DPI = 300;
const DPI_BAIXO = 200;

let sessao = null; // { fontes, posicoes, medidas, papel, nome }
let desenho = 0;

function opcao(valor, rotulo, escolhido) {
  const o = document.createElement("option");
  o.value = valor;
  o.textContent = rotulo;
  o.selected = valor === escolhido;
  return o;
}

async function bitmap(fonte) {
  fonte.bitmap ||= createImageBitmap(await fonte.carregar());
  return fonte.bitmap;
}

const imagensDasPosicoes = (s) => Promise.all(s.posicoes.map((chave) => (chave ? bitmap(s.fontes.get(chave)) : null)));

const opcoesDaFolha = (s) => ({
  papel: s.papel, arte: s.medidas, espelhar: $("#imp-espelhar").checked, ajuste: $("#imp-ajuste").value,
  zoom: Number($("#imp-zoom").value) / 100, dx: Number($("#imp-dx").value), dy: Number($("#imp-dy").value),
});

function naFolha(zoom = 100, dx = 0, dy = 0) {
  $("#imp-zoom").value = zoom;
  $("#imp-dx").value = dx;
  $("#imp-dy").value = dy;
}

const numero = (v) => Number(v).toLocaleString("pt-BR");

function rotulosNaFolha() {
  $("#imp-zoom-valor").textContent = `${numero($("#imp-zoom").value)}%`;
  for (const eixo of ["dx", "dy"]) $(`#imp-${eixo}-valor`).textContent = `${numero($(`#imp-${eixo}`).value)} mm`;
}

function renderPosicoes() {
  const s = sessao;
  $("#imp-posicoes").replaceChildren(...s.posicoes.map((escolhido, i) => {
    const select = document.createElement("select");
    select.append(
      opcao("", "— vazio —", escolhido || ""),
      ...[...s.fontes].map(([chave, f]) => opcao(chave, f.nome, escolhido)),
      opcao("+", "Enviar outra imagem…", escolhido),
    );
    select.addEventListener("change", () => {
      if (select.value === "+") {
        select.value = escolhido || "";
        $("#imp-arquivo").dataset.posicao = i;
        $("#imp-arquivo").click();
        return;
      }
      s.posicoes[i] = select.value || null;
      renderFolha();
    });
    const rotulo = document.createElement("label");
    rotulo.className = "campo";
    rotulo.append(s.posicoes.length > 1 ? `Posição ${i + 1}` : "Imagem", select);
    return rotulo;
  }));
}

async function renderFolha() {
  const s = sessao;
  renderPosicoes();
  rotulosNaFolha();
  const vez = ++desenho;
  const vazia = !s.posicoes.some(Boolean);
  $("#imp-imprimir").disabled = $("#imp-baixar").disabled = true;
  $("#imp-status").textContent = "Montando a prévia…";
  try {
    const imagens = await imagensDasPosicoes(s);
    if (vez !== desenho || s !== sessao) return;
    const previa = montarFolha(imagens, opcoesDaFolha(s), 50);
    const destino = $("#imp-previa");
    destino.width = previa.width;
    destino.height = previa.height;
    destino.getContext("2d").drawImage(previa, 0, 0);

    const proporcao = s.medidas.largura / s.medidas.altura;
    const diferente = imagens.some((b) => b && Math.abs(b.width / b.height / proporcao - 1) > 0.01);
    $("#imp-ajuste-campo").hidden = !diferente;
    const escolher = $("#imp-ajuste").value === "preencher" ? Math.max : Math.min;
    const fraca = imagens.some((b) =>
      b && 25.4 / (escolher(s.medidas.largura / b.width, s.medidas.altura / b.height) * opcoesDaFolha(s).zoom) < DPI_BAIXO);
    $("#imp-aviso").hidden = !fraca;
    $("#imp-aviso").textContent = "Imagem com poucos pixels para este tamanho: pode sair borrada.";
    $("#imp-imprimir").disabled = $("#imp-baixar").disabled = vazia;
    $("#imp-status").textContent = vazia ? "Escolha uma imagem em pelo menos uma posição." : "";
  } catch {
    if (vez === desenho) $("#imp-status").textContent = "Não consegui abrir uma das imagens.";
  }
}

async function folhaPronta() {
  const canvas = montarFolha(await imagensDasPosicoes(sessao), opcoesDaFolha(sessao), DPI);
  return canvasParaPng(canvas);
}

/** Manda uma imagem de folha inteira para a impressora, no tamanho exato do papel. */
async function imprimirFolha(blob, papel) {
  const url = URL.createObjectURL(blob);
  const img = document.createElement("img");
  img.src = url;
  img.style.cssText = `width:${papel.largura}mm;height:${papel.altura}mm`;
  const estilo = document.createElement("style");
  estilo.textContent = `@page { size: ${papel.largura}mm ${papel.altura}mm; margin: 0; }`;
  $("#folha-impressao").replaceChildren(estilo, img);
  await img.decode();
  window.print();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Imprime várias artes de uma vez, já no tamanho e com o espelhamento de sempre. lista: [{ carregar, medidas, copias }]. Devolve quantas folhas saíram. */
export async function imprimirLote(lista, { papel, espelhar }) {
  const grupos = new Map(); // artes do mesmo tamanho dividem a folha
  for (const a of lista) {
    const chave = `${a.medidas.largura}x${a.medidas.altura}`;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(...Array(a.copias).fill(a));
  }
  const folhas = [];
  for (const artes of grupos.values()) {
    const { cabe, maximo } = planoFolha(papel, artes[0].medidas);
    if (!cabe) throw new Error("Uma das artes é maior que o papel. Mude o papel em Medidas e categorias.");
    for (let i = 0; i < artes.length; i += maximo) folhas.push(artes.slice(i, i + maximo));
  }
  const prontas = new Map(); // folhas iguais são desenhadas uma vez só
  const urls = [];
  for (const [n, folha] of folhas.entries()) {
    const chave = folha.map((a) => lista.indexOf(a)).join();
    if (!prontas.has(chave)) {
      const canvas = montarFolha(await Promise.all(folha.map(bitmap)), { papel, arte: folha[0].medidas, espelhar }, DPI);
      prontas.set(chave, URL.createObjectURL(await canvasParaPng(canvas)));
      canvas.width = canvas.height = 0; // devolve a memória antes da próxima
    }
    // a arte que não volta em outra folha também sai da memória: um lote pode ter 99 diferentes
    for (const a of new Set(folha)) if (a.bitmap && !folhas.slice(n + 1).some((f) => f.includes(a))) { (await a.bitmap).close(); a.bitmap = null; }
    urls.push(prontas.get(chave));
  }
  const estilo = document.createElement("style");
  estilo.textContent = `@page { size: ${papel.largura}mm ${papel.altura}mm; margin: 0; } .folha-impressao img { break-after: page; } .folha-impressao img:last-child { break-after: auto; }`;
  $("#folha-impressao").replaceChildren(estilo, ...urls.map((url) => {
    const img = document.createElement("img");
    img.src = url;
    img.style.cssText = `width:${papel.largura}mm;height:${papel.altura}mm`;
    return img;
  }));
  await Promise.all([...document.querySelectorAll("#folha-impressao img")].map((i) => i.decode()));
  window.print();
  setTimeout(() => prontas.forEach((url) => URL.revokeObjectURL(url)), 60_000);
  return folhas.length;
}

export async function imprimirTeste(config) {
  await imprimirFolha(await canvasParaPng(montarFolhaTeste(config, DPI)), config.papel);
}

/**
 * Abre a janela de impressão.
 * arte: { id?, nome, rotulo?, carregar() => Blob }; acervo: lista de { id, nome, carregar }.
 * Devolve false se a arte não couber no papel.
 */
export function abrirImpressao({ arte, medidas, papel, espelhar, acervo = [] }) {
  const plano = planoFolha(papel, medidas);
  if (!plano.cabe) return false;
  const fontes = new Map([["atual", { ...arte, nome: arte.rotulo || "Esta arte" }]]);
  for (const a of acervo.filter((x) => x.id !== arte.id)) fontes.set(`acervo:${a.id}`, { ...a });
  sessao = { fontes, medidas, papel, nome: arte.nome, posicoes: plano.posicoes.map((_, i) => (i ? null : "atual")) };
  $("#imp-espelhar").checked = espelhar;
  $("#imp-ajuste").value = "inteira";
  naFolha();
  $("#imp-atalhos").hidden = plano.maximo < 2;
  $("#imp-medidas").textContent =
    `Papel ${formatarCm(papel.largura)} × ${formatarCm(papel.altura)} cm · arte ${formatarCm(medidas.largura)} × ${formatarCm(medidas.altura)} cm · ` +
    `${plano.maximo === 1 ? "cabe 1" : `cabem ${plano.maximo}`} por folha`;
  $("#impressao").showModal();
  renderFolha();
  return true;
}

export function ligarImpressao() {
  $("#imp-espelhar").addEventListener("change", renderFolha);
  $("#imp-ajuste").addEventListener("change", renderFolha);
  for (const id of ["#imp-zoom", "#imp-dx", "#imp-dy"]) $(id).addEventListener("input", renderFolha);
  $("#imp-normal").addEventListener("click", () => { naFolha(); $("#imp-ajuste").value = "inteira"; renderFolha(); });
  $("#imp-cobrir").addEventListener("click", () => {
    const { caixa } = planoFolha(sessao.papel, sessao.medidas);
    naFolha(Math.ceil(escalaParaCobrir(sessao.papel, caixa) * 200) / 2); // meio em meio por cento, para cima
    $("#imp-ajuste").value = "preencher"; // imagem com outra proporção também precisa cobrir
    renderFolha();
  });
  $("#imp-uma").addEventListener("click", () => { sessao.posicoes = sessao.posicoes.map((_, i) => (i ? null : "atual")); renderFolha(); });
  $("#imp-cheia").addEventListener("click", () => { sessao.posicoes = sessao.posicoes.map(() => "atual"); renderFolha(); });
  $("#imp-arquivo").addEventListener("change", (e) => {
    const arquivo = e.target.files[0];
    e.target.value = "";
    if (!arquivo || !sessao) return;
    const chave = `arquivo:${sessao.fontes.size}`;
    sessao.fontes.set(chave, { nome: arquivo.name, carregar: async () => arquivo });
    sessao.posicoes[Number(e.target.dataset.posicao)] = chave;
    renderFolha();
  });
  $("#imp-imprimir").addEventListener("click", async () => {
    $("#imp-status").textContent = "Preparando a folha…";
    try {
      await imprimirFolha(await folhaPronta(), sessao.papel);
      $("#imp-status").textContent = "";
    } catch {
      $("#imp-status").textContent = "Não consegui preparar a folha.";
    }
  });
  $("#imp-baixar").addEventListener("click", async () => {
    $("#imp-status").textContent = "Montando o arquivo…";
    try {
      const bytes = new Uint8Array(await (await folhaPronta()).arrayBuffer());
      baixar(new Blob([pngComDpi(bytes, DPI)], { type: "image/png" }), `${sessao.nome}-folha.png`);
      $("#imp-status").textContent = "";
    } catch {
      $("#imp-status").textContent = "Não consegui montar o arquivo.";
    }
  });
  window.addEventListener("afterprint", () => $("#folha-impressao").replaceChildren());
}
