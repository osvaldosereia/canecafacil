// A cabeça do robô, como uma pequena agência. Sem rede: dá para testar.
// A equipe escreve o tema e as orientações. O estrategista analisa e traça um caminho diferente para cada arte pedida, com o que o cliente
// vai trocar; o criador faz propostas completas dentro do caminho da vez;
// o diretor de arte compara com a vitrine, escolhe e fecha uma; o revisor confere a arte pronta.

import { BIBLIOTECA } from "../../../site/lib/comandos.js";
import { OPCOES_PADRAO } from "../../../site/lib/robo.js";
import { TIPOS, normalizarCampos, normalizarTags } from "../../../site/lib/modelo.js";

/** O que o cliente vai poder trocar em cada arte. */
export const TROCAS = {
  nada: [[], ""],
  nome: [["nome"], "um NOME de pessoa ou de pet em destaque"],
  "foto e nome": [["personagem", "nome"], "o PERSONAGEM (o cliente manda a foto da pessoa ou do pet, que vira caricatura ou desenho no estilo da arte) e um NOME"],
  frase: [["frase"], "a FRASE principal"],
  "nome e data": [["nome", "data"], "um NOME e uma DATA ou número"],
};
/** Composições que funcionam na faixa da caneca. */
const JEITOS = [
  "desenho grande de um lado, frase do outro",   "cena contínua que atravessa a faixa inteira", "letras grandes como protagonistas, com poucos desenhos em volta", "um personagem só, muito expressivo, em close",
  "coleção de objetos bem arrumados, como prancha ilustrada", "padrão repetido na faixa toda, com um respiro para o texto", "um detalhe visto bem de perto, ocupando a faixa",
  "paisagem ou lugar panorâmico", "pergunta de um lado, resposta do outro", "antes e depois, em duas metades de cores opostas", "um selo ou emblema de cada lado, como dois rótulos que conversam",
  "dupla ou turma interagindo", "mundo em miniatura", "símbolo simples com muito respiro", "tira de três momentos", "texto e desenho entrelaçados numa forma só",
];
// a IA repete sempre os mesmos nomes: o programa sorteia
const NOMES = "Ana Alice Antônio Arthur Beatriz Benício Bento Camila Caio Carla César Clara Cláudia Daniel Davi Débora Eduardo Elisa Enzo Fernanda Francisco Gabriela Gustavo Heitor Helena Heloísa Iara Isabela Ísis João Jorge José Júlia Larissa Laura Leandro Letícia Lívia Lorena Lucas Luísa Manuela Marcelo Marcos Maria Mariana Mateus Miguel Murilo Natália Nina Otávio Patrícia Paulo Pedro Rafael Raquel Renata Ricardo Rosa Samuel Sandra Sofia Sônia Tânia Téo Tiago Valentina Vera Vicente Vitória Yasmin".split(" ");
const NOMES_DE_PET = "Amora Bidu Belinha Bolota Cacau Chico Farofa Fred Frida Jade Jujuba Lola Luna Mel Meg Nico Paçoca Pipoca Pingo Pretinha Romeu Simba Tapioca Thor Tobias Zeca Zoe".split(" ");
const ESTILOS = BIBLIOTECA.filter((c) => c.grupo === "Estilo do desenho" && !["Alfabeto e números", "Para colorir", "Pixel art"].includes(c.nome));

/** O que as outras etapas recebem: o tema da equipe com a estratégia da vez. `recentes`: encomendas anteriores, da mais nova para a mais antiga. */
export function encomendar({ pedida, estrategia, recentes = [], acaso = Math.random }) {
  const novo = (nomes, chave, quantos) => { const usados = recentes.slice(0, quantos).map((s) => s?.[chave]); const l = nomes.filter((n) => !usados.includes(n)); return l[Math.floor(acaso() * l.length)]; };
  const [campos, troca] = TROCAS[estrategia.troca] ?? TROCAS.nada;
  const { id, nome, para_quem, caminho, frase, visual, estilo, jeito } = estrategia;
  return {
    tema: pedida.texto, assunto: pedida.texto, orientacoes: pedida.orientacoes ?? "", estrategia: { id, nome, para_quem, caminho, frase, visual }, estilo, jeito, campos, troca,
    outras: (pedida.estrategias ?? []).filter((e) => e.id !== id).map((e) => `${e.nome}: ${e.caminho}`),
    pessoa: novo(NOMES, "pessoa", 30), pet: novo(NOMES_DE_PET, "pet", 15),
  };
}

