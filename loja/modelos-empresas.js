// Modelos de caneca de empresa que o robô cria (caneca-robo): uma marca inventada, com logo, contato genérico e o outro lado pronto.
// Cada modelo é um rascunho da tela de empresas: o cliente abre, troca pelos dados dele e o resto fica igual. Usado na loja, no admin, no servidor e nas fotos.

import { ESTILOS, LETRAS, normalizarMarca } from "./arte-empresa.js";
import { ENFEITES, TRACOS } from "./artes-prontas.js";
import { AREAS } from "./temas-empresas.js";

/** Contato genérico: ninguém atende nem abre. */
export const CONTATO = { telefone: "(00) 00000-0000", site: "suaempresa.com.br", instagram: "@suaempresa" };
/** O outro lado, que o robô alterna; o lado 1 é sempre a logo com os dados. `arte`: de onde vem o desenho da IA. */
export const FORMATOS = {
  cidade: { nome: "Homenagem à cidade", arte: "cidade" },
  frase: { nome: "Frase motivacional", arte: "enfeite" },
  quadrinhos: { nome: "Colaborador em quadrinhos, com nome", arte: "livre" },
};
/** Cidades que o robô usa nos modelos: conhecidas de todo mundo. */
export const CIDADES_DOS_MODELOS = [
  ["sp-sao-paulo", "São Paulo", "SP"], ["rj-rio-de-janeiro", "Rio de Janeiro", "RJ"], ["mt-cuiaba", "Cuiabá", "MT"], ["ba-salvador", "Salvador", "BA"], ["pr-curitiba", "Curitiba", "PR"], ["mg-belo-horizonte", "Belo Horizonte", "MG"],
  ["pe-recife", "Recife", "PE"], ["sc-florianopolis", "Florianópolis", "SC"], ["go-goiania", "Goiânia", "GO"], ["ce-fortaleza", "Fortaleza", "CE"], ["rs-porto-alegre", "Porto Alegre", "RS"], ["df-brasilia", "Brasília", "DF"], ["am-manaus", "Manaus", "AM"], ["pa-belem", "Belém", "PA"],
];
/** A cor de cada marca: escolhida aqui porque a IA, sozinha, repete quase sempre a mesma. */
export const CORES_DAS_MARCAS = ["#0f766e", "#c2410c", "#1d4ed8", "#a61b1b", "#166534", "#7c2d6b", "#1d3557", "#b45309", "#0e7490", "#9d174d", "#4d5d1e", "#5b3a29", "#4338ca", "#262626"];
export const MOTIVACIONAIS = ["Sonhe grande, comece hoje", "Um passo de cada vez", "Hoje vai dar certo", "Juntos a gente vai mais longe", "Todo dia é uma nova chance", "Acredite no seu trabalho", "Foco, força e café", "Seu esforço vale a pena", "Comece onde você está", "Coragem para começar, força para continuar", "Faça com amor, faça bem feito", "Grandes sonhos, pequenos passos"];
const DA_EQUIPE = ["Orgulho do nosso time", "Obrigado por fazer parte", "Aqui é time de verdade", "Faz parte dessa história"];
/** Quem aparece nos quadrinhos: a IA dá o nome, a roupa e a atividade. */
export const PESSOAS = ["mulher jovem negra de cabelo cacheado", "homem de meia-idade de barba grisalha", "mulher de cabelo preto liso e óculos", "homem jovem negro de cabelo curto", "mulher madura de cabelo grisalho curto", "homem jovem ruivo de barba curta", "mulher parda de cabelo castanho preso", "homem de traços orientais e cabelo preto", "mulher loira de cabelo na altura do ombro", "homem pardo, forte, de bigode"];
const CHAMADAS = { odontologia: "Agende a sua consulta", medicina: "Agende a sua consulta", fisioterapia: "Agende a sua avaliação", nutricao: "Agende a sua consulta", beleza: "Agende o seu horário", barbearia: "Agende o seu horário", veterinaria: "Agende uma visita", alimentacao: "Faça o seu pedido", obras: "Peça um orçamento", engenharia: "Peça um orçamento", advocacia: "Contato", psicologia: "Contato" };
const ENFEITES_DO_DIA = Object.keys(ENFEITES).filter((e) => !["natal", "festa"].includes(e)); // os de data ficam para quem pede

