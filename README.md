# Caneca Fácil — criador de artes para caneca

Publicado em **canecafacil.com.br** pelo GitHub Pages: a loja (`loja/`) na raiz, os pedidos em `/admin/` e a ferramenta de artes (`site/`, sem build) em `/admin/artes/`. `ferramentas/montar-loja.mjs` junta tudo.

## Como usar

Não há login: abra o site e use.

1. **Criar**: anexe a imagem de inspiração (arrastar, colar com Ctrl+V ou escolher), escreva o que quer e marque os comandos (há uma biblioteca de 450 prontos nas seções Visual, Texto e Temas, com busca e aviso quando dois não combinam; dá para criar, editar e apagar) e clique em **Gerar arte com IA**. No celular a aba tem duas etapas: **Pedido** e **Arte e impressão**.
2. **Aprovar e ver mockup**: faz duas fotos quadradas (1536 × 1536), uma de cada lado, com a caneca 3D. É feito no aparelho, com a arte exata e sem custo. **Com IA (paga)** pede as fotos à OpenAI em qualidade `high`: cada uma é paga, conta no limite diário e pode ser refeita sozinha.
3. Dê um **título** e uma **categoria** e clique em **Salvar no acervo**. O acervo é o mesmo para toda a equipe.
4. **Vitrine**: pesquise, filtre por categoria, abra, **imprima**, baixe, edite ou exclua.

**Acesso aberto:** quem tiver o endereço gera imagens (pagas na conta da OpenAI), vê, altera e exclui artes. O que limita o estrago: no máximo 120 imagens por dia (`LIMITE_DIARIO` na função) e excluir apenas esconde a arte (coluna `excluida_em`).

As artes são geradas com o modelo `gpt-image-2.6-flare` em qualidade `low`; as fotos do mockup, em `high`. Depois de gerar, dá para escrever observações e pedir uma nova versão; as anteriores continuam disponíveis. Os downloads de arte e mockup saem em JPG (a arte com 300 DPI, inteira ou só o lado esquerdo ou direito). Para corrigir um nome ou detalhe, use **Marcar a área a corrigir**: a área é apagada antes do envio, o que obriga a IA a desenhá-la de novo.

Toda arte gerada é guardada automaticamente e aparece em **Artes criadas**, no fim da aba Criar (abrir no editor, imprimir, baixar ou excluir). A cópia guardada é a imagem da IA, sem o texto escrito no editor.

## Medidas (editáveis em Ajustes)

| Item | Padrão | Por quê |
| --- | --- | --- |
| Arte | 230 × 95 mm | caneca de cerâmica 325–350 ml (~9,5 cm de altura, ~8,2 cm de diâmetro, ~25,7 cm de volta), com o vão da alça livre |
| Papel | 100 × 247 mm | faixas já cortadas |
| Espelhar | ligado | a sublimação transfere a imagem invertida |
| Pixels | 2480 × 1120 px | 300 DPI, múltiplos de 16 (exigência do gerador), até 2560 × 1440 px |

## Editor

Em **Criar**, escolha **Arte única** ou **Dois lados**. Abaixo da arte, **Corrigir** pede mudanças à IA, **Imagem** e **Texto** ajustam na hora, sem custo (em **Imagem** há zoom e setas que movem 1 mm por toque, em cada lado ou na arte única); no celular, só nessas duas o dedo arrasta a arte (em **Corrigir** ele rola a página). Cada lado tem sua inspiração, instrução, imagem (gerada, enviada ou ajustada com IA), fundo, zoom, posição e texto. Na Vitrine, **Editar lados** reabre uma arte salva com um lado em cada camada (o texto já vem gravado na imagem).

## Impressão

O botão **Imprimir** (na aba Criar ou na Vitrine) abre uma prévia da folha. O padrão é a faixa já cortada de 10 × 24,7 cm numa Epson L1250, com uma arte de 23 × 9,5 cm. A arte pode ocupar o papel inteiro (**Ajustes → Papel inteiro**, 24,7 × 10 cm); o que a impressora alcança nas bordas aparece na folha de teste. No A4 cabem duas, com marcas de corte. Cada posição pode receber a arte atual, uma do acervo, uma imagem do computador ou ficar vazia.

