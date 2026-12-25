// Monta a fila de temas prontos: node ferramentas/temas/montar.mjs > temas.json. Cada linha dos .txt vira um tema com o plano completo,
// no mesmo formato do plano de uma imagem: o robô só desenha, sem inventar frase nem cena.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { BIBLIOTECA } from "../../site/lib/comandos.js";
import { normalizarDetalhes, orientacoesDe } from "../../site/lib/robo.js";

const linhas = (nome) => readFileSync(new URL(nome + ".txt", import.meta.url), "utf8").trim().split("\n").map((l) => l.split("|").map((c) => c.trim()));
const estiloDe = (nome) => {
  const c = BIBLIOTECA.find((b) => b.grupo === "Estilo do desenho" && b.nome === nome);
  if (!c) throw new Error("Estilo desconhecido: " + nome);
  return c.texto;
};
const LETRAS = {
  "Xilogravura de cordel": "maiúsculas de folheto de cordel, lisas", Aquarela: "manuscritas com pincel, lisas", Guache: "de livro ilustrado, arredondadas", "Livro infantil": "manuscritas simpáticas", "Botânico floral": "serifadas delicadas",
  "Papel recortado": "recortadas à mão, simples", "Art déco": "altas e geométricas dos anos 20", "Line art": "manuscritas finas, de traço contínuo", "Vetor chapado": "sem serifa arredondadas", "Azulejo português": "serifadas clássicas em azul",
  "Gravura antiga": "serifadas de livro antigo, lisas", Vitral: "caligráficas simples, lisas", "Retrô anos 60 e 70": "arredondadas dos anos 70", "Retrô anos 80": "geométricas dos anos 80", "Art nouveau": "sinuosas, art nouveau", "Cartoon fofo": "gordinhas e arredondadas",
  "Tatuagem tradicional": "de tatuagem clássica, legíveis", Bordado: "cursivas simples, lisas", Boho: "serifadas leves e orgânicas", "Pintura a óleo": "serifadas clássicas", "Feltro e lã": "arredondadas e macias", Geométrico: "geométricas limpas",
  "Rabisco feito à mão": "de caneta, irregulares", "Desenho a lápis": "manuscritas de caderno", "Mangá e anime": "dinâmicas, inclinadas", Quadrinhos: "de gibi", "Pop art": "de gibi, com energia", "Colagem scrapbook": "de máquina de escrever", Surrealista: "serifadas elegantes",
  "Baixo polígono": "geométricas angulosas", Massinha: "arredondadas", "Pixel art": "de videogame antigo, legíveis",
};
const tema = ({ titulo, resumo, detalhes = {}, fiel, estilo, troca = "nada" }) => {
  const d = normalizarDetalhes({ ...detalhes, troca });
  const frase = (fiel.textos ?? []).join(" / ") || "sem texto";
  return {
    texto: resumo.slice(0, 500), detalhes: d, orientacoes: orientacoesDe(d), quantas: 1, ativa: true, analise: "",
    estrategias: [{ id: createHash("sha1").update(titulo + frase).digest("hex").slice(0, 8), nome: titulo.slice(0, 60), para_quem: "", caminho: fiel.desenho.slice(0, 400), frase, visual: fiel.cores, estilo: estilo.slice(0, 80), jeito: "", troca,
      fiel: { titulo: titulo.slice(0, 60), assunto: resumo, leitura: "", textos: [], nome: "", letras: "sem texto", ...fiel } }],
  };
};
const FIM = "Fundo branco da porcelana; os elementos vão rareando e terminam em contorno solto antes do topo e das laterais.";

