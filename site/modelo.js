// Personalização de uma arte: assinalar o que o cliente pode trocar e testar como ele vai ver.

import { TIPOS, RESPOSTAS, MAX_CAMPOS, aceitaFoto, novoCampo, normalizarCampos, faltaNoCampo, QUEM, pedeQuem, erroNasRespostas, montarPersonalizacao } from "./lib/modelo.js";
import { areaNaImagem } from "./lib/marca.js";
import { blobParaBase64, base64ParaBlob, marcarAreas, prepararInspiracao } from "./lib/imagem.js";
import { pixelsDaArte } from "./lib/medidas.js";
import { chamar, urlArquivo } from "./lib/nuvem.js";
import { el, icone, aviso, ocupado, perguntar } from "./ui.js";

const $ = (s) => document.querySelector(s);
let app; // funções da tela principal
let aberto = null; // { item, medidas, lado, campos, marcando: id | null, original }

const retrato = () => JSON.stringify([aberto.campos, $("#modelo-ativo").checked]);
const porcento = (v) => `${v * 100}%`;

export function abrirModelo({ item, medidas, lado }) {
  aberto = { item, medidas, lado, campos: normalizarCampos(item.personalizar), marcando: null };
  $("#modelo-titulo").textContent = item.titulo;
  $("#modelo-img").src = urlArquivo(item.arquivos.arte);
  $("#modelo-ativo").checked = Boolean(item.modelo);
  aberto.original = retrato();
  render();
  $("#modelo").showModal();
  $("#modelo").scrollTop = 0;
}

function renderMarcas() {
  $("#modelo-arte").classList.toggle("marcando", Boolean(aberto.marcando));
  $("#modelo-marcas").replaceChildren(...aberto.campos.map((c, i) => c.area && el("span", {
    class: c.id === aberto.marcando ? "marca-area ativa" : "marca-area",
    style: `left:${porcento(c.area.x)};top:${porcento(c.area.y)};width:${porcento(c.area.w)};height:${porcento(c.area.h)}`,
  }, el("b", {}, String(i + 1)))).filter(Boolean));
  const campo = aberto.campos.find((c) => c.id === aberto.marcando);
  $("#modelo-dica").textContent = campo
    ? `Arraste na arte em volta de: ${campo.rotulo}.`
    : aberto.campos.length ? "" : "Escolha abaixo o que o cliente poderá trocar nesta arte.";
}

function cartao(campo, i) {
  const falta = el("p", { class: "mini falta" });
  const conferir = () => { falta.textContent = faltaNoCampo(campo); falta.hidden = !falta.textContent; };
  const entrada = (rotulo, chave, maximo, dica) => el("label", { class: "campo" }, rotulo,
    el("input", { value: campo[chave], maxlength: maximo, placeholder: dica || "", oninput: (e) => { campo[chave] = e.target.value; conferir(); } }));
  const marcando = aberto.marcando === campo.id;
  conferir();
  return el("li", { class: "campo-modelo" },
    el("div", { class: "campo-cabeca" },
      el("b", {}, `${i + 1}. ${TIPOS[campo.tipo].titulo}`),
      el("button", { type: "button", class: "remover", "aria-label": `Remover ${campo.rotulo}`, onclick: () => {
        aberto.campos = aberto.campos.filter((c) => c !== campo);
        if (marcando) aberto.marcando = null;
        render();
      } }, icone("lixo"))),
    el("div", { class: "botoes" },
      el("button", { type: "button", "aria-pressed": String(marcando), class: marcando ? "escuro" : "", onclick: () => {
        aberto.marcando = marcando ? null : campo.id;
        render();
        if (aberto.marcando) $("#modelo-arte").scrollIntoView({ behavior: "smooth", block: "center" });
      } }, icone("marcar"), marcando ? "Cancelar" : campo.area ? "Marcar de novo" : "Marcar na arte")),
    falta,
    entrada("O que está na arte hoje", "atual", 200, TIPOS[campo.tipo].letras ? "Ex.: Maria" : "Ex.: cachorro preto de boina, repetido 3 vezes"),
    campo.resposta && el("label", { class: "campo" }, "Como o cliente responde",
      el("select", { onchange: (e) => { campo.resposta = e.target.value; render(); } },
        ...Object.entries(RESPOSTAS).map(([valor, nome]) => el("option", { value: valor, selected: valor === campo.resposta }, nome))),
      el("span", { class: "mini" }, aceitaFoto(campo)
        ? "Aparece o botão \"Escolher foto\". A IA transforma a foto em desenho, no estilo desta arte."
        : "O cliente não envia foto neste campo.")),
    entrada("Nome do campo para o cliente", "rotulo", 60),
    entrada("Instrução para o cliente", "instrucao", 200),
    el("label", { class: "marcar" }, el("input", { type: "checkbox", checked: campo.obrigatorio, onchange: (e) => { campo.obrigatorio = e.target.checked; } }), " O cliente precisa preencher"));
}