- **Ajustar tamanho e posição**: aumenta, reduz e move a arte; **Sair das bordas** amplia até passar 2 mm do papel (o que passa é cortado). Sem a opção *sem bordas* da impressora, sobra um filete branco.
- Na folha e no JPG, os fundos quase brancos saem em branco puro.
- Arte de um lado só salva no acervo (ex.: a marca da empresa): abra na Vitrine e use **Colocar no lado esquerdo/direito**; o outro lado fica como está.
- **Imprimir arte pronta**: imprime uma imagem sem gerar nada. A imagem nunca é esticada.
- **Ajustes → Imprimir folha de teste**: confere bordas, medida, cores e o sentido do texto.
- Na janela do navegador, use escala **100%** e margens **Nenhuma**.

## Modelos e personalização

Na Vitrine, cada arte tem título, categoria e tags. Em **Personalização** se assinala o que o cliente poderá trocar (nome, frase, data, personagem ou outro detalhe), marcando na arte onde fica e escrevendo a instrução que ele vai ler. **Mostrar no site** e **Esconder do site**, em cada arte da Vitrine, decidem o que aparece na loja; sem nada assinalado em Personalização, a caneca é vendida como está. Ao mostrar uma caneca, a ferramenta faz as fotos dela sem fundo e guarda em `fotos_loja`; é delas que a vitrine da loja se serve (sem elas, a loja monta o 3D no aparelho do cliente, bem mais lento). **Testar como cliente** mostra só os campos assinalados e gera a arte personalizada.

O pedido para a IA sai de `site/lib/modelo.js`: textos são cobertos na arte antes do envio, personagens vão com a foto ou a descrição, e só o que foi respondido muda.

## Vídeo girando

O botão **Vídeo girando** (na arte em edição, em Artes criadas e na Vitrine) cria um MP4 quadrado de 8 s, com a caneca dando uma volta completa sobre uma base. É uma caneca 3D (`site/lib/giro.js`) com a arte exata, feita no próprio aparelho: não usa a IA nem conta no limite diário. O vídeo fica guardado junto da arte.

Todo vídeo é criado em segundo plano, sem travar a tela. Ao aprovar uma arte (**Aprovar e ver mockup**), o dela começa sozinho (`site/lib/giro-fundo.js`, um Web Worker), um de cada vez, e guardado na Vitrine quando a arte é salva. O andamento aparece no topo. Mudar a arte cancela o vídeo que ainda não foi salvo; fechar a página antes do fim também.

As bibliotecas (three.js e mp4-muxer) estão juntas em `site/vendor/giro-libs.js` e só são baixadas quando se cria um vídeo. Para atualizar, crie um arquivo que reexporte o que `giro.js` usa das duas e rode `esbuild --bundle --minify --format=esm`.

## Peças

- `site/`: a interface (HTML, CSS e JS puro).
- `site/lib/`: medidas, composição da arte, prompts e acesso ao servidor (testados em `tests/`).
- `supabase/functions/caneca-studio/index.ts`: gera a arte e o mockup e guarda o acervo. Usa o segredo `OPENAI_API_KEY` do Supabase ou, se ele não existir, a chave do cofre (Vault).
- `supabase/migrations/`: tabelas `caneca_facil_*` e o bucket `caneca-facil`.

## Desenvolvimento

```bash
npm test
```

```bash
npm run dev
```

Para publicar a função: Supabase → Edge Functions → `caneca-studio` → editar, colar o conteúdo de `supabase/functions/caneca-studio/index.ts` e publicar (com "Verify JWT" desligado).

## Loja pública (em teste)

Fica em `loja/` e usa as bibliotecas de `site/lib` e `site/vendor`. `npm run loja` junta tudo em `loja-pronta/` e abre em `http://localhost:8090`; o endereço de teste é um Worker do Cloudflare (`wrangler.jsonc`).

