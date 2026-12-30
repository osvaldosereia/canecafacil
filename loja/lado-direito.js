// O lado direito da caneca de empresas: a pessoa marca uma opção, e os campos dela abrem logo abaixo. Faz parte da tela de marca.js.
// O texto vai junto no pedido e a IA o desenha na arte: aqui não se escolhe letra.

import { el, recado } from "./base.js";
import { LADO_2, arteDe } from "./arte-empresa.js";
import { CLIMAS, ENFEITES, ESTILOS_DA_FOTO, FRASES, MAX_IDEIA } from "./artes-prontas.js";
import { criadorDeArte } from "./escolher-arte.js";
import { prepararInspiracao } from "./lib/imagem.js";

/** `daTela`: { d, mudar, virar, vale }. Devolve { caixa, campos, arte(), mostrar() }. */
export function ladoDireito({ d, ...daTela }) {
  const { mudar } = daTela, virar = () => daTela.virar(2), campos = {}, criadores = {}, paineis = {}, aoTrocar = {};
  const mudarLado = (qual, mudancas) => { mudar({ [qual]: { ...d[qual], ...mudancas } }); criadores[qual].conferir(); };

  /** Um campo escrito que mora em d[qual][chave]. */
  function escrito(qual, chave, rotulo, props = {}, dica = "") {
    const longo = props.rows, entrada = el(longo ? "textarea" : "input", { name: `${qual}_${chave}`, autocomplete: "off", onfocus: virar, oninput: () => mudarLado(qual, { [chave]: entrada.value }), ...props });
    entrada.value = d[qual][chave];
    campos[`${qual}_${chave}`] = entrada;
    return el("label", {}, rotulo, dica && el("small", {}, dica), entrada);
  }
  /** Botões de uma escolha só, em d[qual][chave]. `lista`: { valor: nome }. `figura(valor)`: uma imagem em cima do nome. */
  function escolha(qual, chave, titulo, lista, { classe = "", figura, aoMudar = () => {} } = {}) {
    const caixa = el("div", { class: `escolha ${classe}`, role: "radiogroup", "aria-label": titulo }, Object.entries(lista).map(([valor, nome]) => el("label", {},
      el("input", { type: "radio", name: `${qual}_${chave}`, value: valor, checked: d[qual][chave] === valor, onchange: () => { mudarLado(qual, { [chave]: valor }); virar(); aoMudar(valor); } }), figura?.(valor), el("span", {}, nome))));
    campos[`${qual}_${chave}`] = caixa.querySelector("input");
    return el("div", { class: "campo" }, el("span", { "aria-hidden": "true" }, titulo), caixa);
  }
  /** Os campos de texto passam a mostrar o que está em d: ao voltar a uma arte, volta o texto dela. */
  const reescrever = (qual, chave) => { aoTrocar[qual] = () => { campos[`${qual}_${chave}`].value = d[qual][chave]; }; };
  /** A foto ou a imagem do cliente: fica só no aparelho até ele pedir a arte. */
  function envio(qual, rotulo) {
    const previa = el("img", { alt: "", hidden: true }), nome = el("span", {}, "JPG ou PNG");
    const aceite = el("input", { type: "checkbox" }), entrada = el("input", { type: "file", accept: "image/*", "aria-label": rotulo, onchange: async () => {
      const [arquivo] = entrada.files;
      entrada.value = "";
      if (!arquivo) return;
      try { e.imagem = await prepararInspiracao(arquivo, 1280); } catch { recado("Não consegui abrir essa imagem. Tente outra, em JPG ou PNG."); return; }
      if (previa.src) URL.revokeObjectURL(previa.src);
      previa.src = URL.createObjectURL(e.imagem);
      previa.hidden = false;
      nome.textContent = "Pronta";
      if (d[qual].arteId) criadores[qual].esquecer();
    } });
    const e = { imagem: null, entrada, aceite, caixa: el("div", { class: "foto" }, previa, el("label", { class: "bt" }, rotulo, entrada), nome),
      linha: el("label", { class: "check" }, aceite, "Posso usar esta imagem e aceito que ela seja enviada à inteligência artificial que cria a arte.") };
    return e;
  }
  const semImagem = (e, falta) => (!e.imagem ? { campo: e.entrada, erro: falta } : !e.aceite.checked ? { campo: e.aceite, erro: "Marque que podemos usar a imagem." } : null);
  const criador = (qual, preparar) => {
    criadores[qual] = criadorDeArte({ d, qual, ...daTela, virar, preparar, trocou: () => aoTrocar[qual]?.() });
    campos[`criar_${qual}`] = criadores[qual].criar;
    return criadores[qual].caixa;
  };

  const montar = {
    soNome: () => {
      reescrever("soNome", "nome");
      return [escrito("soNome", "nome", "Nome do cliente ou colaborador", { maxlength: 30, placeholder: "Ex.: Ana Paula" }),
        escolha("soNome", "enfeite", "Decoração", ENFEITES, { classe: "com-figura", figura: (v) => el("img", { src: `img/enfeites/${v}.webp`, alt: "", width: 200, height: 151, loading: "lazy", decoding: "async" }) }),
        criador("soNome", () => { const { nome, enfeite } = d.soNome; return !nome.trim() ? { campo: campos.soNome_nome, erro: "Escreva o nome." } : !enfeite ? { campo: campos.soNome_enfeite, erro: "Escolha a decoração." } : { corpo: { nome, enfeite } }; })];
    },
    pessoa: () => {
      const foto = envio("pessoa", "Escolher a foto"), trabalho = escrito("pessoa", "trabalho", "Que tipo de trabalho?", { maxlength: 80, placeholder: "Ex.: dentista atendendo no consultório" });
      const abrir = (clima) => { trabalho.hidden = clima !== "trabalhando"; };
      abrir(d.pessoa.clima);
      reescrever("pessoa", "nome");
      return [foto.caixa, escrito("pessoa", "nome", "Nome da pessoa", { maxlength: 30, placeholder: "Ex.: Ana Paula" }), escolha("pessoa", "estilo", "Como a pessoa aparece", ESTILOS_DA_FOTO), escolha("pessoa", "clima", "O clima da arte", CLIMAS, { aoMudar: abrir }), trabalho,
        escrito("pessoa", "pedido", "Mais algum detalhe? (opcional)", { rows: 2, maxlength: MAX_IDEIA, placeholder: "Ex.: de uniforme azul, com a frase “10 anos com a gente”" }), foto.linha,
        criador("pessoa", () => { const p = d.pessoa; return semImagem(foto, "Escolha a foto da pessoa.") ?? (!p.nome.trim() ? { campo: campos.pessoa_nome, erro: "Escreva o nome da pessoa." }
          : !p.clima ? { campo: campos.pessoa_clima, erro: "Escolha o clima da arte." } : p.clima === "trabalhando" && p.trabalho.trim().length < 3 ? { campo: campos.pessoa_trabalho, erro: "Conte que tipo de trabalho a pessoa faz." }
          : { corpo: { nome: p.nome, estilo: p.estilo, clima: p.clima, trabalho: p.clima === "trabalhando" ? p.trabalho : "", pedido: p.pedido }, imagem: () => foto.imagem }); })];
    },
    frase: () => {
      const frases = el("div", { class: "frases" }), sugestoes = el("div", { class: "campo", hidden: true }, el("p", { class: "tit-artes" }, "Outras frases para usar"), frases);
      const tema = escrito("frase", "tema", "Qual é o tema?", { maxlength: 160, placeholder: "Ex.: coragem para recomeçar" }), abrir = () => { tema.hidden = d.frase.assunto !== "outro"; };
      abrir();
      aoTrocar.frase = () => {
        campos.frase_frase.value = d.frase.frase;
        const arte = arteDe(d.frase), outras = (arte?.frases ?? []).filter((f) => f.texto !== arte.escrito);
        sugestoes.hidden = !outras.length;
        frases.replaceChildren(...outras.map((f) => el("button", { type: "button", onclick: () => { campos.frase_frase.value = f.texto; mudarLado("frase", { frase: f.texto }); criadores.frase.criar.focus(); } }, f.texto, f.autor && el("small", {}, ` ${f.autor}`))));
      };
      return [escrito("frase", "frase", "A sua frase, se já tiver uma", { maxlength: 90, placeholder: "Ex.: Juntos a gente vai mais longe" }, "Escreva igual ao que você quer na caneca."),
        escolha("frase", "assunto", "Ou escolha o tipo, e a IA escreve", FRASES, { aoMudar: () => { abrir(); if (d.frase.frase) { campos.frase_frase.value = ""; mudarLado("frase", { frase: "" }); } } }), tema,
        criador("frase", () => { const { frase, assunto, feitas } = d.frase; return frase.trim().length >= 3 ? { corpo: { frase } } : !assunto ? { campo: campos.frase_frase, erro: "Escreva a frase ou escolha um tipo." }
          : assunto === "outro" && d.frase.tema.trim().length < 3 ? { campo: campos.frase_tema, erro: "Escreva o tema." } : { corpo: { assunto, tema: assunto === "outro" ? d.frase.tema : "", evitar: feitas.map((f) => f.escrito) } }; }), sugestoes];
    },
    cidade: () => {
      const uf = (campos.cidade_uf = el("select", { name: "uf", onchange: () => { criadores.cidade.esquecer({ uf: uf.value, cidade: "" }); listar(); } }, el("option", { value: "" }, "Escolha")));
      const cidade = (campos.cidade_cidade = el("select", { name: "cidade", onchange: () => { virar(); criadores.cidade.esquecer({ cidade: cidade.value }); } }));
      let lista;
      const opcao = (atual) => ([valor, nome]) => el("option", { value: valor, selected: valor === atual }, nome);
      const listar = () => { cidade.replaceChildren(el("option", { value: "" }, d.cidade.uf ? "Escolha" : "Primeiro o estado"), ...(lista?.cidadesDe(d.cidade.uf) ?? []).map((c) => opcao(d.cidade.cidade)([c, c]))); cidade.disabled = !d.cidade.uf; };
      const buscar = () => import("./cidades.js").then((m) => { lista = m; uf.append(...m.ESTADOS.map(opcao(d.cidade.uf))); listar(); }).catch(() => recado("Não consegui abrir a lista de cidades. Confira a internet e marque a opção de novo."));
      aoAbrir.cidade = () => { if (!lista) buscar(); };
      listar();
      return [el("div", { class: "g2" }, el("label", {}, "Estado", uf), el("label", {}, "Cidade", cidade)),
        escrito("cidade", "pedido", "O que você gostaria de destacar? (opcional)", { rows: 3, maxlength: MAX_IDEIA, placeholder: "Ex.: o rio, a festa de São Benedito e a viola de cocho" }),
        criador("cidade", () => (!d.cidade.uf ? { campo: uf, erro: "Escolha o estado." } : !d.cidade.cidade ? { campo: cidade, erro: "Escolha a cidade." } : { corpo: { cidade: `${d.cidade.cidade}, ${d.cidade.uf}`, pedido: d.cidade.pedido } }))];
    },
    imagem: () => {
      const foto = envio("imagem", "Escolher a imagem");
      reescrever("imagem", "escrever");
      return [foto.caixa, escrito("imagem", "pedido", "Fale sobre a imagem ou como você quer a arte", { rows: 3, maxlength: MAX_IDEIA, placeholder: "Ex.: é a fachada da nossa loja. Quero em aquarela, com flores em volta" }),
        escrito("imagem", "escrever", "O que escrever na arte? (opcional)", { maxlength: 60, placeholder: "Ex.: Juntos desde 2010" }), foto.linha,
        criador("imagem", () => semImagem(foto, "Escolha a imagem.") ?? { corpo: { pedido: d.imagem.pedido, escrever: d.imagem.escrever }, imagem: () => foto.imagem })];
    },
  };
  const aoAbrir = {};
  const caixa = el("div", { class: "opcoes-lado", role: "radiogroup", "aria-label": "O que vai no lado direito" }, Object.entries(LADO_2).map(([qual, [nome, ajuda]]) => {
    const marca = el("input", { type: "radio", name: "lado2", value: qual, checked: d.lado2 === qual, onchange: () => { mudar({ lado2: qual }); mostrar(); virar(); } });
    campos.lado2 ??= marca;
    paineis[qual] = montar[qual] && el("div", { class: "campos", hidden: true }, montar[qual]());
    return el("div", { class: "opcao-lado" }, el("label", {}, marca, el("span", {}, el("b", {}, nome), el("small", {}, ajuda))), paineis[qual]);
  }));
  function mostrar() {
    for (const [qual, painel] of Object.entries(paineis)) if (painel) painel.hidden = qual !== d.lado2;
    aoAbrir[d.lado2]?.();
    aoTrocar[d.lado2]?.();
    criadores[d.lado2]?.mostrar();
  }
  return { caixa, campos, arte: () => criadores[d.lado2]?.arte() ?? null, mostrar };
}
