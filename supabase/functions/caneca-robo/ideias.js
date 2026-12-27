// A cabeça do robô, como uma pequena agência. Sem rede: dá para testar.
// A equipe escreve o tema e as orientações. O estrategista analisa e traça um caminho diferente para cada arte pedida, com o que o cliente
// vai trocar; o criador faz propostas completas dentro do caminho da vez;
// o diretor de arte compara com a vitrine, escolhe e fecha uma.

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
  "desenho de um lado, frase do outro em bloco discreto, com respiro em volta",   "cena contínua que corre pela faixa e se desfaz nas pontas", "letras desenhadas com capricho num bloco compacto de um lado, desenho do tema do outro", "um personagem só, muito expressivo, em close",
  "coleção de objetos bem arrumados, como prancha ilustrada", "elementos espalhados como um padrão solto, que rareia nas pontas, com um respiro para o texto", "um detalhe visto bem de perto, de contorno solto",
  "paisagem ou lugar panorâmico", "antes e depois, em duas cenas soltas de cores opostas", "um selo ou emblema de cada lado, como dois rótulos que conversam",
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
  const { id, nome, para_quem, caminho, frase, visual, estilo, jeito, fiel } = estrategia;
  return {
    tema: pedida.texto, assunto: pedida.texto, orientacoes: pedida.orientacoes ?? "", imagem: pedida.imagem ?? "", estrategia: { id, nome, para_quem, caminho, frase, visual }, ...(fiel ? { fiel } : {}), estilo, jeito, campos, troca,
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
  PROIBIDO, TEXTO_DO_DONO,
  opcoes.pedido && `PEDIDO DO DONO PARA TODAS AS ARTES (siga sempre que couber no tema): ${opcoes.pedido}`,
  opcoes.evitar && `O DONO DA LOJA NÃO QUER: ${opcoes.evitar}`,
];
/** O dono não quer frase inventada: a loja escreve o que ele escreveu, ou um texto consagrado, ou nada. */
const TEXTO_DO_DONO = 'TEXTO (ordem do dono, vale mais que qualquer dica daqui): o robô não inventa frases. (1) Se o tema ou as orientações dão a frase, use-a palavra por palavra em todas as artes. (2) Se pedem uma frase sem dizer qual, use um texto curto que já existe, é conhecido de todos e fala diretamente do tema: a jaculatória ou a invocação do santo ("Santa Rita de Cássia, rogai por nós"), um versículo curto com a referência, um ditado popular ou a saudação da data ("Feliz Dia dos Professores"). Confira a redação: na dúvida, use o mais simples. (3) Se não pedem frase, a arte não tem texto. Nunca: trocadilho, mensagem poética, conselho ou piada criados por você.';

/** Categorias da equipe em que o robô pode pôr as artes. */
export const categoriasDoRobo = (todas) => todas.filter((c) => !/famos|empresa|time/i.test(c));

const NOTAS = { venda: "alguém compraria na hora para dar de presente ou para si, e sabe para quem é", originalidade: "surpreende e não parece caneca que já se viu mil vezes",
  leitura: "entende-se em 2 segundos, a um metro de distância, em cada lado da caneca", casamento: "estilo, cores e letras nasceram para esta ideia, e não serviriam para qualquer outra",
  vitrine: "destaca-se e fica diferente das canecas que já estão na vitrine" };
const O_QUE_VENDE = `O QUE FAZ UMA CANECA VENDER
- É específica: fala de um tipo de pessoa e de um momento real ("quem corrige prova no domingo"), e não de "professores" em geral. A pessoa pensa "isso é a cara de fulano".
- Tem uma ideia só, de humor, de afeto ou de beleza, e o desenho a conta sozinho.
- Tem visual de quem entende do assunto: poucas cores bem escolhidas (3 a 5), um elemento dominante, contraste forte, letra com personalidade. Bonita na estante mesmo para quem não lê a frase.
- Impressa em porcelana, funciona o que é grande e limpo. Detalhe miúdo, sombra suja e muitos elementos somem.
- Cansado, evite: xícara fumegante sem motivo, coraçõezinhos e florzinhas para encher espaço, fundo bege com folhas, bichinho fofo sorrindo parado, "amor de mãe", "movida a café", "melhor pai do mundo".`;
const BORDAS = 'ACABAMENTO DAS BORDAS (padrão da loja, vale para todas as artes): a arte se mistura com a porcelana branca, como se tivesse sido pintada na caneca. O fundo é o branco da caneca. Nas laterais e no topo, o desenho termina sozinho antes da borda, com contorno orgânico e irregular que nasce do próprio tema e estilo: galhos, folhas, flores, nuvens, luz, fumaça, estrelas, fitas, pinceladas ou manchas que vão ficando leves até sumir no branco. Só embaixo a cena pode encostar ou passar da borda (chão, folhagem, roupa, figura em meio corpo). Nunca: moldura, linha em volta, painel ou retângulo, fundo de cor até a borda, corte reto, nem uma linha solta como enfeite ou divisória. Vale também para fundo clarinho: aguada, tom pastel, creme ou textura de papel de ponta a ponta mostra o corte na caneca branca. As pontas esquerda e direita ficam ao lado da alça, onde o corte aparece mais: fundo que não é branco corre pela faixa e, perto de cada ponta, termina com um acabamento trabalhado no estilo da arte (pinceladas soltas de tamanhos diferentes, folhagem, nuvens, ondas, papel rasgado, respingos), nunca em linha reta nem em degradê uniforme. Os enfeites ligam o desenho ao texto numa composição só, harmoniosa.';
/** O dono não quer a mesma figura repetida dos dois lados quando a arte não tem texto. */
const FIGURA_SO = "ARTE SEM TEXTO COM UMA FIGURA SÓ (ordem do dono): se há um personagem ou elemento principal só, ele aparece UMA vez, inteiro, no centro da metade esquerda da faixa. O fundo nasce atrás dele e continua, sem interrupção, até o fim do lado direito, como um cenário do mesmo tema e estilo (paisagem, jardim, céu, mar, rua, sala, plantas, o que combinar), com um ponto de interesse do cenário no centro da metade direita, porque ela é vista sozinha do outro lado da caneca. Nunca repetir a figura em segunda pose, nunca pôr outra figura principal na direita e nunca deixar a direita vazia. Casal, dupla ou grupo que interage conta como uma figura só.";
const visualDe = { cores: T, letras: T }; // o estilo e a composição já vêm da estratégia

