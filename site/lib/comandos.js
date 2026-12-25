// Biblioteca de comandos prontos. Cada item é [nome curto, instrução enviada ao gerador].
// Os ajustes guardam só o que a equipe criou (comandosProprios) ou apagou (comandosOcultos).

import { semAcento } from "./texto.js";

export const MEUS = "Meus comandos";

// Seções da tela: como a arte vai ficar, o que vai escrito e do que ela fala.
const SECOES = {
  "Visual": {
    "Partir da imagem": [
      ["Releitura de artista", "Você é o artista: analise a composição, o estilo e o clima da imagem de inspiração e crie uma arte nova, inspirada nela, parecida na ideia mas não idêntica, com desenhos, poses e arranjo próprios, para não parecer plágio"],
      ["Fiel à inspiração", "Manter o desenho da imagem de inspiração o mais fiel possível, apenas adaptando ao formato"],
      ["Só o estilo da imagem", "Usar da imagem de inspiração apenas o estilo de desenho: traço, textura e acabamento. O assunto e a cena são os pedidos nas outras instruções"],
      ["Só o tema da imagem", "Usar da imagem de inspiração apenas o tema e os personagens, desenhados em outro estilo, com outra cena e outra composição"],
      ["Melhorar a imagem", "Refazer a imagem de inspiração com qualidade profissional: mesma ideia e mesmos elementos, com traço mais limpo, cores mais ricas, proporções corrigidas e melhor equilíbrio entre os espaços"],
      ["Transformar a foto em desenho", "Transformar as pessoas ou o animal da imagem de inspiração em ilustração, mantendo as feições reconhecíveis"],
      ["Caricatura carinhosa", "Transformar as pessoas da foto em caricatura simpática: cabeça um pouco maior que o corpo, sorriso marcante e feições reconhecíveis, sem exagero que ridicularize"],
      ["Rosto em poucos traços", "Transformar a foto em retrato minimalista: silhueta, cabelo, óculos, barba e roupa em cores chapadas, com o rosto sem olhos nem boca, reconhecível pelo contorno"],
      ["Foto como mascote", "Transformar a pessoa ou o animal da foto em mascote de corpo inteiro, com pose divertida, contorno marcado e características reconhecíveis"],
      ["Juntar várias fotos", "Reunir em uma só cena as pessoas e os animais das várias imagens de inspiração, no mesmo estilo de desenho, com a mesma luz e tamanhos coerentes entre eles"],
      ["Outra versão para coleção", "Criar uma arte irmã da imagem de inspiração: mesmo estilo, mesma paleta e mesmo tipo de composição, com outro assunto, para as duas parecerem da mesma coleção"],
    ],
    "Personagem e cena": [
      ["Personagem em destaque", "O personagem principal é a estrela: grande, em primeiro plano, com expressão marcante e contorno bem separado do fundo. Os outros elementos são menores e apontam o olhar para ele"],
      ["Cena engraçada", "Criar uma cena engraçada com o personagem principal em uma situação inesperada do dia a dia, com humor visual claro à primeira vista, expressão exagerada e um detalhe divertido para descobrir depois"],
      ["Estampa com o personagem", "Usar o personagem principal em um pattern de composição aleatória: 6 a 10 poses e tamanhos diferentes, inclinados para vários lados, com pequenos elementos do tema nos vãos e espaços equilibrados, sem repetir em fileira"],
      ["Várias poses", "Mostrar o mesmo personagem em 4 ou 5 poses e expressões diferentes ao longo da faixa, sempre com as mesmas características"],
      ["Mini-história", "Contar uma pequena história em 3 momentos, da esquerda para a direita, com o mesmo personagem, ligados pelo cenário e sem quadros nem divisórias"],
      ["Frente e costas", "De um lado da caneca o personagem aparece de frente; do outro, a mesma cena é vista por trás dele, como surpresa ao girar"],
      ["Antes e depois do café", "De um lado o personagem com sono e descabelado; do outro, o mesmo personagem animado depois do café"],
      ["Espiando pela borda", "Personagem espiando de baixo para cima, apoiado na parte de baixo da arte, só com a cabeça e as mãos ou patas aparecendo, expressão curiosa"],
      ["Abraçando a caneca", "Personagem com os braços abertos para os lados, como se abraçasse a caneca, com o rosto no centro de um dos lados"],
      ["Interagindo com a frase", "O personagem interage com as letras: sentado, encostado, pendurado ou empurrando a frase, sem cobrir nenhuma letra"],
      ["Em miniatura no café", "Mundo em miniatura: personagens pequeninos usando uma xícara gigante como piscina, barco, casa ou montanha"],
      ["Bichinhos vivendo como gente", "Animais em situações humanas, com roupas e acessórios do tema, pose natural e muito carisma"],
      ["Objetos com carinha", "Os objetos do tema ganham olhos, sorriso, bracinhos e pernas, cada um com personalidade própria"],
      ["Emocionante e carinhosa", "Cena que emociona: abraço, olhar ou gesto de carinho entre os personagens, com postura natural e expressão sincera"],
      ["Ação e movimento", "Personagem em plena ação, em pose dinâmica e diagonal, com linhas de velocidade e elementos voando ao redor"],
      ["Heroico e épico", "Personagem em pose heroica vista de baixo para cima, com luz dramática por trás e sensação de conquista"],
      ["Só a silhueta", "Personagens em silhueta escura e nítida, reconhecíveis só pelo contorno, contra um fundo claro ou colorido"],
    ],
    "Estilo do desenho": [
      ["Aquarela", "Estilo aquarela feita à mão: pinceladas translúcidas, camadas de cor que se misturam, bordas macias, respingos delicados e áreas de branco preservadas"],
      ["Cartoon fofo", "Estilo cartoon fofo: formas arredondadas, contorno limpo e marcado, olhos grandes, cores alegres e sombra simples"],
      ["Kawaii", "Estilo kawaii: personagens fofinhos com rostinhos felizes, bochechas rosadas, corpo pequeno e formas bem arredondadas"],
      ["Realista", "Ilustração realista e detalhada, com volume, textura de pele, pelo ou tecido e luz natural coerente"],
      ["Pintura a óleo", "Estilo pintura a óleo clássica: pinceladas visíveis e encorpadas, cores profundas e luz de quadro de museu"],
      ["Guache", "Estilo guache de livro ilustrado: cores opacas e aveludadas, formas simples, textura de pincel seco e leves imperfeições"],
      ["Livro infantil", "Estilo de livro infantil ilustrado à mão: personagens doces, textura de papel e lápis de cor, cenário acolhedor"],
      ["3D de animação", "Visual 3D de animação, com volumes macios, iluminação suave, olhos expressivos e personagens originais"],
      ["3D inflado", "Estilo 3D inflado: formas gordinhas como balão, superfície lisa e brilhante, reflexos macios e cores de bala"],
      ["Massinha", "Estilo massinha de modelar: volumes feitos à mão, marcas de dedo sutis, cores foscas e luz de miniatura"],
      ["Feltro e lã", "Aparência de bonecos de feltro e lã agulhada: fibras macias, costuras aparentes e formas simples"],
      ["Bordado", "Aparência de bordado: tudo formado por pontos de linha, com relevo, brilho do fio e contorno em ponto cheio, em pontos largos e bem visíveis"],
      ["Papel recortado", "Estilo papel recortado em camadas: formas simples sobrepostas, bordas nítidas e sombra suave entre uma camada e outra"],
      ["Colagem scrapbook", "Estilo colagem scrapbook: recortes de papel, fitas adesivas, carimbos e anotações desenhadas, tudo integrado em uma só arte"],
      ["Line art", "Line art elegante: desenho de linha contínua de espessura média e uniforme, poucos preenchimentos e muito respiro"],
      ["Vetor chapado", "Ilustração vetorial chapada (flat): formas simples, cores sólidas, poucos detalhes e nenhuma sombra complexa"],
      ["Geométrico", "Composição geométrica moderna, com blocos de cor, círculos e linhas alinhadas em uma grade bem equilibrada"],
      ["Baixo polígono", "Estilo low poly: figuras formadas por triângulos de cores próximas, com luz e volume bem definidos"],
      ["Mangá e anime", "Estilo mangá/anime com personagens originais, traço expressivo, olhos brilhantes e cabelo com mechas de luz"],
      ["Quadrinhos", "Estilo história em quadrinhos: contorno preto forte, sombras em hachura, retícula de pontos e cores vibrantes"],
      ["Pop art", "Estilo pop art: contornos pretos grossos, retícula de pontos e cores chapadas contrastantes"],
      ["Grafite", "Estilo grafite urbano: tinta spray, escorridos, contorno duplo e energia de arte de rua"],
      ["Tatuagem tradicional", "Estilo tatuagem old school: contorno preto grosso, poucas cores fortes, sombreado pontilhado e elementos clássicos do tema"],
      ["Desenho a lápis", "Desenho feito a lápis e nanquim, com hachuras, traço levemente imperfeito e aparência artesanal"],
      ["Rabisco feito à mão", "Estilo doodle: rabiscos divertidos feitos à caneta, traço solto e irregular, com vários desenhos simples do tema"],
      ["Gravura antiga", "Estilo gravura antiga em metal ou madeira: linhas paralelas formando as sombras, uma ou duas cores e ar de ilustração de enciclopédia"],
      ["Xilogravura de cordel", "Estilo xilogravura de cordel nordestino: formas pretas entalhadas, traço rústico, cores chapadas e personagens cheios de vida"],
      ["Azulejo português", "Estilo azulejo português pintado à mão: ornamentos simétricos em tons de azul sobre branco"],
      ["Vitral", "Estilo vitral: peças de cores vivas e luminosas, separadas por contornos escuros"],
      ["Art déco", "Estilo art déco: simetria, linhas em leque, formas geométricas elegantes e contraste de luxo"],
      ["Art nouveau", "Estilo art nouveau: linhas sinuosas, molduras orgânicas, flores estilizadas e cabelos ondulados"],
      ["Retrô anos 60 e 70", "Estilo retrô anos 60 e 70: curvas, listras onduladas, sol e flores estilizadas, cores quentes e leve textura de impressão antiga"],
      ["Retrô anos 80", "Estilo retrô anos 80: formas geométricas, degradês, grade em perspectiva e cores elétricas"],
      ["Anos 2000", "Estilo anos 2000: brilhos, estrelas, borboletas, cromados e rosa, com clima divertido de adesivo de caderno"],
      ["Vintage envelhecido", "Estilo vintage de rótulo antigo, com selo, ornamentos, textura gasta e cores levemente desbotadas"],
      ["Boho", "Estilo boho: folhas, arcos, sol e lua, traços orgânicos e tons terrosos"],
      ["Botânico floral", "Ilustração botânica com flores e folhagens delicadas, detalhadas e bem distribuídas, em tamanhos variados"],
      ["Pixel art", "Estilo pixel art de videogame clássico, com pixels grandes, alinhados e bem definidos"],
      ["Surrealista", "Estilo surrealista e onírico: escalas impossíveis, combinações inesperadas e poéticas entre os elementos do tema"],
    ],
    "Cores": [
      ["Vivas e saturadas", "Cores vivas e saturadas, com alto contraste e 4 ou 5 cores principais bem distribuídas"],
      ["Tons pastel", "Paleta de tons pastel suaves, com contornos e textos em um tom mais escuro da mesma família, para não apagar na impressão"],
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
      ["Dourado elegante", "Detalhes com aparência dourada, em degradê de ocre, mel e amarelo-claro, sobre tons sóbrios e elegantes"],
      ["Neon", "Cores neon vibrantes, como letreiro aceso, sobre fundo bem escuro"],
      ["Cores da inspiração", "Usar exatamente a paleta de cores da imagem de inspiração"],
      ["Poucas cores (3)", "Usar só 3 cores, além do branco: uma dominante, uma de apoio e uma de destaque em pequenos pontos"],
      ["Uma cor só", "Arte em uma única cor e suas variações, do tom mais claro ao mais escuro"],
      ["Cores opostas", "Paleta de duas cores opostas, como azul e laranja, para o assunto principal saltar aos olhos"],
      ["Tropical", "Paleta tropical: verde-folha, rosa-choque, amarelo-manga, laranja e turquesa"],
      ["Candy colors", "Paleta de doces: rosa-chiclete, azul-bebê, lilás, menta e amarelo-claro, alegre e luminosa"],
      ["Joias", "Paleta de pedras preciosas: verde-esmeralda, azul-safira, vinho e ametista, com brilho profundo"],
      ["Café e creme", "Paleta de cafeteria: marrom-café, caramelo, creme e um toque de vermelho queimado"],
      ["Outono", "Paleta de outono: laranja-queimado, mostarda, vinho, marrom e verde-musgo"],
      ["Marinho e vermelho", "Paleta náutica: azul-marinho, vermelho e branco"],
      ["Arco-íris", "Paleta de arco-íris, com as cores em transição organizada ao longo da faixa"],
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
      ["Mancha de cor atrás", "Fundo branco com uma única forma orgânica de cor suave atrás do desenho principal, para dar destaque sem preencher tudo"],
      ["Metade de cada cor", "Fundo dividido em duas cores que combinam, uma para cada lado da caneca, com encontro suave no meio"],
      ["Bolinhas", "Fundo de bolinhas espaçadas nas cores do tema"],
      ["Folhagem tropical", "Fundo de folhagens tropicais em vários tons de verde, mais escuro nas bordas e aberto atrás do principal"],
      ["Paisagem suave", "Paisagem simplificada ao fundo, em camadas de cor clara que dão profundidade sem disputar com o principal"],
      ["Formas orgânicas", "Fundo moderno de formas orgânicas sobrepostas, em cores suaves do tema"],
      ["Terrazzo", "Fundo terrazzo: pequenas pedrinhas irregulares coloridas espalhadas sobre base clara"],
      ["Papel de carta antigo", "Fundo de papel antigo amarelado, com manchas leves e escrita apagada, sem palavras legíveis"],
      ["Jornal e recortes", "Fundo com recortes de papel e textura de jornal, com blocos de linhas no lugar de texto legível"],
      ["Listras retrô curvas", "Fundo com faixas curvas retrô em 4 cores, que atravessam a caneca de um lado ao outro"],
    ],
    "Composição": [
      ["Mesmo desenho dos 2 lados", "Mesmo desenho principal nos dois lados da caneca, centralizado em cada metade, para aparecer tanto para quem segura quanto para quem está na frente"],
      ["Desenho + frase", "Desenho principal centralizado na metade esquerda e frase centralizada na metade direita, com pequenos elementos ligando os dois lados"],
      ["Faixa contínua", "Cena panorâmica contínua dando a volta na caneca, com vários pontos de interesse e sem emendas aparentes"],
      ["Padrão repetido", "Estampa corrida cobrindo toda a arte com os elementos do tema em três tamanhos, girados e bem encaixados, com espaços regulares"],
      ["Bordas sem corte", "Nada encosta no limite da arte: desenhos, letras, manchas e enfeites aparecem inteiros e terminam antes das quatro bordas, com acabamento solto e suave e só branco liso em volta, sem moldura nem linha de contorno"],
      ["Minimalista", "Composição minimalista: um elemento principal pequeno e bem desenhado, no máximo dois detalhes de apoio e muito espaço livre"],
      ["Cheia de elementos", "Composição rica, com um elemento principal claro e muitos elementos menores do tema ao redor, em tamanhos variados e sem confundir a leitura"],
      ["Selo redondo", "Desenho principal dentro de um selo ou emblema redondo"],
      ["Moldura floral", "Desenho ou texto central emoldurado por flores e folhagens"],
      ["Coroa de folhas", "Elemento central dentro de uma guirlanda de folhas"],
      ["Elemento gigante", "Um único elemento grande e marcante como protagonista"],
      ["Espaço para foto", "Deixar uma área central lisa e clara, emoldurada, para colocar uma foto depois"],
      ["Espaço para nome", "Deixar uma faixa lisa e bem visível para escrever um nome depois"],
      ["Lados diferentes", "Dois desenhos diferentes que se completam, um centralizado em cada metade, no mesmo estilo e com as mesmas cores"],
      ["Surpresa no outro lado", "De um lado a preparação, do outro o desfecho: ao girar a caneca aparece a piada, a resposta ou a surpresa"],
      ["Destaque no centro", "Um único conjunto centralizado na faixa, de frente para a alça oposta, com as laterais livres ou bem leves"],
      ["Elementos soltos", "Vários desenhos pequenos e independentes do tema, espalhados com espaço entre eles, como adesivos"],
      ["Faixa embaixo", "Desenho apenas na parte de baixo, como um rodapé contínuo em volta da caneca, com a parte de cima livre"],
      ["Moldura em cima e embaixo", "Uma barra decorativa fina em cima e outra embaixo, em volta de toda a caneca, com o assunto principal no meio"],
      ["Cantos decorados", "Elementos do tema agrupados nos cantos, abrindo um espaço limpo no centro para o principal"],
      ["Subindo na diagonal", "Elementos organizados em uma diagonal ascendente, dos menores aos maiores, para dar movimento"],
      ["Profundidade em camadas", "Três planos bem separados: elementos grandes e parciais na frente, o principal no meio e o cenário mais claro atrás"],
      ["Linha do tempo", "Linha do tempo horizontal com 4 ou 5 momentos ilustrados, ligados por um caminho, usando só as datas e os textos informados"],
      ["Grade de quadrinhos", "Pequenos quadrados alinhados em grade, cada um com um ícone do tema em uma cor, como cartela ilustrada"],
    ],
    "Detalhes e efeitos": [
      ["Contorno de adesivo", "Contorno branco grosso e uniforme em volta de cada elemento, com sombra leve, como adesivo recortado"],
      ["Contorno preto forte", "Contorno preto firme e uniforme em volta dos elementos principais, para destacar bem na caneca"],
      ["Respingos de tinta", "Respingos e manchas de tinta nas cores do tema saindo de trás do desenho principal"],
      ["Brilhos e estrelinhas", "Pequenos brilhos em forma de estrela e pontos de luz ao redor do principal, sem exagero"],
      ["Glitter", "Áreas com aparência de glitter, em pontos de brilho claros e escuros, só nos detalhes de destaque"],
      ["Efeito metalizado", "Detalhes com aparência de metal polido, com reflexos claros e escuros bem marcados"],
      ["Efeito holográfico", "Detalhes com reflexo holográfico em rosa, azul, lilás e verde-água, como adesivo iridescente"],
      ["Textura de papel", "Textura leve de papel e grão de impressão nas áreas coloridas, com o branco sempre limpo"],
      ["Retícula de pontos", "Sombras feitas com retícula de pontos grandes e visíveis, como impressão antiga"],
      ["Pincel seco", "Bordas e preenchimentos com marcas de pincel seco, para um acabamento artesanal"],
      ["Laços e fitas", "Laços e fitas delicados amarrando os elementos e as laterais da composição"],
      ["Corações pequenos", "Pequenos corações de tamanhos variados flutuando ao redor do principal"],
      ["Flores nos detalhes", "Pequenas flores e folhas preenchendo os vãos em volta do desenho e das letras"],
      ["Borboletas", "Algumas borboletas coloridas em voo, em tamanhos e ângulos diferentes"],
      ["Folhas ao vento", "Folhas soltas voando em curva, conduzindo o olhar de um lado ao outro"],
      ["Vapor de café", "Vapor subindo em curvas suaves que formam um coração ou um elemento do tema"],
      ["Ícones do tema", "De 8 a 12 pequenos ícones do tema, no mesmo estilo e com a mesma espessura de traço, entre os elementos principais"],
      ["Traços de energia", "Tracinhos e raios curtos feitos à mão ao redor do principal, para dar vida e destaque"],
      ["Detalhes escondidos", "Esconder 3 pequenos detalhes divertidos ligados ao tema, para a pessoa descobrir aos poucos"],
      ["Rica em texturas", "Texturas bem diferentes e reconhecíveis em cada material: pelo, madeira, tecido, vidro e folhas"],
    ],
    "Luz e clima": [
      ["Alegre e festivo", "Clima alegre e festivo: luz clara, cores abertas, rostos sorridentes e elementos em movimento"],
      ["Aconchegante", "Clima aconchegante de casa: luz quente de fim de tarde, mantas, plantas e sensação de abraço"],
      ["Romântico", "Clima romântico e delicado: luz suave, tons quentes e gestos de carinho"],
      ["Divertido e irreverente", "Clima divertido e irreverente: exagero, contraste e humor leve, bom para presentear amigos"],
      ["Calmo e zen", "Clima calmo: poucos elementos, curvas suaves, cores tranquilas e muito espaço para respirar"],
      ["Elegante e sofisticado", "Clima sofisticado: poucos elementos, proporções equilibradas, detalhes finos bem escolhidos e cores sóbrias"],
      ["Nostálgico", "Clima nostálgico de lembrança antiga: tons suaves, objetos de época e luz de fotografia guardada"],
      ["Mágico e encantado", "Clima mágico: partículas de luz, brilho saindo do elemento principal e cenário de conto de fadas"],
      ["Forte e motivador", "Clima de força e superação: contraste alto, ângulos marcantes e energia"],
      ["Misterioso", "Clima misterioso: névoa, luar, sombras longas e um único ponto de luz forte"],
      ["Luz dourada", "Luz dourada de fim de tarde vindo de lado, com contornos iluminados e sombras quentes"],
      ["Luz de estúdio", "Luz de estúdio limpa e uniforme no assunto principal, com volumes bem definidos e sem sombras pesadas"],
      ["Contraluz", "Luz vindo por trás do assunto, criando um contorno brilhante em volta dele"],
      ["Noite iluminada", "Cena noturna com luzinhas, janelas acesas e reflexos quentes sobre tons de azul"],
      ["Luz neon", "Iluminação de letreiro neon em rosa e azul, refletida nos personagens e objetos"],
    ],
    "Acabamento para impressão": [
      ["Cores que não apagam", "Preparar para sublimação: cores um pouco mais saturadas e contrastadas, evitando tons muito claros ou acinzentados, que somem na caneca"],
      ["Branco puro da caneca", "Toda área branca é branco puro e liso, sem creme, cinza, textura nem sombra, para ser o branco da própria caneca"],
      ["Sem linhas finas", "Nenhuma linha mais fina que 0,5 mm e nenhum detalhe minúsculo: simplificar para continuar nítido depois da prensa"],
      ["Pontas livres perto da alça", "Deixar as duas pontas da faixa, perto da alça, só com fundo liso ou branco, sem rostos, letras nem detalhes importantes"],
      ["Pontas que se encontram", "O lado esquerdo e o lado direito da faixa terminam com o mesmo fundo e a mesma altura de elementos, para se encontrarem bem atrás da alça"],
      ["Economia de tinta", "Muito branco e poucas áreas grandes de cor escura, sem perder o impacto do desenho principal"],
      ["Preto profundo", "Áreas escuras em preto sólido e uniforme, sem cinza lavado, com os detalhes internos em tons bem mais claros"],
      ["Legível de longe", "O assunto e a frase precisam ser entendidos em 2 segundos, a 2 metros de distância: formas grandes, contraste alto e poucos elementos"],
      ["Visível dos dois lados", "Quem segura com a mão direita e quem segura com a esquerda precisam ver um assunto completo, inteiro dentro de cada metade"],
    ],
  },
  "Texto": {
    "Texto e letras": [
      ["Frase criada pela IA", "Analise a imagem de inspiração (ou o tema pedido, se não houver imagem) e crie uma frase curta e original, em português, que fique perfeita para ela, bem visível e integrada à arte"],
      ["Sem texto", "Sem nenhum texto na arte"],
      ["Letra cursiva", "Frase em lettering cursivo feito à mão, com traços grossos e finos equilibrados e bem legível"],
      ["Letras grandes", "Texto grande, grosso e em maiúsculas, ocupando a maior parte de um lado da caneca"],
      ["Letras divertidas", "Letras arredondadas, gordinhas e coloridas, com tamanhos levemente irregulares"],
      ["Letras clássicas", "Tipografia clássica com serifa, elegante"],
      ["Letras retrô", "Letras retrô com sombra em camadas"],
      ["Letras máquina de escrever", "Texto em estilo máquina de escrever"],
      ["Texto em arco", "Texto em arco acompanhando o desenho principal, com letras inteiras e espaçadas por igual"],
      ["Mistura de fontes", "Misturar letra cursiva e letra em maiúsculas, destacando a palavra principal"],
      ["Contorno no texto", "Texto com contorno contrastante para ficar legível sobre qualquer fundo"],
      ["Verbete de dicionário", "Criar um verbete de dicionário sobre o tema, em português: palavra em destaque, classe gramatical e uma definição curta e carinhosa escrita por você"],
      ["Inicial (monograma)", "Criar um monograma decorado com a letra inicial informada na instrução"],
      ["Frase engraçada da IA", "Criar uma frase curta, original e engraçada em português do Brasil, com humor leve sobre a imagem ou o tema, sem ofender ninguém e bem visível na arte"],
      ["Frase emocionante da IA", "Criar uma frase curta, original e emocionante em português do Brasil, sincera e sem clichê, sobre a imagem ou o tema, bem visível na arte"],
      ["Trocadilho da IA", "Criar um trocadilho curto e original em português do Brasil ligado à imagem ou ao tema, fácil de entender, com a parte engraçada destacada nas letras"],
      ["Só o nome em destaque", "O nome informado na instrução é o destaque da arte, em letras decoradas com elementos do tema"],
      ["Letras retrô onduladas", "Letras retrô arredondadas e onduladas, no estilo dos anos 70, com contorno e sombra colorida"],
      ["Letras 3D", "Letras com volume 3D, laterais visíveis e luz definida, mantendo a leitura fácil"],
      ["Letras de balão", "Letras infladas como balões metálicos de festa, com brilho e pequenas dobras"],
      ["Letras de neon", "Texto como letreiro de neon aceso, com brilho ao redor, sobre área escura"],
      ["Letras de giz", "Texto em lettering de giz, com textura e ornamentos feitos à mão"],
      ["Letras de carimbo", "Texto com aparência de carimbo, em maiúsculas firmes e leve desgaste, ainda bem legível"],
      ["Letras de faculdade", "Texto em letras universitárias grossas, com contorno duplo, como em um moletom"],
      ["Letras góticas", "Texto em letras góticas decoradas e legíveis, com contraste forte"],
      ["Letras com flores", "Letras preenchidas ou entrelaçadas por flores e folhas, sem perder a leitura"],
      ["Letras feitas do tema", "Letras construídas com objetos do próprio tema, cada uma fácil de reconhecer"],
      ["Palavra gigante", "A palavra mais importante da frase aparece gigante e as outras pequenas, encaixadas ao redor"],
      ["Texto em formato", "Palavras organizadas formando a silhueta de um elemento do tema, usando só as palavras informadas"],
      ["Frase em faixa", "Frase dentro de uma faixa ou fita desenhada, com pontas dobradas, cruzando o desenho principal"],
      ["Balão de fala", "Frase dentro de um balão de fala de quadrinhos, saindo do personagem"],
      ["Texto atrás do personagem", "Letras parcialmente atrás do personagem, com todas as palavras ainda fáceis de ler"],
      ["Texto contornando", "Frase em linha curva que contorna o desenho principal, em uma só direção de leitura"],
      ["Nome e data", "Nome em destaque e data pequena logo abaixo, exatamente como informados na instrução, em composição delicada"],
      ["Receita", "Escrever uma receita simbólica sobre o tema, em português: título, 3 ou 4 ingredientes e modo de preparo em uma linha, com letras legíveis"],
      ["Rótulo de produto", "Arte em formato de rótulo de produto inventado sobre o tema, com nome e 2 informações bem-humoradas criadas por você, em português"],
      ["Aviso ou placa", "Placa de aviso divertida, com ícone simples e uma frase curta em português (a informada ou uma criada por você), em cores de sinalização"],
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
      ["Mãe, meu porto seguro", "Escrever a frase \"Mãe, meu porto seguro\""],
      ["Pai, meu exemplo", "Escrever a frase \"Pai, meu maior exemplo\""],
      ["Família é tudo", "Escrever a frase \"Família: onde a vida começa e o amor nunca termina\""],
      ["Te amo daqui até a lua", "Escrever a frase \"Te amo daqui até a lua, ida e volta\""],
      ["Nós dois e um café", "Escrever a frase \"Nós dois e um café\""],
      ["Movido a café", "Escrever a frase \"Movido a café e boa vontade\""],
      ["Mais café, menos drama", "Escrever a frase \"Mais café, menos drama\""],
      ["Segunda de novo", "Escrever a frase \"Segunda-feira, de novo?\""],
      ["Paciência em construção", "Escrever a frase \"Paciência em construção\""],
      ["Hoje vai ser um bom dia", "Escrever a frase \"Hoje vai ser um bom dia\""],
      ["Orgulho da profissão", "Escrever a frase \"Faço o que amo, amo o que faço\""],
      ["Melhor equipe", "Escrever a frase \"Melhor equipe do mundo\""],
      ["Melhor professora", "Escrever a frase \"Ensinar é deixar um pouco de si em cada aluno\""],
      ["Amor de quatro patas", "Escrever a frase \"O amor tem quatro patas\""],
      ["Respira", "Escrever a frase \"Respira. Um gole de cada vez\""],
    ],
  },
  "Temas": {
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
      ["Dia dos Namorados divertido", "Tema Dia dos Namorados bem-humorado: casal em situação engraçada do dia a dia, corações e cumplicidade"],
      ["Dia do Trabalhador", "Tema Dia do Trabalhador: profissões variadas, ferramentas e orgulho"],
      ["Dia da Secretária", "Tema Dia da Secretária: agenda, telefone, café, flores e organização"],
      ["Primavera", "Tema primavera: flores abertas, borboletas, abelhas e luz de manhã"],
      ["Natal tropical", "Tema Natal brasileiro no verão: Papai Noel de férias, coqueiros com luzinhas, sol e presentes"],
      ["Natal em família", "Tema Natal em família: ceia, abraços, árvore iluminada e casa aconchegante"],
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
      ["Primeiro café como pais", "Tema pais de primeira viagem: bebê, mamadeira, café forte e olheiras felizes"],
      ["Mãe solo", "Tema mãe solo: mulher forte abraçada aos filhos, com carinho e orgulho"],
      ["Vovó e vovô", "Tema avós: colo, bolo, café, óculos e netos por perto"],
      ["Tia e tio", "Tema tia ou tio favorito: bagunça, presentes e cumplicidade com os sobrinhos"],
      ["Melhores amigas", "Tema melhores amigas: risadas, abraço, café e segredos compartilhados"],
      ["Saudade", "Homenagem delicada a quem partiu: luz suave, flores, pássaro ou estrela, com paz e carinho"],
      ["Namoro à distância", "Tema amor à distância: dois lugares ligados por uma linha, avião, mapa e coração"],
      ["Família de bonecos", "Família em bonecos simples lado a lado, com pessoas e pets informados na instrução, cada um com um detalhe próprio"],
    ],
    "Profissões": [
      ["Administração", "Tema administração: planejamento, gráficos, agenda e organização"],
      ["Advocacia", "Tema advocacia: balança da justiça, livros e martelo"],
      ["Agro", "Tema agro: fazenda, trator, plantação, gado e chapéu"],
      ["Arquitetura", "Tema arquitetura: plantas, compasso e fachadas em linha"],
      ["Barbearia", "Tema barbeiro: navalha, tesoura, poste listrado e estilo vintage"],
      ["Beleza", "Tema cabeleireira e manicure: tesoura, secador, esmaltes e flores"],
      ["Biologia", "Tema biologia: microscópio, DNA, folhas, células e animais"],
      ["Confeitaria", "Tema confeiteira: bolos, cupcakes, batedor e granulados"],
      ["Construção civil", "Tema construção: capacete, trena, tijolos, colher de pedreiro e obra"],
      ["Contabilidade", "Tema contabilidade: calculadora, gráficos e planilhas"],
      ["Corretor de imóveis", "Tema corretor de imóveis: chaves, casas, prédios e sonho realizado"],
      ["Costureira", "Tema costureira: máquina de costura, linhas, tecidos, tesoura e fita métrica"],
      ["Cozinha", "Tema cozinheiro e chef: chapéu, panelas, temperos e utensílios"],
      ["Design", "Tema designer: lápis, paleta de cores, mesa digitalizadora e formas criativas"],
      ["Educação física", "Tema educação física: apito, cronômetro, bola, tênis e movimento"],
      ["Eletricista e encanador", "Tema instalações: ferramentas, lâmpada, fios, canos e mãos habilidosas"],
      ["Enfermagem", "Tema enfermagem: estetoscópio, coração, touca e cuidado"],
      ["Engenharia", "Tema engenharia: capacete, plantas, engrenagens e régua"],
      ["Entregador", "Tema entregador: moto ou bicicleta, caixa de entrega, cidade e velocidade"],
      ["Estética", "Tema estética: rosto sereno, flores, pincéis e cuidados com a pele"],
      ["Farmácia", "Tema farmácia: frasco, cápsulas, folhas medicinais e cuidado"],
      ["Fisioterapia", "Tema fisioterapia: movimento, coluna estilizada e cuidado"],
      ["Fonoaudiologia", "Tema fonoaudiologia: ondas sonoras, fala, ouvido e coração"],
      ["Fotografia", "Tema fotógrafo: câmera, filme e molduras de fotos"],
      ["Marketing", "Tema marketing: ideias, megafone, celular, gráficos e criatividade"],
      ["Mecânica", "Tema mecânico: chaves, engrenagens, motor e graxa"],
      ["Medicina", "Tema medicina: estetoscópio, jaleco e batimentos cardíacos"],
      ["Motorista", "Tema caminhoneiro e motorista: caminhão, estrada e horizonte"],
      ["Nutrição", "Tema nutrição: frutas, legumes, prato colorido e fita métrica"],
      ["Odontologia", "Tema odontologia: dente sorridente, escova e espelho clínico"],
      ["Pastor e líder religioso", "Tema líder religioso: livro sagrado, luz, mãos em oração e acolhimento"],
      ["Pedagogia", "Tema pedagogia: crianças, letras coloridas, blocos, tintas e afeto"],
      ["Policial e bombeiro", "Tema profissionais de segurança e resgate: capacete, escudo genérico e heroísmo, sem brasões oficiais"],
      ["Professora", "Tema professora: livros, lápis, maçã e lousa"],
      ["Programação", "Tema programador: código na tela, notebook e café"],
      ["Psicologia", "Tema psicologia: letra grega psi, cérebro florido e acolhimento"],
      ["Recursos humanos", "Tema recursos humanos: pessoas, conexão, conversa e cuidado"],
      ["Serviço social", "Tema serviço social: mãos dadas, diversidade, acolhimento e balança"],
      ["Vendas", "Tema vendas: metas, gráfico em alta, aperto de mãos e foguete"],
      ["Veterinária", "Tema veterinária: cães, gatos, patinhas e estetoscópio"],
    ],
    "Hobbies e paixões": [
      ["Academia", "Tema academia: halteres, energia e superação"],
      ["Astrologia", "Tema signo informado na instrução: constelação, símbolo, lua e estrelas"],
      ["Café", "Tema amor por café: grãos, xícaras, coador e vapor desenhado"],
      ["Camping", "Tema acampamento: barraca, fogueira, café coado e céu estrelado"],
      ["Campo e montanha", "Tema natureza: montanhas, pinheiros, trilha e acampamento"],
      ["Carro antigo", "Tema carros antigos: carro clássico genérico, sem logotipos, em estilo vintage"],
      ["Cerveja artesanal", "Tema cerveja artesanal: lúpulo, cevada, copo com espuma e rótulo vintage"],
      ["Churrasco", "Tema churrasco com amigos: grelha, carnes e brasa"],
      ["Corrida e ciclismo", "Tema esporte ao ar livre: corrida e bicicleta em paisagem"],
      ["Costura e crochê", "Tema artesanato: novelos, agulhas, linhas e botões"],
      ["Cozinhar", "Tema amor por cozinhar: panelas, ervas, massa, farinha e receita de família"],
      ["Dança", "Tema dança: corpo em movimento, tecido voando e ritmo"],
      ["Fantasia medieval", "Tema fantasia medieval original: dragão, castelo, espada, mapa e magia"],
      ["Ficção científica", "Tema ficção científica: planetas, robô original, nave e cidade do futuro"],
      ["Games", "Tema games: controle, fones, itens de fase e personagens originais"],
      ["Ioga e meditação", "Tema ioga: posturas, lótus, respiração e natureza"],
      ["Jardinagem", "Tema jardinagem: plantas em vasos, regador e borboletas"],
      ["Leitura", "Tema amor pelos livros: pilhas de livros, óculos e plantas"],
      ["Moto", "Tema motociclismo: moto estradeira original, asas e estrada"],
      ["Música", "Tema música: notas, fones, violão e discos de vinil"],
      ["Pesca", "Tema pescaria: peixe saltando, vara, barco e rio"],
      ["Plantas em casa", "Tema mãe ou pai de planta: vasos, folhagens de interior e regador"],
      ["Praia", "Tema praia: mar, coqueiros, sol e pranchas"],
      ["Rock", "Tema rock: guitarra, raios, caveira estilizada e palco, sem nomes nem logotipos de bandas"],
      ["Samba e pagode", "Tema samba: pandeiro, cavaquinho, roda de amigos e alegria"],
      ["Seleção brasileira feminina", "Tema torcida pela Copa do Mundo Feminina de 2027 no Brasil: jogadoras, bola e verde e amarelo, sem logotipos oficiais"],
      ["Séries e filmes", "Tema maratona de séries: sofá, pipoca, controle, manta e tela acesa"],
      ["Sertanejo", "Tema sertanejo: violão, chapéu, botas, estrada de terra e pôr do sol"],
      ["Surfe", "Tema surfe: ondas, prancha, sol e espírito livre"],
      ["Torcedor", "Tema torcedor: bola, arquibancada e as cores do time que eu informar, sem escudos nem logotipos oficiais"],
      ["Truco", "Tema truco: cartas, mesa de amigos, blefe e risadas"],
      ["Viagem", "Tema viagens: mapa, mala, avião, carimbos e pontos turísticos"],
      ["Vinho", "Tema vinho: uvas, taça, garrafa, queijos e vinhedo"],
      ["Xadrez e tabuleiro", "Tema jogos de tabuleiro: peças de xadrez, dados e cartas em composição criativa"],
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
      ["Pet com roupa", "Animal da imagem ou do pedido vestido com roupa elegante, em pose de retrato de nobreza, com humor e carinho"],
      ["Pet dorminhoco", "Animal dormindo em pose engraçada, com almofada, cobertor e estrelinhas"],
      ["Pet com asas", "Homenagem delicada a um pet que partiu: animal sereno entre nuvens, com asas e luz suave"],
      ["Pet e dono", "Cena de carinho entre a pessoa e o seu animal, olhando um para o outro"],
      ["Turma de pets", "Vários animais de raças e tamanhos diferentes, lado a lado, cada um com sua personalidade"],
      ["Vira-lata caramelo", "Tema vira-lata caramelo: cachorro caramelo simpático, orgulhoso e cheio de atitude brasileira"],
      ["Coelho e roedores", "Tema coelho, hamster ou porquinho-da-índia fofo, com cenouras, feno e flores"],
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
      ["Robôs", "Tema infantil robôs originais e amigáveis, com engrenagens, luzes e cores alegres"],
      ["Piratas", "Tema infantil piratas simpáticos: navio, mapa do tesouro, papagaio e ilha"],
      ["Floresta", "Tema infantil floresta: raposa, coruja, urso, ouriço, cogumelos e pinheiros"],
      ["Bailarina", "Tema infantil bailarina: saia de tule, sapatilhas, laços e estrelas"],
      ["Bombeiros e resgate", "Tema infantil resgate: caminhão, sirene, capacete e amigos corajosos, sem brasões oficiais"],
      ["Alfabeto e números", "Tema infantil letras e números coloridos, com um bichinho para cada um, sem formar palavras não pedidas"],
      ["Monstrinhos", "Tema infantil monstrinhos fofos e originais, coloridos e sorridentes"],
      ["Para colorir", "Desenho infantil só com contornos pretos grossos sobre branco, como página de colorir"],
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
      ["Sagrada Família", "Ilustração respeitosa da Sagrada Família, com luz suave e flores"],
      ["Espírito Santo", "Pomba branca com raios de luz suaves, folhas de oliveira e sensação de paz"],
      ["Terço e flores", "Tema devoção: terço delicado entrelaçado com flores"],
      ["Mãos em oração", "Mãos unidas em oração, com luz suave, flores e serenidade"],
      ["Bênção para o lar", "Tema bênção para o lar: casa acolhedora, flores, coração e luz entrando pela janela"],
      ["Gratidão a Deus", "Escrever a frase \"Gratidão a Deus por mais um dia\""],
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
      ["Chá de panela", "Tema chá de panela: utensílios de cozinha, flores, laços e clima de casa nova"],
      ["Casa nova", "Tema casa nova: chaves, casinha, plantas, café e recomeço"],
      ["Despedida de trabalho", "Tema despedida de colega: malas, caminho aberto, boas lembranças e carinho da equipe"],
      ["Boas-vindas à equipe", "Tema boas-vindas: kit de trabalho, café, foguete e clima de equipe"],
      ["Aniversário de empresa", "Tema aniversário de empresa: conquista, número em destaque informado na instrução e brilho sóbrio"],
      ["Lembrança de viagem", "Lembrança de cidade no estilo cartão-postal: pontos conhecidos e o nome do lugar informado na instrução"],
      ["Campeão", "Tema troféu: medalha, louros, estrelas e confetes, com espaço de destaque para o motivo informado"],
      ["Encontro de família", "Tema encontro de família: árvore genealógica, mesa cheia e sobrenome informado na instrução"],
    ],
  },
};
export const NOMES_SECOES = Object.keys(SECOES);
const PRONTOS = Object.assign({}, ...Object.values(SECOES));

