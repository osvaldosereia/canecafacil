// A arte da IA no lado direito da caneca de empresas. O cliente escolhe e escreve, e a IA faz a arte inteira, já com o nome ou a frase dentro do desenho.
// O servidor lê o que saiu escrito e desenha de novo quando uma letra sai errada (caneca-loja/index.ts).
// O tipo “logo” é outra coisa: refaz a logo do cliente, igual e limpa, quando a que ele enviou está ruim. O lado esquerdo não leva desenho da IA.
// Os pedidos para a IA ficam no servidor (caneca-loja/artes.js).

import { AREAS } from "./temas-empresas.js";

export const AREA_DA_ARTE = { largura: 105, altura: 80 }; // em mm
export const MAX_IDEIA = 500;
export const ARTES_POR_DIA = 10; // por aparelho, contando as logos refeitas

/** A decoração em volta de um nome. */
export const ENFEITES = {
  floral: "Floral", folhagem: "Folhagens", aquarela: "Aquarela", dourado: "Dourado", geometrico: "Geométrico",
  tropical: "Tropical", ceu: "Céu e estrelas", cafe: "Café", divertido: "Divertido", retro: "Retrô",
};
export const ESTILOS_DA_FOTO = { desenho: "Desenho", realista: "Realista" };
/** O clima da arte feita a partir da foto. */
export const CLIMAS = {
  sorrindo: "Sorrindo", trabalhando: "Trabalhando", telefone: "Falando ao telefone no trabalho", celular: "Teclando no celular no trabalho", reuniao: "Em reunião", cafe: "Tomando café",
  animada: "Animada", comemorando: "Comemorando", cansada: "Cansada", pensativa: "Pensativa", dancando: "Dançando",
  academia: "Treinando na academia", correndo: "Correndo", pedalando: "Pedalando", bola: "Jogando bola", viajando: "Viajando",
};
/** Que frase a IA escreve quando a pessoa não tem uma. Em “outro”, ela conta o tema. */
export const FRASES = {
  motivacao: "Motivação", equipe: "Trabalho em equipe", sucesso: "Sucesso", gratidao: "Gratidão", fe: "Fé", profissao: "Amor pela profissão",
  boasvindas: "Boas-vindas", humor: "Bom humor", cafe: "Café", famosa: "Frase famosa", outro: "Outro tema",
};

const texto = (v, n) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n).trim() : "");
const um = (v, lista) => (typeof v === "string" && Object.hasOwn(lista, v) ? v : "");
/** Os tipos de arte. `imagem`: se leva uma imagem do cliente. `falta(p)`: o que impede de criar. */
export const TIPOS_DE_ARTE = {
  logo: { imagem: true, falta: () => false },
  soNome: { imagem: false, falta: (p) => !p.nome || !p.enfeite },
  pessoa: { imagem: true, falta: (p) => !p.nome || !p.estilo || !p.clima || (p.clima === "trabalhando" && p.trabalho.length < 3) },
  frase: { imagem: false, falta: (p) => p.frase.length < 3 && (!p.assunto || (p.assunto === "outro" && p.tema.length < 3)) },
  cidade: { imagem: false, falta: (p) => !/^[\p{L}][\p{L}' .-]+, [A-Z]{2}$/u.test(p.cidade) },
  imagem: { imagem: true, falta: () => false },
};
/** Confere o que o site pediu; null se falta alguma coisa. */
export function lerPedidoDeArte(p) {
  if (!Object.hasOwn(TIPOS_DE_ARTE, p?.tipo ?? "")) return null;
  const { imagem, falta } = TIPOS_DE_ARTE[p.tipo], imagens = Array.isArray(p.imagens) ? p.imagens.length : 0;
  const lido = {
    tipo: p.tipo, area: AREAS.find((a) => a.id === p.area)?.nome ?? "", imagens, proporcao: Math.min(3, Math.max(1 / 3, Number(p.proporcao) || 1)), pedido: texto(p.pedido, MAX_IDEIA),
    nome: texto(p.nome, 30), enfeite: um(p.enfeite, ENFEITES), estilo: um(p.estilo, ESTILOS_DA_FOTO), clima: um(p.clima, CLIMAS), trabalho: texto(p.trabalho, 80),
    frase: texto(p.frase, 90), assunto: um(p.assunto, FRASES), tema: texto(p.tema, 160), evitar: (Array.isArray(p.evitar) ? p.evitar : []).map((f) => texto(f, 90)).filter(Boolean).slice(0, 8),
    cidade: texto(p.cidade, 60), escrever: texto(p.escrever, 60),
  };
  return imagens !== (imagem ? 1 : 0) || falta(lido) ? null : lido;
}
/** Onde o arquivo da arte fica, a partir do código dela. */
export const idDeArte = (v) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : "");
export const arquivoDaArte = (id) => `empresas/${id}.webp`;