const catolicas = linhas("catolicas").map(([titulo, estilo, cores, figura, outro, frase], i) => {
  const [a, b] = i % 2 ? ["direita", "esquerda"] : ["esquerda", "direita"];
  const desenho = frase
    ? `Na metade ${a} da faixa: ${figura}, figura inteira e em destaque, com respeito e devoção. Perto da figura e abaixo dela, em segundo plano: ${outro}. Na metade ${b}, só o texto, em bloco compacto, com um ou dois enfeites mínimos do mesmo tema bem afastados dele. ${FIM}`
    : `Arte sem palavras. Na metade esquerda da faixa: ${figura}, com respeito e devoção, uma vez só. O cenário nasce atrás e continua sem interrupção até o fim do lado direito, com ${outro}. Perto das duas pontas e no topo, o cenário termina com contorno trabalhado e irregular, no estilo do desenho, nunca em corte reto.`;
  return tema({ titulo, estilo, resumo: `Caneca católica: ${titulo}`, detalhes: { falta: figura, estilo, cores, frase: frase || "sem frase" },
    fiel: { desenho, textos: frase ? [frase] : [], cores, estilo: estiloDe(estilo), letras: frase ? LETRAS[estilo] : "sem texto", categoria: "Católicas", tags: ["católica", "fé", titulo, estilo, "presente religioso"] } });
});
const motivacionais = linhas("motivacionais").map(([titulo, estilo, frase, figura, cores]) => tema({
  titulo, estilo, resumo: `Motivacional: ${frase}`, detalhes: { falta: figura, estilo, cores, frase, posicao: "frase na esquerda e desenho na direita" },
  fiel: { desenho: `Na metade esquerda da faixa, só o texto, em bloco compacto. Na metade direita, o desenho: ${figura}, inteiro e em destaque. Dois ou três elementos mínimos do desenho passam de leve para o lado esquerdo, longe das palavras. ${FIM}`,
    textos: [frase], cores, estilo: estiloDe(estilo), letras: LETRAS[estilo], categoria: "Frases Inspiradoras", tags: ["motivacional", "frase", "inspiração", titulo, estilo] },
}));
const engracadas = linhas("engracadas").map(([titulo, frase, nome, pessoa, cena, cores]) => tema({
  titulo, estilo: "Quadrinhos", troca: "foto e nome", resumo: `Engraçada: ${frase}`, detalhes: { falta: `${pessoa}, ${cena}`, estilo: "Quadrinhos", cores, frase, posicao: "frase na esquerda e desenho na direita" },
  fiel: { assunto: pessoa, nome, desenho: `Na metade esquerda da faixa, só os textos: a frase e, logo abaixo dela, o nome, um pouco menor, no mesmo bloco compacto. Na metade direita, caricatura simpática em estilo de gibi de uma pessoa só: ${pessoa}, ${cena}. Cabeça maior que o corpo, rosto bem visível, de frente ou meio perfil, expressão exagerada e engraçada. Quadrinho sem moldura e sem balão de fala; nenhum objeto tem palavras, letras ou números. ${FIM}`,
    textos: [frase], cores, estilo: estiloDe("Quadrinhos"), letras: LETRAS.Quadrinhos, categoria: "Engraçadas", tags: ["engraçada", "humor", "caricatura", "personalizada", titulo] },
}));
const CATEGORIAS = { D: "Desenhos Diversos", A: "Amor", P: "Pet", I: "Infantil", V: "Paisagens", E: "Times e esportes", F: "Profissões", C: "Católicas" };
const padroes = linhas("padroes").map(([titulo, categoria, motivos, tecnica, cores]) => tema({
  titulo: `Estampa ${titulo}`, estilo: tecnica, resumo: `Estampa minimalista: ${titulo}`, detalhes: { falta: motivos, estilo: tecnica, cores, frase: "sem frase", outras: "Estampa minimalista em fundo branco, com elementos bem pequenos, em tamanhos e posições variados" },
  fiel: { padrao: true, desenho: `Estampa minimalista espalhada pela faixa inteira, com muito branco. Elementos: ${motivos}. Todos bem pequenos, em tamanhos diferentes, girados para lados diferentes e em posições irregulares. Nenhum maior ou principal.`,
    cores, estilo: tecnica, categoria: CATEGORIAS[categoria], tags: ["estampa", "minimalista", "delicada", titulo] },
}));

/** Canecas de presente: título, nome e mensagem de um lado; do outro, a pessoa que vai ganhar. O cliente troca o rosto (foto) e o nome. */
const NOMES = {
  fa: ["Renata", "Patrícia", "Simone", "Adriana", "Luciana", "Vanessa", "Carla", "Débora", "Fernanda", "Tatiane", "Marta", "Cíntia"], ma: ["Ricardo", "Marcelo", "Anderson", "Fábio", "Rogério", "Paulo", "Leandro", "Márcio", "Sérgio", "Eduardo", "Renato", "Wagner"],
  fj: ["Júlia", "Letícia", "Bruna", "Larissa", "Beatriz", "Camila", "Yasmin", "Rafaela"], mj: ["Lucas", "Gabriel", "Felipe", "Matheus", "Vinícius", "Caio", "Diego", "Thiago"],
  fc: ["Alice", "Helena", "Valentina", "Lívia", "Cecília"], mc: ["Davi", "Miguel", "Theo", "Bento", "Heitor"], fi: ["Lourdes", "Tereza", "Aparecida", "Neusa", "Odete"], mi: ["Antônio", "Osmar", "Benedito", "Geraldo", "Valdir"],
};
const APARENCIAS = { f: ["pele negra e cabelo crespo volumoso", "pele clara e cabelo ruivo ondulado", "pele morena e cabelo castanho comprido", "traços orientais e cabelo preto liso", "pele parda e cabelo cacheado", "pele clara e cabelo loiro curto", "pele negra e tranças"],
  m: ["pele negra e cabelo crespo curto", "pele clara e cabelo ruivo", "pele morena e cabelo castanho penteado de lado", "traços orientais e cabelo preto liso", "pele parda e cabelo cacheado", "pele clara e cabelo loiro", "pele negra e cabelo com trancinhas"] };
