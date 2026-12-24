// Ajustes do robô de artes. Sem tela: serve para o admin e para as funções.

import { semAcento } from "./texto.js";

/** Temas que têm uma lista de assuntos pronta na biblioteca de comandos. A equipe pode tirar qualquer um e incluir outros. */
export const TEMAS = ["Amor e família", "Profissões", "Pets", "Hobbies e paixões", "Infantil", "Fé e espiritualidade", "Festas e brindes", "Datas comemorativas"];
export const INTERVALOS = [1, 2, 3, 4, 6, 12, 24]; // horas
export const NOTAS = { 6: "Aceitar mais artes", 7: "Normal", 8: "Só as muito boas" };
export const MAX_DIA = 24;
export const MAX_TEMAS = 40;

export const OPCOES_PADRAO = Object.freeze({ intervalo: 1, limite: MAX_DIA, personalizaveis: 85, nota: 7, lista: TEMAS, temas: TEMAS, pedido: "", evitar: "", pesquisar: true });

const inteiro = (v, min, max, padrao) => (Number.isFinite(Number(v)) && v !== "" && v !== null ? Math.round(Math.min(max, Math.max(min, Number(v)))) : padrao);
const texto = (v, maximo) => (typeof v === "string" ? v.trim().slice(0, maximo) : "");

/** Os temas da loja, sem repetir; o nome de um original volta a ser o original, mesmo escrito sem acento. */
function listaDeTemas(lista) {
  const nomes = (Array.isArray(lista) ? lista : TEMAS).map((t) => texto(t, 60).replace(/\s+/g, " ")).filter((t) => t.length > 1)
    .map((t) => TEMAS.find((o) => semAcento(o) === semAcento(t)) ?? t);
  const unicos = nomes.filter((t, i) => nomes.findIndex((o) => semAcento(o) === semAcento(t)) === i).slice(0, MAX_TEMAS);
  return unicos.length ? unicos : [...TEMAS];
}

/** Completa e confere os ajustes; o que vier errado vira o padrão. */
export function normalizarOpcoes(o) {
  const p = OPCOES_PADRAO;
  const lista = listaDeTemas(o?.lista);
  const temas = lista.filter((t) => Array.isArray(o?.temas) && o.temas.includes(t));
  return {
    intervalo: INTERVALOS.includes(Number(o?.intervalo)) ? Number(o.intervalo) : p.intervalo,
    limite: inteiro(o?.limite, 1, MAX_DIA, p.limite),
    personalizaveis: inteiro(o?.personalizaveis, 0, 100, p.personalizaveis),
    nota: NOTAS[o?.nota] ? Number(o.nota) : p.nota,
    lista, temas: temas.length ? temas : [...lista], // lista: os que existem; temas: os marcados
    pedido: texto(o?.pedido, 1000), evitar: texto(o?.evitar, 500), pesquisar: o?.pesquisar !== false,
  };
}

/** Custo de cada arte criada, medido em dezembro de 2026: imagem low, propostas, escolha e revisão. */
export const DOLARES_POR_ARTE = 0.028;
export const artesPorDia = ({ intervalo, limite }) => Math.min(limite, Math.floor(24 / intervalo));

export const MAX_POR_IDEIA = 20;
export const MAX_IDEIAS = 200;

/** Como anda cada ideia da equipe. `artes`: [{ pedida, situacao }]. Artes reprovadas não contam, mas há um limite de tentativas. */
export function andamento(ideias, artes) {
  return ideias.map((i) => {
    const dela = artes.filter((a) => a.pedida === i.id);
    const feitas = dela.filter((a) => a.situacao !== "reprovada" && a.situacao !== "falhou").length;
    const situacao = feitas >= i.quantas ? "completa" : dela.length >= i.quantas * 2 + 2 ? "esgotada" : i.ativa ? "na fila" : "pausada";
    return { ...i, feitas, tentadas: dela.length, situacao };
  });
}

/** A próxima ideia a usar: a que tem menos tentativas, para alternar entre elas; no empate, a mais antiga. */
export const proximaIdeia = (ideias, artes) => andamento(ideias, artes).filter((i) => i.situacao === "na fila").sort((a, b) => a.tentadas - b.tentadas)[0] ?? null;