function render() {
  renderMarcas();
  $("#modelo-campos").replaceChildren(...aberto.campos.map(cartao));
  for (const b of $("#modelo-tipos").children) b.disabled = aberto.campos.length >= MAX_CAMPOS;
  $("#modelo-testar").disabled = !aberto.campos.length;
}

async function salvar() {
  const { item } = aberto;
  const mudancas = { modelo: $("#modelo-ativo").checked, personalizar: normalizarCampos(aberto.campos) };
  await ocupado("Salvando…", async () => {
    await chamar({ acao: "editar", id: item.id, titulo: item.titulo, categoria: item.categoria, tags: item.tags || [], ...mudancas });
    app.salvou(item.id, mudancas);
    aberto.original = retrato();
    $("#modelo").close();
    aviso("Personalização salva.");
  });
}

async function fechar() {
  if (retrato() !== aberto.original && !await perguntar({ titulo: "Sair sem salvar?", texto: "O que você mudou na personalização será perdido.", ok: "Sair", perigo: true })) return;
  $("#modelo").close();
}

function ligarMarcacao() {
  const arte = $("#modelo-arte");
  let inicio = null;
  const ponto = (e) => { const r = arte.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const area = (e) => areaNaImagem(inicio, ponto(e), { x: 0, y: 0, w: arte.clientWidth, h: arte.clientHeight });
  const campo = () => aberto.campos.find((c) => c.id === aberto.marcando);
  let antes;
  arte.addEventListener("pointerdown", (e) => {
    if (!campo()) return;
    e.preventDefault();
    antes = campo().area;
    inicio = ponto(e);
    arte.setPointerCapture(e.pointerId);
  });
  arte.addEventListener("pointermove", (e) => {
    if (!inicio) return;
    campo().area = area(e) || antes;
    renderMarcas();
  });
  const soltar = (e) => {
    if (!inicio) return;
    const nova = e.type === "pointerup" ? area(e) : null;
    inicio = null;
    campo().area = nova || antes;
    if (nova) aberto.marcando = null; // um toque sem arrastar continua marcando
    render();
  };
  arte.addEventListener("pointerup", soltar);
  arte.addEventListener("pointercancel", soltar);
}

// ---------- testar como cliente ----------
let teste = null; // { campos, respostas, urls }

const dicaDoTexto = (c) => (!aceitaFoto(c) ? "" : c.resposta === "foto" ? "Quer contar algum detalhe? (opcional)" : "Ou descreva aqui");

/** Formulário que o cliente vê: só os campos assinalados. */
function formularioDoCliente(campos, respostas) {
  return campos.map((c) => {
    const tipo = TIPOS[c.tipo];
    const r = (respostas[c.id] = { texto: "", foto: null });
    const id = `resposta-${c.id}`;
    const entrada = el(c.tipo === "nome" || c.tipo === "data" ? "input" : "textarea", {
      id, maxlength: tipo.maximo, rows: 2, "aria-describedby": `${id}-dica`, placeholder: dicaDoTexto(c), oninput: (e) => { r.texto = e.target.value; },
    });
    const nomeFoto = el("span", { class: "mini" });
    return el("div", { class: "campo-cliente" },
      el("label", { for: id }, c.rotulo + (c.obrigatorio ? "" : " (opcional)")),
      el("p", { id: `${id}-dica`, class: "mini" }, c.instrucao),
      pedeQuem(c) ? el("select", { "aria-label": `${c.rotulo}: quem vai no desenho?`, onchange: (e) => { r.quem = e.target.value; } },
        el("option", { value: "" }, "Quem vai no desenho?"), Object.entries(QUEM).map(([valor, nome]) => el("option", { value: valor }, nome))) : null,
      aceitaFoto(c) ? el("div", { class: "botoes" },
        el("label", { class: "botao-arquivo" }, icone("imagem"), "Escolher foto",
          el("input", { type: "file", accept: "image/*", class: "escondido", onchange: async (e) => {
            const [arquivo] = e.target.files;
            if (!arquivo) return;
            try { r.foto = await prepararInspiracao(arquivo); nomeFoto.textContent = arquivo.name; }
            catch { aviso("Não consegui abrir essa foto.", true); }
          } })), nomeFoto) : null,
      entrada);
  });
}

function abrirTeste() {
  const campos = normalizarCampos(aberto.campos);
  const falta = campos.find(faltaNoCampo);
  if (falta) { aviso(`Em "${falta.rotulo}", marque na arte ou escreva o que está nela hoje.`, true); return; }
  teste = { campos, respostas: {} };
  $("#teste-campos").replaceChildren(...formularioDoCliente(campos, teste.respostas));
  $("#teste-img").src = urlArquivo(aberto.item.arquivos.arte);
  $("#teste-situacao").textContent = "Arte padrão";
  $("#teste-abrir").hidden = true;
  $("#teste").showModal();
  $("#teste").scrollTop = 0;
}

async function gerarTeste(evento) {
  evento.preventDefault();
  const { campos, respostas } = teste;
  const erro = erroNasRespostas(campos, respostas);
  if (erro) { aviso(erro, true); return; }
  const { item, medidas, lado } = aberto;
  await ocupado("Personalizando a arte. Leva de 30 a 60 s.", async () => {
    const { prompt, marcas, fotos, original } = montarPersonalizacao(campos, respostas);
    const arte = await app.blobArquivo(item.arquivos.arte);
    const blobs = [await marcarAreas(arte, marcas), ...fotos, ...(original ? [await marcarAreas(arte, [])] : [])];
    const imagens = await Promise.all(blobs.map(async (b) => ({ base64: await blobParaBase64(b), tipo: b.type })));
    const resumo = campos.filter((c) => respostas[c.id].texto.trim() || respostas[c.id].foto).map((c) => `${c.rotulo}: ${respostas[c.id].texto.trim() || "foto"}`).join("; ");
    const r = await chamar({
      acao: "arte", prompt, imagens, tamanho: pixelsDaArte(medidas.largura, medidas.altura).tamanho,
      info: { lado, ajuste: `Modelo ${item.titulo}. ${resumo}` },
    });
    const blob = base64ParaBlob(r.imagem, r.tipo);
    if (r.gerada) app.guardarNoCatalogo(r.gerada, blob);
    teste.blob = blob;
    teste.gerada = r.gerada?.id;
    if (teste.url) URL.revokeObjectURL(teste.url);
    teste.url = URL.createObjectURL(blob);
    $("#teste-img").src = teste.url;
    $("#teste-situacao").textContent = "Arte personalizada. Ela também ficou em Artes criadas.";
    $("#teste-abrir").hidden = false;
    $("#teste-img").scrollIntoView({ block: "center" });
  });
}

export function ligarModelo(funcoes) {
  app = funcoes;
  $("#modelo-tipos").replaceChildren(...Object.entries(TIPOS).map(([tipo, { titulo }]) => el("button", { type: "button", onclick: () => {
    const campo = novoCampo(tipo, aberto.campos);
    aberto.campos.push(campo);
    aberto.marcando = campo.id; // já pede a marcação
    render();
    $("#modelo-arte").scrollIntoView({ behavior: "smooth", block: "center" });
  } }, `+ ${titulo}`)));
  ligarMarcacao();
  $("#modelo-salvar").addEventListener("click", salvar);
  $("#modelo-testar").addEventListener("click", abrirTeste);
  $("#modelo-fechar").addEventListener("click", fechar);
  $("#modelo").addEventListener("cancel", (e) => { e.preventDefault(); fechar(); });
  $("#teste-form").addEventListener("submit", gerarTeste);
  $("#teste-abrir").addEventListener("click", async () => {
    const { blob, gerada } = teste;
    $("#teste").close();
    $("#modelo").close();
    await app.usar({ lado: aberto.lado, id: gerada }, blob);
  });
}
