// O lado direito da caneca de empresas: a pessoa marca uma opção, e os campos dela abrem logo abaixo. Faz parte da tela de marca.js.

import { el, recado } from "./base.js";
import { LADO_2 } from "./arte-empresa.js";
import { MAX_IDEIA } from "./artes-prontas.js";
import { criadorDeArte } from "./escolher-arte.js";
import { barraDeLetra } from "./letra.js";
import { prepararInspiracao } from "./lib/imagem.js";

/** `daTela`: { d, mudar, virar, vale, mudarLetra(campo, estilo), corDaLogo() }. Devolve { caixa, campos, arte(), mostrar(), atualizar(lugares) }. */
export function ladoDireito({ d, mudarLetra, corDaLogo, ...daTela }) {
  const { mudar } = daTela, virar = () => daTela.virar(2), campos = {}, criadores = {}, paineis = {}, aoTrocar = {};
  const mudarLado = (qual, mudancas) => mudar({ [qual]: { ...d[qual], ...mudancas } });

  /** Um campo escrito que mora em d[qual][chave]. */
  function escrito(qual, chave, rotulo, props = {}, dica = "") {
    const longo = props.rows, entrada = el(longo ? "textarea" : "input", { name: `${qual}_${chave}`, autocomplete: "off", onfocus: virar, oninput: () => mudarLado(qual, { [chave]: entrada.value }), ...props });
    entrada.value = d[qual][chave];
    campos[`${qual}_${chave}`] = entrada;
    return el("label", {}, rotulo, dica && el("small", {}, dica), entrada);
  }
  /** A letra do texto grande ou do miúdo. A mesma escolha vale para todas as opções. */
  const barras = [];
  const letra = (campo, nome) => { const barra = barraDeLetra({ d, campo, nome, corDaLogo, mudar: (estilo) => mudarLetra(campo, estilo) }); barras.push([campo, barra]); return barra.caixa; };
  const comLetra = (caixa, campo, nome) => el("div", { class: "linha-texto" }, caixa, letra(campo, nome));
  /** O texto que acompanha a arte. Se o cliente pediu algo escrito, a IA preenche; dá para mudar sem gerar outra arte. */
  function textoDaArte(qual, rotulo, campo, exemplo) {
    const caixa = escrito(qual, "texto", rotulo, { maxlength: 90, placeholder: exemplo });
    aoTrocar[qual] = () => { campos[`${qual}_texto`].value = d[qual].texto; };
    return comLetra(caixa, campo, rotulo);
  }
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
      linha: el("label", { class: "check" }, aceite, "Posso usar esta imagem e aceito que ela seja enviada à inteligência artificial que desenha a arte.") };
    return e;
  }
  const semImagem = (e, falta) => (!e.imagem ? { campo: e.entrada, erro: falta } : !e.aceite.checked ? { campo: e.aceite, erro: "Marque que podemos usar a imagem." } : null);
  const criador = (qual, preparar) => {
    criadores[qual] = criadorDeArte({ d, qual, ...daTela, virar, preparar, trocou: () => aoTrocar[qual]?.() });
    campos[`criar_${qual}`] = criadores[qual].criar;
    return criadores[qual].caixa;
  };

  const montar = {
    pessoa: () => {
      const foto = envio("pessoa", "Escolher a foto");
      return [foto.caixa, comLetra(escrito("pessoa", "nome", "Nome da pessoa", { maxlength: 30, placeholder: "Ex.: Ana Paula" }), "grande", "Nome da pessoa"),
        escrito("pessoa", "pedido", "Como você quer a arte?", { rows: 3, maxlength: MAX_IDEIA, placeholder: "Ex.: de uniforme azul, sorrindo no balcão, em estilo de quadrinhos" }), foto.linha,
        criador("pessoa", () => semImagem(foto, "Escolha a foto da pessoa.") ?? (!d.pessoa.nome.trim() ? { campo: campos.pessoa_nome, erro: "Escreva o nome da pessoa." }
          : d.pessoa.pedido.trim().length < 3 ? { campo: campos.pessoa_pedido, erro: "Conte como você quer a arte." } : { corpo: { pedido: d.pessoa.pedido }, imagem: () => foto.imagem })),
        textoDaArte("pessoa", "Frase embaixo do nome (opcional)", "miudo", "Ex.: 10 anos com a gente")];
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
      return [el("div", { class: "g2" }, el("label", {}, "Estado", uf), el("label", {}, "Cidade", cidade)), el("div", { class: "campo" }, el("span", {}, "Letra do nome da cidade"), letra("grande", "Nome da cidade")),
        escrito("cidade", "pedido", "O que você gostaria de destacar? (opcional)", { rows: 3, maxlength: MAX_IDEIA, placeholder: "Ex.: o rio, a festa de São Benedito e a viola de cocho" }),
        criador("cidade", () => (!d.cidade.uf ? { campo: uf, erro: "Escolha o estado." } : !d.cidade.cidade ? { campo: cidade, erro: "Escolha a cidade." } : { corpo: { cidade: `${d.cidade.cidade}, ${d.cidade.uf}`, pedido: d.cidade.pedido } })),
        textoDaArte("cidade", "Frase embaixo do nome (opcional)", "miudo", "Ex.: Terra de gente boa")];
    },
    frase: () => {
      const frases = el("div", { class: "frases" }), sugestoes = el("div", { class: "campo", hidden: true }, el("p", { class: "tit-artes" }, "Escolha a frase"), frases);
      const marcar = () => { for (const b of frases.children) b.setAttribute("aria-pressed", !d.frase.frase.trim() && b.value === d.frase.texto); };
      aoTrocar.frase = () => {
        const daArte = d.frase.feitas.find((f) => f.id === d.frase.arteId)?.frases ?? [];
        sugestoes.hidden = !daArte.length;
        frases.replaceChildren(...daArte.map((f) => el("button", { type: "button", value: f.texto, onclick: () => { virar(); campos.frase_frase.value = ""; mudarLado("frase", { ...f, frase: "" }); marcar(); } }, f.texto, f.autor && el("small", {}, ` ${f.autor}`))));
        marcar();
      };
      const sua = escrito("frase", "frase", "A sua frase, se já tiver uma", { maxlength: 90, placeholder: "Ex.: Juntos a gente vai mais longe" });
      campos.frase = campos.frase_frase;
      campos.frase_frase.addEventListener("input", marcar);
      return [comLetra(sua, "grande", "Frase"), letra("miudo", "Autor da frase"), escrito("frase", "tema", "Ou só o tema, e a IA procura uma frase", { maxlength: 160, placeholder: "Ex.: coragem para recomeçar" }, "Pode ser uma frase famosa ou uma nova. Você escolhe entre algumas."),
        criador("frase", () => (d.frase.frase.trim().length < 3 && d.frase.tema.trim().length < 3 ? { campo: campos.frase_frase, erro: "Escreva a frase ou o tema." } : { corpo: { frase: d.frase.frase, tema: d.frase.tema } })), sugestoes];
    },
    imagem: () => {
      const foto = envio("imagem", "Escolher a imagem");
      return [foto.caixa, escrito("imagem", "pedido", "Fale sobre a imagem ou como você quer a arte", { rows: 3, maxlength: MAX_IDEIA, placeholder: "Ex.: é a fachada da nossa loja. Quero em aquarela, com flores em volta" }), foto.linha,
        criador("imagem", () => semImagem(foto, "Escolha a imagem.") ?? { corpo: { pedido: d.imagem.pedido }, imagem: () => foto.imagem }),
        textoDaArte("imagem", "Texto em cima da arte (opcional)", "grande", "Ex.: Juntos desde 2010")];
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
  const atualizar = (lugares) => { for (const [campo, barra] of barras) barra.atualizar(lugares.find((l) => l.lado === 2 && l.campo === campo)); };
  return { caixa, campos, arte: () => criadores[d.lado2]?.arte() ?? null, mostrar, atualizar };
}
