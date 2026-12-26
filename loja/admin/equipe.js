// Quem tem acesso ao admin.

import { aviso, el } from "./ui.js";
import { campo, comBotao, mostrar, pedir, uso } from "./base.js";

export async function telaEquipe(convite) {
  const { equipe } = await pedir({ acao: "equipe" });
  renderEquipe(equipe, convite);
}

function renderEquipe(equipe, convite) {
  const convidar = async (d) => {
    const r = await pedir({ acao: "convidar", ...d });
    await telaEquipe({ nome: d.nome, link: `${location.origin}${location.pathname}#convite=${r.convite}` });
  };
  const linha = (p) => {
    let certeza = false;
    return el("div", { class: "gente" }, el("div", {}, el("strong", {}, p.nome), el("p", { class: "mini" }, `${p.email}${p.dono ? ", dono" : ""}${p.ativo ? "" : ", ainda não criou a senha"}`)),
      el("button", { type: "button", onclick: (e) => comBotao(e.currentTarget, () => convidar(p)) }, "Link para nova senha"),
      p.id !== uso.pessoa.id && el("button", { type: "button", onclick: (e) => {
        if (!certeza) { certeza = true; e.currentTarget.textContent = "Remover mesmo?"; return; }
        comBotao(e.currentTarget, async () => renderEquipe((await pedir({ acao: "remover", id: p.id })).equipe));
      } }, "Remover"));
  };
  mostrar("equipe", "Equipe", el("div", { class: "cabeca" }, el("h1", {}, "Equipe")),
    convite && el("div", { class: "cartao link-convite" }, el("h2", {}, `Link de ${convite.nome}`),
      el("p", { class: "mini" }, "Mande só para essa pessoa: quem abrir cria a senha dela. Vale 7 dias e funciona uma vez."),
      el("input", { value: convite.link, readonly: true, "aria-label": "Link do convite", onfocus: (e) => e.target.select() }),
      el("button", { type: "button", class: "primario", onclick: () => navigator.clipboard.writeText(convite.link).then(() => aviso("Link copiado."), () => aviso("Toque no link e copie.", true)) }, "Copiar link")),
    el("div", { class: "cartao" }, equipe.map(linha)),
    el("form", { class: "cartao", onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, () => convidar(Object.fromEntries(new FormData(e.target)))); } },
      el("h2", {}, "Convidar alguém"), el("div", { class: "grade-campos" }, campo("Nome", { name: "nome", maxlength: 60 }), campo("E-mail", { name: "email", type: "email", maxlength: 120 })),
      el("div", { class: "botoes" }, el("button", { class: "primario", type: "submit" }, "Criar link de acesso"))));
}