const GRISALHO = { f: ["pele negra e cabelo crespo grisalho", "pele clara, cabelo branco em coque e óculos", "pele parda e cabelo grisalho curto"], m: ["pele negra, cabelo e barba grisalhos", "pele clara, calvo, de bigode branco", "pele parda, cabelo grisalho e óculos"] };
const IDADES = { a: ["mulher adulta", "homem adulto"], j: ["moça jovem adulta", "rapaz jovem adulto"], c: ["menina de uns 7 anos", "menino de uns 7 anos"], i: ["senhora idosa", "senhor idoso"] };
const ESTILOS_DE_PRESENTE = ["Cartoon fofo", "Aquarela", "Vetor chapado", "Livro infantil", "Quadrinhos", "Guache", "Retrô anos 60 e 70", "Papel recortado", "Massinha"];
const PALETAS = ["coral, amarelo-manteiga e azul-petróleo", "lilás, rosa-claro e verde-sálvia", "azul-marinho, laranja e creme", "terracota, verde-oliva e mostarda", "turquesa, vermelho-cereja e amarelo", "rosa-pink, roxo e laranja-claro", "verde-esmeralda, pêssego e marrom"];
/** Letra clara sai manchada na qualidade econômica: cada paleta tem a sua cor escura para todos os textos. */
const TINTAS = ["azul-petróleo bem escuro", "roxo-escuro", "azul-marinho", "marrom-escuro", "vermelho-cereja escuro", "roxo-escuro", "verde-esmeralda escuro"];
const contagem = {};
const daVez = (chave, lista) => lista[(contagem[chave] = (contagem[chave] ?? -1) + 1) % lista.length];
const presente = ({ titulo, sexo, idade, frase, cena, categoria, tags }, i) => {
  const s = sexo === "m" ? 1 : 0;
  const nome = daVez(sexo + idade, NOMES[sexo + idade]);
  const pessoa = `${IDADES[idade][s]}, ${daVez("jeito" + sexo + (idade === "i"), (idade === "i" ? GRISALHO : APARENCIAS)[sexo])}`;
  const estilo = daVez("estilo", ESTILOS_DE_PRESENTE);
  const comFrase = `${titulo}: ${frase.replace(/\.$/, "")}`;
  const paleta = (i * 3 + Math.floor(i / 7)) % PALETAS.length;
  const cores = PALETAS[paleta];
  const [a, b] = Math.floor(i / 2) % 2 ? ["direita", "esquerda"] : ["esquerda", "direita"];
  return tema({
    titulo: `${titulo} ${nome}`, estilo, troca: "foto e nome", resumo: `Presente com foto e nome: ${titulo} (${frase})`, detalhes: { falta: `${pessoa}, ${cena}`, estilo, cores, frase: `${titulo} / ${nome} / ${frase}`, posicao: `personagem na ${a} e textos na ${b}` },
    fiel: { titulo: comFrase.length > 60 ? titulo : comFrase, assunto: pessoa, nome, desenho: `Caneca de presente. Na metade ${a} da faixa, um personagem só: ${pessoa}, ${cena}. Caricatura simpática e carinhosa, cabeça um pouco maior que o corpo, rosto grande, descoberto e bem visível, de frente ou meio perfil, olhando para fora: é nele que entra a pessoa homenageada. Nenhuma outra pessoa na arte. Na metade ${b}, só os textos, num bloco compacto e centralizado: em cima o título, no meio o nome em destaque, embaixo a frase. Dois ou três enfeites mínimos do mesmo tema, bem afastados das palavras. Roupas, objetos, telas e papéis não têm palavras, letras, números nem emblemas. ${FIM}`,
      textos: [titulo, nome, frase], cores, estilo: estiloDe(estilo), letras: `${LETRAS[estilo]}, grossas; o título, o nome e a frase, todos na mesma cor chapada, forte e opaca: ${TINTAS[paleta]}. Nenhum texto em cor clara`, categoria, tags: [...new Set(["presente", "personalizada", "com foto", "com nome", ...tags])].slice(0, 12) },
  });
};
const minusculo = (t) => t.toLowerCase();
const DATAS_DA_PROFISSAO = { Professora: "dia dos professores", Enfermeira: "dia da enfermagem", Médica: "dia do médico", Advogada: "dia do advogado", Dentista: "dia do dentista", Veterinária: "dia do veterinário", Psicóloga: "dia do psicólogo", Fisioterapeuta: "dia do fisioterapeuta", Nutricionista: "dia do nutricionista", Farmacêutica: "dia do farmacêutico",
  Engenheira: "dia do engenheiro", Arquiteta: "dia do arquiteto", Contadora: "dia do contador", Secretária: "dia da secretária", Motorista: "dia do motorista", Caminhoneira: "dia do caminhoneiro", Bombeira: "dia do bombeiro", Eletricista: "dia do eletricista", Fotógrafa: "dia do fotógrafo", "Corretora de imóveis": "dia do corretor de imóveis", Agricultora: "dia do agricultor" };
