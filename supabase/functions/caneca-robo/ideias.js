// A cabeça do robô: sorteia o tema, pede a ideia à IA e confere a arte pronta. Sem rede: dá para testar.

import { BIBLIOTECA } from "../../../site/lib/comandos.js";
import { OPCOES_PADRAO } from "../../../site/lib/robo.js";
import { TIPOS, normalizarCampos, normalizarTags } from "../../../site/lib/modelo.js";

const DIA = 864e5;
/** Quantos dias antes de uma data ela começa a entrar no sorteio. */
const ANTES = 45;
const PESOS = { Profissões: 20, "Amor e família": 20, Pets: 16, "Hobbies e paixões": 16, Infantil: 10, "Fé e espiritualidade": 8, "Festas e brindes": 10 };
/** O que o cliente vai poder trocar, nas artes personalizáveis. */
const TROCAS = [
  [45, ["nome"], "um NOME de pessoa ou de pet em destaque"],
  [22, ["personagem", "nome"], "o PERSONAGEM (o cliente manda a foto da pessoa ou do pet) e um NOME"],
  [10, ["frase"], "a FRASE principal"],
  [8, ["nome", "data"], "um NOME e uma DATA ou número"],
];
/** Jeitos de contar uma ideia: dentro da mesma ideia da equipe, cada arte usa um. */
const JEITOS = [
  "uma cena do dia a dia, com começo e fim, atravessando a faixa", "frase grande como protagonista, com letras trabalhadas e poucos desenhos em volta",
  "um personagem só, muito expressivo, em destaque", "um bicho fazendo coisa de gente", "coleção de objetos do assunto, bem arrumados, como uma prancha ilustrada",
  "visto bem de perto: um detalhe do assunto ocupando a faixa inteira", "paisagem ou lugar que lembra o assunto", "duas metades que se completam: pergunta de um lado, resposta do outro",
  "selo ou emblema central, como um rótulo", "dupla ou turma interagindo", "o assunto em miniatura, num mundo pequenino", "símbolo simples e elegante, com bastante respiro",
];
// a IA repete sempre os mesmos nomes: o programa sorteia
const NOMES = "Ana Alice Antônio Arthur Beatriz Benício Bento Camila Caio Carla César Clara Cláudia Daniel Davi Débora Eduardo Elisa Enzo Fernanda Francisco Gabriela Gustavo Heitor Helena Heloísa Iara Isabela Ísis João Jorge José Júlia Larissa Laura Leandro Letícia Lívia Lorena Lucas Luísa Manuela Marcelo Marcos Maria Mariana Mateus Miguel Murilo Natália Nina Otávio Patrícia Paulo Pedro Rafael Raquel Renata Ricardo Rosa Samuel Sandra Sofia Sônia Tânia Téo Tiago Valentina Vera Vicente Vitória Yasmin".split(" ");
const NOMES_DE_PET = "Amora Bidu Belinha Bolota Cacau Chico Farofa Fred Frida Jade Jujuba Lola Luna Mel Meg Nico Paçoca Pipoca Pingo Pretinha Romeu Simba Tapioca Thor Tobias Zeca Zoe".split(" ");
// dependem de uma foto, de marca, de time ou de um texto que só o cliente tem
const FORA = new Set(["Pet da foto", "Séries e filmes", "Torcedor", "Seleção brasileira feminina", "Brinde de empresa", "Aniversário de empresa",
  "Boas-vindas à equipe", "Alfabeto e números", "Para colorir", "Pixel art"]);
const comandos = (grupo) => BIBLIOTECA.filter((c) => c.grupo === grupo && !FORA.has(c.nome));

function pascoa(ano) {
  const [a, b, c] = [ano % 19, Math.floor(ano / 100), ano % 100];
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(ano, Math.floor(n / 31) - 1, (n % 31) + 1);
}
const domingo = (ano, mes, qual) => Date.UTC(ano, mes, 1 + ((7 - new Date(Date.UTC(ano, mes, 1)).getUTCDay()) % 7) + 7 * (qual - 1));

