// Modelos de caneca de empresa que o robô cria (caneca-robo): uma marca inventada, com logo, contato genérico e o outro lado pronto.
// Cada modelo é um rascunho da tela de empresas: o cliente abre, troca pelos dados dele e o resto fica igual. Usado na loja, no admin, no servidor e nas fotos.

import { ESTILOS, LETRAS, normalizarMarca } from "./arte-empresa.js";
import { ENFEITES, TRACOS } from "./artes-prontas.js";
import { AREAS } from "./temas-empresas.js";

/** Contato genérico: ninguém atende nem abre. */
export const CONTATO = { telefone: "(00) 00000-0000", site: "suaempresa.com.br", instagram: "@suaempresa" };
/** Os jeitos de montar a caneca, que o robô alterna. `arte`: o que a IA desenha para o lado 2, se desenha. */
export const FORMATOS = {
  frase: { nome: "Logo de um lado, frase do outro", lado2: "tema", contato: false },
  contato: { nome: "Logo de um lado, contato do outro", lado2: "contato", contato: true },
  profissao: { nome: "Logo e arte da profissão", lado2: "arte", arte: "area", contato: true },
  equipe: { nome: "Logo e o nome de cada pessoa", lado2: "arte", arte: "enfeite", contato: false, nomes: true },
  cidade: { nome: "Logo e a sua cidade", lado2: "arte", arte: "cidade", contato: true },
  qr: { nome: "Logo de um lado, QR Code do outro", lado2: "qr", contato: true },
  agradecer: { nome: "Logo e uma frase para o cliente", lado2: "arte", arte: "enfeite", contato: true },
};
/** Cidades que o robô usa nos modelos: conhecidas de todo mundo. */
export const CIDADES_DOS_MODELOS = [
  ["sp-sao-paulo", "São Paulo", "SP"], ["rj-rio-de-janeiro", "Rio de Janeiro", "RJ"], ["mt-cuiaba", "Cuiabá", "MT"], ["ba-salvador", "Salvador", "BA"], ["pr-curitiba", "Curitiba", "PR"], ["mg-belo-horizonte", "Belo Horizonte", "MG"],
  ["pe-recife", "Recife", "PE"], ["sc-florianopolis", "Florianópolis", "SC"], ["go-goiania", "Goiânia", "GO"], ["ce-fortaleza", "Fortaleza", "CE"], ["rs-porto-alegre", "Porto Alegre", "RS"], ["df-brasilia", "Brasília", "DF"], ["am-manaus", "Manaus", "AM"], ["pa-belem", "Belém", "PA"],
];
/** A cor de cada marca: escolhida aqui porque a IA, sozinha, repete quase sempre a mesma. */
export const CORES_DAS_MARCAS = ["#0f766e", "#c2410c", "#1d4ed8", "#a61b1b", "#166534", "#7c2d6b", "#1d3557", "#b45309", "#0e7490", "#9d174d", "#4d5d1e", "#5b3a29", "#4338ca", "#262626"];
const AGRADECER = ["Obrigado por fazer parte", "Café, trabalho e gratidão", "Obrigado pela confiança"];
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
  const um = (lista) => lista[Math.floor(sortear() * lista.length)], usar = (campo, lista) => menosUsado(lista, feitos.map((f) => f?.[campo]), sortear);
  const formato = usar("formato", Object.keys(FORMATOS)), qual = usar("area", AREAS.map((a) => a.id)), area = AREAS.find((a) => a.id === qual), { arte } = FORMATOS[formato];
  return {
    formato, area: area.id, estilo: usar("estilo", Object.keys(ESTILOS)), letra: usar("letra", Object.keys(LETRAS)), cor: usar("cor", CORES_DAS_MARCAS),
    desenho: um(area.desenhos), frase: um(["equipe", "agradecer"].includes(formato) ? AGRADECER : area.frases),
    ...(arte && { arte, traco: usar("traco", Object.keys(TRACOS)), chave: arte === "area" ? area.id : arte === "cidade" ? usar("chave", CIDADES_DOS_MODELOS.map(([c]) => c)) : usar("chave", ENFEITES_DO_DIA) }),
  };
}

/** O rascunho pronto. `marca`: { nome, faz, pessoa } da IA; `logoComNome`: a logo já traz o nome escrito. */
export function montarModelo(id, pauta, marca, { arteId = "", logoComNome = true } = {}) {
  const f = FORMATOS[pauta.formato], area = AREAS.find((a) => a.id === pauta.area), cidade = CIDADES_DOS_MODELOS.find(([c]) => c === pauta.chave);
  const daMarca = { nome: logoComNome ? "" : marca.nome, faz: marca.faz, registro: area.registro ? `${area.registro.split(" ")[0]} 00000` : "", ...(f.contato ? CONTATO : { telefone: "", site: "", instagram: "" }) };
  if (pauta.formato === "frase" || pauta.formato === "equipe") daMarca.faz = daMarca.registro = ""; // só a logo, grande
  return normalizarMarca({
    ...daMarca, area: area.id, modo: "logo", semFundo: true, tamanho: 100, lado2: f.lado2, estilo: pauta.estilo, letra: pauta.letra, cor: pauta.cor, desenho: pauta.desenho, qr: "site", chamada: CHAMADAS[area.id] ?? "Fale com a gente",
    escrita: f.nomes ? "nomes" : "frase", letraDoNome: { classica: "elegante", amigavel: "alegre", forte: "manuscrita", moderna: "elegante" }[pauta.letra],
    frase: cidade ? `Feito com carinho em ${cidade[1]}` : pauta.frase, fraseDoNome: f.nomes ? pauta.frase : "",
    ...(f.arte && { arte: f.arte, traco: pauta.traco, arteId, ...(f.arte === "enfeite" && { enfeite: pauta.chave }), ...(cidade && { cidade: cidade[0], nomeDaCidade: `${cidade[1]}, ${cidade[2]}` }) }),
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