/** Estrategista: lê o tema e as orientações e traça `quantas` caminhos diferentes. `ja`: os que o tema já tem; `recentes`: visuais das últimas canecas. */
export function pedidoDasEstrategias({ tema, orientacoes = "", troca = "", quantas, opcoes = OPCOES_PADRAO, ja = [], recentes = [] }) {
  const escolha = (nomes) => ({ type: "string", enum: nomes });
  return {
    esquema: objeto({ regras: lista(T), publico: T, analise: T, estrategias: lista(objeto({ nome: T, para_quem: T, caminho: T, frase: T, visual: T, estilo: escolha(ESTILOS.map((e) => e.nome)), jeito: escolha(JEITOS), troca: escolha(TROCAS[troca] ? [troca] : Object.keys(TROCAS)) })) }),
    texto: [
      `Você é o estrategista de produto de uma loja brasileira de canecas para presente. O dono escreveu um tema e quer ${quantas} ${quantas === 1 ? "arte" : "artes"}. Analise o tema e trace ${quantas === 1 ? "a estratégia da arte" : `${quantas} estratégias, uma para cada arte`}.`,
      ...doDono({ assunto: tema, orientacoes, opcoes }), O_QUE_VENDE, BORDAS,
      'PRIMEIRO, ANALISE. "regras": cada ordem do dono, uma por item, com as palavras dele e sem inventar nenhuma; o que vale para todas as artes vale para todas as estratégias. "publico": quem compra este tema, para quem e em que ocasião. "analise": em até 50 palavras e linguagem simples, para o dono conferir, o que você entendeu e em que as artes vão mudar entre si.',
      `DEPOIS, AS ESTRATÉGIAS. São exatamente ${quantas}. Todas cumprem as regras; no que as regras deixam livre, cada uma é uma caneca que venderia para um motivo diferente: mude quem recebe, a ocasião, a emoção, o momento retratado, o estilo e as cores. Trocar só a cor ou o sinônimo não é outra estratégia. Se o dono fixou a arrumação ou o estilo, repita-os em todas e varie o resto.`,
      '"nome": 2 a 5 palavras. "para_quem": quem ganha e de quem. "caminho": o que esta arte conta e o que a separa das outras, em até 40 palavras. "frase": o texto exato da arte, conforme a regra do TEXTO, ou "sem texto". "visual": clima, cores e elemento principal, em até 25 palavras. "estilo" e "jeito": o desenho e a arrumação que melhor servem a este caminho, sem repetir entre as estratégias quando as regras permitirem.',
      TROCAS[troca] ? `"troca": o dono já decidiu: ${troca}. As estratégias contam com isso.` : `"troca": o que o cliente poderá trocar. Só se o tema ou as orientações pedem nome, foto, caricatura ou personalização; do contrário, "nada". "foto e nome" só quando a figura principal pode ser o próprio cliente, um parente ou um pet; nunca para trocar um santo ou outra figura do tema.`,
      ja.length > 0 && `ESTRATÉGIAS QUE ESTE TEMA JÁ TEM (as novas vão por outros caminhos):\n${ja.map((e) => `- ${e.nome}: ${e.caminho} (${e.estilo}; ${e.jeito})`).join("\n")}`,
      recentes.length > 0 && `VISUAIS DAS ÚLTIMAS CANECAS DA LOJA (evite repetir):\n${recentes.slice(0, 12).map((s) => `- ${deUmaLinha(s)}`).join("\n")}`,
    ].filter(Boolean).join("\n\n"),
  };
}

/**
 * Imagem do dono: ele gostou dela como é. A IA copia o texto que já existe (ou nenhum) e redesenha a mesma figura em outra pose.
 * `detalhes`: a frase ou a troca que o dono pediu para esta imagem, se pediu.
 */
