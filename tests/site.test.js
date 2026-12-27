import test from "node:test";
import assert from "node:assert/strict";
import { crc32 } from "node:zlib";
import { pixelsDaArte, planoFolha, escalaParaCobrir, PADRAO } from "../site/lib/medidas.js";
import { pngComDpi } from "../site/lib/png.js";
import { areaDoAlvo, posicaoImagem, camadaVazia } from "../site/lib/composicao.js";
import { montarPromptArte, montarPromptLado, montarPromptMockup } from "../site/lib/prompt.js";
import { normalizarConfig, configPadrao, filtrarItens } from "../site/lib/acervo.js";
import { clarearFundo } from "../site/lib/branco.js";
import { jpgComDpi } from "../site/lib/jpg.js";
import { areaNaImagem, areaNaTela } from "../site/lib/marca.js";
import { montarPromptArea } from "../site/lib/prompt.js";
import { aceitaFoto, normalizarCampos, normalizarTags, erroNasRespostas, montarPersonalizacao } from "../site/lib/modelo.js";
import { voltaDaArte } from "../site/lib/giro.js";
import { BIBLIOTECA, GRUPOS, listarComandos, agruparComandos, ordemDosGrupos, renomearGrupo, excluirGrupo, regrasDosComandos, avisosDeCombinacao, secaoDoGrupo, NOMES_SECOES } from "../site/lib/comandos.js";

test("pixels da arte padrão: 300 DPI, múltiplos de 16, dentro dos limites", () => {
  const px = pixelsDaArte(PADRAO.arte.largura, PADRAO.arte.altura);
  assert.equal(px.largura % 16, 0);
  assert.equal(px.altura % 16, 0);
  assert.equal(px.tamanho, `${px.largura}x${px.altura}`);
  assert.ok(px.largura * px.altura <= 2560 * 1440);
  assert.ok(px.dpi >= 290 && px.dpi <= 310, `dpi ${px.dpi}`);
  assert.ok(Math.abs(px.largura / px.altura - PADRAO.arte.largura / PADRAO.arte.altura) < 0.02);
});

test("arte grande é reduzida e proporção > 3 é limitada", () => {
  const grande = pixelsDaArte(400, 200);
  assert.ok(grande.largura * grande.altura <= 2560 * 1440);
  assert.ok(grande.largura <= 3840);
  const longa = pixelsDaArte(300, 50);
  assert.equal(longa.ajustada, true);
  assert.ok(longa.largura / longa.altura <= 3);
  assert.throws(() => pixelsDaArte(5, 95));
});

test("faixa de 10 × 24,7 cm: a arte padrão sai em tamanho real, centralizada", () => {
  const plano = planoFolha(PADRAO.papel, PADRAO.arte);
  assert.equal(plano.maximo, 1);
  assert.equal(plano.girar, true);
  assert.deepEqual(plano.caixa, { largura: 95, altura: 230 });
  assert.deepEqual(plano.posicoes, [{ x: 2.5, y: 8.5 }]);
});

test("a arte pode ocupar o papel inteiro, sem margem", () => {
  const plano = planoFolha(PADRAO.papel, { largura: 247, altura: 100 });
  assert.equal(plano.maximo, 1);
  assert.deepEqual(plano.caixa, { largura: 100, altura: 247 });
  assert.deepEqual(plano.posicoes, [{ x: 0, y: 0 }]);
  assert.equal(planoFolha(PADRAO.papel, { largura: 248, altura: 100 }).cabe, false);
});

test("folha A4: duas artes giradas, sem encostar nas bordas nem uma na outra", () => {
  const plano = planoFolha({ largura: 210, altura: 297 }, PADRAO.arte);
  assert.equal(plano.maximo, 2);
  const [a, b] = plano.posicoes;
  assert.ok(a.x >= 5 && a.y >= 5);
  assert.ok(b.x + plano.caixa.largura <= 205);
  assert.ok(b.x - (a.x + plano.caixa.largura) >= 4 - 1e-9);
});