/** Datas comemorativas que estão chegando: nomes de comandos da biblioteca. */
export function datasPerto(hoje) {
  const agora = +hoje;
  const datas = (ano) => [
    ["Ano Novo", Date.UTC(ano, 0, 1)], ["Volta às aulas", Date.UTC(ano, 1, 5)], ["Carnaval", pascoa(ano) - 47 * DIA], ["Dia da Mulher", Date.UTC(ano, 2, 8)],
    ["Páscoa", pascoa(ano)], ["Dia do Trabalhador", Date.UTC(ano, 4, 1)], ["Dia das Mães", domingo(ano, 4, 2)],
    ["Dia dos Namorados", Date.UTC(ano, 5, 12)], ["Dia dos Namorados divertido", Date.UTC(ano, 5, 12)], ["Festa Junina", Date.UTC(ano, 5, 24)],
    ["Dia do Amigo", Date.UTC(ano, 6, 20)], ["Dia dos Avós", Date.UTC(ano, 6, 26)], ["Dia dos Pais", domingo(ano, 7, 2)], ["Dia da Secretária", Date.UTC(ano, 8, 30)],
    ["Dia das Crianças", Date.UTC(ano, 9, 12)], ["Dia dos Professores", Date.UTC(ano, 9, 15)], ["Halloween", Date.UTC(ano, 9, 31)],
    ...["Natal clássico", "Natal cristão", "Natal fofo", "Natal tropical", "Natal em família"].map((n) => [n, Date.UTC(ano, 11, 25)]),
  ];
  const ano = new Date(agora).getUTCFullYear();
  // com menos de 5 dias, a caneca não chega a tempo
  return [...datas(ano), ...datas(ano + 1)].filter(([, d]) => d - agora >= 5 * DIA && d - agora <= ANTES * DIA).map(([nome]) => nome);
}

function comPeso(lista, peso, acaso) {
  let r = acaso() * lista.reduce((s, x) => s + peso(x), 0);
  return lista.find((x) => (r -= peso(x)) < 0) ?? lista.at(-1);
}
const um = (lista, acaso) => lista[Math.floor(acaso() * lista.length)];

/**
 * Quem sorteia é o programa, e não a IA, que tende a repetir sempre as mesmas ideias.
 * `recentes`: sorteios anteriores, do mais novo para o mais antigo: tema e estilo só voltam depois de um tempo.
 * `opcoes`: os ajustes do admin (site/lib/robo.js). `pedida`: a ideia da equipe, no lugar do tema; `irmas`: os sorteios das artes que ela já teve.
 */
export function sortear({ hoje = new Date(), recentes = [], opcoes = OPCOES_PADRAO, acaso = Math.random, pedida = null, irmas = [] } = {}) {
  const usados = (chave, quantos) => new Set(recentes.slice(0, quantos).map((s) => s?.[chave]));
  const novos = (lista, usadas) => { const l = lista.filter((c) => !usadas.has(c.nome)); return l.length ? l : lista; };
  const temas = usados("tema", 60);
  const perto = datasPerto(hoje);
  const datas = comandos("Datas comemorativas").filter((c) => perto.includes(c.nome));
  let grupos = Object.keys(PESOS).filter((g) => opcoes.temas.includes(g));
  const comDatas = datas.length > 0 && opcoes.temas.includes("Datas comemorativas");
  if (!grupos.length && !comDatas) grupos = Object.keys(PESOS); // só datas, e nenhuma está perto
  const tema = pedida ? { nome: pedida.texto, texto: pedida.texto } : comDatas && (!grupos.length || acaso() < 0.3) ? um(novos(datas, usados("tema", 6)), acaso)
    : um(novos(comandos(comPeso(grupos, (g) => PESOS[g], acaso)), temas), acaso);
  const daIdeia = (chave) => irmas.map((s) => s?.[chave]);
  const estilo = um(novos(comandos("Estilo do desenho"), new Set([...usados("estilo", 15), ...daIdeia("estilo")])), acaso);
  const clima = um(novos(comandos("Luz e clima").slice(0, 9), new Set(daIdeia("clima"))), acaso);
  const jeito = pedida ? um(novos(JEITOS.map((nome) => ({ nome })), new Set(daIdeia("jeito"))), acaso).nome : "";
  const [, campos, troca] = acaso() * 100 < opcoes.personalizaveis ? comPeso(TROCAS, ([p]) => p, acaso) : [0, [], ""];
  const nomes = novos(NOMES.map((nome) => ({ nome })), usados("pessoa", 30)), pets = novos(NOMES_DE_PET.map((nome) => ({ nome })), usados("pet", 15));
  return { tema: tema.nome, estilo: estilo.nome, clima: clima.nome, jeito, campos, troca, pessoa: um(nomes, acaso).nome, pet: um(pets, acaso).nome, comandos: [tema.texto, estilo.texto, clima.texto] };
}

