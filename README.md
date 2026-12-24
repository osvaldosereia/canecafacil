# Caneca Fácil — criador de artes para caneca

Site simples (sem build) em `site/`, publicado em **canecafacil.com.br** pelo GitHub Pages.

## Como usar

Não há login: abra o site e use.

1. **Criar**: anexe a imagem de inspiração (arrastar, colar com Ctrl+V ou escolher), escreva o que quer e marque os comandos (há uma biblioteca pronta por categoria, com busca; dá para criar, editar e apagar) e clique em **Gerar arte com IA**. No celular a aba tem duas etapas: **Pedido** e **Arte e impressão**.
2. **Aprovar e gerar mockup**: gera duas fotos quadradas (1536 × 1536), uma de cada lado da caneca, em qualidade `high`. A caneca 3D com a arte exata vai como referência. Cada foto conta como uma imagem no limite diário e pode ser refeita sozinha.
3. Dê um **título** e uma **categoria** e clique em **Salvar no acervo**. O acervo é o mesmo para toda a equipe.
4. **Vitrine**: pesquise, filtre por categoria, abra, **imprima**, baixe, edite ou exclua.

**Acesso aberto:** quem tiver o endereço gera imagens (pagas na conta da OpenAI), vê, altera e exclui artes. O que limita o estrago: no máximo 60 imagens por dia (`LIMITE_DIARIO` na função) e excluir apenas esconde a arte (coluna `excluida_em`).

As artes são geradas com o modelo `gpt-image-2.6-flare` em qualidade `low`; as fotos do mockup, em `high`. Depois de gerar, dá para escrever observações e pedir uma nova versão; as anteriores continuam disponíveis. Os downloads de arte e mockup saem em JPG (a arte com 300 DPI, inteira ou só o lado esquerdo ou direito). Para corrigir um nome ou detalhe, use **Marcar a área a corrigir**: a área é apagada antes do envio, o que obriga a IA a desenhá-la de novo.

Toda arte gerada é guardada automaticamente e aparece em **Artes criadas**, no fim da aba Criar (abrir no editor, imprimir, baixar ou excluir). A cópia guardada é a imagem da IA, sem o texto escrito no editor.

## Medidas (editáveis em Ajustes)

| Item | Padrão | Por quê |
| --- | --- | --- |
| Arte | 210 × 95 mm | área de impressão de mercado para caneca de cerâmica 325–350 ml (~9,5 cm de altura, ~8,2 cm de diâmetro) |
| Papel | 100 × 247 mm | faixas já cortadas |
| Espelhar | ligado | a sublimação transfere a imagem invertida |
| Pixels | 2480 × 1120 px | 300 DPI, múltiplos de 16 (exigência do gerador), até 2560 × 1440 px |

## Editor

Em **Criar**, escolha **Arte única** ou **Dois lados**. Abaixo da arte, **Corrigir** pede mudanças à IA, **Imagem** e **Texto** ajustam na hora, sem custo (em **Imagem** há zoom e setas que movem 1 mm por toque, em cada lado ou na arte única); no celular, só nessas duas o dedo arrasta a arte (em **Corrigir** ele rola a página). Cada lado tem sua inspiração, instrução, imagem (gerada, enviada ou ajustada com IA), fundo, zoom, posição e texto. Na Vitrine, **Editar lados** reabre uma arte salva com um lado em cada camada (o texto já vem gravado na imagem).

## Impressão

O botão **Imprimir** (na aba Criar ou na Vitrine) abre uma prévia da folha. O padrão é a faixa já cortada de 10 × 24,7 cm numa Epson L1250, com uma arte de 21 × 9,5 cm. A arte pode ocupar o papel inteiro (**Ajustes → Papel inteiro**, 24,7 × 10 cm); o que a impressora alcança nas bordas aparece na folha de teste. No A4 cabem duas, com marcas de corte. Cada posição pode receber a arte atual, uma do acervo, uma imagem do computador ou ficar vazia.

- **Ajustar tamanho e posição**: aumenta, reduz e move a arte; **Sair das bordas** amplia até passar 2 mm do papel (o que passa é cortado). Sem a opção *sem bordas* da impressora, sobra um filete branco.
- Na folha e no JPG, os fundos quase brancos saem em branco puro.
- Arte de um lado só salva no acervo (ex.: a marca da empresa): abra na Vitrine e use **Colocar no lado esquerdo/direito**; o outro lado fica como está.
- **Imprimir arte pronta**: imprime uma imagem sem gerar nada. A imagem nunca é esticada.
- **Ajustes → Imprimir folha de teste**: confere bordas, medida, cores e o sentido do texto.
- Na janela do navegador, use escala **100%** e margens **Nenhuma**.

## Publicar no Instagram

Na Vitrine, **Publicar no Instagram** monta um carrossel quadrado: vídeo girando, mockup esquerdo, mockup direito, metade esquerda e metade direita da arte. Artes antigas entram com o mockup único. Se a arte não tem vídeo, ele é criado antes. Nada é postado sem confirmar na prévia; o limite é de 10 artes em 24 horas.

O botão só aparece quando a função tem os segredos `INSTAGRAM_TOKEN` e `INSTAGRAM_CONTA` (o ID da conta). `INSTAGRAM_API` troca o endereço da API (padrão `https://graph.facebook.com`; com o Login do Instagram, `https://graph.instagram.com`).

## Vídeo girando

O botão **Vídeo girando** (na arte em edição, em Artes criadas e na Vitrine) cria um MP4 quadrado de 8 s, com a caneca dando uma volta completa sobre uma base. É uma caneca 3D (`site/lib/giro.js`) com a arte exata, feita no próprio aparelho: não usa a IA nem conta no limite diário. O vídeo fica guardado junto da arte.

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
