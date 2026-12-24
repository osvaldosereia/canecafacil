// A cabeça do robô, como uma pequena agência. Sem rede: dá para testar.
// O programa sorteia o tema e o que o cliente troca. O criador faz propostas completas, cada uma com um visual pensado para a ideia;
// o diretor de arte compara com a vitrine, escolhe e fecha uma; o revisor confere a arte pronta.

import { BIBLIOTECA } from "../../../site/lib/comandos.js";
import { OPCOES_PADRAO } from "../../../site/lib/robo.js";
import { TIPOS, normalizarCampos, normalizarTags } from "../../../site/lib/modelo.js";

const DIA = 864e5;
/** Quantos dias antes de uma data ela começa a entrar no sorteio. */
const ANTES = 45;
const PESOS = { Profissões: 20, "Amor e família": 20, Pets: 16, "Hobbies e paixões": 16, Infantil: 10, "Fé e espiritualidade": 8, "Festas e brindes": 10 };
/** O que o cliente vai poder trocar, nas artes personalizáveis. */
const TROCAS = [
  [40, ["nome"], "um NOME de pessoa ou de pet em destaque"],
  [34, ["personagem", "nome"], "o PERSONAGEM (o cliente manda a foto da pessoa ou do pet, que vira caricatura ou desenho no estilo da arte) e um NOME"],
  [8, ["frase"], "a FRASE principal"],
  [8, ["nome", "data"], "um NOME e uma DATA ou número"],
];
/** Composições que funcionam na faixa da caneca. A IA escolhe uma; as usadas há pouco ficam de fora. */
const JEITOS = [
  "cena contínua que atravessa a faixa inteira", "letras grandes como protagonistas, com poucos desenhos em volta", "um personagem só, muito expressivo, em close",
  "coleção de objetos bem arrumados, como prancha ilustrada", "padrão repetido na faixa toda, com um respiro para o texto", "um detalhe visto bem de perto, ocupando a faixa",
  "paisagem ou lugar panorâmico", "pergunta de um lado, resposta do outro", "antes e depois, em duas metades de cores opostas", "um selo ou emblema de cada lado, como dois rótulos que conversam",
  "dupla ou turma interagindo", "mundo em miniatura", "símbolo simples com muito respiro", "tira de três momentos", "texto e desenho entrelaçados numa forma só",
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
 * Quem sorteia o assunto é o programa, e não a IA, que tende a repetir sempre os mesmos. O visual não é sorteado: a IA escolhe o que
 * combina com a ideia, entre os estilos e as composições que a loja não usou há pouco (`estilos` e `jeitos`).
 * `recentes`: sorteios anteriores, do mais novo para o mais antigo.
 * `opcoes`: os ajustes do admin (site/lib/robo.js). `achados`: o que o pesquisador trouxe; entram em boa parte dos sorteios.
 * `pedida`: a ideia da equipe, no lugar do tema; `irmas`: os sorteios das artes que ela já teve.
 */
export function sortear({ hoje = new Date(), recentes = [], opcoes = OPCOES_PADRAO, acaso = Math.random, pedida = null, irmas = [], achados = [] } = {}) {
  const usados = (chave, quantos) => new Set(recentes.slice(0, quantos).map((s) => s?.[chave]));
  const novos = (lista, usadas) => { const l = lista.filter((c) => !usadas.has(c.nome)); return l.length ? l : lista; };
  const temas = usados("tema", 60);
  const perto = datasPerto(hoje);
  const datas = comandos("Datas comemorativas").filter((c) => perto.includes(c.nome));
  let grupos = opcoes.temas.filter((g) => g !== "Datas comemorativas");
  const comDatas = datas.length > 0 && opcoes.temas.includes("Datas comemorativas");
  if (!grupos.length && !comDatas) grupos = Object.keys(PESOS); // só datas, e nenhuma está perto
  // tema incluído pela equipe: não tem lista de assuntos, então o criador escolhe o recorte
  const temaDoGrupo = (g) => (PESOS[g] ? um(novos(comandos(g), temas), acaso) : { nome: g, texto: `${g}. Escolha dentro deste tema um recorte específico, ainda não usado na loja` });
  const novidades = achados.filter((a) => !a.excluido && opcoes.temas.includes(a.grupo) && !recentes.some((r) => r?.tema === a.assunto));
  const novidade = !pedida && novidades.length > 0 && acaso() < 0.45 ? um(novidades, acaso) : null;
  const tema = pedida ? { nome: pedida.texto, texto: pedida.texto }
    : novidade ? { nome: novidade.assunto, texto: `${novidade.assunto}. Para: ${novidade.publico}. Visual em alta, se combinar: ${novidade.visual}` } : comDatas && (!grupos.length || acaso() < 0.3) ? um(novos(datas, usados("tema", 6)), acaso)
    : temaDoGrupo(comPeso(grupos, (g) => PESOS[g] ?? 15, acaso));
  const daIdeia = (chave) => irmas.map((s) => s?.[chave]);
  const livres = (nomes, chave, quantos) => novos(nomes.map((nome) => ({ nome })), new Set([...usados(chave, quantos), ...daIdeia(chave)])).map((c) => c.nome);
  const todos = comandos("Estilo do desenho").map((c) => c.nome);
  // a ideia da equipe pode pedir um estilo: aí todos ficam à mão
  const estilos = pedida ? todos : livres(todos, "estilo", 12), jeitos = livres(JEITOS, "jeito", 5);
  // a sorte pode falhar várias vezes seguidas: abaixo da proporção pedida, a próxima é personalizável
  const ultimas = recentes.slice(0, 20).filter((s) => s?.campos), trocam = ultimas.filter((s) => s.campos.length).length;
  const [, campos, troca] = trocam * 100 < opcoes.personalizaveis * ultimas.length || acaso() * 100 < opcoes.personalizaveis ? comPeso(TROCAS, ([p]) => p, acaso) : [0, [], ""];
  const nomes = novos(NOMES.map((nome) => ({ nome })), usados("pessoa", 30)), pets = novos(NOMES_DE_PET.map((nome) => ({ nome })), usados("pet", 15));
  return {
    tema: tema.nome, pedida: Boolean(pedida), pesquisado: Boolean(novidade), assunto: tema.texto, campos, troca, pessoa: um(nomes, acaso).nome, pet: um(pets, acaso).nome,
    estilos, jeitos, surpresa: um(livres(todos, "estilo", 20), acaso),
  };
}

const lista = (items, mais = {}) => ({ type: "array", items, ...mais });
const objeto = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const T = { type: "string" };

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
const visualDe = ({ estilos, jeitos }) => ({ estilo: { type: "string", enum: estilos }, jeito: { type: "string", enum: jeitos }, cores: T, letras: T });
const deUmaLinha = (s, i) => [i?.titulo ?? s?.tema, s?.estilo, s?.jeito, s?.cores].filter(Boolean).join(" | ");

/** O que o criador e o diretor de arte precisam saber sobre a encomenda. */
function encomenda({ sorteio, opcoes, irmas }) {
  const { campos, troca } = sorteio;
  return [
    `${sorteio.pedida ? "IDEIA DO DONO DA LOJA (ela manda: siga o assunto com fidelidade; se ela pede frase, cor, estilo ou detalhe, use)" : "ASSUNTO DESTA CANECA (parta dele e afunile para algo específico)"}: ${sorteio.assunto}`,
    campos.length
      ? `PERSONALIZÁVEL: o cliente vai trocar ${troca}. A arte gira em volta disso, com o elemento grande e fácil de trocar, e a ideia continua boa com qualquer outro nome, pessoa ou pet.${campos.some((c) => c === "nome") ? ` O nome de exemplo é "${sorteio.pessoa}" para pessoa ou "${sorteio.pet}" para pet.` : ""}`
      : "ARTE PRONTA: o cliente não troca nada.",
    campos.includes("personagem") && "O personagem é um só: uma pessoa ou um pet, grande, de rosto bem visível, de frente ou meio perfil, separado do texto. Ele é a figura principal da cena. Se o assunto for de bichos ou de brinquedos, o personagem é o pet ou a criança do cliente dentro desse mundo.",
    irmas.length > 0 && `ESTA IDEIA JÁ TEVE AS ARTES ABAIXO. A nova fica ao lado delas na vitrine: outra frase, outra cena, outros personagens, outra composição e outras cores. Nada de repetir a mesma piada com outras palavras.\n${irmas.map((i) => `- ${i.titulo}: ${i.desenho} Textos: ${(i.textos ?? []).join(" / ") || "nenhum"}`).join("\n")}`,
    "PROIBIDO: personagens, filmes, séries, jogos, músicas, times, marcas, logotipos, produtos de marca, pessoas reais ou famosas, letras de música, citações de autores. Santos e figuras religiosas tradicionais podem, desenhados com respeito; versículos também. Fora ainda: palavrão, sexo, política, bebida ou cigarro para crianças, estereótipos ofensivos.",
    opcoes.pedido && `PEDIDO DO DONO DA LOJA (siga sempre que couber no assunto): ${opcoes.pedido}`,
    opcoes.evitar && `O DONO DA LOJA NÃO QUER: ${opcoes.evitar}`,
  ];
}

/** Criador: `PROPOSTAS` canecas completas, cada uma com o seu visual. Pedir várias de uma vez varia muito mais que pedir uma. */
export const PROPOSTAS = 5;
export function pedidoDasPropostas({ sorteio, titulos, recentes = [], opcoes = OPCOES_PADRAO, irmas = [] }) {
  return {
    esquema: objeto({ propostas: lista(objeto({ para_quem: T, ideia: T, frase: T, ...visualDe(sorteio) })) }),
    texto: [
      `Você é o criador de uma loja brasileira de canecas para presente, conhecida por ideias que ninguém mais tem. Crie ${PROPOSTAS} propostas de caneca para a encomenda abaixo.`,
      ...encomenda({ sorteio, opcoes, irmas }), O_QUE_VENDE,
      `AS ${PROPOSTAS} SÃO DE MUNDOS DIFERENTES: varie o público, a emoção (engraçada, carinhosa, elegante, poética, atrevida), a presença de texto, a paleta, o estilo e o jeito. As duas primeiras ideias que vêm à cabeça são as que todo mundo tem: descarte-as.`,
      `VISUAL: escolha "estilo" e "jeito" pelo que a ideia pede, como faria um ilustrador, e não por enfeite${sorteio.pedida ? "" : `. Estude também o estilo "${sorteio.surpresa}": use-o em uma proposta, se achar uma ideia que nasça dele`}. Em "cores", 3 a 5 cores com nome e a função de cada uma (fundo, principal, destaque), fugindo do bege com laranja e do azul-escuro com dourado. Em "letras", o desenho da letra no espírito do estilo e da ideia (de cordel, de placa antiga, manuscrita nervosa, gorda dos anos 70, de gibi...), e o tamanho dela na arte, ou "sem texto". Letra sem serifa comum é o último recurso. O preenchimento é sempre liso e de uma cor só: nada de textura, desgaste, brilho ou recorte por dentro da letra.`,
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
      escolhida: { type: "integer" }, porque: T, titulo: T, categoria: { type: "string", enum: categorias }, tags: lista(T), ...visualDe(sorteio), desenho: T, textos: lista(T),
      campos: lista(objeto({ tipo: { type: "string", enum: Object.keys(TIPOS).filter((t) => t !== "outro") }, rotulo: T, instrucao: T, atual: T })),
    }),
    texto: [
      "Você é o diretor de arte de uma loja brasileira de canecas para presente. Tem olho treinado, não se encanta com proposta morna e responde pela venda. Um criador trouxe as propostas abaixo: escolha UMA, melhore o que estiver fraco e feche o pedido para o ilustrador.",
      ...encomenda({ sorteio, opcoes, irmas }), O_QUE_VENDE,
      naVitrine > 0 && `As ${naVitrine} imagens são as últimas canecas da vitrine. A nova precisa parecer de outro ilustrador: outra técnica, outra cor de fundo, outra arrumação.`,
      gosto.sim?.length > 0 && `O QUE JÁ DEU CERTO (vendidas ou escolhidas pelo dono): ${gosto.sim.join("; ")}. Aprenda o tipo de ideia, sem copiar.`,
      gosto.nao?.length > 0 && `O QUE O DONO JOGOU FORA: ${gosto.nao.join("; ")}. Fique longe.`,
      `PROPOSTAS\n${propostas.map((p, i) => `${i + 1}. Para quem: ${p.para_quem}\n   Ideia: ${p.ideia}\n   Frase: ${p.frase || "sem texto"}\n   Visual: ${p.estilo}; ${p.jeito}; cores: ${p.cores}; letras: ${p.letras}`).join("\n")}`,
      `EM "notas", avalie todas, de 0 a 10, com rigor e usando a escala inteira:\n${Object.entries(NOTAS).map(([n, o]) => `- ${n}: ${o}`).join("\n")}\nEm "critica", o ponto mais fraco. Depois, "escolhida": a melhor no conjunto; na dúvida, a mais surpreendente das que se entendem na hora. "porque": em uma frase simples, por que ela vende.`,
      'O PEDIDO FINAL parte da escolhida já com a crítica resolvida. "estilo", "jeito", "cores" e "letras": troque se houver opção melhor para a ideia. A letra nasce do mesmo estilo do desenho e tem personalidade: legível não quer dizer sem graça.',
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
  const visual = { estilo: curto(r.estilo), jeito: curto(r.jeito), cores: curto(r.cores), letras: curto(r.letras) };
  const { estilos, jeitos, surpresa, ...resto } = sorteio; // as listas não precisam ficar guardadas
  return { ...resto, ...visual, comandos: [
    sorteio.assunto, comandos("Estilo do desenho").find((c) => c.nome === visual.estilo)?.texto ?? visual.estilo, `Composição: ${visual.jeito}`, visual.cores && `Paleta: ${visual.cores}`, visual.letras && `Letras: ${visual.letras}`,
  ].filter(Boolean) };
}

/** O que vai junto dos comandos no prompt da arte. */
export const instrucoesDaArte = ({ desenho, textos }) => [desenho,
  textos.length ? `Textos da arte, exatamente assim, uma vez cada, e nenhum outro: ${textos.map((t) => `"${t}"`).join(" e ")}` : "Sem nenhum texto",
  textos.length && "Letras de contorno nítido e preenchimento liso, uniforme e de cor sólida: sem manchas, riscos, falhas, textura, reflexo ou sombra por dentro",
  "Personagens e elementos originais, sem marcas, logotipos, famosos ou personagens conhecidos"].filter(Boolean).join(". ");

/** `naVitrine`: quantas artes da loja vão junto, depois da nova, para comparar. */
export function pedidoDaRevisao(ideia, naVitrine = 0) {
  const caixa = objeto({ campo: { type: "integer" }, x1: { type: "integer" }, y1: { type: "integer" }, x2: { type: "integer" }, y2: { type: "integer" } });
  const sim = { type: "boolean" };
  return {
    esquema: objeto({ texto_lido: lista(T), problemas: lista(T), cortado: sim, marca_ou_famoso: sim, defeito_no_desenho: sim, e_so_a_arte: sim, nota: { type: "integer" }, interesse: { type: "integer" }, areas: lista(caixa), parecida: sim }),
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