const lista = (items, mais = {}) => ({ type: "array", items, ...mais });
const objeto = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const T = { type: "string" };
const PROIBIDO = "PROIBIDO: personagens, filmes, séries, jogos, músicas, times, marcas, logotipos, produtos de marca, pessoas reais ou famosas, letras de música, citações de autores. Santos e figuras religiosas tradicionais podem, desenhados com respeito e com os seus símbolos de sempre; versículos também. Fora ainda: palavrão, sexo, política, bebida ou cigarro para crianças, estereótipos ofensivos.";
const doDono = ({ assunto, orientacoes, opcoes }) => [
  `TEMA DO DONO DA LOJA: ${assunto}`,
  orientacoes && `ORIENTAÇÕES DO DONO PARA ESTE TEMA (mandam em tudo: cumpra cada uma, mesmo que contrariem as dicas gerais daqui): ${orientacoes}`,
  "Se o próprio tema já diz onde fica cada coisa, o estilo, a frase ou a cor, isso também é ordem.",
  PROIBIDO,
  opcoes.pedido && `PEDIDO DO DONO PARA TODAS AS ARTES (siga sempre que couber no tema): ${opcoes.pedido}`,
  opcoes.evitar && `O DONO DA LOJA NÃO QUER: ${opcoes.evitar}`,
];

/** Categorias da equipe em que o robô pode pôr as artes. */
export const categoriasDoRobo = (todas) => todas.filter((c) => !/famos|empresa|time/i.test(c));

const NOTAS = { venda: "alguém compraria na hora para dar de presente ou para si, e sabe para quem é", originalidade: "surpreende e não parece caneca que já se viu mil vezes",
  leitura: "entende-se em 2 segundos, a um metro de distância, em cada lado da caneca", casamento: "estilo, cores e letras nasceram para esta ideia, e não serviriam para qualquer outra",
  vitrine: "destaca-se e fica diferente das canecas que já estão na vitrine" };
const O_QUE_VENDE = `O QUE FAZ UMA CANECA VENDER
- É específica: fala de um tipo de pessoa e de um momento real ("quem corrige prova no domingo"), e não de "professores" em geral. A pessoa pensa "isso é a cara de fulano".
- Tem uma ideia só: um achado de humor, de afeto ou de beleza, que o desenho e a frase contam juntos. A frase não descreve o desenho, ela completa.
- Tem visual de quem entende do assunto: poucas cores bem escolhidas (3 a 5), um elemento dominante, contraste forte, letra com personalidade. Bonita na estante mesmo para quem não lê a frase.
- Impressa em porcelana, funciona o que é grande e limpo. Detalhe miúdo, sombra suja e muitos elementos somem.
- Cansado, evite: xícara fumegante sem motivo, coraçõezinhos e florzinhas para encher espaço, fundo bege com folhas, bichinho fofo sorrindo parado, "amor de mãe", "movida a café", "melhor pai do mundo".`;
const visualDe = { cores: T, letras: T }; // o estilo e a composição já vêm da estratégia

