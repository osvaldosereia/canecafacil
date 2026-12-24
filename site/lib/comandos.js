// Biblioteca de comandos prontos. Cada item é [nome curto, instrução enviada ao gerador].
// Os ajustes guardam só o que a equipe criou (comandosProprios) ou apagou (comandosOcultos).

import { semAcento } from "./texto.js";

export const MEUS = "Meus comandos";

const PRONTOS = {
  "Estilo do desenho": [
    ["Aquarela", "Estilo aquarela suave, pinceladas translúcidas, bordas macias e respingos delicados"],
    ["Cartoon fofo", "Estilo cartoon fofo, traços limpos e contorno marcado"],
    ["Kawaii", "Estilo kawaii: personagens fofinhos com rostinhos felizes, bochechas rosadas e formas arredondadas"],
    ["Realista", "Ilustração realista e detalhada"],
    ["Retrô anos 70", "Estilo retrô anos 70: curvas, listras, sol estilizado, cores quentes e leve textura de impressão antiga"],
    ["Retrô anos 80", "Estilo retrô anos 80: formas geométricas, degradês, grade em perspectiva e cores elétricas"],
    ["Vintage envelhecido", "Estilo vintage de rótulo antigo, com selo, ornamentos, textura gasta e cores desbotadas"],
    ["Line art", "Line art elegante: desenho de linha contínua e fina, poucos preenchimentos, muito respiro"],
    ["Vetor chapado", "Ilustração vetorial chapada (flat), formas simples, cores sólidas e sem sombras complexas"],
    ["3D de animação", "Visual 3D de animação, com volumes macios, iluminação suave e personagens originais"],
    ["Mangá / anime", "Estilo mangá/anime com personagens originais, traço expressivo e olhos brilhantes"],
    ["Pop art", "Estilo pop art: contornos pretos grossos, retícula de pontos e cores chapadas contrastantes"],
    ["Grafite", "Estilo grafite urbano, tinta spray, escorridos e energia de arte de rua"],
    ["Desenho a lápis", "Desenho feito a lápis e nanquim, com hachuras e aparência artesanal"],
    ["Boho", "Estilo boho: folhas, arcos, sol e lua, traços orgânicos e tons terrosos"],
    ["Botânico floral", "Ilustração botânica com flores e folhagens delicadas, detalhadas e bem distribuídas"],
    ["Colagem scrapbook", "Estilo colagem scrapbook: recortes de papel, fitas adesivas, carimbos e anotações desenhadas"],
    ["Pixel art", "Estilo pixel art de videogame clássico, com pixels grandes e bem definidos"],
    ["Geométrico", "Composição geométrica moderna, com blocos de cor, círculos e linhas alinhadas"],
    ["Vitral", "Estilo vitral: peças de cores vivas separadas por contornos escuros"],
  ],
  "Cores": [
    ["Vivas e saturadas", "Cores vivas e saturadas, alto contraste"],
    ["Tons pastel", "Paleta de tons pastel suaves e claros"],
    ["Preto e branco", "Arte apenas em preto e branco, com bom contraste"],
    ["Preto com um destaque", "Arte em preto e branco com uma única cor de destaque"],
    ["Tons terrosos", "Paleta terrosa: caramelo, terracota, bege, verde-oliva e marrom"],
    ["Azul e branco", "Paleta em vários tons de azul com branco"],
    ["Rosa e delicado", "Paleta delicada em tons de rosa, nude e branco"],
    ["Lilás e roxo", "Paleta em tons de lilás, lavanda e roxo"],
    ["Verde natureza", "Paleta em tons de verde com detalhes em bege e branco"],
    ["Vermelho e preto", "Paleta forte em vermelho, preto e branco"],
    ["Verde e amarelo", "Paleta nas cores do Brasil: verde, amarelo, azul e branco"],
    ["Cores quentes", "Paleta quente: amarelo, laranja, vermelho e vinho"],
    ["Cores frias", "Paleta fria: azul, turquesa, verde-água e roxo"],
    ["Dourado elegante", "Detalhes com aparência dourada (degradê de amarelo-ocre), sobre tons sóbrios e elegantes"],
    ["Neon", "Cores neon vibrantes sobre fundo bem escuro"],
    ["Cores da inspiração", "Usar exatamente a paleta de cores da imagem de inspiração"],
  ],
  "Fundo": [
    ["Branco limpo", "Fundo branco limpo, deixando o branco da caneca aparecer"],
    ["Colorido de ponta a ponta", "Fundo colorido cobrindo toda a faixa, de ponta a ponta"],
    ["Preto", "Fundo preto sólido, com elementos claros em destaque"],
    ["Degradê suave", "Fundo em degradê suave entre duas cores que combinem com o tema"],
    ["Pôr do sol", "Fundo em degradê de pôr do sol: laranja, rosa e roxo"],
    ["Céu com nuvens", "Fundo de céu azul claro com nuvens macias"],
    ["Céu estrelado", "Fundo de céu noturno com estrelas e brilho suave"],
    ["Manchas de aquarela", "Fundo com manchas de aquarela suaves atrás do desenho principal"],
    ["Papel kraft", "Fundo com textura de papel kraft"],
    ["Madeira", "Fundo com textura de madeira rústica"],
    ["Mármore", "Fundo com textura de mármore claro com veios delicados"],
    ["Quadro-negro", "Fundo de quadro-negro com desenhos e letras em estilo giz"],
    ["Desfocado com luzes", "Fundo desfocado com pontos de luz (bokeh)"],
    ["Flores miúdas", "Fundo com padrão repetido de flores miúdas"],
    ["Confetes", "Fundo festivo com confetes e serpentinas"],
    ["Listras", "Fundo de listras elegantes nas cores do tema"],
    ["Xadrez", "Fundo xadrez delicado nas cores do tema"],
  ],
  "Composição": [
    ["Mesmo desenho dos 2 lados", "Mesmo desenho principal nos dois lados da caneca"],
    ["Desenho + frase", "Desenho de um lado e frase do outro lado"],
    ["Faixa contínua", "Cena contínua dando a volta na caneca, sem emendas aparentes"],
    ["Padrão repetido", "Padrão repetido (estampa corrida) cobrindo toda a arte com os elementos do tema"],
    ["Bordas sem corte", "Nada encosta no limite da arte: desenhos, letras, manchas e enfeites aparecem inteiros e terminam antes das quatro bordas, com acabamento solto e suave e só branco liso em volta, sem moldura nem linha de contorno"],
    ["Minimalista", "Composição minimalista, poucos elementos e muito respiro"],
    ["Cheia de elementos", "Composição rica, com muitos elementos pequenos do tema ao redor do principal"],
    ["Selo redondo", "Desenho principal dentro de um selo ou emblema redondo"],
    ["Moldura floral", "Desenho ou texto central emoldurado por flores e folhagens"],
    ["Coroa de folhas", "Elemento central dentro de uma guirlanda de folhas"],
    ["Elemento gigante", "Um único elemento grande e marcante como protagonista"],
    ["Espaço para foto", "Deixar uma área central lisa e clara, emoldurada, para colocar uma foto depois"],
    ["Espaço para nome", "Deixar uma faixa lisa e bem visível para escrever um nome depois"],
    ["Transformar a foto em desenho", "Transformar as pessoas ou o animal da imagem de inspiração em ilustração, mantendo as feições reconhecíveis"],
    ["Releitura de artista", "Você é o artista: analise a composição, o estilo e o clima da imagem de inspiração e crie uma arte nova, inspirada nela, parecida na ideia mas não idêntica, com desenhos, poses e arranjo próprios, para não parecer plágio"],
    ["Fiel à inspiração", "Manter o desenho da imagem de inspiração o mais fiel possível, apenas adaptando ao formato"],
  ],
  "Texto e letras": [
    ["Frase criada pela IA", "Analise a imagem de inspiração (ou o tema pedido, se não houver imagem) e crie uma frase curta e original, em português, que fique perfeita para ela, bem visível e integrada à arte"],
    ["Sem texto", "Sem nenhum texto na arte"],
    ["Letra cursiva", "Frase em lettering cursivo feito à mão, bem legível"],
    ["Letras grandes", "Texto grande, grosso e em maiúsculas, como destaque principal"],
    ["Letras divertidas", "Letras arredondadas, coloridas e divertidas"],
    ["Letras clássicas", "Tipografia clássica com serifa, elegante"],
    ["Letras retrô", "Letras retrô com sombra em camadas"],
    ["Letras máquina de escrever", "Texto em estilo máquina de escrever"],
    ["Texto em arco", "Texto em arco acompanhando o desenho principal"],
    ["Mistura de fontes", "Misturar letra cursiva e letra em maiúsculas, destacando a palavra principal"],
    ["Contorno no texto", "Texto com contorno contrastante para ficar legível sobre qualquer fundo"],
    ["Verbete de dicionário", "Texto em formato de verbete de dicionário sobre o tema: palavra em destaque, classe gramatical e definição curta e carinhosa"],
    ["Inicial (monograma)", "Criar um monograma decorado com a letra inicial informada na instrução"],
  ],
  "Frases prontas": [
    ["Melhor mãe do mundo", "Escrever a frase \"Melhor mãe do mundo\""],
    ["Melhor pai do mundo", "Escrever a frase \"Melhor pai do mundo\""],
    ["Vó é amor em dobro", "Escrever a frase \"Vó é amor em dobro\""],
    ["Vô, meu herói", "Escrever a frase \"Vô, meu herói\""],
    ["Amo você", "Escrever a frase \"Amo você\""],
    ["Meu lugar favorito", "Escrever a frase \"Meu lugar favorito é ao seu lado\""],
    ["Amizade", "Escrever a frase \"Amigos são a família que a gente escolhe\""],
    ["Bom dia", "Escrever a frase \"Bom dia!\""],
    ["Primeiro o café", "Escrever a frase \"Primeiro o café, depois o resto\""],
    ["Café e coragem", "Escrever a frase \"Café na caneca e coragem no coração\""],
    ["Não fale comigo", "Escrever a frase \"Não fale comigo antes do café\""],
    ["Reunião que podia ser e-mail", "Escrever a frase \"Sobrevivi a mais uma reunião que podia ser um e-mail\""],
    ["Sextou", "Escrever a frase \"Sextou!\""],
    ["Gratidão", "Escrever a frase \"Gratidão\""],
    ["Vai dar certo", "Escrever a frase \"Calma, vai dar certo\""],
    ["Um dia de cada vez", "Escrever a frase \"Um dia de cada vez\""],
    ["Acredite em você", "Escrever a frase \"Acredite em você\""],
    ["Feliz aniversário", "Escrever a frase \"Feliz aniversário!\""],
    ["Obrigado por tudo", "Escrever a frase \"Obrigado por tudo\""],
    ["Você é especial", "Escrever a frase \"Você é especial\""],
  ],
  "Datas comemorativas": [
    ["Ano Novo", "Tema Ano Novo: fogos, brilhos, taças e clima de recomeço"],
    ["Volta às aulas", "Tema volta às aulas: cadernos, lápis, mochila e maçã"],
    ["Carnaval", "Tema Carnaval: confetes, serpentinas, máscaras e muita cor"],
    ["Dia da Mulher", "Tema Dia da Mulher: figuras femininas diversas, flores e força"],
    ["Páscoa", "Tema Páscoa: coelhos, ovos decorados e flores de primavera"],
    ["Dia das Mães", "Tema Dia das Mães: flores, corações e uma cena de carinho entre mãe e filhos"],
    ["Dia dos Namorados", "Tema Dia dos Namorados (12 de junho): casal, corações e clima romântico"],
    ["Festa Junina", "Tema Festa Junina: bandeirinhas, fogueira, balões decorativos, chapéu de palha e milho"],
    ["Dia do Amigo", "Tema Dia do Amigo: amigos juntos, abraço e alegria"],
    ["Dia dos Pais", "Tema Dia dos Pais: cena de carinho entre pai e filhos, com bigode, ferramentas ou gravata como detalhes"],
    ["Dia dos Avós", "Tema Dia dos Avós: avós e netos, flores, café e aconchego"],
    ["Dia das Crianças", "Tema Dia das Crianças: brinquedos, balões e brincadeiras"],
    ["Dia dos Professores", "Tema Dia dos Professores: livros, lousa, maçã, lápis e corações"],
    ["Outubro Rosa", "Tema Outubro Rosa: laço rosa, mulheres unidas e flores"],
    ["Halloween", "Tema Halloween divertido: abóboras, morcegos e fantasminhas simpáticos"],
    ["Novembro Azul", "Tema Novembro Azul: laço azul, bigode e cuidado com a saúde"],
    ["Consciência Negra", "Tema Consciência Negra: valorização da cultura e da beleza negra, com orgulho e cores ricas"],
    ["Natal clássico", "Tema Natal clássico: árvore, presentes, guirlanda, vermelho e verde"],
    ["Natal cristão", "Tema Natal cristão: presépio delicado e estrela de Belém"],
    ["Natal fofo", "Tema Natal fofo: Papai Noel, renas e boneco de neve em cartoon"],
  ],
  "Amor e família": [
    ["Casal", "Tema casal apaixonado, cena romântica e delicada"],
    ["Casal (metades)", "Arte para par de canecas de casal: metade de um coração ou de uma cena, que se completa com a outra caneca"],
    ["Família", "Tema família reunida e feliz, em ilustração acolhedora"],
    ["Mamãe coruja", "Tema mamãe coruja: coruja mãe abraçando corujinhas"],
    ["Pai churrasqueiro", "Tema pai churrasqueiro: churrasqueira, espetos, avental e fumaça"],
    ["Gravidez", "Tema espera do bebê: sapatinhos, ursinho e tons suaves"],
    ["Chá de revelação", "Tema chá de revelação: azul e rosa, balões e interrogação, \"menino ou menina?\""],
    ["Padrinhos", "Tema convite para padrinhos de casamento: elegante, com alianças e folhagens"],
    ["Casamento", "Tema casamento: alianças, buquê e folhagens, elegante"],
    ["Bodas", "Tema bodas de casamento: elegante, flores e detalhes dourados"],
    ["Irmãos", "Tema irmãos: companheirismo e brincadeira"],
    ["Madrinha e padrinho", "Tema homenagem a madrinha ou padrinho: carinho, corações e delicadeza"],
  ],
  "Profissões": [
    ["Professora", "Tema professora: livros, lápis, maçã e lousa"],
    ["Enfermagem", "Tema enfermagem: estetoscópio, coração, touca e cuidado"],
    ["Medicina", "Tema medicina: estetoscópio, jaleco e batimentos cardíacos"],
    ["Odontologia", "Tema odontologia: dente sorridente, escova e espelho clínico"],
    ["Psicologia", "Tema psicologia: letra grega psi, cérebro florido e acolhimento"],
    ["Fisioterapia", "Tema fisioterapia: movimento, coluna estilizada e cuidado"],
    ["Veterinária", "Tema veterinária: cães, gatos, patinhas e estetoscópio"],
    ["Advocacia", "Tema advocacia: balança da justiça, livros e martelo"],
    ["Contabilidade", "Tema contabilidade: calculadora, gráficos e planilhas"],
    ["Engenharia", "Tema engenharia: capacete, plantas, engrenagens e régua"],
    ["Arquitetura", "Tema arquitetura: plantas, compasso e fachadas em linha"],
    ["Programação", "Tema programador: código na tela, notebook e café"],
    ["Vendas", "Tema vendas: metas, gráfico em alta, aperto de mãos e foguete"],
    ["Cozinha", "Tema cozinheiro e chef: chapéu, panelas, temperos e utensílios"],
    ["Confeitaria", "Tema confeiteira: bolos, cupcakes, batedor e granulados"],
    ["Beleza", "Tema cabeleireira e manicure: tesoura, secador, esmaltes e flores"],
    ["Barbearia", "Tema barbeiro: navalha, tesoura, poste listrado e estilo vintage"],
    ["Motorista", "Tema caminhoneiro e motorista: caminhão, estrada e horizonte"],
    ["Mecânica", "Tema mecânico: chaves, engrenagens, motor e graxa"],
    ["Agro", "Tema agro: fazenda, trator, plantação, gado e chapéu"],
    ["Fotografia", "Tema fotógrafo: câmera, filme e molduras de fotos"],
    ["Policial e bombeiro", "Tema profissionais de segurança e resgate: capacete, escudo genérico e heroísmo, sem brasões oficiais"],
  ],
  "Hobbies e paixões": [
    ["Café", "Tema amor por café: grãos, xícaras, coador e vapor desenhado"],
    ["Torcedor", "Tema torcedor: bola, arquibancada e as cores do time que eu informar, sem escudos nem logotipos oficiais"],
    ["Seleção brasileira feminina", "Tema torcida pela Copa do Mundo Feminina de 2027 no Brasil: jogadoras, bola e verde e amarelo, sem logotipos oficiais"],
    ["Pesca", "Tema pescaria: peixe saltando, vara, barco e rio"],
    ["Churrasco", "Tema churrasco com amigos: grelha, carnes e brasa"],
    ["Leitura", "Tema amor pelos livros: pilhas de livros, óculos e plantas"],
    ["Games", "Tema games: controle, fones, itens de fase e personagens originais"],
    ["Academia", "Tema academia: halteres, energia e superação"],
    ["Corrida e ciclismo", "Tema esporte ao ar livre: corrida e bicicleta em paisagem"],
    ["Viagem", "Tema viagens: mapa, mala, avião, carimbos e pontos turísticos"],
    ["Praia", "Tema praia: mar, coqueiros, sol e pranchas"],
    ["Campo e montanha", "Tema natureza: montanhas, pinheiros, trilha e acampamento"],
    ["Música", "Tema música: notas, fones, violão e discos de vinil"],
    ["Moto", "Tema motociclismo: moto estradeira original, asas e estrada"],
    ["Carro antigo", "Tema carros antigos: carro clássico genérico, sem logotipos, em estilo vintage"],
    ["Jardinagem", "Tema jardinagem: plantas em vasos, regador e borboletas"],
    ["Costura e crochê", "Tema artesanato: novelos, agulhas, linhas e botões"],
    ["Astrologia", "Tema signo informado na instrução: constelação, símbolo, lua e estrelas"],
  ],
  "Pets": [
    ["Cachorro", "Tema cachorro fofo, com patinhas, ossinhos e corações"],
    ["Gato", "Tema gato fofo, com novelo, patinhas e peixinhos"],
    ["Cão e gato", "Tema cachorro e gato amigos"],
    ["Pet da foto", "Ilustrar o animal da imagem de inspiração, mantendo raça, cores e manchas reconhecíveis"],
    ["Mãe de pet", "Tema mãe de pet: mulher com seus bichinhos, patinhas e corações"],
    ["Pai de pet", "Tema pai de pet: homem com seus bichinhos, patinhas e companheirismo"],
    ["Pássaros", "Tema pássaros coloridos em galhos floridos"],
    ["Cavalo", "Tema cavalo em campo aberto, com crina ao vento"],
  ],
  "Infantil": [
    ["Safári", "Tema infantil safári: leão, girafa, elefante e folhagens"],
    ["Fazendinha", "Tema infantil fazendinha: vaca, porquinho, galinha, celeiro e trator"],
    ["Fundo do mar", "Tema infantil fundo do mar: peixes, tartaruga, polvo e corais"],
    ["Dinossauros", "Tema infantil dinossauros simpáticos e coloridos, com vulcão e folhas"],
    ["Espaço", "Tema infantil espaço: foguete, planetas, astronauta e estrelas"],
    ["Unicórnio", "Tema infantil unicórnio, arco-íris, nuvens e estrelas"],
    ["Princesa", "Tema infantil princesa original: castelo, coroa e flores"],
    ["Super-herói", "Tema infantil super-herói original, com capa, máscara e raios"],
    ["Sereia", "Tema infantil sereia original, conchas e tons de mar"],
    ["Carrinhos", "Tema infantil carrinhos e pistas coloridas"],
    ["Jardim encantado", "Tema infantil jardim encantado: fadas originais, cogumelos e borboletas"],
    ["Circo", "Tema infantil circo: tenda, balões e animais simpáticos"],
    ["Ursinhos", "Tema infantil ursinhos carinhosos originais, em tons suaves"],
    ["Futebol infantil", "Tema infantil futebol: crianças jogando bola, sem escudos oficiais"],
  ],
  "Fé e espiritualidade": [
    ["Cruz delicada", "Tema fé cristã: cruz delicada com flores e luz suave"],
    ["Nossa Senhora Aparecida", "Ilustração respeitosa e delicada de Nossa Senhora Aparecida, com flores"],
    ["Anjo da guarda", "Ilustração delicada de anjo da guarda protegendo uma criança"],
    ["Leão de Judá", "Ilustração majestosa de um leão, representando o Leão de Judá"],
    ["O Senhor é meu pastor", "Escrever o versículo \"O Senhor é o meu pastor, nada me faltará. Salmo 23:1\""],
    ["Tudo posso", "Escrever o versículo \"Tudo posso naquele que me fortalece. Filipenses 4:13\""],
    ["Deus é fiel", "Escrever a frase \"Deus é fiel\""],
    ["Fé maior que o medo", "Escrever a frase \"Que a sua fé seja maior que o seu medo\""],
    ["Batizado e comunhão", "Tema batizado ou primeira comunhão: pomba, vela e flores brancas"],
    ["Mandalas", "Tema espiritualidade: mandala detalhada e harmoniosa"],
  ],
  "Festas e brindes": [
    ["Aniversário adulto", "Tema aniversário adulto: balões, bolo, brilho e elegância"],
    ["Aniversário infantil", "Tema festa de aniversário infantil: bolo, balões, chapéus e presentes"],
    ["15 anos", "Tema festa de 15 anos: coroa, flores e brilhos delicados"],
    ["Formatura", "Tema formatura: capelo, diploma, louros e comemoração"],
    ["Aposentadoria", "Tema aposentadoria: rede, sol, viagem e merecido descanso"],
    ["Brinde de empresa", "Brinde corporativo sóbrio e limpo, com área de destaque para o logotipo da inspiração"],
    ["Colaborador destaque", "Tema reconhecimento de equipe: troféu, estrelas e aplausos"],
    ["Lembrancinha", "Lembrancinha de festa delicada, com espaço para nome e data"],
    ["Chope e boteco", "Tema boteco: chope, petiscos e letreiro de bar"],
  ],
};