export const GRUPOS = Object.keys(PRONTOS);

const apelido = (t) => semAcento(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const BIBLIOTECA = Object.entries(PRONTOS).flatMap(([grupo, itens]) =>
  itens.map(([nome, texto]) => ({ id: `p-${apelido(grupo)}-${apelido(nome)}`, nome, texto, grupo })));

const originais = new Map(BIBLIOTECA.map((c) => [c.id, c]));
/** O comando pronto de onde este veio, mesmo que a equipe tenha editado o texto ou a categoria. */
const original = (c) => originais.get(c.base || c.id);

/** Comandos que contrariam as regras fixas do prompt: marcados, a regra é trocada (vale também se a equipe editou o comando). */
export function regrasDosComandos(comandos) {
  const nomes = new Set(comandos.map((c) => original(c)?.nome));
  const tem = (...lista) => lista.some((n) => nomes.has(n));
  return {
    solta: tem("Bordas sem corte"),
    releitura: tem("Releitura de artista"),
    criarFrase: tem("Frase criada pela IA", "Frase engraçada da IA", "Frase emocionante da IA", "Trocadilho da IA"),
    // o texto é sempre pequeno e com respiro, menos quando pedem letra grande ou não há texto
    textoLivre: tem("Letras grandes", "Palavra gigante", "Sem texto"),
    usar: tem("Só o estilo da imagem") ? "estilo" : tem("Só o tema da imagem") ? "tema" : tem("Outra versão para coleção") ? "colecao" : "",
  };
}

const FUNDOS_LEVES = ["Branco limpo", "Manchas de aquarela", "Mancha de cor atrás"];
const SO_UM = { "Estilo do desenho": "estilos", Cores: "paletas de cores", Fundo: "fundos" };
const OPOSTOS = [
  ["Releitura de artista", "Fiel à inspiração"], ["Só o estilo da imagem", "Fiel à inspiração"], ["Só o tema da imagem", "Fiel à inspiração"],
  ["Só o estilo da imagem", "Só o tema da imagem"], ["Minimalista", "Cheia de elementos"], ["Bordas sem corte", "Faixa contínua"], ["Bordas sem corte", "Padrão repetido"],
  ["Economia de tinta", "Preto"], ["Mesmo desenho dos 2 lados", "Lados diferentes"], ["Mesmo desenho dos 2 lados", "Desenho + frase"],
];

/** Avisos curtos sobre marcados que brigam entre si. Só orienta: dá para gerar assim mesmo. */
export function avisosDeCombinacao(comandos) {
  const marcados = comandos.map(original).filter(Boolean);
  const nomes = new Set(marcados.map((c) => c.nome));
  const doGrupo = (g) => marcados.filter((c) => c.grupo === g);
  const avisos = OPOSTOS.filter((par) => par.every((n) => nomes.has(n))).map(([a, b]) => `"${a}" e "${b}" pedem coisas opostas. Deixe só um.`);
  const fundo = doGrupo("Fundo").find((c) => !FUNDOS_LEVES.includes(c.nome));
  if (nomes.has("Bordas sem corte") && fundo) avisos.push(`"Bordas sem corte" deixa branco em volta e "${fundo.nome}" preenche tudo. Deixe só um.`);
  const escrito = marcados.find((c) => c.nome !== "Sem texto" && NOMES_SECOES.find((s) => c.grupo in SECOES[s]) === "Texto");
  if (nomes.has("Sem texto") && escrito) avisos.push(`"Sem texto" não combina com "${escrito.nome}".`);
  for (const [g, plural] of Object.entries(SO_UM)) {
    const n = doGrupo(g).length;
    if (n > 1) avisos.push(`${n} ${plural} marcados: a IA vai misturar. Para um resultado mais limpo, deixe um.`.replace("cores marcados", "cores marcadas"));
  }
  return avisos;
}

/** Em que seção da tela fica cada categoria; as criadas pela equipe ficam em "Meus". */
export const SECAO_MEUS = "Meus";
export function secaoDoGrupo(config, grupo) {
  return NOMES_SECOES.find((s) => Object.keys(SECOES[s]).some((g) => nomeDoGrupo(config, g) === grupo)) ?? SECAO_MEUS;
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