- **Vitrine:** as artes marcadas como modelo no admin. Enquanto não há nenhuma, aparecem os exemplos da função `caneca-loja`.
- **Personalização:** a função `caneca-loja` monta o pedido no servidor. Limites por dia: 3 por aparelho, 9 por conexão e 60 na loja toda, contados em `caneca_facil_loja_uso`. O IP entra embaralhado. Quando a IA falha, a tentativa volta. A foto do cliente não é guardada.
- **Carrinho:** as artes criadas e o carrinho ficam só no aparelho do cliente (`loja/carrinho.js`, IndexedDB). Arte fora do carrinho some em 7 dias.
- **Canecas de empresas:** `#empresas` começa pelos modelos do robô (`galeria-empresas.js`), e `#empresas/montar` é a tela de montar (`marca.js`). O lado 1 é a logo e o contato, desenhados no aparelho (`arte-empresa.js`). O lado 2 pode ser uma arte da IA, desenho e frase, o contato, QR Code, a marca de novo ou nada.
  - **Modelos** (`modelos-empresas.js`): cada um é um rascunho da tela de montar com uma marca inventada. O que veio do modelo fica em `exemplo`, e `oQueFalta` só deixa comprar depois de trocar a logo e o contato. O que o cliente já escreveu entra no lugar do exemplo.
  - **Artes da IA** (`escolher-arte.js`, `artes-prontas.js`): o cliente escreve como imagina a arte (até 500 letras). `_comum/tema.ts` pesquisa na internet, decide a cena e sugere frases; se a pesquisa falhar, usa o que a IA já sabe. A IA de imagem desenha sem nenhuma letra e deixa um lugar vazio; a frase, o nome da cidade ou o da pessoa entra em letra de verdade. Os pedidos ficam em `caneca-loja/artes.js`. Lugar pesquisado fica em `caneca_facil_cidades` (chave `tema:...`) para o próximo cliente não esperar. São 5 artes por aparelho, 12 por conexão e 60 na loja por dia.
  - **Um nome em cada caneca** (`lista-de-nomes.js`, `nomes.js`): até 99 nomes por item do carrinho. O nome é escrito com letra de verdade por cima da arte e não vai para a IA. O pedido guarda a arte sem nome, o lugar do nome e a lista; o admin escreve cada um na hora de imprimir, com a mesma função da loja (`arteComNome`). Mudar essa conta muda também a impressão dos pedidos já feitos.
- **Trava da personalização:** quando o cliente troca só texto em lugar marcado, a loja encaixa na arte original apenas o que mudou (`site/lib/trava.js`); a frase, o desenho e as cores continuam os mesmos. Com foto, a IA redesenha a arte inteira.
- **Pedidos:** `caneca-loja` confere os dados, calcula o total e grava em `caneca_facil_pedidos`; as artes vão para o bucket privado `caneca-pedidos`. Quem tem o link `#pedido/<id>` acompanha, sem ver CPF, contato nem endereço completo. As regras ficam em `loja/pedido.js`, usadas no site e no servidor.
- **Admin de pedidos:** `/admin/` (`loja/admin/` e a função `caneca-admin`). O login é próprio deste sistema: o dono gera um link, a pessoa cria a senha, e a sessão dura 30 dias. A janela de impressão e o visual vêm de `site/` na montagem.
- **E-mails ao cliente:** saem pelo Resend na compra e a cada mudança de situação (`_comum/email.ts`), uma vez por situação. Precisam do segredo `RESEND_API_KEY` no Supabase; sem ele nada sai. `EMAIL_REMETENTE` define o remetente, depois que o domínio for verificado. O endereço da loja no link fica em `LOJA`, em `email.ts`.
- **Publicar as funções:** elas importam arquivos do site, então o `index.ts` publicado só importa o arquivo do GitHub, preso a um commit já enviado. Mudou `_comum`, `pedido.js`, `carrinho.js` ou `modelo.js`: publique as duas de novo.
- Falta: frete (Melhor Envio), pagamento e juntar a ferramenta de artes em `/admin`.

## Robô de artes

Cria canecas sozinho e deixa cada uma com fotos, vídeo, categoria, título, tags e os campos que o cliente troca. Liga, desliga e se ajusta em `/admin` → Robô, onde a equipe escreve os temas, com campos opcionais de orientação e quantas artes quer de cada um.

