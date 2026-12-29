// Lado 2 da caneca de empresas: uma frase igual em todas ou um nome em cada caneca. Faz parte da tela de marca.js.

import { el } from "./base.js";
import { CORES_DO_NOME, LETRAS_DO_NOME, MEDIDAS, carregarLetra, comNomes, escreverNome } from "./arte-empresa.js";
import { MAX_CANECAS, contarNomes, lerLista, nomesCortados } from "./nomes.js";

const EXEMPLO = { nome: "Ana Paula", cargo: "" }; // aparece na caneca até a pessoa escrever a lista

/** Frases prontas para o tipo de arte escolhido; na área e no tema são as da profissão. */
export function frasesPara(d, area) {
  if (d.lado2 === "arte" && d.arte === "livre" && d.frasesDoTema.length) return d.frasesDoTema; // as que a IA pensou junto com o desenho
  if (d.lado2 === "arte" && d.arte === "cidade") {
    const cidade = d.nomeDaCidade.replace(/, [A-Z]{2}$/, "");
    return cidade ? [`Feito com carinho em ${cidade}`, `Orgulho de ser de ${cidade}`, cidade] : ["Feito com carinho na nossa cidade"];
  }
  return d.lado2 === "arte" && d.arte === "enfeite" ? ["Obrigado por fazer parte", "Café, trabalho e gratidão", "Feliz aniversário", "Boas festas"] : area.frases;
}

