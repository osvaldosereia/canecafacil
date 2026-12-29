// Faixa de propaganda no rodapé dos e-mails que os clientes recebem: ligar, desligar, editar e ver como fica.

import { aviso, el } from "./ui.js";
import { urlArquivo } from "../lib/nuvem.js";
import { PADRAO, SEM_FOTO, erroDaPropaganda, montarPropaganda, normalizarPropaganda } from "../propaganda.js";
import { botao, cabeca, campo, comBotao, escolha, link, mostrar, pedir } from "./base.js";

const FOTOS = urlArquivo("").slice(0, -1);

/** A foto escolhida, cortada em quadrado e pequena: vai dentro de cada e-mail. */
async function quadrada(arquivo) {
  const foto = await createImageBitmap(arquivo).catch(() => { throw new Error("Não consegui abrir esta foto. Use JPG, PNG ou WebP."); });
  const lado = Math.min(foto.width, foto.height);
  const tela = Object.assign(document.createElement("canvas"), { width: 300, height: 300 });
  const c = tela.getContext("2d");
  c.fillStyle = "#fff";
  c.fillRect(0, 0, 300, 300);
  c.drawImage(foto, (foto.width - lado) / 2, (foto.height - lado) / 2, lado, lado, 0, 0, 300, 300);
  return tela.toDataURL("image/jpeg", 0.85);
}

export async function telaPropaganda() { desenhar((await pedir({ acao: "propaganda" })).propaganda); }

function desenhar(salva) {
  let fotoNova = "";
  const ligada = el("input", { type: "checkbox", checked: salva.ligada });
  const logo = el("input", { type: "checkbox", checked: salva.logo });
  const texto = el("textarea", { name: "texto", rows: 3, maxlength: 300 });
  texto.value = salva.texto;
  const arquivo = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true, onchange: () => comBotao(arquivo, async () => {
    if (arquivo.files[0]) { fotoNova = await quadrada(arquivo.files[0]); atualizar(); }
  }) });
  const opcoes = [["", "Peças do Bendito3D"], ...(salva.foto && salva.foto !== SEM_FOTO ? [[salva.foto, "A minha foto"]] : []), ["nova", salva.foto && salva.foto !== SEM_FOTO ? "Trocar a minha foto" : "Enviar uma foto"], [SEM_FOTO, "Sem foto"]];
  const foto = escolha("Foto", opcoes, salva.foto, { name: "foto", onchange: (e) => { if (e.target.value === "nova") arquivo.click(); } });
  const ler = () => normalizarPropaganda({ ligada: ligada.checked, logo: logo.checked, foto: form.foto.value === "nova" ? salva.foto : form.foto.value,
    ...Object.fromEntries(["titulo", "texto", "regra", "cupom", "botao", "link"].map((n) => [n, form[n].value])) });
  const previa = el("div", { class: "previa-email", inert: true });
  const atualizar = () => {
    const p = ler(), erro = erroDaPropaganda(p);
    const { html } = montarPropaganda(p, FOTOS);
    if (!html) previa.replaceChildren(el("p", { class: "mini" }, p.ligada ? erro : "Desligada: os e-mails saem sem propaganda."));
    else previa.innerHTML = html; // a montagem troca os sinais de código do que foi digitado
    const quadro = form.foto.value === "nova" && fotoNova && html && previa.querySelector('td[width="116"] img');
    if (quadro) quadro.src = fotoNova;
  };
  const form = el("form", { class: "cartao estreito", oninput: () => atualizar(), onsubmit: (e) => { e.preventDefault(); comBotao(e.submitter, async () => {
    const p = ler(), erro = p.ligada && erroDaPropaganda(p);
    if (erro) throw new Error(erro);
    if (form.foto.value === "nova" && !fotoNova) { arquivo.click(); throw new Error("Escolha a foto."); }
    const r = await pedir({ acao: "propaganda_salvar", propaganda: p, ...(form.foto.value === "nova" && { foto: fotoNova }) });
    desenhar(r.propaganda);
    aviso(r.propaganda.ligada ? "Salvo. Já vale para os próximos e-mails." : "Propaganda desligada.");
  }); } },
  el("label", { class: "marcar" }, ligada, "Mostrar a propaganda nos e-mails"),
  campo("Título", { name: "titulo", value: salva.titulo, maxlength: 80, required: false }),
  el("label", { class: "campo" }, "Texto", texto),
  el("div", { class: "grade-campos" },
    campo("Endereço do site", { name: "link", value: salva.link, maxlength: 300, inputmode: "url", required: false }), campo("Texto do botão", { name: "botao", value: salva.botao, maxlength: 40, required: false }),
    campo("Cupom", { name: "cupom", value: salva.cupom, maxlength: 30, required: false, placeholder: "Sem cupom", autocapitalize: "characters" }), campo("Regra do cupom", { name: "regra", value: salva.regra, maxlength: 120, required: false }), foto),
  arquivo, el("label", { class: "marcar" }, logo, "Mostrar o logo do Bendito3D"),
  el("p", { class: "mini" }, "O cupom entra sozinho no link do botão. Ele precisa existir na outra loja: crie ou mude lá, em Cupons."),
  el("div", { class: "botoes" }, el("button", { type: "submit", class: "primario" }, "Salvar propaganda"),
    botao("Voltar ao texto padrão", () => { desenhar({ ...PADRAO, foto: "", ligada: ligada.checked }); aviso("Confira e toque em Salvar propaganda."); }), link("Cupons do Bendito3D", "https://bendito3d.com.br/admin/", { desenho: "abrir", fora: true })));
  mostrar("propaganda", "Propaganda nos e-mails", cabeca("Propaganda nos e-mails"),
    el("p", { class: "mini nota topo-nota" }, "Aparece no fim de cada e-mail do pedido e da nota fiscal. Pedido cancelado sai sem propaganda."),
    form, el("section", { class: "cartao estreito" }, el("h2", {}, "Como fica no e-mail"), previa));
  atualizar();
}