const lista = (items, mais = {}) => ({ type: "array", items, ...mais });
const objeto = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const T = { type: "string" };

/** Categorias da equipe em que o robô pode pôr as artes. */
export const categoriasDoRobo = (todas) => todas.filter((c) => !/famos|empresa|time/i.test(c));

export function pedidoDaIdeia({ sorteio, categorias, titulos, opcoes = OPCOES_PADRAO, irmas = [] }) {
  const { campos, troca } = sorteio;
  return {
    esquema: objeto({
      conceitos: lista(T), estilo_pedido: T, titulo: T, categoria: { type: "string", enum: categorias }, tags: lista(T), desenho: T, textos: lista(T),
      campos: lista(objeto({ tipo: { type: "string", enum: Object.keys(TIPOS).filter((t) => t !== "outro") }, rotulo: T, instrucao: T, atual: T })),
    }),
    texto: [
      "Você é diretor de criação de uma loja brasileira de canecas personalizadas para presente. Crie UMA caneca que alguém compraria na hora: uma ideia clara, com humor, afeto ou beleza, específica do dia a dia no Brasil, e nada genérica.",
      `SORTEIO DESTA CANECA\n- ${sorteio.jeito ? "Ideia do dono da loja" : "Tema"}: ${sorteio.comandos[0]}\n${sorteio.jeito ? `- Jeito de contar: ${sorteio.jeito}\n` : ""}- Estilo do desenho: ${sorteio.comandos[1]}\n- Clima: ${sorteio.comandos[2]}`,
      sorteio.jeito && "A IDEIA DO DONO MANDA: siga o assunto dela com fidelidade. Se ela pede uma frase, uma cor ou um detalhe, use. Se ela pede um estilo de desenho, escreva-o em \"estilo_pedido\", e ele vale no lugar do sorteado; se não pede, deixe vazio.",
      !sorteio.jeito && 'Deixe "estilo_pedido" vazio.',
      irmas.length > 0 && `ESTA IDEIA JÁ TEVE AS ARTES ABAIXO. A nova é outra caneca, para ficar ao lado delas na vitrine: mude a frase, a cena, os personagens, a composição e as cores. Nada de repetir a mesma piada com outras palavras.\n${irmas.map((i) => `- ${i.titulo}: ${i.desenho} Textos: ${(i.textos ?? []).join(" / ") || "nenhum"}`).join("\n")}`,
      campos.length
        ? `PERSONALIZÁVEL: o cliente vai trocar ${troca}. Desenhe a arte em volta disso, com o elemento grande e fácil de trocar. Em "campos", crie exatamente estes, nesta ordem: ${campos.join(", ")}. Em "atual", escreva o que está na arte: para nome, frase e data, o texto exato, que também entra em "textos" e aparece UMA vez só na arte; para personagem, quem está desenhado no exemplo, bem concreto (ex.: "menina de cabelo cacheado e óculos"), nunca "a foto do cliente". Se houver nome, use "${sorteio.pessoa}" para pessoa ou "${sorteio.pet}" para pet. "rotulo" é o nome do campo para o cliente (ex.: "Nome da professora") e "instrucao", uma dica curta para ele preencher.`
        : 'ARTE PRONTA: o cliente não troca nada. Deixe "campos" vazio.',
      campos.includes("personagem") && "O personagem é um só: uma pessoa ou um pet, grande, de rosto bem visível, de frente ou meio perfil, e separado do texto. Ele é a figura principal da cena, diga isso em \"desenho\". Se o tema for de bichos ou de brinquedos, o personagem é o pet ou a criança do cliente dentro desse mundo.",
      'EM "conceitos", escreva 4 ideias bem diferentes entre si, de uma linha. Depois desenvolva só a melhor nos outros itens.',
      'EM "desenho", descreva a arte em até 120 palavras: cena, personagens, onde fica cada coisa na faixa horizontal (metade esquerda e metade direita aparecem de lados diferentes da caneca), cores e tipo de letra. Pouca coisa e grande é melhor que muita coisa pequena.',
      'EM "textos", ponha cada texto da arte, exatamente como deve sair: português do Brasil correto, com acentos, no máximo 2 textos e 8 palavras em cada. A frase é original, natural, do jeito que se fala, e não um clichê. Pode ficar vazio se a arte for melhor sem texto e nada for personalizável por texto.',
      "Na faixa, rostos, personagens inteiros e letras ficam longe das bordas, principalmente das pontas esquerda e direita, que se encontram atrás da alça.",
      "TÍTULO: 2 a 5 palavras, como nome de produto, sem o nome de exemplo. TAGS: 4 a 8, minúsculas, que o cliente buscaria: para quem é, ocasião, assunto.",
      "PROIBIDO: personagens, filmes, séries, jogos, músicas, times, marcas, logotipos, produtos de marca, pessoas reais ou famosas, letras de música, citações de autores; palavrão, sexo, política, bebida ou cigarro para crianças, estereótipos ofensivos.",
      opcoes.pedido && `PEDIDO DO DONO DA LOJA (siga sempre que couber no tema): ${opcoes.pedido}`,
      opcoes.evitar && `O DONO DA LOJA NÃO QUER: ${opcoes.evitar}`,
      titulos.length > 0 && "JÁ EXISTEM NA LOJA (faça algo diferente destas):\n" + titulos.map((t) => `- ${t}`).join("\n"),
    ].filter(Boolean).join("\n\n"),
  };
}

