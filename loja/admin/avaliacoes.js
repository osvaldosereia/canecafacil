// Avaliações dos clientes: chegam pela página do pedido entregue e só vão para a loja depois que a equipe publica.

import { aviso, el, perguntar } from "./ui.js";
import { contarNoMenu } from "./menu.js";
import { cabeca, botao, dia, mostrar, pedir, uso, vazio } from "./base.js";

export async function telaAvaliacoes() { render((await pedir({ acao: "avaliacoes" })).avaliacoes); }

function render(lista) {
  const espera = lista.filter((a) => !a.publica && !a.teste).length;
  contarNoMenu("avaliacoes", espera);
  const agir = async (corpo, texto) => { render((await pedir(corpo)).avaliacoes); aviso(texto); };
  mostrar("avaliacoes", "Avaliações", cabeca("Avaliações"),
    lista.length ? lista.map((a) => el("article", { class: "cartao avaliacao" }, a.foto && el("a", { href: a.foto, target: "_blank", rel: "noopener" }, el("img", { src: a.foto, alt: `Foto de ${a.nome}` })),
      el("div", {}, el("div", { class: "cabeca" }, el("strong", {}, `${"★".repeat(a.nota)}${"☆".repeat(5 - a.nota)} ${a.titulo}`), el("span", { class: `st ${a.publica ? "entregue" : "novo"}` }, a.teste ? "Pedido de teste" : a.publica ? "Na loja" : "Esperando você")),
        a.texto && el("p", {}, a.texto), el("p", { class: "mini" }, `${a.nome}, ${dia(a.criado_em)}`),
        a.teste && el("p", { class: "mini" }, "Avaliação de pedido de teste não aparece na loja."),
        el("div", { class: "botoes" }, !a.teste && (a.publica ? botao("Tirar da loja", () => agir({ acao: "avaliacao_publicar", id: a.id, publica: false }, "Avaliação fora da loja."))
          : [botao("Publicar", () => agir({ acao: "avaliacao_publicar", id: a.id, publica: true }, "Avaliação publicada."), { classe: "primario" }), a.foto && botao("Publicar sem a foto", () => agir({ acao: "avaliacao_publicar", id: a.id, publica: true, foto: false }, "Avaliação publicada sem a foto."))]),
        a.pedido && el("a", { class: "botao", href: `#pedido=${a.pedido}` }, "Ver pedido"),
        uso.pessoa.dono && botao("Excluir", async () => { if (await perguntar({ titulo: "Excluir esta avaliação?", texto: "Ela e a foto são apagadas de vez.", ok: "Excluir", perigo: true })) await agir({ acao: "avaliacao_excluir", id: a.id }, "Avaliação excluída."); }, { classe: "texto-perigo", desenho: "lixo" })))))
      : vazio("Nenhuma avaliação ainda", "Quando um pedido é marcado como entregue, o cliente pode dar a nota e mandar uma foto na página do pedido."));
}