test("os dois lados dividem a arte ao meio e a imagem nunca é esticada", () => {
  assert.deepEqual(areaDoAlvo("esq", 2480, 1110), { x: 0, y: 0, w: 1240, h: 1110 });
  assert.deepEqual(areaDoAlvo("dir", 2480, 1110), { x: 1240, y: 0, w: 1240, h: 1110 });
  const area = areaDoAlvo("dir", 2000, 1000);
  for (const encaixe of ["preencher", "inteira"]) {
    const p = posicaoImagem({ ...camadaVazia(), encaixe }, area, 400, 200);
    assert.equal(p.w / p.h, 2);
    assert.equal(p.x + p.w / 2, 1500);
  }
  assert.equal(posicaoImagem({ ...camadaVazia(), encaixe: "inteira", dx: 0.1 }, area, 400, 200).x, 1100);
});

test("nenhuma posição sai do papel", () => {
  for (const papel of [PADRAO.papel, { largura: 210, altura: 297 }, { largura: 215.9, altura: 279.4 }]) {
    for (const arte of [PADRAO.arte, { largura: 200, altura: 85 }, { largura: 100, altura: 50 }]) {
      const plano = planoFolha(papel, arte);
      for (const { x, y } of plano.posicoes) {
        assert.ok(x >= -1e-9 && y >= -1e-9);
        assert.ok(x + plano.caixa.largura <= papel.largura + 1e-9);
        assert.ok(y + plano.caixa.altura <= papel.altura + 1e-9);
      }
    }
  }
});

test("arte maior que o papel é recusada", () => {
  assert.equal(planoFolha({ largura: 90, altura: 297 }, PADRAO.arte).cabe, false);
  assert.equal(planoFolha({ largura: 100, altura: 100 }, PADRAO.arte).maximo, 0);
});

test("PNG baixado leva a resolução de 300 DPI", () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const saida = Buffer.from(pngComDpi(new Uint8Array(png), 300));
  assert.equal(saida.length, png.length + 21);
  assert.equal(saida.toString("latin1", 37, 41), "pHYs");
  assert.equal(saida.readUInt32BE(41), 11811);
  assert.equal(saida.readUInt32BE(50), crc32(saida.subarray(37, 50)));
  assert.equal(saida.toString("latin1", 58, 62), "IDAT");
});

test("prompt da arte leva comandos marcados, extra e inspiração", () => {
  const p = montarPromptArte({
    comandos: ["Estilo aquarela", "  "],
    extra: 'Escrever "Feliz Natal"',
    arte: { largura: 210, altura: 95 },
    pixels: pixelsDaArte(210, 95),
    inspiracoes: 2,
  });
  assert.match(p, /- Estilo aquarela/);
  assert.match(p, /- Escrever "Feliz Natal"/);
  assert.match(p, /2 attached images/);
  assert.match(p, /21 x 9,5 cm/);
  assert.doesNotMatch(p, /- \s*$/m);
  assert.doesNotMatch(montarPromptArte({ arte: { largura: 210, altura: 95 }, pixels: pixelsDaArte(210, 95) }), /INSPIRATION|OWNER/);
  assert.match(montarPromptMockup("esq"), /SQUARE 1:1[^]*handle on the LEFT/);
  assert.match(montarPromptMockup("dir", false), /points to the RIGHT/);
});

test("config normalizada completa campos e limpa lixo", () => {
  assert.deepEqual(normalizarConfig(null), configPadrao());
  const c = normalizarConfig({ papel: { largura: "106", altura: -1 }, comandos: [{ id: 1, texto: " oi " }, { texto: "" }, { id: "c1", texto: "Estilo aquarela suave" }], categorias: ["A", "A", " "] });
  assert.equal(c.papel.largura, 106);
  assert.equal(c.papel.altura, 247);
  assert.deepEqual(c.comandosProprios, [{ id: "1", nome: "", texto: "oi", grupo: "Meus comandos" }]);
  assert.deepEqual(c.categorias, ["A"]);
});

test("busca no acervo sem ligar para acentos, com filtro de categoria", () => {
  const itens = [
    { id: "a", titulo: "Pai Churrasqueiro", categoria: "Datas comemorativas", comandos: ["Estilo cartoon"] },
    { id: "b", titulo: "Mãe Coração", categoria: "" },
  ];
  assert.deepEqual(filtrarItens(itens, { busca: "coracao" }).map((x) => x.id), ["b"]);
  assert.deepEqual(filtrarItens(itens, { busca: "cartoon" }).map((x) => x.id), ["a"]);
  assert.deepEqual(filtrarItens(itens, { categoria: "Sem categoria" }).map((x) => x.id), ["b"]);
});