/** Estrategista: lê o tema e as orientações e traça `quantas` caminhos diferentes. `ja`: os que o tema já tem; `recentes`: visuais das últimas canecas. */
export function pedidoDasEstrategias({ tema, orientacoes = "", troca = "", quantas, opcoes = OPCOES_PADRAO, ja = [], recentes = [] }) {
  const trocam = Math.round(quantas * opcoes.personalizaveis / 100);
  const escolha = (nomes) => ({ type: "string", enum: nomes });
  return {
    esquema: objeto({ regras: lista(T), publico: T, analise: T, estrategias: lista(objeto({ nome: T, para_quem: T, caminho: T, frase: T, visual: T, estilo: escolha(ESTILOS.map((e) => e.nome)), jeito: escolha(JEITOS), troca: escolha(TROCAS[troca] ? [troca] : Object.keys(TROCAS)) })) }),
    texto: [
      `Você é o estrategista de produto de uma loja brasileira de canecas para presente. O dono escreveu um tema e quer ${quantas} ${quantas === 1 ? "arte" : "artes"}. Analise o tema e trace ${quantas === 1 ? "a estratégia da arte" : `${quantas} estratégias, uma para cada arte`}.`,
      ...doDono({ assunto: tema, orientacoes, opcoes }), O_QUE_VENDE,
      'PRIMEIRO, ANALISE. "regras": cada ordem do dono, uma por item, com as palavras dele e sem inventar nenhuma; o que vale para todas as artes vale para todas as estratégias. "publico": quem compra este tema, para quem e em que ocasião. "analise": em até 50 palavras e linguagem simples, para o dono conferir, o que você entendeu e em que as artes vão mudar entre si.',
      `DEPOIS, AS ESTRATÉGIAS. São exatamente ${quantas}. Todas cumprem as regras; no que as regras deixam livre, cada uma é uma caneca que venderia para um motivo diferente: mude quem recebe, a ocasião, a emoção, o momento retratado, o tipo de frase, o estilo e as cores. Trocar só a cor ou o sinônimo não é outra estratégia. Se o dono fixou a arrumação ou o estilo, repita-os em todas e varie o resto.`,
      '"nome": 2 a 5 palavras. "para_quem": quem ganha e de quem. "caminho": o que esta arte conta e o que a separa das outras, em até 40 palavras. "frase": o rumo da frase (tom e assunto), ou a frase exata se o dono deu uma, ou "sem texto". "visual": clima, cores e elemento principal, em até 25 palavras. "estilo" e "jeito": o desenho e a arrumação que melhor servem a este caminho, sem repetir entre as estratégias quando as regras permitirem.',
      TROCAS[troca] ? `"troca": o dono já decidiu: ${troca}. As estratégias contam com isso.` : `"troca": o que o cliente poderá trocar. A loja prefere artes personalizáveis: mire em ${trocam} de ${quantas}, desde que a troca seja natural no tema e não quebre nenhuma regra do dono; se ele disse o que é ou não personalizável, vale o que ele disse. "foto e nome" só quando a figura principal pode ser o próprio cliente, um parente ou um pet; nunca para trocar um santo ou outra figura do tema. "nome" pode ser uma dedicatória curta junto da frase.`,
      ja.length > 0 && `ESTRATÉGIAS QUE ESTE TEMA JÁ TEM (as novas vão por outros caminhos):\n${ja.map((e) => `- ${e.nome}: ${e.caminho} (${e.estilo}; ${e.jeito})`).join("\n")}`,
      recentes.length > 0 && `VISUAIS DAS ÚLTIMAS CANECAS DA LOJA (evite repetir):\n${recentes.slice(0, 12).map((s) => `- ${deUmaLinha(s)}`).join("\n")}`,
    ].filter(Boolean).join("\n\n"),
  };
}

/** Arruma as estratégias da IA: sem repetidas nem vazias. */
export function lerEstrategias(r, quantas) {
  const curto = (v, n) => String(v ?? "").trim().slice(0, n);
  const novas = (r.estrategias ?? []).map((e) => ({
    id: crypto.randomUUID().slice(0, 8), nome: curto(e.nome, 80), para_quem: curto(e.para_quem, 160), caminho: curto(e.caminho, 400), frase: curto(e.frase, 200), visual: curto(e.visual, 300),
    estilo: curto(e.estilo, 80), jeito: curto(e.jeito, 120), troca: TROCAS[e.troca] ? e.troca : "nada",
  })).filter((e, i, todas) => e.nome && e.caminho && todas.findIndex((o) => letras(o.nome) === letras(e.nome)) === i).slice(0, quantas);
  if (!novas.length) throw new Error("O estrategista não trouxe caminhos.");
  return { analise: curto(r.analise, 600), estrategias: novas };
}

