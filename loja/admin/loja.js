// Dados da loja: o remetente das etiquetas.

import { aviso, el } from "./ui.js";
import { buscarCep } from "../cep.js";
import { UFS, lojaCompleta } from "../pedido.js";
import { cabeca, campo, cep, comBotao, escolha, mostrar, pedir } from "./base.js";

export async function telaLoja() {
  const { loja } = await pedir({ acao: "loja" });
  const c = (nome, rotulo, value, props) => campo(rotulo, { name: nome, value, maxlength: 120, ...props });
  const form = el("form", { class: "cartao estreito", onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const r = await pedir({ acao: "loja_salvar", loja: Object.fromEntries(new FormData(form)) });
    aviso(lojaCompleta(r.loja) ? "Dados salvos. As etiquetas já saem com este remetente." : "Salvo, mas ainda falta algum dado do endereço.", !lojaCompleta(r.loja));
  }); } },
  el("p", { class: "mini" }, "Saem como remetente nas etiquetas de envio. Não aparecem na loja."),
  el("div", { class: "grade-campos" },
    c("nome", "Nome da loja", loja.nome || "Caneca Fácil"), c("documento", "CNPJ ou CPF", loja.documento, { required: false, inputmode: "numeric", maxlength: 18 }),
    c("telefone", "Telefone, com DDD", loja.telefone, { required: false, type: "tel", maxlength: 20 }), c("email", "E-mail", loja.email, { required: false, type: "email" }),
    c("cep", "CEP", loja.cep ? cep(loja.cep) : "", { inputmode: "numeric", maxlength: 10, oninput: () => buscarCep(form) }), c("rua", "Rua", loja.rua),
    c("numero", "Número", loja.numero, { maxlength: 20 }), c("complemento", "Complemento", loja.complemento, { required: false }),
    c("bairro", "Bairro", loja.bairro), c("cidade", "Cidade", loja.cidade),
    escolha("Estado", [["", "Escolha"], ...UFS.map((u) => [u, u])], loja.uf, { name: "uf", required: true })),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar dados")));
  form.dataset.cep = loja.cep;
  mostrar("loja", "Dados da loja", cabeca("Dados da loja"), form);
}