1. **Relógio:** o cron `caneca-facil-robo-v1` do Supabase chama a função `caneca-robo` de hora em hora, só com o robô ligado. O intervalo e o limite por dia vêm dos ajustes (`site/lib/robo.js`). O relógio bate a cada 20 minutos (11, 31 e 51) e a função decide se já é hora: enquanto `acelerado_ate` não passa, sai uma arte a cada 20 minutos (72 por dia; o limite do dia é 300, contando o botão de criar agora) e a execução do GitHub fica de plantão, passando a vez para outra a cada 4 horas.
2. **Fila:** só saem artes dos temas da equipe, escritos ou por imagem, uma por vez e alternando entre eles. A imagem de inspiração fica no bucket privado (`robo/`), vai junto em todas as etapas.
   **Texto:** o robô não inventa frases. Imagem com frase: a mesma, palavra por palavra; sem frase: arte sem texto; tema escrito: a frase dada ou um texto consagrado do tema. Nome só entra se a imagem já tem ou se a equipe pedir. O desenho pedido é sempre novo, em outra pose.
   **Tamanho do texto:** no máximo 70% de um lado da caneca, com área vazia nos quatro lados; vale para o robô e para as artes feitas à mão (`tamanhoDoTexto` em `site/lib/prompt.js`). Os comandos "Letras grandes" e "Palavra gigante" desligam a regra.
   **Dois lados centralizados:** a figura e o texto ficam cada um no centro da sua metade da faixa, e o meio fica livre, mesmo em cenário contínuo.
   **Sem texto e com uma figura só:** a figura fica na esquerda, uma vez, e o cenário continua até o fim da direita. **Fundo que não é branco:** termina perto da alça com contorno trabalhado, nunca em corte reto.
   **Presentes:** `node ferramentas/temas/montar.mjs presentes` monta 295 canecas com título, nome e frase, em que o cliente troca a foto e o nome.
   **Fila pronta:** `ferramentas/temas/*.txt` guarda temas já com desenho, frase, estilo e cores; `montar.mjs` os transforma em temas da fila com o plano completo, e o robô só desenha. As estampas miúdas (`padrao`) têm regras próprias no prompt.
   **Padrão de todas as artes do robô:** laterais e topo se desfazem no branco da caneca (só embaixo a cena pode passar da borda), texto em bloco compacto (no máximo 70% de um lado só da caneca, com área vazia nos quatro lados) e letras inteiras. Sem tema na fila, o robô espera.
3. **Estrategista:** quando um tema entra ou muda, a IA separa as regras do dono, diz o que entendeu e traça uma estratégia diferente para cada arte: público, caminho, frase, estilo, composição e o que o cliente troca. Aparecem no admin e ficam em `caneca_facil_robo_ideias`.
4. **Criador:** a IA de texto faz 5 propostas completas dentro da estratégia da vez.
5. **Diretor de arte:** outra chamada, que vê as últimas canecas da loja e o que vendeu ou foi jogado fora, dá notas, escolhe e fecha o pedido.
6. **Desenho:** a arte sai na qualidade low. Nada é recusado: todas entram escondidas, e o dono escolhe no admin as que vão para a loja. Se o cliente troca algo, a IA marca o lugar na arte.
7. **Fotos e vídeo:** `.github/workflows/robo.yml` abre o 3D do site num Chrome sem tela (`robo/acabar.mjs`), uns 10 minutos por arte, e guarda tudo pela função. Prova quem é com o crachá OIDC do GitHub, sem senha guardada.

**Modelos para empresas:** à parte da fila de temas, o robô faz 3 por dia (muda em **Ajustes do robô**), um em cada terço do dia. O lado 1 é sempre a logo com os dados. O outro reveza três tipos: homenagem a uma cidade, frase motivacional e colaborador em quadrinhos com nome (`FORMATOS`). A área, a cor e o visual também se revezam (`proximaPauta`); a IA inventa a marca, desenha a logo e a arte do outro lado (`caneca-robo/empresas.js`). O contato é sempre genérico e escrito com letra de verdade. A logo é conferida: se o nome saiu errado, fica só o símbolo. O GitHub tira as duas fotos e o modelo aparece sozinho em `#empresas`; a equipe esconde em Robô → Modelos para empresas. Ficam em `caneca_facil_empresas_modelos`.

As regras e os textos das perguntas ficam em `supabase/functions/caneca-robo/ideias.js`. Cada passo fica anotado em `caneca_facil_robo`, com as propostas, as notas e o consumo.