export function pedidoDaImagem({ quantas, categorias, detalhes = {}, opcoes = OPCOES_PADRAO, ja = [] }) {
  return {
    esquema: objeto({ assunto: T, leitura: T, textos: lista(T), nome: T, letras: T, cores: T, estilo: T, categoria: { type: "string", enum: categorias }, outras_categorias: lista({ type: "string", enum: categorias }), tags: lista(T), artes: lista(objeto({ titulo: T, muda: T, desenho: T })) }),
    texto: [
      `O dono de uma loja brasileira de canecas anexou uma estampa de que gostou. Prepare ${quantas === 1 ? "uma arte" : `${quantas} artes`} de caneca da mesma família. Ele gostou da ideia COMO ELA É: não acrescente mensagem, história, ocasião, nome, frase nem trocadilho.`,
      '"textos": o texto que faz parte da estampa, copiado letra por letra, na ordem de leitura, com as gírias, os erros de propósito e a língua em que está. Um item para cada frase ou bloco inteiro: não separe palavra por palavra nem repita. Texto que é parte de um objeto do desenho (rótulo, placa, tela) também entra. Ficam de fora marca d’água, assinatura, @ de usuário, loja, logotipo e o texto do aplicativo no print. Se a estampa não tem texto, a lista é vazia, e a arte também não terá nenhum. "nome": o nome próprio de pessoa ou de pet que aparece nesse texto como dono da caneca ou homenageado; vazio se não há, e nunca o de santo, de Jesus ou de personagem.',
      '"assunto": 3 a 8 palavras; chame a figura pelo que ela é (Jesus, Nossa Senhora, gato preto). "leitura": em até 80 palavras, só o que se vê: figura principal, expressão, roupa, outros elementos e o clima, sem falar da pose nem da arrumação. "estilo": a técnica do desenho, em até 25 palavras. "cores": as principais, com nome, e onde estão. "letras": o formato e a cor das letras, sem falar do tamanho, ou "sem texto". "categoria": a que serve melhor. "outras_categorias": até 2 outras da lista em que a caneca também cabe de verdade, para o cliente achar (ex.: um santo é "Católicas" e também "Religiosas"; um gato com piada é "Pet" e também "Engraçadas"); vazio se não couber em nenhuma outra. "tags": 4 a 8, minúsculas, que o cliente buscaria: assunto, estilo, para quem é.',
      `"artes": exatamente ${quantas}. Cada uma é um DESENHO NOVO da mesma ideia, como se o mesmo ilustrador fizesse outra peça da coleção. FICA IGUAL: o assunto, o tipo de figura, a atitude, a graça, a técnica, as cores e o texto. MUDA, sempre: a pose e o ângulo da figura; dois ou três detalhes dela (padrão da roupa, formato do acessório, pelagem, penteado); e a arrumação. Lado a lado com a imagem, ninguém pode dizer que é o mesmo desenho. Símbolos de santo e gestos que são a própria graça da imagem continuam. ${quantas > 1 ? "Uma arte difere da outra pela pose e pela arrumação. " : ""}"titulo": 2 a 4 palavras simples que dizem o que se vê, sem poesia. "muda": em uma linha, para o dono, a pose e os detalhes que mudam. "desenho": em até 110 palavras, para o ilustrador: descreva a pose nova e os detalhes novos com precisão, e o que fica em cada metade da faixa. Não escreva textos entre aspas em "desenho": diga só "o texto" e onde ele fica.`,
      "ARRUMAÇÃO: a faixa dá a volta na caneca, e a metade esquerda e a direita aparecem em lados diferentes. O conteúdo principal de cada metade (figura, objeto ou texto) fica no CENTRO dessa metade, com o mesmo espaço à esquerda e à direita dele; vale também para cenário contínuo. Nada importante fica no meio da faixa, porque ali seria visto partido, e figura e texto nunca ficam encostados um no outro. Com texto: a figura inteira numa metade e o texto na outra. Texto que na imagem está dentro da figura continua dentro dela, e a outra metade recebe só desenho. O texto nunca se repete. Estampa que é só texto: o texto, pequeno, numa metade e os enfeites da imagem, maiores, na outra. O texto é sempre um bloco compacto, de no máximo 70% da metade em que está, com ampla área vazia em cima, embaixo e dos lados: nenhum enfeite encosta nele. Nunca escreva que o texto é grande. Sem texto: siga a ordem ARTE SEM TEXTO abaixo; o cenário pode ser novo, mesmo que a imagem não tenha fundo. Fundo de cor corre pela faixa e, perto das duas pontas, termina com contorno trabalhado e irregular, nunca em corte reto.",
      FIGURA_SO, BORDAS,
      "Personagem de filme, desenho ou jogo, marca e pessoa famosa viram uma figura original no mesmo clima. Santos e figuras religiosas podem, com respeito e com os seus símbolos.",
      detalhes.frase && `O DONO ESCREVEU A FRASE DESTA ARTE, no lugar da que houver na imagem: "${detalhes.frase}".`,
      detalhes.outras && `ORIENTAÇÕES DO DONO PARA ESTA IMAGEM (mandam em tudo): ${detalhes.outras}`,
      opcoes.evitar && `O DONO DA LOJA NÃO QUER: ${opcoes.evitar}`,
      ja.length > 0 && `ARTES QUE ESTA IMAGEM JÁ TEM (outra pose e outra arrumação):\n${ja.map((e) => `- ${e.fiel?.desenho ?? e.caminho}`).join("\n")}`,
    ].filter(Boolean).join("\n\n"),
  };
}

/** Arruma o plano de uma imagem no formato das estratégias. */
export function lerPlanoDaImagem(r, { quantas, detalhes = {} }) {
  const curto = (v, n) => String(v ?? "").trim().slice(0, n);
  const daImagem = (r.textos ?? []).map((t) => curto(t, 240).replace(/\s+/g, " ")).filter(Boolean).slice(0, 6);
  const textos = detalhes.frase ? [detalhes.frase] : daImagem;
  const nome = curto(r.nome, 60);
  const temNome = nome && textos.some((t) => letras(t).includes(letras(nome)));
  const troca = detalhes.troca && TROCAS[detalhes.troca] ? detalhes.troca : temNome ? "nome" : "nada";
  const comum = { assunto: curto(r.assunto, 200) || "Imagem", leitura: curto(r.leitura, 1000), textos, nome: temNome ? nome : "", letras: curto(r.letras, 300), cores: curto(r.cores, 300), estilo: curto(r.estilo, 300), categoria: r.categoria, outras_categorias: r.outras_categorias ?? [], tags: r.tags };
  const estrategias = (r.artes ?? []).slice(0, quantas).filter((a) => a.titulo && a.desenho).map((a) => ({
    id: crypto.randomUUID().slice(0, 8), nome: curto(a.titulo, 60), para_quem: "", caminho: curto(a.muda, 400), frase: textos.join(" / ") || "sem texto", visual: comum.cores, estilo: curto(r.estilo, 80), jeito: "", troca,
    fiel: { ...comum, titulo: curto(a.titulo, 60), desenho: curto(a.desenho, 1500) },
  }));
  if (!estrategias.length) throw new Error("A IA não trouxe o plano da imagem.");
  return { texto: comum.assunto, leitura: comum.leitura, analise: "", estrategias };
}