const deUmaLinha = (s, i) => [i?.titulo ?? s?.tema, s?.estilo, s?.jeito, s?.cores].filter(Boolean).join(" | ");

/** O começo comum das perguntas do criador e do diretor de arte. */
function encomenda({ sorteio, opcoes, irmas }) {
  const { campos, troca, estrategia: e, outras } = sorteio;
  return [
    ...doDono({ ...sorteio, opcoes }),
    `ESTRATÉGIA DESTA ARTE (fique nela): ${e.nome}. Para quem: ${e.para_quem}. ${e.caminho}\nFrase: ${e.frase || "sem texto"}\nClima: ${e.visual}\nEstilo do desenho: ${sorteio.estilo}\nComposição: ${sorteio.jeito}`,
    outras.length > 0 && `OUTRAS ARTES DESTE TEMA, que não são esta (não invada o caminho delas):\n${outras.map((o) => `- ${o}`).join("\n")}`,
    campos.length
      ? `PERSONALIZÁVEL: o cliente vai trocar ${troca}. O lugar da troca é grande e fácil de trocar, e a ideia continua boa com qualquer outro nome, pessoa ou pet.${campos.includes("nome") ? ` O nome de exemplo é "${sorteio.pessoa}" para pessoa ou "${sorteio.pet}" para pet.` : ""}`
      : "ARTE PRONTA: o cliente não troca nada.",
    campos.includes("personagem") && "O personagem é um só: uma pessoa ou um pet, grande, de rosto bem visível, de frente ou meio perfil, separado do texto. Ele é a figura principal da cena. Se o assunto for de bichos ou de brinquedos, o personagem é o pet ou a criança do cliente dentro desse mundo.",
    irmas.length > 0 && `ESTE TEMA JÁ TEVE AS ARTES ABAIXO. A nova fica ao lado delas na vitrine: outra frase e outra cena. Nada de repetir a mesma coisa com outras palavras.\n${irmas.map((i) => `- ${i.titulo}: ${i.desenho} Textos: ${(i.textos ?? []).join(" / ") || "nenhum"}`).join("\n")}`,
  ];
}

/** Criador: `PROPOSTAS` canecas completas dentro da estratégia da vez. Pedir várias de uma vez varia muito mais que pedir uma. */
export const PROPOSTAS = 5;
export function pedidoDasPropostas({ sorteio, titulos, recentes = [], opcoes = OPCOES_PADRAO, irmas = [] }) {
  return {
    esquema: objeto({ propostas: lista(objeto({ para_quem: T, ideia: T, frase: T, ...visualDe })) }),
    texto: [
      `Você é o criador de uma loja brasileira de canecas para presente, conhecida por ideias que ninguém mais tem. Crie ${PROPOSTAS} propostas de caneca para a encomenda abaixo.`,
      ...encomenda({ sorteio, opcoes, irmas }), O_QUE_VENDE,
      `AS ${PROPOSTAS} SEGUEM A MESMA ESTRATÉGIA, MAS SÃO CANECAS DIFERENTES: varie a cena, o achado, o jeito de falar e a paleta. As duas primeiras ideias que vêm à cabeça são as que todo mundo tem: descarte-as.`,
      `VISUAL: o estilo e a composição já estão na estratégia; tire o melhor deles. Em "cores", 3 a 5 cores com nome e a função de cada uma (fundo, principal, destaque), fugindo do bege com laranja e do azul-escuro com dourado. Em "letras", o desenho da letra no espírito do estilo e da ideia (de cordel, de placa antiga, manuscrita nervosa, gorda dos anos 70, de gibi...), e o tamanho dela na arte, ou "sem texto". Letra sem serifa comum é o último recurso. O preenchimento é sempre liso e de uma cor só: nada de textura, desgaste, brilho ou recorte por dentro da letra.`,
      '"para_quem": quem ganha a caneca e de quem, em uma linha. "ideia": a cena e o achado, em até 40 palavras. "frase": no máximo 8 palavras, português do Brasil natural, do jeito que se fala, ou vazio se for melhor sem texto.',
      recentes.length > 0 && `ÚLTIMAS CANECAS FEITAS (título | estilo | jeito | cores). Não repita as combinações nem as cores dominantes delas:\n${recentes.slice(0, 12).map((x) => `- ${deUmaLinha(x.sorteio, x)}`).join("\n")}`,
      titulos.length > 0 && "JÁ EXISTEM NA LOJA (faça algo diferente destas):\n" + titulos.map((t) => `- ${t}`).join("\n"),
    ].filter(Boolean).join("\n\n"),
  };
}