test("comandos prontos: ids únicos, textos curtos e categorias na ordem", () => {
  assert.equal(new Set(BIBLIOTECA.map((c) => c.id)).size, BIBLIOTECA.length);
  assert.ok(BIBLIOTECA.length >= 200);
  assert.ok(BIBLIOTECA.every((c) => c.nome && c.texto.length <= 300));
  assert.deepEqual(agruparComandos(BIBLIOTECA).map((g) => g.grupo), GRUPOS);
  assert.ok(agruparComandos(BIBLIOTECA, "cafe").flatMap((g) => g.itens).some((c) => c.nome === "Café"));
});

test("comandos: apagar um pronto e criar um próprio; ajustes continuam pequenos", () => {
  const [primeiro] = BIBLIOTECA;
  const config = normalizarConfig({ comandosOcultos: [primeiro.id], comandosProprios: [{ id: "x", texto: "Meu", grupo: "Loja" }] });
  const lista = listarComandos(config);
  assert.equal(lista.length, BIBLIOTECA.length);
  assert.ok(!lista.some((c) => c.id === primeiro.id));
  assert.equal(agruparComandos(lista).at(-1).grupo, "Loja");
  assert.ok(JSON.stringify(normalizarConfig(config)).length < 2000);
});

test("comando pronto editado toma o lugar do original, mesmo ao restaurar os apagados", () => {
  const [original] = BIBLIOTECA;
  const config = normalizarConfig({ comandosProprios: [{ id: "c9", base: original.id, nome: original.nome, grupo: original.grupo, texto: "Outro" }] });
  const lista = listarComandos(config);
  assert.equal(lista.length, BIBLIOTECA.length);
  assert.equal(lista.filter((c) => c.nome === original.nome && c.grupo === original.grupo).length, 1);
});

test("área marcada: vale em frações da imagem, mesmo com zoom, e ignora um toque", () => {
  const posicao = { x: -100, y: 0, w: 1000, h: 500 };
  const area = areaNaImagem({ x: 300, y: 100 }, { x: 0, y: 50 }, posicao);
  const arredondar = (o) => Object.values(o).map((v) => Math.round(v * 1000) / 1000);
  assert.deepEqual(arredondar(area), [0.1, 0.1, 0.3, 0.1]);
  assert.deepEqual(arredondar(areaNaTela(area, posicao)), [0, 50, 300, 50]);
  assert.equal(areaNaImagem({ x: 5, y: 5 }, { x: 6, y: 6 }, posicao), null);
});

test("correção de área soletra o nome entre aspas", () => {
  const prompt = montarPromptArea('escrever "Ana Lia" em rosa');
  assert.ok(prompt.includes("magenta rectangle"));
  assert.ok(prompt.includes('Write exactly "Ana Lia", spelled A-n-a-(space)-L-i-a.'));
});

test("JPG baixado leva a resolução", () => {
  const jfif = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
  const saida = jpgComDpi(jfif, 299.96);
  assert.deepEqual([...saida.subarray(13, 18)], [1, 1, 44, 1, 44]); // 300 DPI
  assert.equal(jfif[13], 0, "não altera o original");
});

test("sair das bordas: a arte ampliada passa 2 mm de cada lado do papel", () => {
  const { caixa } = planoFolha(PADRAO.papel, PADRAO.arte);
  const zoom = escalaParaCobrir(PADRAO.papel, caixa);
  assert.ok(caixa.largura * zoom >= PADRAO.papel.largura + 4 - 1e-9);
  assert.ok(caixa.altura * zoom >= PADRAO.papel.altura + 4 - 1e-9);
  assert.ok(zoom > 1.09 && zoom < 1.1);
});

test("impressão: quase branco vira branco puro e as cores ficam como estão", () => {
  const dados = new Uint8ClampedArray([253, 254, 253, 255, 244, 250, 246, 255, 240, 250, 255, 255, 200, 30, 40, 255]);
  clarearFundo(dados);
  assert.deepEqual([...dados.subarray(0, 4)], [255, 255, 255, 255]);
  assert.ok(dados[4] > 244 && dados[4] < 255, "passagem suave");
  assert.deepEqual([...dados.subarray(8)], [240, 250, 255, 255, 200, 30, 40, 255]);
});

