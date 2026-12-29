// Etiquetas para colar no pacote: a de envio (do Melhor Envio, já paga, ou só o endereço) e a da nota fiscal.

import { aviso, el } from "./ui.js";
import { autorizada, barrasDaChave } from "../nota.js";
import { NA_OFICINA, lojaCompleta } from "../pedido.js";
import { lerPedidos } from "./pedidos.js";
import { abrirJanela, botao, cabeca, cep, cpf, data, dia, endereco, escolha, link, mostrar, pedir, plural, telefone, vazio } from "./base.js";

const FORMATOS = { rolo: "Etiqueta 10 × 15 cm, com a nota", a4: "Folha A4, só endereço" };
const CHAVE = "caneca-etiqueta";
const formatoAtual = () => (FORMATOS[localStorage.getItem(CHAVE)] ? localStorage.getItem(CHAVE) : "rolo");

/** Só o necessário para entregar: o telefone do cliente fica no pedido e vai para a transportadora, não para fora da caixa. */
function etiqueta(p, loja) {
  const quem = (titulo, nome, e, fone) => [el("small", {}, titulo), el("strong", {}, nome),
    el("span", {}, `${e.rua}, ${e.numero}${e.complemento ? `, ${e.complemento}` : ""}`), el("span", {}, `${e.bairro ? `${e.bairro}, ` : ""}${e.cidade}/${e.uf}`), el("b", {}, `CEP ${cep(e.cep)}`), fone && el("span", {}, telefone(fone))];
  return el("div", { class: "etiqueta" }, el("div", { class: "para" }, quem("Destinatário", p.cliente.nome, p.endereco)),
    el("div", { class: "pedido-n" }, `Pedido ${p.numero}`, el("span", {}, "FRÁGIL: caneca de cerâmica")),
    el("div", { class: "de" }, quem("Remetente", loja.nome, loja, loja.telefone)));
}

const cnpj = (v) => v.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

/** DANFE Simplificado, no tamanho da etiqueta: substitui a folha da nota dentro da caixa.
 * O valor da nota não é mais exigido aqui (NT 2020.004, versão 1.10) e fica de fora. */
export function etiquetaDaNota(p) {
  const n = p.nota, linha = (nome, valor) => el("span", {}, el("small", {}, nome), valor);
  return el("div", { class: "etiqueta danfe" }, el("h2", {}, "DANFE SIMPLIFICADO", el("br"), "ETIQUETA"),
    el("div", { class: "barras" }, el("img", { src: `data:image/svg+xml,${encodeURIComponent(barrasDaChave(n.chave))}`, alt: "" }), el("small", {}, "Chave de acesso"), el("b", {}, n.chave.replace(/(\d{4})(?=\d)/g, "$1 "))),
    el("div", {}, linha("Protocolo de autorização", `${n.protocolo}, ${new Date(n.autorizada_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`)),
    el("div", {}, el("small", {}, "Emitente"), el("strong", {}, n.emitente.nome), el("span", {}, `CNPJ ${cnpj(n.emitente.cnpj)}`), el("span", {}, `IE ${n.emitente.ie}, ${n.emitente.uf}`)),
    el("div", { class: "lado" }, linha("Nota", n.numero), linha("Série", n.serie), linha("Emissão", dia(n.emitida_em)), linha("Tipo", n.saida ? "1, saída" : "0, entrada")),
    el("div", {}, el("small", {}, "Destinatário"), el("strong", {}, n.destinatario.nome), el("span", {}, `CPF ${cpf(n.destinatario.cpf)}, ${n.destinatario.uf}`)),
    el("div", { class: "pedido-n" }, `Pedido ${p.numero}`));
}

/** As folhas de 10 × 15 de um pedido. A imagem do Melhor Envio só entra se tiver a proporção da etiqueta; senão, sai pelo PDF deles. */
async function folhas(p, loja, abrirPdf) {
  const nota = autorizada(p.nota) && p.nota.protocolo ? [etiquetaDaNota(p)] : [];
  if (p.envio?.estado !== "pronta") return [etiqueta(p, loja), ...nota];
  const { imagens, pdf } = await pedir({ acao: "envio_imprimir", id: p.id });
  const fotos = await Promise.all(imagens.map(async (src) => { const i = el("img", { src, alt: "" }); await i.decode().catch(() => {}); return i; }));
  const servem = fotos.length > 0 && fotos.every((i) => Math.abs(i.naturalWidth / i.naturalHeight - 2 / 3) < .025);
  if (!servem) abrirPdf.push([p, pdf]);
  return [...(servem ? fotos.map((i) => el("div", { class: "etiqueta de-fora" }, i)) : []), ...nota];
}

