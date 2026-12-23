# Caneca Fácil — criador de artes para caneca

Site simples (sem build) em `site/`, publicado em **canecafacil.com.br** pelo GitHub Pages.

## Como usar

1. **Ajustes → Acesso**: cole um token do GitHub (fine-grained, só o repositório `canecafacil`, permissão *Contents: Read and write*). Ele fica só no seu navegador.
2. **Criar**: anexe a imagem de inspiração (arrastar, colar com Ctrl+V ou escolher), marque os comandos que quer usar e clique em **Gerar arte**.
   Só a arte horizontal é gerada. Use **Gerar outra** para mais versões e clique numa miniatura para escolher.
3. **Aprovar e gerar mockup**: gera a foto quadrada com os dois lados da caneca.
4. Dê um **título** e uma **categoria** e clique em **Salvar no acervo**: arte, mockup e miniatura vão para `acervo/itens/<id>/` neste repositório.
5. **Vitrine**: pesquise, filtre por categoria, abra, **imprima**, baixe, edite ou exclua.

Todas as imagens são geradas em qualidade `low`.

## Medidas (editáveis em Ajustes)

| Item | Padrão | Por quê |
| --- | --- | --- |
| Arte | 210 × 95 mm | área de impressão de mercado para caneca de cerâmica 325–350 ml (~9,5 cm de altura, ~8,2 cm de diâmetro) |
| Papel | A4, 210 × 297 mm | folha comum de sublimação |
| Espelhar | ligado | a sublimação transfere a imagem invertida |
| Pixels | 2480 × 1120 px | 300 DPI, múltiplos de 16 (exigência do gerador), até 2560 × 1440 px |

## Impressão

O botão **Imprimir** (na aba Criar ou na Vitrine) abre uma prévia da folha. No A4 com a arte padrão cabem **duas artes**, giradas 90°, com 5 mm de margem (mínimo de 3 mm) e marcas de corte. Cada posição pode receber a arte atual, uma do acervo, uma imagem do computador ou ficar vazia.

- **Já tenho a arte pronta**: imprime uma imagem sem gerar nada. A imagem nunca é esticada.
- **Ajustes → Imprimir folha de teste**: confere margem, medida, cores e o sentido do texto.
- Na janela do navegador, use escala **100%** e margens **Nenhuma**.

## Peças

- `site/`: a interface (HTML, CSS e JS puro).
- `site/lib/`: medidas, prompts, acervo e gravação no GitHub (testados em `tests/`).
- `acervo/config.json`: medidas, comandos salvos e categorias.
- `acervo/indice.json`: lista das artes salvas.
- `supabase/functions/caneca-studio/index.ts`: função que chama a OpenAI (gera a arte e o mockup) e só aceita o token do GitHub da conta `osvaldosereia`. Usa o segredo `OPENAI_API_KEY` do Supabase ou, se ele não existir, a chave guardada no cofre (Vault) do projeto.

## Desenvolvimento

```bash
npm test
```

```bash
npm run dev
```

Para publicar a função: Supabase → Edge Functions → `caneca-studio` → editar, colar o conteúdo de `supabase/functions/caneca-studio/index.ts` e publicar (com "Verify JWT" desligado).