const DICAS = {
  nome: ["Nome", "Escreva o nome que vai na caneca."], frase: ["Frase", "Escreva a frase que vai na caneca."], data: ["Data", "Escreva a data que vai na caneca."],
  personagem: ["Foto", "Envie uma foto nítida, de frente ou de meio perfil."],
};
/** O pedido final de uma arte feita da imagem do dono: sai direto do plano, sem outra IA mexer no texto. */
export function ideiaDaImagem({ fiel, campos, pessoa }, categorias) {
  const textos = [...fiel.textos];
  const atual = { nome: fiel.nome || pessoa, frase: textos[0] ?? "", data: "2026", personagem: fiel.assunto };
  const troca = campos.filter((t) => atual[t]).map((tipo) => ({ tipo, rotulo: DICAS[tipo][0], instrucao: DICAS[tipo][1], atual: atual[tipo] }));
  for (const c of troca) if (TIPOS[c.tipo].letras && !textos.some((t) => letras(t).includes(letras(c.atual)))) textos.push(c.atual);
  return {
    titulo: fiel.titulo, categoria: categorias.includes(fiel.categoria) ? fiel.categoria : "", outras_categorias: fiel.outras_categorias ?? [], tags: normalizarTags(fiel.tags), desenho: fiel.desenho, textos, porque: "",
    campos: normalizarCampos(troca.map((c, i) => ({ ...c, id: `r${i + 1}`, obrigatorio: true, resposta: "ambos", area: null }))),
  };
}
/** Imagem que é uma frase ou palavra desenhada: anexada, o gerador copia o tamanho das letras. Estas saem só da descrição que a IA já fez dela. */
export const soLetra = (f) => f.textos.length > 0 && /(^|[^\p{L}])(frases?|palavras?|letras?|lettering|tipogr[\p{L}]*|sauda[\p{L}]*|vers[ií]culos?|cita[\p{L}]*)(?![\p{L}])/iu.test(`${f.assunto} ${f.estilo}`);
export const comandosDaImagem = (f) => {
  const quadrinho = QUADRINHO.test(f.estilo);
  const limpar = f.textos.length > 0 && !quadrinho ? descricaoLimpa : (t) => t;
  const so = soLetra(f);
  const estilo = limpar(f.estilo, so) || "Lettering vetorial liso, de cor sólida";
  return [f.assunto, f.leitura && `${so ? "Elementos da arte" : "O que há na referência"}: ${semLetraGrande(limpar(f.leitura), true)}`, `Técnica: ${estilo}`, `Cores: ${limpar(f.cores, so)}`, f.textos.length > 0 && `Letras: ${letraLimpa(quadrinho ? f.letras : NO_OBJETO.test(f.letras) ? limpar(f.letras, true) : limpar(f.letras, true).replace(CLARA, "em cor escura da paleta")) || "simples, encorpadas, de uma cor escura"}`].filter(Boolean);
};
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
      ? `PERSONALIZÁVEL: o cliente vai trocar ${troca}. O lugar da troca é fácil de achar e tem espaço livre em volta, para caber um nome mais longo, e a ideia continua boa com qualquer outro nome, pessoa ou pet.${campos.includes("nome") ? ` O nome de exemplo é "${sorteio.pessoa}" para pessoa ou "${sorteio.pet}" para pet.` : ""}`
      : "ARTE PRONTA: o cliente não troca nada.",
    campos.includes("personagem") && "O personagem é um só: uma pessoa ou um pet, grande, de rosto bem visível, de frente ou meio perfil, separado do texto. Ele é a figura principal da cena. Se o assunto for de bichos ou de brinquedos, o personagem é o pet ou a criança do cliente dentro desse mundo.",
    irmas.length > 0 && `ESTE TEMA JÁ TEVE AS ARTES ABAIXO. A nova fica ao lado delas na vitrine: outra cena. Nada de repetir a mesma coisa com outras palavras.\n${irmas.map((i) => `- ${i.titulo}: ${i.desenho} Textos: ${(i.textos ?? []).join(" / ") || "nenhum"}`).join("\n")}`,
  ];
}

const TAMANHO_DA_LETRA = 'TAMANHO DO TEXTO (ordem do dono, vale para todas as artes): é caneca de loja fina, e não cartaz. Todo o texto fica junto, num bloco compacto de um lado só da caneca, e ocupa no máximo 70% da largura e da altura desse lado, sempre com ampla área vazia em cima, embaixo, à esquerda e à direita. O desenho é o protagonista. O nome é só um pouco maior que a frase e tem peso médio, nunca extra grosso. A hierarquia vem do espaço, do contraste e do capricho na letra, não do tamanho. Ao descrever o texto, nunca escreva "grande", "enorme", "pesado" ou "robusto".';
const LETRA_INTEIRA = "A personalidade vem do formato da letra, nunca do acabamento: preenchimento liso, inteiro e de uma cor só, mesmo quando o desenho é gravura, cordel, vitral, azulejo, aquarela ou papel. Não descreva letra gravada, entalhada, desgastada, carimbada, com cortes, filetes internos, brilho, volume ou textura.";