/** `aoContar()`: mudou quantas canecas são. Devolve { caixa, campos, conferir(lugar), pessoa(), lista(), mostrar(), miniaturas(base, lugar) }. */
export function escolhaDoTexto({ d, area, opcoes, mudar, desenhar, virar, vale, aoContar }) {
  const campos = {};
  let lista = lerLista(d.lista), atual = 0;

  // ---------- frase igual ----------
  const prontas = el("div", { class: "frases" });
  const marcar = () => { for (const b of prontas.children) b.setAttribute("aria-pressed", b.textContent === d.frase); };
  campos.frase = el("input", { name: "frase", maxlength: 70, value: d.frase, autocomplete: "off", onfocus: () => virar(2), oninput: () => { mudar({ frase: campos.frase.value }); marcar(); } });
  const frase = el("div", { class: "campo" }, prontas, el("label", {}, "Frase", el("small", {}, "Escolha uma acima ou escreva a sua."), campos.frase));

  // ---------- um nome em cada ----------
  const quem = el("p", { "aria-live": "polite" }), contagem = el("p", { class: "tent", role: "status" });
  const andar = (n) => { atual = (atual + n + lista.length) % lista.length; virar(2); mostrarQuem(); desenhar(); };
  const passar = el("div", { class: "passar-nomes" }, el("button", { type: "button", "aria-label": "Nome anterior", onclick: () => andar(-1) }, "‹"), quem, el("button", { type: "button", "aria-label": "Próximo nome", onclick: () => andar(1) }, "›"));
  const grade = el("div", { class: "grade-nomes" });
  const todas = el("details", { ontoggle: () => { if (todas.open) desenhar(); else grade.replaceChildren(); } }, el("summary", {}, "Ver todas as canecas"), grade);
  function mostrarQuem() {
    passar.hidden = todas.hidden = lista.length < 2;
    if (lista.length) quem.replaceChildren(el("b", {}, lista[atual].nome), ` ${atual + 1} de ${lista.length}`);
  }
  function lerNomes() {
    lista = lerLista(campos.lista.value);
    atual = Math.max(0, Math.min(atual, lista.length - 1));
    const total = contarNomes(lista), cortados = nomesCortados(campos.lista.value);
    contagem.textContent = !total ? "Na caneca aparece um nome de exemplo." : total > MAX_CANECAS ? `São ${total} nomes. Cabem até ${MAX_CANECAS} em cada item do carrinho: coloque o resto em outro.`
      : `${total === 1 ? "1 caneca" : `${total} canecas`}, uma para cada nome.${cortados ? " Tem nome comprido demais: ele foi encurtado. Confira." : ""}`;
    mostrarQuem();
    aoContar();
  }
  campos.lista = el("textarea", { name: "lista", rows: 6, maxlength: 8000, autocomplete: "off", spellcheck: "false", placeholder: "Ana Paula\nCarlos Souza, Vendas\nDra. Marina", onfocus: () => virar(2), oninput: () => { lerNomes(); mudar({ lista: campos.lista.value }); } }, d.lista);
  campos.fraseDoNome = el("input", { name: "fraseDoNome", maxlength: 70, value: d.fraseDoNome, autocomplete: "off", placeholder: "Ex.: Obrigado por fazer parte", onfocus: () => virar(2), oninput: () => mudar({ fraseDoNome: campos.fraseDoNome.value }) });
  const nomes = el("div", { class: "campo" },
    el("label", {}, "Os nomes, um em cada linha", el("small", {}, "Pode colar do Excel ou do WhatsApp. Se quiser, escreva o cargo depois de uma vírgula."), campos.lista), contagem, passar,
    el("label", {}, "Frase embaixo de todos os nomes (opcional)", campos.fraseDoNome));

  const letraDoNome = el("div", { class: "campo" }, opcoes("Letra do nome", "letraDoNome", Object.fromEntries(Object.entries(LETRAS_DO_NOME).map(([k, l]) => [k, l.nome])), d.letraDoNome, async (letra) => { virar(2); mudar({ letraDoNome: letra }); await carregarLetra(letra); if (vale()) desenhar(); }),
    opcoes("Cor do nome", "corDoNome", CORES_DO_NOME, d.corDoNome, (corDoNome) => { virar(2); mudar({ corDoNome }); }));
  const escrita = opcoes("O que vai escrito?", "escrita", { nomes: "Um nome em cada caneca", frase: "A mesma frase em todas" }, d.escrita, (e) => { virar(2); mudar({ escrita: e }); mostrar(); aoContar(); });
  const caixa = el("div", { class: "campo" }, escrita, frase, nomes, letraDoNome, todas);

  function mostrar() {
    for (const r of escrita.querySelectorAll("input")) r.checked = r.value === d.escrita;
    caixa.hidden = d.lado2 !== "arte" && d.lado2 !== "tema";
    frase.hidden = comNomes(d);
    nomes.hidden = !comNomes(d);
    letraDoNome.hidden = d.lado2 === "tema" && !comNomes(d);
    letraDoNome.lastChild.hidden = d.lado2 === "tema"; // no desenho simples a cor é a da marca
    campos.frase.value = d.frase;
    prontas.replaceChildren(...frasesPara(d, area()).map((f) => el("button", { type: "button", onclick: () => { virar(2); campos.frase.value = f; mudar({ frase: f }); marcar(); } }, f)));
    marcar();
    lerNomes();
    if (!comNomes(d)) todas.hidden = true;
  }
  /** Uma caneca pequena para cada nome, só com o lado 2. `base`: a arte sem nome. */
  function miniaturas(base, lugar) {
    if (!todas.open || todas.hidden) return;
    grade.replaceChildren(...lista.map((p) => {
      const c = Object.assign(document.createElement("canvas"), { width: base.width / 2, height: base.height }), ctx = c.getContext("2d"), k = base.width / MEDIDAS.largura;
      ctx.drawImage(base, -c.width, 0);
      ctx.setTransform(k, 0, 0, k, -c.width, 0);
      escreverNome(ctx, lugar, p);
      return el("figure", {}, c, el("figcaption", {}, p.nome, p.qtd > 1 && ` × ${p.qtd}`));
    }));
  }
  /** Quem tem cargo ou frase que não coube inteiro. */
  function conferir(lugar) {
    const ctx = document.createElement("canvas").getContext("2d");
    const longos = lista.filter((p) => { const avisos = new Set(); escreverNome(ctx, lugar, p, avisos); return avisos.size; });
    return longos.length ? [`Não coube tudo na caneca de ${longos.slice(0, 3).map((p) => p.nome).join(", ")}${longos.length > 3 ? ` e mais ${longos.length - 3}` : ""}. Encurte o cargo ou a frase.`] : [];
  }
  return { caixa, campos, conferir, pessoa: () => (comNomes(d) ? lista[atual] ?? (d.exemplo?.pessoa ? { nome: d.exemplo.pessoa, cargo: "" } : EXEMPLO) : null), lista: () => lista, mostrar, miniaturas, mostrandoTodas: () => todas.open && !todas.hidden };
}