/** Diretor de arte: dá notas às propostas, escolhe uma, corrige e fecha. `naVitrine`: quantas imagens das últimas canecas vão junto. */
export function pedidoDaIdeia({ sorteio, categorias, propostas, naVitrine = 0, gosto = {}, opcoes = OPCOES_PADRAO, irmas = [] }) {
  const { campos } = sorteio;
  return {
    esquema: objeto({
      notas: lista(objeto({ proposta: { type: "integer" }, ...Object.fromEntries(Object.keys(NOTAS).map((n) => [n, { type: "integer" }])), critica: T })),
      escolhida: { type: "integer" }, porque: T, titulo: T, categoria: { type: "string", enum: categorias }, tags: lista(T), ...visualDe, desenho: T, textos: lista(T),
      campos: lista(objeto({ tipo: { type: "string", enum: Object.keys(TIPOS).filter((t) => t !== "outro") }, rotulo: T, instrucao: T, atual: T })),
    }),
    texto: [
      "Você é o diretor de arte de uma loja brasileira de canecas para presente. Tem olho treinado, não se encanta com proposta morna e responde pela venda. Um criador trouxe as propostas abaixo: escolha UMA, melhore o que estiver fraco e feche o pedido para o ilustrador.",
      ...encomenda({ sorteio, opcoes, irmas }), O_QUE_VENDE,
      naVitrine > 0 && `As ${naVitrine} imagens são as últimas canecas da vitrine. A nova precisa se diferenciar: dentro da estratégia e das orientações, fuja das cores e das cenas delas.`,
      gosto.sim?.length > 0 && `O QUE JÁ DEU CERTO (vendidas ou escolhidas pelo dono): ${gosto.sim.join("; ")}. Aprenda o tipo de ideia, sem copiar.`,
      gosto.nao?.length > 0 && `O QUE O DONO JOGOU FORA: ${gosto.nao.join("; ")}. Fique longe.`,
      `PROPOSTAS\n${propostas.map((p, i) => `${i + 1}. Para quem: ${p.para_quem}\n   Ideia: ${p.ideia}\n   Frase: ${p.frase || "sem texto"}\n   Visual: cores: ${p.cores}; letras: ${p.letras}`).join("\n")}`,
      `EM "notas", avalie todas, de 0 a 10, com rigor e usando a escala inteira:\n${Object.entries(NOTAS).map(([n, o]) => `- ${n}: ${o}`).join("\n")}\nEm "critica", o ponto mais fraco. Depois, "escolhida": a melhor no conjunto; na dúvida, a mais surpreendente das que se entendem na hora. "porque": em uma frase simples, por que ela vende.`,
      'O PEDIDO FINAL parte da escolhida já com a crítica resolvida. "cores" e "letras": troque se houver opção melhor para a ideia. A letra nasce do mesmo estilo do desenho e tem personalidade: legível não quer dizer sem graça.',
      '"desenho": a arte em até 120 palavras, para o ilustrador: cena, personagens e o que fazem, elemento dominante, onde fica cada coisa na faixa horizontal (metade esquerda e metade direita aparecem de lados diferentes da caneca) e o que a torna especial. Pouca coisa e grande. A faixa fica bem ocupada de ponta a ponta: nada de tudo no centro com as laterais vazias, porque cada lado da caneca mostra só uma metade. Rostos, personagens inteiros e letras ficam longe das bordas, principalmente das pontas esquerda e direita, que se encontram atrás da alça.',
      '"textos": cada texto da arte, exatamente como deve sair: português do Brasil correto, com acentos, no máximo 2 textos e 8 palavras em cada. Vazio se a arte for melhor sem texto e nada for personalizável por texto.',
      campos.length
        ? `"campos": exatamente estes, nesta ordem: ${campos.join(", ")}. Em "atual", o que está na arte: para nome, frase e data, o texto exato, que também entra em "textos" e aparece UMA vez só; para personagem, quem está desenhado no exemplo, bem concreto (ex.: "menina de cabelo cacheado e óculos"), nunca "a foto do cliente". "rotulo" é o nome do campo para o cliente (ex.: "Nome da professora") e "instrucao", uma dica curta para ele preencher.`
        : '"campos": vazio.',
      '"titulo": 2 a 5 palavras, como nome de produto, sem o nome de exemplo. "tags": 4 a 8, minúsculas, que o cliente buscaria: para quem é, ocasião, assunto.',
    ].filter(Boolean).join("\n\n"),
  };
}