/** Criador: `PROPOSTAS` canecas completas dentro da estratégia da vez. Pedir várias de uma vez varia muito mais que pedir uma. */
export const PROPOSTAS = 5;
export function pedidoDasPropostas({ sorteio, titulos, recentes = [], opcoes = OPCOES_PADRAO, irmas = [] }) {
  return {
    esquema: objeto({ propostas: lista(objeto({ para_quem: T, ideia: T, frase: T, ...visualDe })) }),
    texto: [
      `Você é o criador de uma loja brasileira de canecas para presente, conhecida por ideias que ninguém mais tem. Crie ${PROPOSTAS} propostas de caneca para a encomenda abaixo.`,
      ...encomenda({ sorteio, opcoes, irmas }), O_QUE_VENDE, BORDAS,
      `AS ${PROPOSTAS} SEGUEM A MESMA ESTRATÉGIA, MAS SÃO CANECAS DIFERENTES: varie a cena, o achado e a paleta; o texto é o mesmo em todas. As duas primeiras ideias que vêm à cabeça são as que todo mundo tem: descarte-as.`,
      `VISUAL: o estilo e a composição já estão na estratégia; tire o melhor deles. Em "cores", 3 a 5 cores com nome e a função de cada uma (principal, apoio, destaque; o fundo é o branco da caneca), fugindo do bege com laranja e do azul-escuro com dourado. Em "letras", o desenho da letra no espírito do estilo e da ideia (de cordel, de placa antiga, manuscrita solta, dos anos 70, de gibi...), e o tamanho dela na arte, ou "sem texto". Letra sem serifa comum é o último recurso. ${LETRA_INTEIRA} ${TAMANHO_DA_LETRA}`,
      '"para_quem": quem ganha a caneca e de quem, em uma linha. "ideia": a cena e o achado, em até 40 palavras. "frase": copie a da estratégia, sem mudar uma letra, ou vazio se ela é "sem texto".',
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
      escolhida: { type: "integer" }, porque: T, titulo: T, categoria: { type: "string", enum: categorias }, outras_categorias: lista({ type: "string", enum: categorias }), tags: lista(T), ...visualDe, desenho: T, textos: lista(T),
      campos: lista(objeto({ tipo: { type: "string", enum: Object.keys(TIPOS).filter((t) => t !== "outro") }, rotulo: T, instrucao: T, atual: T })),
    }),
    texto: [
      "Você é o diretor de arte de uma loja brasileira de canecas para presente. Tem olho treinado, não se encanta com proposta morna e responde pela venda. Um criador trouxe as propostas abaixo: escolha UMA, melhore o que estiver fraco e feche o pedido para o ilustrador.",
      ...encomenda({ sorteio, opcoes, irmas }), O_QUE_VENDE, BORDAS,
      naVitrine > 0 && `As ${naVitrine} imagens são as últimas canecas da vitrine. A nova precisa se diferenciar: dentro da estratégia e das orientações, fuja das cores e das cenas delas.`,
      gosto.sim?.length > 0 && `O QUE JÁ DEU CERTO (vendidas ou escolhidas pelo dono): ${gosto.sim.join("; ")}. Aprenda o tipo de ideia, sem copiar.`,
      gosto.nao?.length > 0 && `O QUE O DONO JOGOU FORA: ${gosto.nao.join("; ")}. Fique longe.`,
      `PROPOSTAS\n${propostas.map((p, i) => `${i + 1}. Para quem: ${p.para_quem}\n   Ideia: ${p.ideia}\n   Frase: ${p.frase || "sem texto"}\n   Visual: cores: ${p.cores}; letras: ${p.letras}`).join("\n")}`,
      `EM "notas", avalie todas, de 0 a 10, com rigor e usando a escala inteira:\n${Object.entries(NOTAS).map(([n, o]) => `- ${n}: ${o}`).join("\n")}\nEm "critica", o ponto mais fraco. Depois, "escolhida": a melhor no conjunto; na dúvida, a mais surpreendente das que se entendem na hora. "porque": em uma frase simples, por que ela vende.`,
      'O PEDIDO FINAL parte da escolhida já com a crítica resolvida. "cores" e "letras": troque se houver opção melhor para a ideia. A letra nasce do mesmo estilo do desenho e tem personalidade: legível não quer dizer sem graça. ' + LETRA_INTEIRA + " " + TAMANHO_DA_LETRA,
      '"desenho": a arte em até 120 palavras, para o ilustrador: cena, personagens e o que fazem, elemento dominante, onde fica cada coisa na faixa horizontal (metade esquerda e metade direita aparecem de lados diferentes da caneca) e o que a torna especial. Poucos elementos, com o desenho em destaque e o texto em bloco compacto. Sem texto: ' + FIGURA_SO + ' As duas metades ficam bem ocupadas, porque cada lado da caneca mostra só uma. Rostos e letras ficam longe das bordas. Diga com que elementos do tema a arte se desfaz no branco à esquerda, à direita e no topo, e o que acontece embaixo.',
      '"textos": cada texto da arte, exatamente como deve sair: português do Brasil correto, com acentos, só a frase da estratégia, sem mudar uma letra, e o que é personalizável por texto. Vazio se a estratégia é "sem texto" e nada for personalizável por texto.',
      campos.length
        ? `"campos": exatamente estes, nesta ordem: ${campos.join(", ")}. Em "atual", o que está na arte: para nome, frase e data, o texto exato, que também entra em "textos" e aparece UMA vez só; para personagem, quem está desenhado no exemplo, bem concreto (ex.: "menina de cabelo cacheado e óculos"), nunca "a foto do cliente". "rotulo" é o nome do campo para o cliente (ex.: "Nome da professora") e "instrucao", uma dica curta para ele preencher.`
        : '"campos": vazio.',
      '"outras_categorias": até 2 outras da lista em que a caneca também cabe de verdade; vazio se não couber em nenhuma outra. "titulo": 2 a 5 palavras, como nome de produto, sem o nome de exemplo. "tags": 4 a 8, minúsculas, que o cliente buscaria: para quem é, ocasião, assunto.',
    ].filter(Boolean).join("\n\n"),
  };
}

