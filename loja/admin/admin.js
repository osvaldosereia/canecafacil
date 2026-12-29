// Admin da loja: entrada da equipe e troca de telas. Cada tela fica no seu arquivo.

import { ligarImpressao } from "./impressao.js";
import { aviso, el, ligarJanelas } from "./ui.js";
import { esconderMenu, lembrarDono, marcarMenu, montarMenu } from "./menu.js";
import { chamar } from "../lib/nuvem.js";
import { $, campo, guardarSessao, pedir, uso } from "./base.js";
import { telaInicio } from "./inicio.js";
import { telaPedido, telaPedidos, telaPedidosEm } from "./pedidos.js";
import { telaCliente, telaClientes } from "./clientes.js";
import { telaEtiquetas } from "./etiquetas.js";
import { telaProdutos } from "./produtos.js";
import { telaFiltros, telaPrecos } from "./vitrine.js";
import { telaArtesDeEmpresas } from "./artes-empresas.js";
import { telaRobo } from "./robo.js";
import { telaOfertas } from "./ofertas.js";
import { telaAvaliacoes } from "./avaliacoes.js";
import { telaOrcamentos } from "./orcamentos.js";
import { telaLembretes } from "./lembretes.js";
import { telaRelatorios } from "./relatorios.js";
import { telaDivulgar } from "./divulgar.js";
import { telaPropaganda } from "./propaganda.js";
import { telaLoja } from "./loja.js";
import { telaEquipe } from "./equipe.js";

// ---------- entrar ----------
function porta({ titulo, texto, campos, botao, enviar }) {
  esconderMenu();
  document.title = "Entrar | Caneca Fácil";
  const erro = el("p", { class: "erro", role: "alert", hidden: true });
  const acao = el("button", { class: "primario grande", type: "submit" }, botao);
  $("#tela").replaceChildren(el("form", { class: "cartao porta", onsubmit: async (e) => {
    e.preventDefault();
    erro.hidden = true;
    acao.disabled = true;
    try {
      const r = await enviar(Object.fromEntries(new FormData(e.target)));
      guardarSessao(r.sessao);
      uso.pessoa = r.pessoa;
      if (location.hash.startsWith("#convite=")) history.replaceState(null, "", location.pathname);
      await comecar();
    } catch (falha) { erro.textContent = falha.message; erro.hidden = false; acao.disabled = false; }
  } }, el("h1", {}, titulo), texto && el("p", { class: "mini" }, texto), campos, erro, acao));
  $("#tela input")?.focus();
}

function telaEntrar() {
  porta({
    titulo: "Entrar", texto: "Esqueceu a senha? Peça um link novo ao dono da loja.", botao: "Entrar",
    campos: [campo("E-mail", { name: "email", type: "email", autocomplete: "username" }), campo("Senha", { name: "senha", type: "password", autocomplete: "current-password" })],
    enviar: (d) => pedir({ acao: "entrar", ...d }),
  });
}

async function telaConvite(convite) {
  try {
    const quem = await pedir({ acao: "convite", convite });
    porta({
      titulo: `Olá, ${quem.nome}`, texto: "Crie a sua senha. Este link só funciona uma vez.", botao: "Criar senha e entrar",
      campos: [campo("E-mail", { type: "email", value: quem.email, readonly: true, autocomplete: "username" }),
        campo("Senha nova, com 8 caracteres ou mais", { name: "senha", type: "password", minlength: 8, maxlength: 200, autocomplete: "new-password" }),
        campo("Repita a senha", { name: "outra", type: "password", autocomplete: "new-password" })],
      enviar: ({ senha, outra }) => {
        if (senha !== outra) throw new Error("As duas senhas estão diferentes.");
        return pedir({ acao: "criar_senha", convite, senha });
      },
    });
    $("#tela [name=senha]").focus();
  } catch (erro) { telaEntrar(); aviso(erro.message, true); }
}

// ---------- telas ----------
const TELAS = {
  inicio: telaInicio, pedidos: (situacao) => (situacao ? telaPedidosEm(situacao) : telaPedidos()), pedido: telaPedido, clientes: telaClientes, cliente: telaCliente, etiquetas: telaEtiquetas,
  produtos: telaProdutos, precos: telaPrecos, filtros: telaFiltros, ofertas: telaOfertas, avaliacoes: telaAvaliacoes, orcamentos: telaOrcamentos, lembretes: telaLembretes, relatorios: telaRelatorios, divulgar: telaDivulgar, propaganda: telaPropaganda, robo: telaRobo, empresas: telaArtesDeEmpresas, loja: telaLoja, equipe: () => telaEquipe(),
};
const DO_MENU = { pedido: "pedidos", cliente: "clientes" };

let ultima = 0;
async function navegar() {
  const vez = ++ultima;
  const [pedida, valor] = location.hash.slice(1).split("=");
  const nome = Object.hasOwn(TELAS, pedida) ? pedida : "inicio";
  if ($("#janela").open) $("#janela").close();
  marcarMenu(DO_MENU[nome] ?? nome);
  $("#tela").setAttribute("aria-busy", "true");
  try { await TELAS[nome](valor); } catch (erro) {
    if (vez !== ultima || !uso.sessao) return;
    $("#tela").replaceChildren(el("div", { class: "cartao vazio" }, el("h2", {}, "Não consegui abrir esta tela"), el("p", { class: "mini" }, erro.message), el("div", { class: "botoes" }, el("button", { type: "button", onclick: navegar }, "Tentar de novo"))));
  } finally { $("#tela").removeAttribute("aria-busy"); }
  if (vez !== ultima) { if (uso.sessao) navegar(); return; } // a pessoa já foi para outra tela enquanto esta carregava
  scrollTo(0, 0);
}

function sair() {
  chamar({ acao: "sair", sessao: uso.sessao }, undefined, "caneca-admin").catch(() => {});
  guardarSessao("");
  uso.pessoa = null;
  history.replaceState(null, "", location.pathname);
  telaEntrar();
}

function comecar() {
  lembrarDono(uso.pessoa.dono);
  montarMenu({ sair });
  return navegar();
}

// ---------- início ----------
ligarImpressao();
ligarJanelas();
uso.aoSair = telaEntrar;
async function abrir() {
  const convite = /^#convite=([0-9a-f]{48})$/.exec(location.hash)?.[1];
  if (convite) return telaConvite(convite);
  if (!uso.sessao) return telaEntrar();
  if (uso.pessoa) return navegar();
  try {
    ({ pessoa: uso.pessoa } = await pedir({ acao: "eu" }));
    await comecar();
  } catch (erro) {
    if (uso.sessao) $("#tela").replaceChildren(el("p", {}, erro.message), el("div", { class: "botoes" }, el("button", { type: "button", onclick: abrir }, "Tentar de novo")));
  }
}
addEventListener("hashchange", abrir);
abrir();