const letras = (t) => String(t).toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Arruma a ideia da IA; lança erro se não dá para usar. */
export function lerIdeia(r, { sorteio, categorias }) {
  const curto = (v, n) => String(v ?? "").trim().slice(0, n);
  const ideia = {
    titulo: curto(r.titulo, 60), categoria: categorias.includes(r.categoria) ? r.categoria : "", tags: normalizarTags(r.tags),
    desenho: curto(r.desenho, 1500), textos: (r.textos ?? []).map((t) => curto(t, 120)).filter(Boolean).slice(0, 4), porque: curto(r.porque, 300),
  };
  if (!ideia.titulo || !ideia.desenho) throw new Error("A ideia veio incompleta.");
  const campos = sorteio.campos.map((tipo) => (r.campos ?? []).find((c) => c.tipo === tipo));
  if (campos.some((c) => !c?.atual)) throw new Error("A ideia veio sem a parte personalizável.");
  for (const c of campos) {
    if (TIPOS[c.tipo].letras && !ideia.textos.some((t) => letras(t).includes(letras(c.atual)))) ideia.textos.push(curto(c.atual, 120));
  }
  ideia.campos = normalizarCampos(campos.map((c, i) => ({ ...c, id: `r${i + 1}`, obrigatorio: true, resposta: "ambos", area: null })));
  return ideia;
}

/** O visual fechado pelo diretor de arte, para guardar no sorteio e mandar ao gerador. */
export function visualDaIdeia(r, sorteio) {
  const curto = (v) => String(v ?? "").trim().slice(0, 300);
  const visual = { estilo: sorteio.estilo, jeito: sorteio.jeito, cores: curto(r.cores), letras: curto(r.letras) };
  const { outras, ...resto } = sorteio; // a lista não precisa ficar guardada
  return { ...resto, ...visual, comandos: [
    sorteio.assunto, ESTILOS.find((c) => c.nome === visual.estilo)?.texto ?? visual.estilo, `Composição: ${visual.jeito}`, visual.cores && `Paleta: ${visual.cores}`, visual.letras && `Letras: ${visual.letras}`,
  ].filter(Boolean) };
}

/** O que vai junto dos comandos no prompt da arte. */
export const instrucoesDaArte = ({ desenho, textos }) => [desenho,
  textos.length ? `Textos da arte, exatamente assim, uma vez cada, e nenhum outro: ${textos.map((t) => `"${t}"`).join(" e ")}` : "Sem nenhum texto",
  textos.length && "Letras de contorno nítido e preenchimento liso, uniforme e de cor sólida: sem manchas, riscos, falhas, textura, reflexo ou sombra por dentro",
  "Personagens e elementos originais, sem marcas, logotipos, famosos ou personagens conhecidos"].filter(Boolean).join(". ");