/** O menos usado da lista; no empate, um qualquer. */
function menosUsado(lista, usados, sortear) {
  const conta = lista.map((v) => usados.filter((u) => u === v).length), menor = Math.min(...conta), livres = lista.filter((_, i) => conta[i] === menor);
  return livres[Math.floor(sortear() * livres.length) % livres.length];
}
/**
 * O que o próximo modelo vai ser. `feitos`: os `pauta` dos anteriores, do mais novo para o mais antigo.
 * Área, formato, fundo e letra se revezam cada um no seu ritmo, para dois modelos seguidos não ficarem parecidos.
 */
export function proximaPauta(feitos, sortear = Math.random) {
  const usar = (campo, lista) => menosUsado(lista, feitos.map((f) => f?.[campo]), sortear), formato = usar("formato", Object.keys(FORMATOS)), traco = () => usar("traco", Object.keys(TRACOS).filter((t) => t !== "quadrinhos"));
  return {
    formato, area: usar("area", AREAS.map((a) => a.id)), estilo: usar("estilo", Object.keys(ESTILOS)), letra: usar("letra", Object.keys(LETRAS)), cor: usar("cor", CORES_DAS_MARCAS), arte: FORMATOS[formato].arte,
    ...{
      cidade: () => ({ traco: traco(), chave: usar("chave", CIDADES_DOS_MODELOS.map(([c]) => c)) }),
      frase: () => ({ traco: traco(), chave: usar("chave", ENFEITES_DO_DIA), frase: usar("frase", MOTIVACIONAIS) }),
      quadrinhos: () => ({ traco: "quadrinhos", quem: usar("quem", PESSOAS), frase: usar("frase", DA_EQUIPE) }),
    }[formato](),
  };
}

/** O rascunho pronto. `marca`: { nome, faz, pessoa, personagem } da IA; `logoComNome`: a logo já traz o nome escrito. */
export function montarModelo(id, pauta, marca, { arteId = "", logoComNome = true } = {}) {
  const area = AREAS.find((a) => a.id === pauta.area), cidade = CIDADES_DOS_MODELOS.find(([c]) => c === pauta.chave), nomes = pauta.formato === "quadrinhos";
  const daMarca = { nome: logoComNome ? "" : marca.nome, faz: marca.faz, registro: area.registro ? `${area.registro.split(" ")[0]} 00000` : "", ...CONTATO };
  return normalizarMarca({
    ...daMarca, area: area.id, modo: "logo", semFundo: true, tamanho: 100, lado2: "arte", estilo: pauta.estilo, letra: pauta.letra, cor: pauta.cor, qr: "site", chamada: CHAMADAS[area.id] ?? "Fale com a gente",
    escrita: nomes ? "nomes" : "frase", letraDoNome: { classica: "elegante", amigavel: "alegre", forte: "manuscrita", moderna: "elegante" }[pauta.letra],
    frase: cidade ? cidade[1] : nomes ? undefined : pauta.frase, fraseDoNome: nomes ? pauta.frase : "",
    arte: pauta.arte, traco: pauta.traco, arteId, ...(nomes && { ideia: marca.personagem }), ...(pauta.arte === "enfeite" && { enfeite: pauta.chave }), ...(cidade && { cidade: cidade[0], nomeDaCidade: `${cidade[1]}, ${cidade[2]}` }),
    exemplo: { modelo: id, logo: true, arteId, pessoa: marca.pessoa, ...daMarca },
  });
}

const PESSOAIS = ["nome", "faz", "registro", "telefone", "site", "instagram"];
/** O modelo com o que o cliente já tinha escrito no lugar do exemplo. `meus`: o que ele escreveu em qualquer modelo. */
export function usarModelo(atual, modelo, meus = {}) {
  const novo = normalizarMarca(modelo.dados), escritos = { ...meus };
  for (const k of PESSOAIS) if (atual[k].trim() && atual[k] !== atual.exemplo?.[k]) escritos[k] = atual[k];
  for (const k of PESSOAIS) if (novo[k] && escritos[k]) novo[k] = escritos[k];
  if (atual.modo === "nome" && escritos.nome) Object.assign(novo, { modo: "nome", nome: escritos.nome }); // não tem logo
  return { rascunho: normalizarMarca({ ...novo, lista: atual.lista }), meus: escritos };
}

export const logoDoModelo = (id) => `empresas/modelos/${id}-logo.webp`;