const letras = (t) => String(t).toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Arruma a ideia da IA; lança erro se não dá para usar. */
export function lerIdeia(r, { sorteio, categorias }) {
  const curto = (v, n) => String(v ?? "").trim().slice(0, n);
  const ideia = {
    titulo: curto(r.titulo, 60), estilo: sorteio.jeito ? curto(r.estilo_pedido, 200) : "", categoria: categorias.includes(r.categoria) ? r.categoria : "", tags: normalizarTags(r.tags),
    desenho: curto(r.desenho, 1500), textos: (r.textos ?? []).map((t) => curto(t, 120)).filter(Boolean).slice(0, 4),
  };
  if (!ideia.titulo || !ideia.desenho) throw new Error("A ideia veio incompleta.");
  const campos = sorteio.campos.map((tipo) => (r.campos ?? []).find((c) => c.tipo === tipo));
  if (campos.some((c) => !c?.atual)) throw new Error("A ideia veio sem a parte personalizável.");
  for (const c of campos) {
    if (TIPOS[c.tipo].letras && !ideia.textos.some((t) => letras(t).includes(letras(c.atual)))) ideia.textos.push(curto(c.atual, 120));
  }
  ideia.campos = normalizarCampos(campos.map((c, i) => ({ ...c, id: `r${i + 1}`, obrigatorio: c.tipo !== "personagem" || campos.length === 1, resposta: "ambos", area: null })));
  return ideia;
}

/** O que vai junto dos comandos no prompt da arte. */
export const instrucoesDaArte = ({ desenho, textos }) => [desenho,
  textos.length ? `Textos da arte, exatamente assim, uma vez cada, e nenhum outro: ${textos.map((t) => `"${t}"`).join(" e ")}` : "Sem nenhum texto",
  "Personagens e elementos originais, sem marcas, logotipos, famosos ou personagens conhecidos"].join(". ");