export async function imprimirEtiquetas(pedidos) {
  if (!pedidos.length) throw new Error("Marque pelo menos um pedido.");
  const { loja } = await pedir({ acao: "loja" });
  if (!lojaCompleta(loja)) throw new Error("Falta o endereço de quem envia. Preencha em Dados da loja, no menu.");
  const formato = formatoAtual();
  const pagina = el("style", {}, formato === "rolo" ? "@page { size: 100mm 150mm; margin: 0; }" : "@page { size: A4; margin: 0; }");
  const peloPdf = [];
  const partes = [];
  if (formato === "rolo") for (const p of pedidos) partes.push(...await folhas(p, loja, peloPdf));
  else partes.push(...pedidos.map((p) => etiqueta(p, loja)));
  document.querySelector("#folha-impressao").replaceChildren(pagina, el("div", { class: `etiquetas ${formato}` }, partes));
  await Promise.all([...document.querySelectorAll("#folha-impressao img")].map((i) => i.decode().catch(() => {})));
  if (partes.length) window.print();
  if (peloPdf.length) abrirJanela("Etiqueta de envio", el("p", {}, "Estas etiquetas abrem no PDF do Melhor Envio. Imprima em tamanho real, no papel de 10 × 15 cm."),
    el("div", { class: "botoes" }, peloPdf.map(([p, pdf]) => (pdf ? link(`Abrir etiqueta do pedido ${p.numero}`, pdf, { classe: "primario", desenho: "imprimir", fora: true }) : link(`Pedido ${p.numero}: abrir no Melhor Envio`, "https://melhorenvio.com.br/painel", { fora: true })))));
}

export async function telaEtiquetas() {
  const [pedidos, { loja }] = await Promise.all([lerPedidos(), pedir({ acao: "loja" })]);
  const lista = pedidos.filter((p) => NA_OFICINA.includes(p.situacao));
  const marcados = new Set(lista.filter((p) => ["produzido", "embalado"].includes(p.situacao)).map((p) => p.id));
  const imprimir = botao("", () => imprimirEtiquetas(lista.filter((p) => marcados.has(p.id))), { classe: "primario", desenho: "imprimir" });
  const contar = () => { imprimir.lastChild.textContent = marcados.size ? `Imprimir ${plural(marcados.size, "etiqueta", "etiquetas")}` : "Imprimir"; imprimir.disabled = !marcados.size; };
  imprimir.append("");
  contar();
  mostrar("etiquetas", "Etiquetas", cabeca("Etiquetas"),
    !lojaCompleta(loja) && el("div", { class: "aviso alerta" }, el("p", {}, "Para imprimir, falta o endereço de quem envia."), link("Preencher dados da loja", "#loja")),
    lista.length ? el("div", { class: "cartao" },
      el("p", { class: "mini" }, "Pedidos pagos que ainda não foram enviados. Os prontos já vêm marcados."),
      el("div", { class: "lista" }, lista.map((p) => el("label", { class: "linha-pedido" },
        el("input", { type: "checkbox", checked: marcados.has(p.id), onchange: (e) => { if (e.target.checked) marcados.add(p.id); else marcados.delete(p.id); contar(); } }),
        el("span", { class: "quem" }, el("strong", {}, `${p.numero}: ${p.cliente.nome}`), el("span", { class: "mini" }, `${data(p.criado_em)}. ${endereco(p.endereco).replaceAll("\n", ", ")}`)),
        el("span", { class: `st ${p.situacao}` }, ["pago", "producao"].includes(p.situacao) ? "Falta produzir" : p.envio?.estado === "pronta" ? "Com etiqueta" : autorizada(p.nota) ? "Com nota" : "Pronto")))),
      el("div", { class: "filtros-lista pe-etiquetas" }, escolha("Papel", Object.entries(FORMATOS), formatoAtual(), { onchange: (e) => localStorage.setItem(CHAVE, e.target.value) }), imprimir))
      : vazio("Nenhuma etiqueta para imprimir", "Quando um pedido for marcado como pago, ele aparece aqui.", link("Ver pedidos", "#pedidos")),
    el("p", { class: "mini nota" }, "No papel de 10 × 15 cm sai a etiqueta de envio comprada no pedido e, em seguida, a da nota fiscal. Pedido sem etiqueta comprada sai só com o endereço."));
}