// quatro modelos de cada profissão: dois para mulher e dois para homem
const presentesProfissoes = linhas("presentes-profissoes").flatMap(([ela, ele, ...modelos]) => modelos.map((m, i) => {
  const [frase, cena] = m.split("~");
  return { titulo: i % 2 ? ele : ela, sexo: i % 2 ? "m" : "f", idade: "a", frase, cena, categoria: "Profissões", tags: ["profissão", minusculo(ela), minusculo(ele), DATAS_DA_PROFISSAO[ela], "formatura"].filter(Boolean), modelo: i };
})).sort((a, b) => a.modelo - b.modelo).map(presente);
const GRUPOS_DE_PRESENTE = { fam: ["Família", ["família"]], ami: ["Amizade", ["amizade", "dia do amigo", "amigo secreto"]], amo: ["Amor", ["amor", "casal", "dia dos namorados"]], tra: ["Colegas de Trabalho", ["trabalho", "colega de trabalho", "amigo secreto da empresa"]], dat: ["Datas comemorativas", ["comemoração"]], hob: ["Hobbies", ["hobby", "aniversário"]] };
const DATAS_DE_PRESENTE = [[/^(super )?mãe$|futura mamãe|boadrasta|^sogra/i, "dia das mães"], [/^pai(zão)?$|futuro papai|padrasto|^sogro/i, "dia dos pais"], [/^(bis)?av|^v[oóô]|^neta|^neto/i, "dia dos avós"], [/madrinha|dinda|padrinho|dindo|afilhad/i, "batizado"], [/anivers/i, "aniversário"], [/formand/i, "formatura"], [/aposentad/i, "aposentadoria"],
  [/noiv|casamento/i, "casamento"], [/primeira viagem|futur/i, "chá de bebê"], [/aprovad|concursad/i, "aprovação"], [/^mãe de pet|^pai de pet|gateir/i, "pet"], [/eucaristia|catequista/i, "católica"], [/casa nova/i, "casa nova"], [/chefe|líder/i, "dia do chefe"], [/estagi/i, "estágio"], [/boa viagem/i, "viagem"]];
const presentesPessoas = linhas("presentes-pessoas").map(([titulo, sexo, idade, frase, cena, grupo], i) => {
  const [categoria, tags] = GRUPOS_DE_PRESENTE[grupo];
  return presente({ titulo, sexo, idade, frase, cena, categoria, tags: [`para ${minusculo(titulo)}`, ...tags, ...DATAS_DE_PRESENTE.filter(([r]) => r.test(titulo)).map(([, d]) => d)] }, i);
});

