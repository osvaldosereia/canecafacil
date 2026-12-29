// Dados da loja: o remetente das etiquetas.

import { aviso, el } from "./ui.js";
import { buscarCep } from "../cep.js";
import { PAGINAS, textoDaPagina } from "../paginas.js";
import { UFS, lojaCompleta } from "../pedido.js";
import { cartaoFiscal } from "./fiscal.js";
import { cabeca, campo, cep, comBotao, escolha, link, mostrar, pedir, uso } from "./base.js";

export async function telaLoja() {
  const [{ loja }, { vendas }] = await Promise.all([pedir({ acao: "loja" }), pedir({ acao: "vendas" })]);
  const publica = el("input", { type: "checkbox", checked: loja.publica });
  const c = (nome, rotulo, value, props) => campo(rotulo, { name: nome, value, maxlength: 120, ...props });
  const form = el("form", { class: "cartao estreito", onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const r = await pedir({ acao: "loja_salvar", loja: { ...Object.fromEntries(new FormData(form)), publica: publica.checked } });
    aviso(lojaCompleta(r.loja) ? "Dados salvos. As etiquetas já saem com este remetente." : "Salvo, mas ainda falta algum dado do endereço.", !lojaCompleta(r.loja));
  }); } },
  el("p", { class: "mini" }, "Saem como remetente nas etiquetas de envio."),
  el("div", { class: "grade-campos" },
    c("nome", "Nome da loja", loja.nome || "Caneca Fácil"), c("documento", "CNPJ ou CPF", loja.documento, { required: false, inputmode: "numeric", maxlength: 18 }),
    c("telefone", "Telefone, com DDD", loja.telefone, { required: false, type: "tel", maxlength: 20 }), c("email", "E-mail", loja.email, { required: false, type: "email" }),
    c("cep", "CEP", loja.cep ? cep(loja.cep) : "", { inputmode: "numeric", maxlength: 10, oninput: () => buscarCep(form) }), c("rua", "Rua", loja.rua),
    c("numero", "Número", loja.numero, { maxlength: 20 }), c("complemento", "Complemento", loja.complemento, { required: false }),
    c("bairro", "Bairro", loja.bairro), c("cidade", "Cidade", loja.cidade),
    escolha("Estado", [["", "Escolha"], ...UFS.map((u) => [u, u])], loja.uf, { name: "uf", required: true })),
  el("label", { class: "marcar" }, publica, "Mostrar estes dados no rodapé da loja"),
  el("p", { class: "mini" }, "Nome, CNPJ ou CPF, endereço, telefone e e-mail ficam à vista de todos. A lei pede isso de quem vende pela internet, então ligue antes de abrir a loja."),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar dados")));
  const paginas = el("form", { class: "cartao estreito", onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const prazo = paginas.prazo.value.trim();
    // texto igual ao nosso não é gravado: assim ele acompanha o prazo e as melhorias
    const textos = Object.fromEntries(Object.keys(PAGINAS).map((n) => [n, paginas[n].value.trim() === textoDaPagina(n, { prazo: vendas.prazo }).trim() && !vendas.paginas[n] ? "" : paginas[n].value.trim()]));
    await pedir({ acao: "vendas_salvar", vendas: { prazo, paginas: textos } });
    await telaLoja();
    aviso("Páginas salvas. Já valem na loja.");
  }); } }, el("h2", {}, "Páginas da loja"), el("p", { class: "mini" }, "Aparecem no rodapé. Os textos são um ponto de partida: leia, ajuste ao que você faz e peça a revisão de um advogado antes de abrir a loja. Linha que começa com ## vira título. Apague tudo para voltar ao nosso texto."),
  campo("Prazo de produção", { name: "prazo", value: vendas.prazo, required: false, maxlength: 80, placeholder: "Ex.: até 5 dias úteis" }),
  Object.entries(PAGINAS).map(([n, titulo]) => el("label", { class: "campo" }, titulo, el("textarea", { name: n, rows: 10, maxlength: 8000 }, textoDaPagina(n, vendas)))),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar páginas"), link("Ver na loja", "../#trocas", { desenho: "abrir", fora: true })));
  form.dataset.cep = loja.cep;
  mostrar("loja", "Dados da loja", cabeca("Dados da loja"), form, uso.pessoa.dono && cartaoFiscal(), paginas);
}
