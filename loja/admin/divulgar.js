// Conexão com o Instagram, catálogo para o Google e a Meta, e medição de visitas.

import { aviso, el } from "./ui.js";
import { botao, botaoComCerteza, cabeca, campo, comBotao, data, dia, link, mostrar, pedir } from "./base.js";

const CATALOGO = "https://www.canecafacil.com.br/catalogo.xml";

const copiar = (texto) => navigator.clipboard.writeText(texto).then(() => aviso("Copiado."), () => aviso("Não consegui copiar.", true));
const paraCopiar = (nome, valor) => el("div", { class: "para-copiar" }, el("div", {}, el("strong", {}, nome), el("p", { class: "endereco-catalogo" }, valor)), botao("Copiar", () => copiar(valor)));
const PODE = { publicar: "Publicar posts, stories e reels", comentarios: "Ler e responder comentários", mensagens: "Ler e responder mensagens" };

/** O aplicativo da Meta: um só para as duas lojas. A chave secreta entra e não aparece mais. */
function cartaoDoAplicativo(app, redesenhar) {
  const form = el("form", { onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    redesenhar(await pedir({ acao: "meta_app", aplicativo: form.aplicativo.value, segredo: form.segredo.value, segredoMeta: form.segredoMeta.value }));
    aviso("Aplicativo salvo.");
  }); } },
  el("div", { class: "grade-campos" },
    campo("ID do aplicativo do Instagram", { name: "aplicativo", value: app.aplicativo, inputmode: "numeric", maxlength: 20, autocomplete: "off" }),
    campo("Chave secreta do aplicativo do Instagram", { name: "segredo", type: "password", required: !app.temSegredo, maxlength: 40, autocomplete: "new-password", placeholder: app.temSegredo ? "Guardada. Preencha só para trocar" : "" }),
    campo("Chave secreta do aplicativo Meta (só para os avisos)", { name: "segredoMeta", type: "password", required: false, maxlength: 40, autocomplete: "new-password", placeholder: app.temSegredoMeta ? "Guardada. Preencha só para trocar" : "Pode deixar para depois" })),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar aplicativo")));
  return el("details", { class: "dobra-meta", open: !app.pronto }, el("summary", {}, "Aplicativo da Meta, usado pelas duas lojas"),
    el("ol", { class: "mini" },
      el("li", {}, "Abra ", el("a", { href: "https://developers.facebook.com/apps", target: "_blank", rel: "noopener" }, "developers.facebook.com/apps"), " e crie um aplicativo do tipo Empresa (Business)."),
      el("li", {}, "Nele, adicione o produto Instagram e abra a configuração da API com login do Instagram."),
      el("li", {}, "Em gerar tokens de acesso, adicione as duas contas do Instagram: a da Caneca Fácil e a do Bendito3D. Elas precisam ser públicas e profissionais."),
      el("li", {}, "Em login da empresa, cole o endereço abaixo em URL de redirecionamento, em desautorizar e em exclusão de dados."),
      el("li", {}, "Copie de lá o ID e a chave secreta do aplicativo do Instagram, cole aqui e salve.")),
    paraCopiar("Endereço para colar na Meta", app.endereco), form,
    el("p", { class: "mini" }, "Para receber avisos de comentários e mensagens, em Webhooks use o mesmo endereço e o código abaixo. A Meta só manda avisos de verdade com o aplicativo publicado e a empresa verificada."),
    paraCopiar("Código de verificação", app.verificacao), paraCopiar("Política de privacidade", "https://www.canecafacil.com.br/privacidade/"),
    app.avisoEm && el("p", { class: "mini" }, `Último aviso recebido da Meta: ${data(app.avisoEm)}.`));
}

function cartaoDoInstagram({ app, conta, erro, teste }, redesenhar) {
  const ligar = botao(conta ? "Conectar de novo" : "Conectar Instagram", async () => { location.href = (await pedir({ acao: "meta_ligar" })).url; }, { classe: conta ? "" : "primario" });
  ligar.disabled = !app.pronto;
  return [el("h2", {}, "Instagram da loja"),
    erro && el("p", { class: "texto-perigo" }, erro),
    conta ? [
      el("p", {}, el("strong", {}, `@${conta.usuario}`), ` conectada em ${dia(conta.ligadaEm)}.`),
      el("ul", { class: "mini" }, Object.entries(PODE).map(([nome, rotulo]) => el("li", {}, `${rotulo}: ${!conta.pode[nome] ? "sem permissão, conecte de novo e aceite tudo" : teste ? teste[nome] || "testado, funcionando" : "autorizado"}`)),
        el("li", {}, `Avisos na hora: ${conta.aviso ? `último em ${data(conta.aviso.em)}` : "nenhum recebido ainda"}`)),
      el("p", { class: "mini" }, `O acesso se renova sozinho. Hoje ele vale até ${dia(conta.venceEm)}. Nada é publicado nem respondido por enquanto.`),
    ] : el("p", { class: "mini" }, app.pronto ? "O Instagram vai pedir usuário e senha. Entre com a conta da Caneca Fácil e aceite todas as permissões." : "Primeiro cadastre o aplicativo da Meta, logo abaixo. É uma vez só para as duas lojas."),
    el("div", { class: "botoes" }, conta && botao("Testar conexão", async () => redesenhar(await pedir({ acao: "meta_conferir" })), { classe: "primario" }), ligar,
      conta && botaoComCerteza("Desconectar", "Toque de novo para desconectar", async () => redesenhar(await pedir({ acao: "meta_desligar" })))),
    cartaoDoAplicativo(app, redesenhar)];
}

export async function telaDivulgar() {
  const [{ vendas: { medicao } }, meta] = await Promise.all([pedir({ acao: "vendas" }), pedir({ acao: "meta" })]);
  const instagram = el("section", { class: "cartao", id: "instagram" });
  const desenharInstagram = (estado) => instagram.replaceChildren(...cartaoDoInstagram(estado, desenharInstagram).flat().filter(Boolean));
  desenharInstagram(meta);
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
  mostrar("divulgar", "Google e Instagram", cabeca("Google e Instagram"), instagram,
    el("section", { class: "cartao" }, el("h2", {}, "Catálogo das canecas"),
      el("p", { class: "mini" }, "Este endereço traz todas as canecas do site, com foto e preço, e se atualiza a cada 3 horas. Use em Google Merchant Center e em Catálogo, no Gerenciador de Comércio da Meta, na opção de feed por endereço (URL)."),
      el("p", { class: "endereco-catalogo" }, CATALOGO),
      el("div", { class: "botoes" }, botao("Copiar endereço", () => navigator.clipboard.writeText(CATALOGO).then(() => aviso("Endereço copiado."), () => aviso("Não consegui copiar.", true))), link("Abrir catálogo", CATALOGO, { desenho: "abrir", fora: true }))),
    el("section", { class: "cartao" }, el("h2", {}, "Link de cada caneca"), el("p", { class: "mini" }, "Cada caneca tem página própria, que mostra a foto ao ser enviada no WhatsApp. Na loja, abra a caneca e toque em Compartilhar esta caneca. As canecas novas ganham página em até 3 horas.")),
    form);
}