/** Inspiradas em fotos de canecas de cerâmica que o dono mandou: só o jeito de fazer; os desenhos são novos. */
const CERAMICA = "ilustração contemporânea de cerâmica pintada à mão, formas simples e chapadas, contorno levemente irregular";
const daFaixa = (titulo, cores, desenho, tags, categoria = "Desenhos Diversos", estilo = CERAMICA) => ({ titulo, cores, estilo, categoria, tags, fiel: { padrao: "faixa", desenho } });
const INSPIRADAS = {
  L: ([titulo, cores, listras, um, outro]) => daFaixa(titulo, cores, `Fundo: ${listras}, de ponta a ponta. Entre uma listra e outra aparece o branco puro da porcelana: nenhuma cor de fundo, nada de painel. Cada listra é pintada à mão, inteira, com as pontas arredondadas e de comprimentos um pouco diferentes. Por cima das listras, no centro da metade esquerda: ${um}. No centro da metade direita: ${outro}. Só esses dois desenhos.`, ["listras", "retrô", "delicada"]),
  I: ([letra, cores, figura]) => ({ titulo: `Letra ${letra} de ${figura.split(/[ ,]/)[0]}`, cores, estilo: "art déco moderno e chapado, com traços finos em volta", categoria: "Desenhos Diversos", tags: ["inicial", `letra ${letra}`.toLowerCase(), "alfabeto", "presente"],
    fiel: { letreiro: 430, textos: [letra], letras: "maiúscula geométrica art déco, de traço largo e cor lisa", desenho: `No centro da metade esquerda, a letra maiúscula "${letra}" sozinha, com uma coroa de risquinhos finos em volta, como raios de luz, sem encostar nela. No centro da metade direita, ${figura}, inteiro e simpático, em formas simples, com a mesma coroa de risquinhos. Atrás de cada um, uma mancha de cor chapada de contorno pintado à mão; entre as duas, só risquinhos soltos. Fundo branco.` } }),
  T: ([letra, cores, geometria]) => ({ titulo: `Letra ${letra} anos 70`, cores, estilo: "design gráfico dos anos 70, chapado e geométrico", categoria: "Desenhos Diversos", tags: ["inicial", `letra ${letra}`.toLowerCase(), "retrô", "anos 70"],
    fiel: { letreiro: 480, textos: [letra], letras: "display dos anos 70, bem encorpada, de curvas exageradas e cor lisa", desenho: `No centro da metade esquerda, a letra "${letra}" sozinha, como um cartaz dos anos 70. No centro da metade direita, um desenho geométrico da mesma família: ${geometria}, do mesmo tamanho da letra. Nada mais; muito branco em volta.` } }),
  F: ([titulo, cores, motivos]) => daFaixa(titulo, cores, `Estampa de recortes de papel, alegre e gráfica: ${motivos}.`, ["flores", "estampa", "colorida", "botânica"], undefined, "recortes de papel chapados, à moda do design escandinavo, sem contorno"),
  G: ([titulo, cores, descricao]) => daFaixa(titulo, cores, `Estampa geométrica: ${descricao}. Nenhuma figura.`, ["geométrica", "estampa", "minimalista", "moderna"]),
  M: ([titulo, cores, motivos]) => daFaixa(titulo, cores, `Pintura à mão delicada sobre branco, com bastante respiro: ${motivos}. Cada motivo tem de 15% a 35% da altura da faixa; todos inteiros.`, ["pintada à mão", "delicada", "estampa", "romântica"], undefined, "pintura de cerâmica à mão, pinceladas simples e cores lisas"),
  O: ([titulo, cores, descricao]) => daFaixa(titulo, cores, `Composição em andares horizontais, contínua por toda a faixa: ${descricao}.`, ["pintada à mão", "listras", "boho", "estampa"]),
  C: ([titulo, cores, descricao]) => daFaixa(titulo, cores, `Estampa de cerâmica com contorno: ${descricao}. Contorno marrom-escuro grosso e uniforme em cada forma.`, ["cerâmica", "estampa", "orgânica", "moderna"], undefined, "cerâmica esmaltada de cores suaves e contorno escuro grosso"),
  S: ([titulo, cores, frase, desenho, categoria]) => ({ titulo, cores, estilo: "adesivo retrô colorido, formas redondas e chapadas", categoria, tags: ["frase", "humor", "adesivo", "retrô"],
    fiel: { textos: [frase], letras: "arredondadas dos anos 70, grossas, em uma só cor escura e lisa", desenho: `No centro da metade esquerda, o texto sobre uma forma única de contorno ondulado, bem maior que as palavras, de cor clara, lisa e totalmente opaca, com uma só borda grossa de cor viva. As letras são escuras, de cor uniforme, sem nenhum brilho, mancha ou parte clara. No centro da metade direita, também em forma de adesivo: ${desenho}. Fundo branco.` } }),
  P: ([titulo, cores, palavra, desenho]) => ({ titulo: `Pop art ${titulo}`, cores, estilo: "pop art de gibi pintado à mão, contorno preto grosso, bolinhas e cores chapadas", categoria: "Pop Art", tags: ["pop art", "quadrinhos", "divertida", "colorida"],
    fiel: { letreiro: 210, textos: [palavra], letras: "de gibi, gordas, de cor lisa e contorno preto", desenho: `No centro da metade esquerda, "${palavra}" dentro de uma nuvem branca de explosão de gibi, com risquinhos em volta. No centro da metade direita, ${desenho}, dentro de outra explosão. Entre os dois, só estrelinhas e bolinhas soltas. As manchas de cor atrás têm contorno recortado e irregular.` } }),
  K: ([titulo, cores, um, outro]) => ({ titulo, cores, estilo: "kawaii de cerâmica pintada à mão, muito simples", categoria: "Infantil", tags: ["kawaii", "fofa", "carinha", "divertida"],
    fiel: { arrumada: true, desenho: `No centro da metade esquerda, ${um}. A carinha é minimalista: dois olhos, boca pequena e bochechas. O que há em volta dela segue pela faixa. No centro da metade direita, o ponto de interesse: ${outro}.` } }),
  R: ([titulo, cores, rosto, cabelo]) => ({ titulo, cores, estilo: "ilustração de linha preta elegante com blocos de cor chapada, como vaso de cerâmica pintado", categoria: "Desenhos Diversos", tags: ["rosto", "arte moderna", "decorativa", "feminina"].filter((x) => x !== "feminina" || !/^(Homem|Menino|Gatinha|Rosto)/.test(titulo)),
    fiel: { arrumada: true, desenho: `A própria caneca é o rosto, como num vaso pintado: sem pescoço, sem corpo, sem paisagem, sem casa, sem árvore e sem céu. No centro da metade esquerda, só os traços do rosto, bem de perto, direto sobre o branco da porcelana, com cerca de 60% da altura da faixa: ${rosto}. O cabelo ou enfeite emoldura o rosto e continua para a direita até o fim da faixa, como a parte de trás da cabeça: ${cabelo}. Na metade direita só há esse cabelo ou enfeite, em mechas, linhas e blocos de cor, com um arranjo de flores ou formas do mesmo desenho no centro dela.` } }),
  B: ([titulo, cores, bicho, categoria]) => ({ titulo, cores, estilo: "bicho em linha preta fina sem preenchimento, com folhagens chapadas e coloridas", categoria, tags: ["bichinho", "folhagem", "delicada", "natureza"],
    fiel: { arrumada: true, desenho: `No centro da metade esquerda, ${bicho}, em linha preta sobre o branco, engraçadinho e simples, de pé sobre um chão ondulado de cor chapada. O chão corre pela faixa inteira. Folhas e flores grandes e estilizadas, com risquinhos e bolinhas, ladeiam o bicho sem cobri-lo; no centro da metade direita elas formam um buquê alto e colorido. Fundo branco.` } }),
};
/** A segunda leva de fotos: paisagens, flores folclóricas, formas soltas, nomes em guirlanda e frases curtas no meio da estampa. */
Object.assign(INSPIRADAS, {
  V: ([titulo, cores, um, outro, chao]) => ({ titulo, cores, estilo: "paisagem simples pintada em cerâmica, formas chapadas com contorno fino, cores vivas e lisas", categoria: "Paisagens", tags: ["paisagem", "natureza", "pintada à mão", "viagem"],
    fiel: { arrumada: true, desenho: `Paisagem contínua que corre pela faixa inteira: ${chao}. No centro da metade esquerda, a cena principal: ${um}. No centro da metade direita: ${outro}. O céu é o branco da porcelana, com poucas nuvens ou detalhes soltos. Perto das duas pontas, o chão vai baixando e termina em formas inteiras e arredondadas. Nenhuma placa, letra ou número.` } }),
  N: ([nome, cores, guirlanda, outro, tinta]) => ({ titulo: `Guirlanda ${nome}`, cores, troca: "nome", estilo: "pintura delicada à mão em cerâmica, cores lisas e formas bem acabadas", categoria: "Família", tags: ["personalizada", "com nome", "guirlanda", "presente", "delicada"],
    fiel: { nome, letreiro: 170, textos: [nome], letras: `cursivas simples e encorpadas, de cor única ${tinta}`, desenho: `No centro da metade esquerda, ${guirlanda}, com bastante branco dentro; no meio dela, só o nome "${nome}", sem encostar nos enfeites. No centro da metade direita, ${outro}, no mesmo estilo e tamanho da guirlanda. Fundo branco.` } }),
  J: ([titulo, cores, estampa, frase, tinta]) => ({ titulo, cores, estilo: CERAMICA, categoria: "Frases", tags: ["frase", "estampa", "divertida", "moderna"],
    fiel: { padrao: "faixa", textos: [frase], letras: `maiúsculas altas e estreitas, limpas, de cor única ${tinta}`, desenho: `Estampa: ${estampa}, regular por toda a faixa, sobre branco. No centro da metade esquerda a estampa para e deixa uma janela branca limpa, bem maior que as palavras; dentro dela, só o texto, pequeno, em linhas curtas. Nada da estampa encosta nas letras. A metade direita é só estampa.` } }),
  U: ([titulo, cores, motivos]) => daFaixa(titulo, cores, `Estampa floral folclórica pintada à mão: ${motivos}. Flores e folhas inteiras, de tamanhos variados, com detalhes simples dentro delas.`, ["flores", "folclórica", "colorida", "pintada à mão"], undefined, "pintura folclórica em cerâmica, cores vivas e lisas, contorno definido"),
  D: ([titulo, cores, motivos]) => daFaixa(titulo, cores, `Flores enormes de contorno, que nascem da base e ocupam uns dois terços da altura, por toda a faixa: ${motivos}. Alturas alternadas, com o branco da porcelana em cima.`, ["flores", "botânica", "contorno", "artesanal"], undefined, "cerâmica entalhada: contorno azul-escuro uniforme e áreas de cor lisa, com poucos riscos nas pétalas"),
  A: ([titulo, cores, formas]) => daFaixa(titulo, cores, `Composição abstrata e solta: ${formas}. Formas grandes, com respiro entre elas, sem repetição mecânica.`, ["abstrata", "moderna", "arte", "colorida"], undefined, "arte abstrata moderna de recortes e pincel, cores lisas"),
  X: (campos) => INSPIRADAS.G(campos),
  H: (campos) => INSPIRADAS.M(campos),
  Q: ([titulo, cores, bicho, outro, categoria]) => ({ titulo, cores, estilo: "pintura simpática de bicho em cerâmica, cores vivas e lisas, contorno escuro fino", categoria, tags: ["bicho", "fofa", "pintada à mão", "natureza"],
    fiel: { arrumada: true, desenho: `No centro da metade esquerda: ${bicho}, com expressão simpática, sem roupa nem acessório além do que foi dito. No centro da metade direita: ${outro}. Um chão baixo e contínuo liga os dois lados, com poucas plantinhas. Fundo branco.` } }),
  E: ([titulo, cores, um, outro]) => ({ titulo, cores, estilo: "retrô dos anos 70, formas redondas, cores lisas", categoria: "Desenhos Diversos", tags: ["retrô", "anos 70", "divertida", "nostalgia"],
    fiel: { arrumada: true, desenho: `No centro da metade esquerda: ${um}. No centro da metade direita: ${outro}, do mesmo tamanho. Fundo branco, com poucos enfeites pequenos. Nenhuma marca, letra ou número.` } }),
});
const deCeramica = (arquivo, prefixo) => Object.values(linhas(arquivo).reduce((g, [grupo, ...resto]) => {
  const { titulo, cores, estilo, categoria, tags, fiel, troca } = INSPIRADAS[grupo](resto);
  (g[grupo] ??= []).push(tema({ titulo, estilo, troca, resumo: `${prefixo}: ${titulo}`, detalhes: { estilo, cores, frase: fiel.textos?.[0] ?? "sem frase" }, fiel: { cores, estilo, categoria, tags: [...tags, titulo], ...fiel } }));
  return g;
}, {}));
const inspiradas = deCeramica("inspiradas", "Cerâmica colorida");
const inspiradas2 = deCeramica("inspiradas2", "Cerâmica à mão");

