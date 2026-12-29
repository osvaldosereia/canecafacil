// Ajustes do robô de artes. Sem tela: serve para o admin e para as funções.

export const INTERVALOS = [1, 2, 3, 4, 6, 12, 24]; // horas
export const MAX_DIA = 300; // o ritmo cria até 72 por dia; a folga é para o botão de criar agora

export const MAX_EMPRESAS = 12; // modelos para empresas por dia, além das outras artes
export const OPCOES_PADRAO = Object.freeze({ intervalo: 1, limite: MAX_DIA, empresas: 3, pedido: "", evitar: "" });

const inteiro = (v, min, max, padrao) => (Number.isFinite(Number(v)) && v !== "" && v !== null ? Math.round(Math.min(max, Math.max(min, Number(v)))) : padrao);
const texto = (v, maximo) => (typeof v === "string" ? v.trim().slice(0, maximo) : "");

/** Completa e confere os ajustes; o que vier errado vira o padrão. */
export function normalizarOpcoes(o) {
  const p = OPCOES_PADRAO;
  return {
    intervalo: INTERVALOS.includes(Number(o?.intervalo)) ? Number(o.intervalo) : p.intervalo,
    limite: inteiro(o?.limite, 1, MAX_DIA, p.limite), empresas: inteiro(o?.empresas, 0, MAX_EMPRESAS, p.empresas),
    pedido: texto(o?.pedido, 1000), evitar: texto(o?.evitar, 500),
  };
}

/** Ritmo acelerado, por um tempo: vale até `acelerado_ate`, e depois volta sozinho ao intervalo e ao limite dos ajustes. */
export const ACELERADO = Object.freeze({ minutos: 20, porDia: MAX_DIA });
export const acelerado = (ate, agora = Date.now()) => Boolean(ate) && new Date(ate).getTime() > agora;
/** De quantos em quantos minutos sai uma arte e quantas cabem no dia, agora. */
export const ritmo = (opcoes, ate, agora) => (acelerado(ate, agora) ? ACELERADO : { minutos: opcoes.intervalo * 60, porDia: opcoes.limite });

/** Quantos modelos de empresa já deveriam ter saído hoje: com 3 por dia, um depois da meia-noite, um depois das 8 e um depois das 16, no horário de Brasília. */
export function empresasDevidas(porDia, agora = Date.now()) {
  const minutos = ((Math.floor(agora / 60e3) - 180) % 1440 + 1440) % 1440;
  return porDia > 0 ? Math.floor((minutos * porDia) / 1440) + 1 : 0;
}

/** Custo de cada arte criada, medido em dezembro de 2026: imagem low com inspiração anexada e a leitura dela. */
export const DOLARES_POR_ARTE = 0.033;
export const artesPorDia = ({ intervalo, limite }) => Math.min(limite, Math.floor(24 / intervalo));

export const MAX_POR_IDEIA = 20;
export const MAX_IDEIAS = 2000;
/** O que a equipe pode dizer de cada tema, tudo opcional: [rótulo, tamanho máximo, exemplo]. */
export const DETALHES = {
  falta: ["O que não pode faltar", 240, "Ex.: o barco, a vara e o peixe"],
  estilo: ["Estilo do desenho", 120, "Ex.: aquarela, cordel, quadrinhos"],
  cores: ["Cores", 120, "Ex.: azul e laranja de fim de tarde, fundo claro"],
  frase: ["Frase", 240, "Ex.: engraçada e curta, ou a frase exata"],
  posicao: ["Posição", 240, "Ex.: desenho do lado esquerdo e frase do lado direito"],
  troca: ["O que o cliente troca", 40],
  outras: ["Outras orientações", 700, "Qualquer outra coisa que o robô deva seguir ou evitar"],
};
/** As escolhas de "O que o cliente troca"; vazio deixa o robô decidir. */
export const TROCAS_DO_TEMA = { nada: "Nada, arte pronta", nome: "O nome", "foto e nome": "A foto e o nome", frase: "A frase", "nome e data": "O nome e a data" };

export function normalizarDetalhes(d) {
  const limpos = Object.fromEntries(Object.entries(DETALHES).map(([c, [, maximo]]) => [c, texto(d?.[c], maximo)]).filter(([, v]) => v));
  if (!TROCAS_DO_TEMA[limpos.troca]) delete limpos.troca;
  return limpos;
}
/** O texto que a IA lê, uma linha por campo preenchido. */
export const orientacoesDe = (detalhes) => Object.entries(DETALHES).filter(([c]) => detalhes[c]).map(([c, [rotulo]]) => `${rotulo}: ${c === "troca" ? TROCAS_DO_TEMA[detalhes.troca].toLowerCase() : detalhes[c]}`).join("\n");

/**
 * Como anda cada tema da equipe. `artes`: [{ pedida, situacao, estrategia }]. As que falharam não contam, mas há um limite de tentativas.
 * `estrategias`: ganha `feita` e `tentadas`; `planejar`: quantas estratégias ainda faltam pensar.
 */
export function andamento(ideias, artes) {
  const boa = (a) => a.situacao !== "reprovada" && a.situacao !== "falhou";
  return ideias.map((i) => {
    const dela = artes.filter((a) => a.pedida === i.id);
    const feitas = dela.filter(boa).length;
    const estrategias = (i.estrategias ?? []).map((e) => { const suas = dela.filter((a) => a.estrategia === e.id); return { ...e, feita: suas.some(boa), tentadas: suas.length }; });
    const situacao = feitas >= i.quantas ? "completa" : dela.length >= i.quantas * 2 + 2 ? "esgotada" : i.ativa ? "na fila" : "pausada";
    return { ...i, feitas, tentadas: dela.length, situacao, estrategias, planejar: Math.max(0, i.quantas - feitas - estrategias.filter((e) => !e.feita).length) };
  });
}

/** O próximo tema: o que tem menos tentativas, para alternar entre eles; no empate, o mais antigo. */
export const proximaIdeia = (ideias, artes) => andamento(ideias, artes).filter((i) => i.situacao === "na fila").sort((a, b) => a.tentadas - b.tentadas)[0] ?? null;
/** A próxima estratégia de um tema (vindo de `andamento`): a menos tentada das que ainda não deram arte. */
export const proximaEstrategia = (ideia) => ideia.estrategias.filter((e) => !e.feita).sort((a, b) => a.tentadas - b.tentadas)[0] ?? null;