test("vídeo: a arte deixa a alça livre e começa pelo início dela", () => {
  const inteira = voltaDaArte(PADRAO.arte.largura);
  assert.ok(inteira.arco < Math.PI * 2 * 0.92);
  assert.equal(inteira.centro, 0);
  assert.ok(Math.abs(inteira.inicio - inteira.arco / 4) < 1e-9);
  // um lado só: encosta no meio da caneca e começa de frente
  const dir = voltaDaArte(105, "dir");
  assert.ok(Math.abs(dir.centro - dir.arco / 2) < 1e-9);
  assert.equal(dir.inicio, -dir.centro);
  assert.ok(voltaDaArte(400).arco <= Math.PI * 2);
});

test("personagem: quem vai no desenho muda o corpo e o gênero das palavras; no pet não pergunta", () => {
  const [pessoa, pet] = normalizarCampos([{ id: "p", tipo: "personagem", rotulo: "Professora ou professor", atual: "professora de óculos" }, { id: "g", tipo: "personagem", rotulo: "Seu gato" }]);
  assert.match(erroNasRespostas([pessoa], { p: { foto: true } }), /quem vai no desenho/);
  assert.match(erroNasRespostas([pessoa], { p: { foto: true, quem: "constructor" } }), /quem vai no desenho/);
  assert.equal(erroNasRespostas([pet], { g: { foto: true } }), "");
  assert.match(erroNasRespostas(normalizarCampos([{ id: "x", tipo: "personagem", rotulo: "Pessoa ou pet", atual: "gato" }]), { x: { foto: true } }), /quem vai no desenho/);
  const { prompt } = montarPersonalizacao([pessoa], { p: { foto: true, quem: "homem" } });
  assert.match(prompt, /MAN or BOY/);
  assert.match(prompt, /"Professora" becomes "Professor"/);
  assert.match(montarPersonalizacao([pessoa], { p: { texto: "loira", quem: "mulher" } }).prompt, /WOMAN or GIRL/);
  assert.doesNotMatch(montarPersonalizacao([pet], { g: { foto: true, quem: "homem" } }).prompt, /MAN or BOY/);
});

test("personalização: só o que foi respondido muda; texto é coberto, personagem vai com foto", () => {
  const area = { x: 0.1, y: 0.2, w: 0.3, h: 0.1 };
  const campos = normalizarCampos([
    { id: "a", tipo: "nome", rotulo: "Nome", atual: "Ana", area },
    { id: "b", tipo: "personagem", rotulo: "Pessoa", area },
    { id: "c", tipo: "frase", rotulo: "Frase", obrigatorio: false, atual: "Bom dia" },
    { id: "d", tipo: "nada" },
  ]);
  assert.equal(campos.length, 3);
  assert.match(erroNasRespostas(campos, { a: { texto: "Lia" } }), /Pessoa/);
  const respostas = { a: { texto: "Lia" }, b: { texto: "", foto: "foto", quem: "homem" }, c: { texto: " " } };
  assert.equal(erroNasRespostas(campos, respostas), "");
  const { prompt, marcas, fotos } = montarPersonalizacao(campos, respostas);
  assert.deepEqual(marcas, [{ area, cor: "#ff00ff" }]);
  assert.deepEqual(fotos, ["foto"]);
  assert.match(prompt, /spelled L-i-a/);
  assert.match(prompt, /Image 2 is the reference photo/);
  assert.match(prompt, /Image 3 is the same artwork before/);
  assert.doesNotMatch(prompt, /Bom dia/);
});

test("tags: sem #, sem repetir, e filtram a Vitrine", () => {
  assert.deepEqual(normalizarTags("#Natal, natal,  Mãe , mae,,"), ["natal", "mãe"]);
  const itens = [{ id: "a", titulo: "A", tags: ["natal"], modelo: true }, { id: "b", titulo: "B" }];
  assert.deepEqual(filtrarItens(itens, { tag: "natal" }).map((i) => i.id), ["a"]);
  assert.deepEqual(filtrarItens(itens, { modelos: true }).map((i) => i.id), ["a"]);
  assert.deepEqual(filtrarItens(itens, { busca: "natal" }).map((i) => i.id), ["a"]);
});