/** `naVitrine`: quantas artes da loja vão junto, depois da nova, para comparar. `sorteio`: traz o tema e as orientações, para conferir. */
export function pedidoDaRevisao(ideia, naVitrine = 0, sorteio = {}) {
  const caixa = objeto({ campo: { type: "integer" }, x1: { type: "integer" }, y1: { type: "integer" }, x2: { type: "integer" }, y2: { type: "integer" } });
  const sim = { type: "boolean" };
  return {
    esquema: objeto({ texto_lido: lista(T), problemas: lista(T), cortado: sim, marca_ou_famoso: sim, defeito_no_desenho: sim, e_so_a_arte: sim, nota: { type: "integer" }, interesse: { type: "integer" }, areas: lista(caixa), parecida: sim, desobedeceu: T }),
    texto: [
      "Você é o revisor exigente de uma gráfica. A PRIMEIRA imagem é a arte plana que será impressa em volta de uma caneca. Só passa o que um cliente pagaria para ter.",
      '1. "texto_lido": antes de tudo, copie cada texto da imagem letra por letra, como está DESENHADO, com os erros que tiver. Não corrija.',
      '2. "cortado": algum texto ou rosto principal está cortado pela borda, ou um personagem perdeu uma parte de um jeito que parece erro? Retrato da cintura para cima, orelha encostando no alto e enfeites que saem pela borda são normais. "defeito_no_desenho": há membros a mais ou faltando, rosto deformado, letras quebradas, manchadas ou riscadas, ou partes borradas? "marca_ou_famoso": aparece marca, logotipo, time, personagem conhecido ou pessoa famosa? Santo ou figura religiosa tradicional não conta. "e_so_a_arte": é só a arte plana, sem desenho de caneca-produto, moldura de papel ou fundo de estúdio?',
      `3. "nota" de 0 a 10: beleza, clareza da ideia e vontade de comprar. 7 é boa para vender. "interesse" de 0 a 10: numa página com cem canecas, o olho para nesta? 5 é correta mas comum, igual a tantas; 8 chama e dá vontade de mostrar a alguém. Não seja gentil. Os textos são conferidos à parte: não desconte por frase diferente da descrição. A ideia era: ${ideia.titulo}. ${ideia.desenho}`,
      '4. "problemas": os defeitos que viu, em frases curtas. Vazio se não há.',
      ideia.campos.length
        ? `5. "areas": a caixa que cobre por inteiro cada item abaixo, sem pegar os vizinhos, em milésimos da imagem (0 a 1000; x da esquerda para a direita, y de cima para baixo). Não ponha o que não achar.\n${ideia.campos.map((c, i) => `campo ${i + 1}: ${TIPOS[c.tipo].letras ? `o texto "${c.atual}"` : `a pessoa ou o bicho principal da arte, mesmo que não seja bem assim: ${c.atual}`}`).join("\n")}`
        : '5. "areas": vazio.',
      naVitrine > 0
        ? '6. "parecida": as outras imagens são canecas que a loja já tem e servem só para esta pergunta. Um cliente diria que a primeira é quase igual a alguma delas, por ter a mesma cena, a mesma frase ou o mesmo desenho, composição e cores juntos? Só o assunto ou só o estilo em comum não conta.'
        : '6. "parecida": false.',
      `7. "desobedeceu": o dono da loja pediu: "${[sorteio.assunto, sorteio.orientacoes].filter(Boolean).join(". ")}". Se a arte contraria claramente uma ordem que dá para ver na imagem (o que aparece, de que lado, estilo, cor, frase), diga qual, em poucas palavras. Vazio se cumpriu, se é questão de gosto ou se a ordem fala do conjunto de artes e não desta.`,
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
  if (r.desobedeceu?.trim()) return `Não seguiu a orientação: ${r.desobedeceu.trim().slice(0, 200)}`;
  if (r.parecida) return "Parecida demais com outra caneca da loja";
  if (r.cortado) return "Tem parte importante cortada";
  if (r.defeito_no_desenho) return "Defeito no desenho" + (r.problemas?.[0] ? `: ${r.problemas[0]}` : "");
  // personagem sem lugar marcado ainda dá para trocar: a arte inteira vai junto da foto
  const falta = (ideia.campos ?? []).find((c, i) => TIPOS[c.tipo]?.letras && !(r.areas ?? []).some((a) => a.campo === i + 1 && caixaBoa(a)));
  if (falta) return `Não apareceu na arte o que o cliente troca: ${falta.rotulo}`;
  if (r.interesse < notaMinima - 1) return "Correta, mas comum demais" + (r.problemas?.[0] ? `: ${r.problemas[0]}` : "");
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
