// Catálogo para o Google e a Meta, e medição de visitas.

import { aviso, el } from "./ui.js";
import { botao, cabeca, campo, comBotao, link, mostrar, pedir } from "./base.js";

const CATALOGO = "https://www.canecafacil.com.br/catalogo.xml";

export async function telaDivulgar() {
  const { vendas: { medicao } } = await pedir({ acao: "vendas" });
  const form = el("form", { class: "cartao", onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const quer = { google: form.google.value.trim(), meta: form.meta.value.trim() };
    const r = (await pedir({ acao: "vendas_salvar", vendas: { medicao: quer } })).vendas.medicao;
    if (quer.google && !r.google) { form.google.focus(); throw new Error("O código do Google Analytics começa com G-, como G-AB12CD34EF."); }
    if (quer.meta && !r.meta) { form.meta.focus(); throw new Error("O código do Pixel tem só números, de 8 a 20."); }
    aviso("Medição salva.");
  }); } }, el("h2", {}, "Medição de visitas e anúncios"),
  el("p", { class: "mini" }, "As visitas do Início já são contadas sem isto. Preencha só se for usar o Google Analytics ou anunciar no Instagram e no Facebook. O cliente precisa aceitar antes, e a loja pergunta sozinha."),
  el("div", { class: "grade-campos" }, campo("Código do Google Analytics", { name: "google", value: medicao.google, required: false, maxlength: 20, placeholder: "G-AB12CD34EF" }), campo("Código do Pixel da Meta", { name: "meta", value: medicao.meta, required: false, maxlength: 20, inputmode: "numeric", placeholder: "1234567890123456" })),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar medição")));
  mostrar("divulgar", "Google e Instagram", cabeca("Google e Instagram"),
    el("section", { class: "cartao" }, el("h2", {}, "Catálogo das canecas"),
      el("p", { class: "mini" }, "Este endereço traz todas as canecas do site, com foto e preço, e se atualiza a cada 3 horas. Use em Google Merchant Center e em Catálogo, no Gerenciador de Comércio da Meta, na opção de feed por endereço (URL)."),
      el("p", { class: "endereco-catalogo" }, CATALOGO),
      el("div", { class: "botoes" }, botao("Copiar endereço", () => navigator.clipboard.writeText(CATALOGO).then(() => aviso("Endereço copiado."), () => aviso("Não consegui copiar.", true))), link("Abrir catálogo", CATALOGO, { desenho: "abrir", fora: true })),
      el("p", { class: "mini" }, "Conecte só quando a loja abrir de verdade: as duas empresas conferem se dá para comprar.")),
    el("section", { class: "cartao" }, el("h2", {}, "Link de cada caneca"), el("p", { class: "mini" }, "Cada caneca tem página própria, que mostra a foto ao ser enviada no WhatsApp. Na loja, abra a caneca e toque em Compartilhar esta caneca. As canecas novas ganham página em até 3 horas.")),
    form);
}