const letras = (t) => String(t).toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Arruma a ideia da IA; lança erro se não dá para usar. */
export function lerIdeia(r, { sorteio, categorias }) {
  const curto = (v, n) => String(v ?? "").trim().slice(0, n);
  const ideia = {
    titulo: curto(r.titulo, 60), categoria: categorias.includes(r.categoria) ? r.categoria : "", outras_categorias: (r.outras_categorias ?? []).filter((c) => categorias.includes(c)), tags: normalizarTags(r.tags),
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
    sorteio.assunto, ESTILOS.find((c) => c.nome === visual.estilo)?.texto ?? visual.estilo, `Composição: ${semLetraGrande(visual.jeito, true)}`, visual.cores && `Paleta: ${visual.cores}`, visual.letras && `Letras: ${letraLimpa(visual.letras)}`,
  ].filter(Boolean) };
}

/** A descrição da imagem costuma dizer "letras grandes", e isso vencia o limite de tamanho. */
const GRANDE = /,?\s*(?:\be\s+)?(?:(?:em|de)\s+)?(?:tamanhos?\s+)?(?:(?:bem|muito|mais)\s+)?\b(?:grandes?|enormes?|gigantes?|imens[ao]s?|pesad[ao]s?|robust[ao]s?)\b/gi;
export const semLetraGrande = (t, soDoTexto = false) => soDoTexto
  ? t.replace(/\b(?:textos?|letras?|frases?|palavras?|lettering)\b[^.;]*/gi, (trecho) => trecho.replace(GRANDE, "").replace(EFEITOS, "")) : t.replace(GRANDE, "");

/** Efeitos que a leitura da imagem descreve nas letras e que, impressos, parecem falha: pincel seco, desgaste, brilho, volume, adesivo. */
const EFEITOS = /,?\s*(?:\b(?:e|com|em|de)\s+)*(?:(?:um|uma|leves?|levemente|sutil|sutis|bem|efeito|aparência|acabamento|aspecto|traços?|bordas?|formas?|impressão)\s+(?:de\s+|e\s+)?)*\b(?:irregular(?:es)?|text?ur(?:a|as|ad[oa]s?)|gast[oa]s?|desgastad[oa]s?|envelhecid[oa]s?|falhad[oa]s?|rústic[oa]s?|granulad[oa]s?|pincel|pinceladas?|carimbo|giz|aquarelad[oa]s?|volum[ée]tric[oa]s?|volume|tridimensiona(?:l|is)|brilhos?(?:\s+brancos?)?|brilhantes?|reflexos?|sombras?(?:\s+[^,;.]*)?|sombread[oa]s?|degrad[êe]|adesivo(?:\s+recortado)?|recortad[oa]s?|pintinhas(?:\s+brancas)?|ornamentad[oa]s?|ornamentos?(?:\s+florais)?)\b/giu;
export const letraLimpa = (t) => semLetraGrande(t).replace(EFEITOS, "").replace(/\s+([,;.])/g, "$1").replace(/^[\s,;:]+/, "").trim();

/** Trechos (entre vírgulas e pontos) que pedem contorno, sombra, adesivo ou enfeite na letra. Saem inteiros; os que proíbem ("sem", "não") ficam. */
const ENFEITA = /contorn|adesivo|sombr|volum|\b3d\b|tridimens|brilh|text?ur|desgast|gast[oa]|vintage|pincel|falhad|ornament|granulad|esmaec|irregular|carimb|intern[oa]|dentro das letras|atravess|cruzando|sobrepost/i;
const DE_LETRA = /\b(?:textos?|letras?|frases?|palavras?|lettering|caligrafia|cursiv[oa]s?)\b/i;
const QUADRINHO = /quadrinho|pop ?art|comic|hq\b/i;
/** Letra clara em cima de recorte escuro sai manchada na qualidade usada: vira cor escura. */
const CLARA = /(?<!(?:fundo|porcelana|papel|céu|área|janela|faixa|balão|placa)\s)(?:(?:em|de cor)\s+)?(?<![\p{L}-])(?:creme|branc[oa]s?|bege|marfim|off-white|amarel[oa]s?)(?:[\s-]+clar[oa]s?)?(?![\p{L}-])/giu;
/** Texto escrito num objeto do desenho fica no objeto, na cor que contrasta com ele. */
const NO_OBJETO = /\b(?:dentro d|integrad|(?:à|na) frente d|fora d|impress|n[oa] (?:caroço|regador|placa|balão|camiseta|xícara|caneca|livro|cartaz|caixa|corpo|barriga|rótulo|bolsa|boné))/i;
const semEnfeite = (frase) => frase.split(/(?<=[,;:])\s+/).map((t) => DE_LETRA.test(t) && !NO_OBJETO.test(frase) ? t.replace(CLARA, "em cor escura da paleta") : t).filter((t) => !ENFEITA.test(t) || /\b(?:sem|não|nem|nenhum[a]?)\b/i.test(t)).join(" ").replace(/[,;:]\s*$/, ".");
/** Limpa a descrição das letras em qualquer parte do plano. `tudo`: a arte é só letra, e a técnica e as cores também falam dela. */
export const descricaoLimpa = (t, tudo = false) => String(t ?? "").split(/(?<=[.!?])\s+/).map((f) => tudo || DE_LETRA.test(f) ? semEnfeite(f) : f).filter((f) => /\p{L}/u.test(f)).join(" ");