test("categorias de comandos: renomear, juntar com outra, excluir e restaurar", () => {
  const [g1, g2] = GRUPOS;
  const quantos = (cfg, g) => listarComandos(cfg).filter((c) => c.grupo === g).length;
  const base = normalizarConfig({ comandosProprios: [{ id: "x", texto: "Meu", grupo: g1 }, { id: "y", texto: "Outro", grupo: "Loja" }] });
  const antes = quantos(base, g1);
  const nova = normalizarConfig(renomearGrupo(base, g1, "Traço"));
  assert.equal(quantos(nova, "Traço"), antes);
  assert.equal(quantos(nova, g1), 0);
  assert.equal(agruparComandos(listarComandos(nova), "", ordemDosGrupos(nova))[0].grupo, "Traço"); // fica no mesmo lugar
  assert.deepEqual(normalizarConfig(renomearGrupo(nova, "Traço", g1)).gruposNomes, {});
  const junta = normalizarConfig(renomearGrupo(base, "Loja", g2.toLowerCase()));
  assert.equal(quantos(junta, g2), quantos(base, g2) + 1);
  const sem = normalizarConfig(excluirGrupo(nova, "Traço"));
  assert.equal(quantos(sem, "Traço"), 0);
  assert.equal(quantos({ ...sem, comandosOcultos: [] }, "Traço"), antes - 1);
  assert.equal(quantos(sem, "Loja"), 1);
});

