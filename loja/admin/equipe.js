// Quem tem acesso ao admin, e a própria senha.

import { aviso, el } from "./ui.js";
import { campo, comBotao, guardarSessao, mostrar, pedir, uso } from "./base.js";

export function telaSenha() {
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const acao = el("button", { class: "primario", type: "submit" }, "Trocar a senha");
  const novo = (rotulo, name) => campo(rotulo, { name, type: "password", minlength: 8, maxlength: 200, autocomplete: "new-password" });
  const enviar = async (e) => {
    e.preventDefault();
    const form = e.currentTarget, { atual, nova, outra } = Object.fromEntries(new FormData(form));
    erro.hidden = true;
    acao.disabled = true;
    try {
      if (nova !== outra) throw new Error("As duas senhas novas estão diferentes.");
      const r = await pedir({ acao: "trocar_senha", atual, nova });
      guardarSessao(r.sessao);
      form.reset();
      aviso("Senha trocada.");
    } catch (falha) { erro.textContent = falha.message; erro.hidden = false; } finally { acao.disabled = false; }
  };
  mostrar("senha", "Minha senha", el("div", { class: "cabeca" }, el("h1", {}, "Minha senha")),
    el("form", { class: "cartao porta", onsubmit: enviar },
      el("p", { class: "mini" }, `${uso.pessoa.email}. Os outros aparelhos saem e este continua. Se esquecer a senha, peça um link novo ao dono da loja.`),
      el("input", { type: "email", value: uso.pessoa.email, autocomplete: "username", hidden: true, readonly: true }),
      campo("Senha atual", { name: "atual", type: "password", autocomplete: "current-password" }),
      novo("Senha nova, com 8 caracteres ou mais", "nova"), novo("Repita a senha nova", "outra"), erro, acao));
}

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