export const GRUPOS = Object.keys(PRONTOS);

const apelido = (t) => semAcento(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const BIBLIOTECA = Object.entries(PRONTOS).flatMap(([grupo, itens]) =>
  itens.map(([nome, texto]) => ({ id: `p-${apelido(grupo)}-${apelido(nome)}`, nome, texto, grupo })));

/** Comandos que contrariam as regras fixas do prompt: marcados, a regra é trocada (vale também se a equipe editou o comando). */
export function regrasDosComandos(comandos) {
  const tem = (id) => comandos.some((c) => (c.base || c.id) === id);
  return {
    solta: tem("p-composicao-bordas-sem-corte"),
    releitura: tem("p-composicao-releitura-de-artista"),
    criarFrase: tem("p-texto-e-letras-frase-criada-pela-ia"),
  };
}

/** Nomes atuais das categorias prontas (a equipe pode ter renomeado). */
const nomeDoGrupo = (config, grupo) => config.gruposNomes?.[grupo] ?? grupo;
export const ordemDosGrupos = (config) => [...new Set([MEUS, ...GRUPOS.map((g) => nomeDoGrupo(config, g))])];

/** Renomeia uma categoria de comandos; se o nome novo já existe, junta as duas. */
export function renomearGrupo(config, de, para) {
  const existentes = [...ordemDosGrupos(config), ...config.comandosProprios.map((c) => c.grupo)];
  const nome = existentes.find((g) => g !== de && semAcento(g) === semAcento(para)) ?? para;
  const gruposNomes = { ...config.gruposNomes };
  for (const g of GRUPOS) if (nomeDoGrupo(config, g) === de) gruposNomes[g] = nome;
  return { ...config, gruposNomes, comandosProprios: config.comandosProprios.map((c) => (c.grupo === de ? { ...c, grupo: nome } : c)) };
}

/** Tira da lista a categoria e os comandos dela; os prontos podem ser restaurados. */
export function excluirGrupo(config, grupo) {
  const saem = listarComandos(config).filter((c) => c.grupo === grupo);
  return {
    ...config,
    comandosOcultos: [...new Set([...config.comandosOcultos, ...saem.map((c) => (c.proprio ? c.base : c.id)).filter(Boolean)])],
    comandosProprios: config.comandosProprios.filter((c) => c.grupo !== grupo),
  };
}

/** O que aparece para marcar: os prontos que não foram apagados e os criados pela equipe. */
export function listarComandos(config) {
  // um pronto editado vira um próprio com "base": o original fica fora da lista
  const ocultos = new Set([...config.comandosOcultos, ...config.comandosProprios.map((c) => c.base)]);
  return [
    ...config.comandosProprios.map((c) => ({ ...c, proprio: true })),
    ...BIBLIOTECA.filter((c) => !ocultos.has(c.id)).map((c) => ({ ...c, grupo: nomeDoGrupo(config, c.grupo) })),
  ];
}

/** Separa por categoria, na ordem da tela, filtrando pelas palavras buscadas. */
export function agruparComandos(lista, busca = "", ordem = [MEUS, ...GRUPOS]) {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  const grupos = new Map(ordem.map((g) => [g, []]));
  for (const c of lista) {
    const alvo = semAcento(`${c.grupo} ${c.nome || ""} ${c.texto}`);
    if (!palavras.every((p) => alvo.includes(p))) continue;
    if (!grupos.has(c.grupo)) grupos.set(c.grupo, []);
    grupos.get(c.grupo).push(c);
  }
  return [...grupos].filter(([, itens]) => itens.length).map(([grupo, itens]) => ({ grupo, itens }));
}