/** `irmas`: quantas artes da mesma ideia vão junto, depois da nova, para comparar. */
export function pedidoDaRevisao(ideia, irmas = 0) {
  const caixa = objeto({ campo: { type: "integer" }, x1: { type: "integer" }, y1: { type: "integer" }, x2: { type: "integer" }, y2: { type: "integer" } });
  const sim = { type: "boolean" };
  return {
    esquema: objeto({ texto_lido: lista(T), problemas: lista(T), cortado: sim, marca_ou_famoso: sim, defeito_no_desenho: sim, e_so_a_arte: sim, nota: { type: "integer" }, areas: lista(caixa), parecida: sim }),
    texto: [
      "Você é o revisor exigente de uma gráfica. A PRIMEIRA imagem é a arte plana que será impressa em volta de uma caneca. Só passa o que um cliente pagaria para ter.",
      '1. "texto_lido": antes de tudo, copie cada texto da imagem letra por letra, como está DESENHADO, com os erros que tiver. Não corrija.',
      '2. "cortado": algum texto ou rosto principal está cortado pela borda, ou um personagem perdeu uma parte de um jeito que parece erro? Retrato da cintura para cima, orelha encostando no alto e enfeites que saem pela borda são normais. "defeito_no_desenho": há membros a mais ou faltando, rosto deformado, letras quebradas ou partes borradas? "marca_ou_famoso": aparece marca, logotipo, time, personagem conhecido ou pessoa famosa? "e_so_a_arte": é só a arte plana, sem desenho de caneca-produto, moldura de papel ou fundo de estúdio?',
      `3. "nota" de 0 a 10: beleza, clareza da ideia e vontade de comprar. 7 é boa para vender. A ideia era: ${ideia.titulo}. ${ideia.desenho}`,
      '4. "problemas": os defeitos que viu, em frases curtas. Vazio se não há.',
      ideia.campos.length
        ? `5. "areas": a caixa que cobre por inteiro cada item abaixo, sem pegar os vizinhos, em milésimos da imagem (0 a 1000; x da esquerda para a direita, y de cima para baixo). Não ponha o que não achar.\n${ideia.campos.map((c, i) => `campo ${i + 1}: ${TIPOS[c.tipo].letras ? "o texto" : "o personagem"} "${c.atual}"`).join("\n")}`
        : '5. "areas": vazio.',
      irmas > 0
        ? '6. "parecida": as outras imagens são artes que a loja já tem com o mesmo assunto. Servem só para esta pergunta. Um cliente diria que a primeira é quase igual a alguma delas, por ter a mesma cena, a mesma composição ou a mesma frase? Só o assunto em comum não conta.'
        : '6. "parecida": false.',
    ].join("\n\n"),
  };
}

const caixaBoa = (a) => a.x2 - a.x1 >= 20 && a.y2 - a.y1 >= 20;

/** Por que a arte não serve, ou "" se passou. A escrita é conferida aqui, e não pela opinião da IA. */
export function motivoDaRecusa(ideia, r, notaMinima = OPCOES_PADRAO.nota) {
  const lido = ` ${letras((r.texto_lido ?? []).join(" "))} `;
  const errado = ideia.textos.find((t) => letras(t).split(" ").some((p) => !lido.includes(` ${p} `)));
  if (errado) return `Texto errado: era "${errado}" e saiu "${(r.texto_lido ?? []).join(" / ")}"`;
  if (!r.e_so_a_arte) return "Não é só a arte plana";
  if (r.marca_ou_famoso) return "Parece ter marca, personagem ou pessoa conhecida";
  if (r.parecida) return "Parecida demais com outra arte da mesma ideia";
  if (r.cortado) return "Tem parte importante cortada";
  if (r.defeito_no_desenho) return "Defeito no desenho" + (r.problemas?.[0] ? `: ${r.problemas[0]}` : "");
  const falta = (ideia.campos ?? []).find((c, i) => !(r.areas ?? []).some((a) => a.campo === i + 1 && caixaBoa(a)));
  if (falta) return `Não apareceu na arte o que o cliente troca: ${falta.rotulo}`;
  return r.nota >= notaMinima ? "" : `Nota ${r.nota}` + (r.problemas?.[0] ? `: ${r.problemas[0]}` : "");
}

/** Põe nos campos o lugar que o revisor achou, com uma folga em volta. */
export function camposComLugar(campos, areas = []) {
  const entre = (v) => Math.min(1, Math.max(0, v));
  return campos.map((c, i) => {
    const a = areas.find((x) => x.campo === i + 1 && caixaBoa(x));
    if (!a) return c;
    const [x, y] = [entre(a.x1 / 1000 - 0.02), entre(a.y1 / 1000 - 0.03)];
    return { ...c, area: { x, y, w: entre(a.x2 / 1000 + 0.02) - x, h: entre(a.y2 / 1000 + 0.03) - y } };
  });
}