/** Terceira leva: 5 variações bem próximas de cada uma das 20 fotos. Aqui, o que vale para as 5; em fotos.txt, o que é de cada uma. */
const LISO = "cerâmica de ateliê pintada à mão, formas simples, cores lisas e opacas, bordas suaves";
const FOTOS = {
  A: ["Estampa botânica de recortes de papel, chapada e sem contorno. Flores inteiras, enormes, de tamanhos variados. Nas duas pontas da faixa a cor de fundo termina em ondas redondas e fundas, como papel cortado à mão, nunca em linha reta.", "recorte de papel moderno, cores lisas e opacas", ["flores", "botânica"]],
  B: ["Estampa romântica pintada à mão, regular e bem alinhada, com cantos levemente arredondados.", LISO, ["romântica", "fofa"]],
  C: ["Estampa de listras e frutinhas. As listras são inteiras, de cima a baixo, com o mesmo espaço entre elas; as frutas cobrem a listra por completo.", LISO, ["listras", "frutas", "delicada"]],
  D: ["Serras em camadas que correm pela faixa inteira, na metade de baixo; toda a parte de cima é o branco liso da porcelana, vazio. Cada camada é uma silhueta de morros baixos e irregulares, de cor lisa, sem linha de contorno, com altura que varia ao longo da faixa. Nada de sol, árvore, nuvem ou bicho.", "silhuetas chapadas e minimalistas, sem contorno", ["montanhas", "minimalista", "natureza"], "Paisagens"],
  E: ["Listras verticais muito largas, de cima a baixo, com as bordas em ondas redondas e fundas, como uma fita em zigue-zague macio. Exatamente 14 listras iguais, bem encaixadas, com três ondas cada uma. Nas duas pontas, a faixa termina na própria borda ondulada da primeira e da última listra, nunca em linha reta. Nada mais.", LISO, ["ondas", "colorida", "moderna"]],
  F: ["Desenho minimalista em três andares por toda a faixa: a parte de cima lisa, uma única fita ondulada no meio, com cerca de 15% da altura, e a parte de baixo lisa. A fita tem espessura que varia de leve e ondas largas e suaves, de ponta a ponta. Nada mais: nenhum pontinho nem salpico.", LISO, ["minimalista", "ondas", "elegante"]],
  G: ["Faixas horizontais largas em ondas desencontradas, de duas cores alternadas que se encaixam, sem branco entre elas. Quatro ondas por faixa; cada faixa engrossa e afina ao longo da caneca, como areia molhada. Seis faixas de cima a baixo, que nas duas pontas terminam arredondadas e em comprimentos diferentes. Nada mais.", LISO, ["ondas", "moderna", "colorida"]],
  H: ["Estampa solta e divertida sobre branco, com muito respiro. No centro de cada metade, uma flor enorme, com cerca de 75% da altura, de cinco pétalas muito redondas como gomos de nuvem e uma bolinha de miolo. Entre as flores, bolas grandes bem espaçadas e, encostadas no alto, três ou quatro meias-bolas. Nenhum pontinho nem salpico.", LISO, ["flor", "bolinhas", "moderna"]],
  I: ["Desenho abstrato de traço muito grosso e uniforme, de pontas redondas, sobre branco. Os traços preenchem a faixa com vãos brancos da mesma largura do traço, sem se tocar.", "pincel grosso de uma cor só, chapado, à moda do design moderno", ["abstrata", "moderna", "minimalista"]],
  J: ["Desenho abstrato e orgânico: traços muito grossos de pontas redondas, que serpenteiam em S e em U, e dois ou três anéis ovais. Entre eles, manchas redondas lisas, algumas meio escondidas atrás de um traço. Vãos largos. Nenhum pontinho nem salpico.", LISO, ["abstrata", "orgânica", "boho"]],
  K: ["A caneca inteira é o rosto. A faixa toda é pintada com a cor de fundo, de uma ponta à outra e de cima a baixo, e nas duas pontas a cor termina em ondas redondas. Direto sobre essa cor há só olhos e boca, bem grandes: nenhuma bola, círculo, cabeça, corpo, contorno de rosto, raio, estrela ou enfeite. São duas expressões, uma no centro de cada metade, cada uma com cerca de 65% da altura da faixa; o meio da faixa fica só com a cor. Formas lisas, sem contorno branco em volta.", "traços de rosto minimalistas e chapados, linha preta uniforme", ["carinha", "divertida", "emoji"], "Engraçadas"],
  L: ["A caneca branca inteira é o rosto. Direto sobre o branco há só olhos e boca, bem grandes, em traço preto grosso, uniforme e de pontas redondas: nenhuma bola, círculo, cabeça, corpo, estrela, raio, coração solto ou enfeite em volta. São duas expressões, uma no centro de cada metade, cada uma com cerca de 70% da altura da faixa; a boca é larga e domina o rosto. O meio da faixa fica vazio. Só preto e branco.", "traços de rosto de mangá em linha preta grossa, minimalista", ["carinha", "divertida", "preto e branco"], "Engraçadas"],
  M: ["Formas soltas de traço grosso sobre branco, bem espaçadas e viradas para lados diferentes: anéis redondos, barrinhas curtas de pontas quadradas, minhocas em S e vírgulas. Cerca de vinte e duas formas, nenhuma encostada na outra.", LISO, ["formas", "moderna", "alegre"]],
  N: ["Pinceladas grandes e simples, com bastante respiro, de tinta lisa e opaca. Nenhum pontinho nem salpico.", LISO, ["abstrata", "pincel", "moderna"]],
  O: ["Desenho minimalista: duas faixas horizontais lisas e retas, coladas uma na outra, que correm pela caneca inteira na metade de cima, cada uma com cerca de 22% da altura. Tudo abaixo é branco liso, com exatamente DOIS corações pequenos iguais, pintados à mão: um a 25% da largura da faixa e o outro a 75%. O meio da faixa, embaixo, fica vazio.", LISO, ["minimalista", "coração", "elegante"]],
  P: ["Estampa artesanal de traço simples e firme, regular por toda a faixa.", LISO, ["artesanal", "traço", "moderna"]],
  Q: ["Estampa geométrica escandinava dos anos 60, precisa e regular, de encaixe perfeito, formas grandes. Nenhuma linha de contorno.", "design gráfico escandinavo dos anos 60, chapado e geométrico", ["geométrica", "retrô", "anos 60"]],
  R: ["Formas orgânicas grandes e chapadas, como pétalas e folhas cortadas: gotas gordas, meias-pétalas, folhas largas de uma ponta só e pares de pétalas unidos na base como um coração aberto. Umas catorze formas inclinadas, com vãos claros largos e parecidos entre elas; vizinhas nunca têm a mesma cor.", "recorte de papel moderno, cores lisas e opacas, sem contorno", ["abstrata", "colorida", "moderna"]],
  S: ["Faixas horizontais pintadas no torno, lisas, retas e contínuas, que dão a volta na caneca. Só faixas, nenhuma figura.", LISO, ["listras", "elegante", "praia"]],
  T: ["Estampa delicada pintada à mão, regular e bem alinhada, com jeito de louça artesanal.", LISO, ["corações", "delicada", "fofa"]],
};
const fotos = Object.values(linhas("fotos").reduce((g, [foto, titulo, cores, tag, desenho]) => {
  const [comum, estilo, tags, categoria = "Desenhos Diversos"] = FOTOS[foto];
  (g[foto] ??= []).push(tema({ titulo, estilo, resumo: `Cerâmica de ateliê: ${titulo}`, detalhes: { estilo, cores, frase: "sem frase" },
    fiel: { padrao: "faixa", cores, estilo, categoria, tags: [...tags, tag, titulo], desenho: `${comum} ${desenho}` } }));
  return g;
}, {}));

/** Os grupos se alternam na fila, para a loja receber um pouco de cada a cada dia. */
const grupos = [catolicas, motivacionais, engracadas, padroes];
const alternar = (lista) => lista.flatMap((g) => g.map((t, i) => ({ t, lugar: (i + 0.5) / g.length }))).sort((a, b) => a.lugar - b.lugar).map(({ t }) => t);
// node montar.mjs presentes: só as canecas de presente; inspiradas e inspiradas2: as da cerâmica colorida; fotos: 5 de cada uma das 20 fotos; sem nada, as quatro primeiras coleções
console.log(JSON.stringify(alternar({ presentes: [presentesProfissoes, presentesPessoas], inspiradas, inspiradas2, fotos }[process.argv[2]] ?? grupos)));
