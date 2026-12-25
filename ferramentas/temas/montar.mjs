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

/** Os grupos se alternam na fila, para a loja receber um pouco de cada a cada dia. */
const grupos = [catolicas, motivacionais, engracadas, padroes];
const naOrdem = grupos.flatMap((g) => g.map((t, i) => ({ t, lugar: (i + 0.5) / g.length }))).sort((a, b) => a.lugar - b.lugar).map(({ t }) => t);
console.log(JSON.stringify(naOrdem));