/** Vai no fim do pedido quando a arte tem texto. O dono: falha proposital na letra parece defeito de impressão. */
export const LETRA_SEM_FALHA = [
  "PRINT-SAFE LETTERING (strict, the last word on letters, overrides style, reference and description): the letters look like a clean vector font cut from ONE sheet of solid colored vinyl. Every stroke has the same flat color all over, 100% opaque, at full strength from the first to the last letter. A single paler, faded, washed, transparent, cracked, bitten or unpainted spot in a letter makes the whole art unsellable, because on the mug it looks like a printing defect.",
  "No distressed, vintage, stamp, chalk, dry-brush, watercolor, glossy, 3D, chrome or sticker effect on letters. No flowers, dots or drawings inside them. No gray or white halo, double contour or drop shadow around them; only a comic-book style may have one even black outline; every other style has NO outline at all, even if the description or the attached image shows one. No other word, line or drawing passes over or under a letter.",
  "CONTRAST: the words are painted in ONE dark color of the palette, directly on the white porcelain or on a plain light area, with nothing behind them. Never paint light letters (white, cream, yellow, pastel) and never put a dark patch, ribbon, banner or silhouette behind the words, even if the description or the attached image shows one: light letters come out stained in print. If the background of the art is dark, open a generous plain light area with a clean edge for the words. Only words written on an object of the scene (sign, balloon, label) stay on it, in one flat color with strong contrast.",
].join(" ");

/** O dono quer cada lado da caneca com o seu conteúdo no centro dele. O gerador junta tudo no meio da faixa, que é a frente partida da caneca. */
export const CENTRO_DE_CADA_LADO = [
  "TWO CENTERED SIDES (strict layout, overrides the arrangement of any reference and of the instructions above): split the canvas in two equal halves. The center of the LEFT half is at 25% of the canvas width (x = 680 of 2720 px); the center of the RIGHT half is at 75% (x = 2040 px).",
  "Each half has ONE main content: the figure, the object or group, or the text block. Its middle sits exactly on the center of its own half, with the same free space at its left and at its right, and it is also balanced in height. A figure or object is generous: it fills about 60% to 75% of the width of its half or about 80% of the canvas height, whichever comes first. The text block keeps its small size and is centered in its half.",
  "The strip in the middle of the canvas, from 43% to 57% of the width, holds no figure, object or letter, only background or a few light loose ornaments. Never bring the figure and the text together around the middle of the canvas, leaving the outer sides empty.",
  "A continuous scene follows the same rule: the scenery runs along the whole band, but the main figure is centered on 25%, and the right half has its own point of interest (a tree, a house, flowers, a window, the moon, whatever fits the theme) centered on 75%.",
].join(" ");

/** Fecha o prompt da arte. O gerador, na qualidade low, tende a riscar e manchar letras e formas quando o estilo tem textura. */
export const ACABAMENTO = [
  "FLAWLESS FINISH (most important, overrides the style): the file goes straight to the printer, so nothing may look scratched, chipped, worn, stained or unfinished.",
  "LETTERS: every letter is one complete, solid shape filled edge to edge with a single flat opaque color, like clean vector type. Inside the strokes there is nothing at all: no inline or highlight lines, scratches, cracks, gaps, notches, stains, brush marks, grain, gradient, gloss or bits of background showing through. Smooth, closed, continuous outlines. All letters of a word share the same color and finish. The texture of the art style belongs only to the illustration, never to the letters. Keep empty space around the words: no ray, line, leaf or ornament crosses or touches a letter.",
  "ARTWORK: every figure, object, frame, line and ornament is fully drawn and closed: no missing pieces, broken or interrupted lines, half-erased areas, smudges, stray specks or patchy color. Repeated ornaments are equally complete. Flat areas are even and fully opaque. The finish at the left, right and top is made of complete, crisp shapes that get smaller and sparser, never of worn, scratchy, dry-brush, half-erased or washed-out paint, which looks like a printing fault. In watercolor styles the wash stays soft and continuous, only around the figure and far from the words. Prefer few and simple elements, perfectly finished, over many small ones.",
].join("\n");

/** O acabamento da estampa miúda: o outro pede poucos elementos e fala de letras. */
export const ACABAMENTO_DA_ESTAMPA = "FLAWLESS FINISH: the file goes straight to the printer. Every tiny drawing is simple, complete, closed and readable at its small size: few details, clean outlines, solid even colors. No smudges, stray specks, broken lines, half-drawn shapes, letters, numbers or shadows. Everything between the drawings is exact pure white #FFFFFF.";

/** O da estampa cheia: aqui os desenhos são grandes e podem ter fundo de cor. */
export const ACABAMENTO_DA_FAIXA = "FLAWLESS FINISH: the file goes straight to the printer. Every stripe, shape and drawing is complete, closed and filled with one solid, even, opaque color, with clean outlines. No smudges, stains, stray specks, scratches, broken lines, half-drawn shapes, letters, numbers or shadows. Keep the pattern regular from end to end.";
/** Estampa da fila pronta: true é a miúda, "faixa" é a cheia. `arrumada`: o plano já diz o que vai nos dois lados, sem cenário. */
export const acabamentoDe = (padrao, arrumada = false, comTexto = false) => padrao === "faixa" ? (comTexto ? ACABAMENTO_DA_FAIXA.replace("letters, numbers or ", "") : ACABAMENTO_DA_FAIXA) : padrao ? ACABAMENTO_DA_ESTAMPA : (arrumada ? CENTRO_DE_CADA_LADO.replace(/ A continuous scene.*$/, "") : CENTRO_DE_CADA_LADO) + "\n\n" + ACABAMENTO;