test("bordas sem corte: troca as regras que mandam pintar até a borda, também no comando editado", () => {
  const pronto = BIBLIOTECA.find((c) => c.nome === "Bordas sem corte");
  assert.ok(regrasDosComandos([pronto]).solta && regrasDosComandos([{ id: "c1", base: pronto.id }]).solta && !regrasDosComandos([BIBLIOTECA[0]]).solta);
  const pixels = pixelsDaArte(230, 95);
  for (const solta of [true, false]) {
    const arte = montarPromptArte({ arte: PADRAO.arte, pixels, solta });
    assert.equal(/edge to edge|\(bleed\)|continuous background/.test(arte), !solta);
    for (const p of [arte, montarPromptLado({ area: PADRAO.arte, pixels, solta })]) {
      assert.equal(p.includes("WHITE EDGES"), solta);
      assert.equal(p.includes("SAFE AREA"), !solta);
      assert.doesNotMatch(p, /undefined|\$\{/);
    }
  }
});

test("releitura e frase da IA: trocam a regra de seguir a imagem de perto e a de não escrever nada", () => {
  const achar = (nome) => BIBLIOTECA.find((c) => c.nome === nome);
  const regras = regrasDosComandos([achar("Releitura de artista"), achar("Frase criada pela IA")]);
  assert.deepEqual(regras, { solta: false, releitura: true, criarFrase: true, textoLivre: false, usar: "" });
  const base = { arte: PADRAO.arte, area: PADRAO.arte, pixels: pixelsDaArte(230, 95), inspiracoes: 1 };
  for (const montar of [montarPromptArte, montarPromptLado]) {
    assert.match(montar({ ...base, ...regras }), /NOT A COPY[\s\S]*/);
    assert.match(montar({ ...base, ...regras }), /you write the phrase/);
    assert.doesNotMatch(montar({ ...base, ...regras }), /no text at all|closely|undefined/);
    assert.match(montar(base), /no text at all/);
    assert.match(montar(base), /TYPE SIZE AND BREATHING SPACE/);
    for (const nome of ["Letras grandes", "Palavra gigante", "Sem texto"]) assert.doesNotMatch(montar({ ...base, ...regrasDosComandos([achar(nome)]) }), /TYPE SIZE/, nome);
    assert.doesNotMatch(montar(base), /NOT A COPY|you write the phrase/);
  }
});

test("comandos: seções, avisos de combinação e uso parcial da imagem", () => {
  const achar = (...nomes) => nomes.map((n) => BIBLIOTECA.find((c) => c.nome === n) ?? assert.fail(n));
  const cfg = normalizarConfig({});
  assert.deepEqual([...new Set(GRUPOS.map((g) => secaoDoGrupo(cfg, g)))], NOMES_SECOES);
  assert.equal(secaoDoGrupo(normalizarConfig({ gruposNomes: { Cores: "Paletas" } }), "Paletas"), "Visual");
  assert.equal(secaoDoGrupo(cfg, "Loja"), "Meus");
  assert.ok(BIBLIOTECA.every((c) => c.nome.length <= 32 && c.grupo));
  assert.equal(new Set(BIBLIOTECA.map((c) => c.nome)).size, BIBLIOTECA.length, "nomes repetidos");
  assert.deepEqual(avisosDeCombinacao(achar("Aquarela", "Tons pastel", "Branco limpo", "Bordas sem corte", "Letra cursiva")), []);
  assert.equal(avisosDeCombinacao(achar("Bordas sem corte", "Madeira")).length, 1);
  assert.equal(avisosDeCombinacao(achar("Sem texto", "Bom dia")).length, 1);
  assert.equal(avisosDeCombinacao(achar("Aquarela", "Bordado")).length, 1);
  assert.equal(avisosDeCombinacao([{ id: "x", base: achar("Minimalista")[0].id }, ...achar("Cheia de elementos")]).length, 1);
  // todo nome citado nas regras existe na biblioteca
  for (const nome of ["Frase engraçada da IA", "Frase emocionante da IA", "Trocadilho da IA"]) assert.ok(regrasDosComandos(achar(nome)).criarFrase);
  const base = { arte: PADRAO.arte, area: PADRAO.arte, pixels: pixelsDaArte(230, 95), inspiracoes: 1 };
  for (const [nome, marca] of [["Só o estilo da imagem", /ONLY the drawing style/], ["Só o tema da imagem", /ONLY the theme and the characters/], ["Outra versão para coleção", /same collection/]]) {
    for (const montar of [montarPromptArte, montarPromptLado]) assert.match(montar({ ...base, ...regrasDosComandos(achar(nome)) }), marca);
  }
});

test("foto do cliente: escolha de como responder, pet e personagem repetido", () => {
  const [pet, cor, antigo, nome] = normalizarCampos([
    { id: "p", tipo: "personagem", rotulo: "Seu pet", atual: "cachorro preto", resposta: "foto" }, { id: "c", tipo: "outro", rotulo: "Cor", resposta: "texto" },
    { id: "a", tipo: "personagem", resposta: "x" }, { id: "n", tipo: "nome", resposta: "foto" }]);
  assert.deepEqual([pet, cor, antigo, nome].map(aceitaFoto), [true, false, true, false]);
  assert.equal(antigo.resposta, "ambos");
  assert.equal("resposta" in nome, false);
  assert.match(erroNasRespostas([pet], { p: { texto: "um poodle" } }), /Envie a foto em "Seu pet"/);
  assert.match(erroNasRespostas([{ ...pet, obrigatorio: false }], { p: { texto: "um poodle" } }), /Envie a foto/);
  assert.equal(erroNasRespostas([pet], { p: { foto: true } }), "");
  const { prompt } = montarPersonalizacao([pet], { p: { foto: true } });
  assert.match(prompt, /Image 2 is the reference photo[^]*for a pet, species, breed[^]*replace EVERY copy/);
});

test("vitrine: dois preços iguais viram um botão só", async () => {
  const { filtrosComCaneca } = await import("../site/lib/vitrine.js");
  const f = (id, valor) => ({ id, nome: id, regra: "preco", valor, ativo: true });
  assert.deepEqual(filtrosComCaneca([{ preco: 2990, personalizar: [] }], [f("um", 2990), f("dois", 2990)], []).map((x) => x.id), ["um"]);
});

test("categorias: uma caneca cabe em várias, pela IA e pelas palavras", async () => {
  const { outrasCategorias, categoriasDe } = await import("../site/lib/categorias.js");
  const todas = ["Religiosas", "Católicas", "Pet", "Frases", "Engraçadas"];
  assert.deepEqual(outrasCategorias({ categoria: "Católicas", titulo: "Nossa Senhora", tags: ["fé"] }, todas), ["Religiosas"]);
  assert.deepEqual(outrasCategorias({ categoria: "Pet", titulo: "Gato com café", tags: ["humor", "frase"], outras_categorias: ["Inventada"] }, todas), ["Frases", "Engraçadas"]);
  assert.deepEqual(categoriasDe({ categoria: "Pet", outras_categorias: ["Pet", "Frases"] }), ["Pet", "Frases"]);
});