/** Reparte o texto em linhas parecidas, com a menor linha mais comprida possível. */
function emLinhas(texto, quantas) {
  const palavras = texto.split(/\s+/).filter(Boolean);
  for (let largura = Math.max(...palavras.map((p) => p.length)); ; largura++) {
    const linhas = [];
    for (const p of palavras) {
      const junto = linhas.length ? `${linhas.at(-1)} ${p}` : "";
      if (junto && junto.length <= largura) linhas[linhas.length - 1] = junto; else linhas.push(p);
    }
    if (linhas.length <= quantas) return linhas;
  }
}

/**
 * Só o limite do bloco não bastava: numa arte que era quase só frase, o gerador enchia o lado inteiro.
 * Aqui vão as linhas prontas e a altura da letra, para caber em 650 x 400 px da faixa de 2720 x 1120.
 */
export function letraNaMedida(textos, nome = "", deImagem = false, letreiro = 0) {
  if (!textos.length) return "";
  // inicial ou interjeição de gibi: a palavra é o desenho, e ainda cabe em 70% do lado
  if (letreiro) return `EXACT LETTERING SIZE (overrides any size written above): "${textos[0]}" is the main drawing of its half, one single time, on one line, with letters ${letreiro} px tall on the 1120 px high canvas (${Math.round(letreiro / 11.2)}% of the height), centered in its half, with calm space on its four sides. The whole lettering is never wider than 850 px nor taller than ${Math.round(letreiro * 1.15)} px. No other letter or word anywhere.`;
  // com a imagem do dono anexada, o gerador copia o tamanho das letras dela e passa muito do pedido: pede-se menos
  const [teto, alto, largo] = deImagem ? [64, 300, 520] : [90, 400, 650];
  const letra = Math.min(teto, alto / (1.35 * textos.length));
  const destaque = textos.length > 2 && textos.includes(nome) ? 1.4 : 1; // numa caneca com título, nome e frase, o nome aparece mais
  const opcoes = [1, 2, 3, 4, 5, 6].map((n) => {
    const linhas = textos.map((t) => emLinhas(t, n));
    const maior = Math.max(...linhas.flat().map((l) => l.length));
    return { linhas, altura: Math.min(letra, largo / (0.6 * maior), alto / (1.35 * (linhas.flat().length + destaque - 1))) };
  });
  const { linhas, altura } = opcoes.reduce((a, b) => (b.altura > a.altura ? b : a));
  return `EXACT LETTERING LAYOUT (overrides any line count or size written above): ${linhas.map((l) => l.map((x) => `"${x}"`).join(" / ")).join("; then ")}. Each slash is a line break. Capital letters are about ${Math.round(altura / 11.2)}% of the canvas height tall (${Math.round(altura)} px of 1120), all lines close together.${destaque > 1 ? ` Only the name "${nome}" is taller, about ${Math.round(altura * destaque)} px, as the highlight of the block; the first text is its title and the last one is the message.` : ""} ${deImagem ? "The lettering of the attached reference fills its picture: copy its style and colors, NEVER its scale. Here the same lettering is drawn about three times smaller, like a small stamp in the middle of its half, with white all around it. " : ""}This looks small on the canvas and that is what the owner wants, even when the art is only a phrase: the area around the words stays plain white and is not filled with bigger letters.`;
}

/** O que vai junto dos comandos no prompt da arte. */
export const instrucoesDaArte = ({ desenho, textos }, estampa = false) => [semLetraGrande(textos.length ? descricaoLimpa(desenho) : desenho, true),
  textos.length ? `Textos da arte, exatamente assim, uma vez cada, e nenhum outro: ${textos.map((t) => `"${t}"`).join(" e ")}` : "Sem nenhum texto",
  !textos.length && !estampa && FIGURA_SO,
  textos.length && "Tamanho do texto: bloco pequeno e compacto, de um lado só da caneca, com no máximo 70% da largura e da altura desse lado e ampla área vazia nos quatro lados em volta dele",
  textos.length && "Letras de contorno nítido e preenchimento liso, uniforme e de cor sólida e forte: sem manchas, partes claras ou apagadas, riscos, falhas, textura, desgaste, pincel seco, reflexo, sombra ou enfeite por dentro",
  "Personagens e elementos originais, sem marcas, logotipos, famosos ou personagens conhecidos"].filter(Boolean).join(". ");

/** Onde ficou, na arte pronta, cada coisa que o cliente troca. Ninguém julga a arte: quem escolhe o que vai para a loja é o dono. */
export function pedidoDasAreas(campos) {
  const n = { type: "integer" };
  return {
    esquema: objeto({ areas: lista(objeto({ campo: n, x1: n, y1: n, x2: n, y2: n })) }),
    texto: `A imagem é uma arte de caneca. Dê em "areas" a caixa que cobre por inteiro cada item abaixo, sem pegar os vizinhos, em milésimos da imagem (0 a 1000; x da esquerda para a direita, y de cima para baixo). Não ponha o que não achar.\n${campos.map((c, i) => `campo ${i + 1}: ${TIPOS[c.tipo].letras ? `o texto "${c.atual}"` : `a pessoa ou o bicho principal da arte, mesmo que não seja bem assim: ${c.atual}`}`).join("\n")}`,
  };
}

const caixaBoa = (a) => a.x2 - a.x1 >= 20 && a.y2 - a.y1 >= 20;

/** Põe nos campos o lugar que a IA achou, com uma folga em volta. */
export function camposComLugar(campos, areas = []) {
  const entre = (v) => Math.min(1, Math.max(0, v));
  return campos.map((c, i) => {
    const a = areas.find((x) => x.campo === i + 1 && caixaBoa(x));
    if (!a) return c;
    const [x, y] = [entre(a.x1 / 1000 - 0.02), entre(a.y1 / 1000 - 0.03)];
    return { ...c, area: { x, y, w: entre(a.x2 / 1000 + 0.02) - x, h: entre(a.y2 / 1000 + 0.03) - y } };
  });
}
