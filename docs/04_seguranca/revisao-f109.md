# Revisão de segurança: F-109 (Raio X do Relatório)

- Data: 01/12/2026. Revisor de segurança (Método GSI, seção 6).
- Alvo: branch `pub-f109`, diff `50b90c2..HEAD` (3 commits: testes, correção, docs). Cópia lida por `git archive` em `scratchpad/rev109`. Nenhum código alterado e a suíte não foi rodada.
- O que a F-109 corrige: M-7, B-15, B-16 e as duas notas de `docs/04_seguranca/revisao-f97.md`.

## Resumo

| Nível | Qtde |
|---|---|
| Crítica | 0 |
| Alta | 0 |
| Média | 1 (M-8, novo, trazido pela correção do B-15) |
| Baixa | 2 (B-17, B-18) |
| Notas | 2 |

Nada bloqueia a liberação. O M-8 entra como pendência da fábrica.

## Os achados da F-97: estão fechados?

- **M-7 (teto de 150 mil linhas no jeito ficha): fechado.** No jeito `formula`, a tela de colunas só usa a amostra (`Core.formula` em 5001 linhas, `colunasDaFormula(m0)`), então a janela abre sem travar. Acima do teto, `processar` avisa e devolve `null` **antes** de `fmts[...] = fm` e de `store.set`. Sem formato gravado, não há laço. Se o formato veio de um arquivo pequeno, o arquivo grande cai no aviso com a saída "Esquecer" (o botão existe em Configurações, linha 2336). `toast` usa `textContent`, então o nome do arquivo na mensagem não injeta HTML. Ressalva: o jeito `col` não tem teto, mas também não roda a fórmula no arquivo inteiro. O custo novo dele está no M-8.
- **B-15 (filtro de palavras do arquivo inteiro): fechado no mérito, mas caro (ver M-8).** `vocabularioGuardavel` tira a palavra que aparece em qualquer célula de `linhas_do_arquivo`. O `mapa` original não muda (`Object.assign` numa cópia). Entrada hostil (`null`, objeto, não-array) é pulada.
- **B-16 (cabeçalho escolhido à mão não ensina): fechado.** O jeito `formula` só existe com `S.hi === hi0`, porque escolher uma linha ou "sem cabeçalho" força `S.modo = 'col'` e não há caminho de volta. Assim, a condição `S.hi === hi0 || S.modo === 'formula'` só ensina com o cabeçalho que o próprio app achou. As linhas acima do cabeçalho entram no filtro.
- **Nota maxlength: fechada.** `#colRel` tem `maxlength=200` nas duas telas (ver B-18).
- **Nota "grupo depois da linha 5001": fechada** com um aviso por `toast`. O texto é montado com contagem e nome de arquivo, sem HTML.
- **CSP/hash:** o hash `sha256-pVRT...` do `index.html` confere com o único script inline. O `build.py` feito numa cópia gera um `index.html` idêntico byte a byte. `VERSAO` mudou, então o cache do service worker vira.
- **Protótipo/XSS/memória:** nada novo. `vistos` e `v` são `Set`. `linhas_do_arquivo` não é gravado: `guardarUso` usa o mapa só para o vocabulário. Nenhum valor de célula vai para o `localStorage`.

## M-8 (Média): ao Confirmar, o arquivo inteiro é varrido uma vez por resposta (a aba congela em arquivo grande no jeito `col`)

- **Prova.** `aprender` passa `mapaV` (com `linhas_do_arquivo`) para `guardarUso`, e `guardarUso` chama `vocabularioGuardavel(mapa)` **a cada resposta** (core.js 1948 e 2110). A varredura só para cedo quando o vocabulário zera, mas na tabela comum os rótulos do cabeçalho não aparecem nas células, então ela percorre o arquivo inteiro todas as vezes. Acima de 200 mil textos distintos, `vistos` lota e `F.tokens` (com `normalize` NFKD) roda em toda célula. `aprenderDaTela` repete isso para cada mapa (o da fórmula e o `ms` das colunas que faltam). Tudo roda na thread principal, depois de `d.close()`.
- **Medido no Node** (`scratchpad/bench109/b.js`, cérebro real, respostas de `pensar` marcadas como "pessoa"):

| Arquivo | Células | Respostas | `aprender` sem linhas (antes) | `aprender` com linhas (F-109) |
|---|---|---|---|---|
| 25 MB, textos distintos (60 mil × 20) | 1,2 mi | 24 | 1,2 s | **18,3 s** |
| 100 mil × 10, textos distintos | 1 mi | 12 | 0,3 s | **7,9 s** |
| 300 mil × 20, textos distintos | 6 mi | 24 | 1,4 s | **96,7 s** (heap 1,35 GB) |
| 300 mil × 20, valores repetidos | 6 mi | 24 | 0,15 s | 4,2 s |
| 37 MB, 1 mi × 5 repetidos | 5 mi | 6 | 0,02 s | 1,4 s |

  Uma passada sozinha custa de 0,2 a 3,6 s. O resto é a repetição. Um CSV de 50 MB com texto livre fica perto de 35 a 40 s de aba parada, com o aviso de "página não responde". O efeito fica no próprio aparelho, com o arquivo do próprio usuário, e é da mesma natureza do M-7: por isso Média, e não Alta.
- **Correção proposta.**
  1. Calcular o vocabulário **uma vez** em `aprender` e passá-lo a `guardarUso` (parâmetro opcional `vocab`). Assim o custo vira 1 passada.
  2. Melhor ainda: montar uma vez o conjunto de tokens das células com letra, deduplicado, e só então subtrair. Dá para parar quando todas as palavras candidatas tiverem sido vistas.
  3. Teste de regressão no Node: com 1 mi de células distintas e mais de 20 respostas, `aprender` com linhas deve levar menos de 2× uma passada (ou menos de 1,5 s), e o resultado deve ser igual ao atual.

## B-17 (Baixa): no jeito ficha acima do teto, a memória aprende e só depois a importação é recusada

- **Prova.** Em `telaColunas`, o Confirmar chama `aprenderDaTela(C, arquivo, rows...)` antes de devolver `r`. O teto só é checado depois, em `processar` (app.js 760). O arquivo de 200 mil linhas é varrido e ensina a memória, mas o usuário recebe "grande demais" e nada é importado. Hoje o custo é baixo, porque na ficha os rótulos aparecem logo nas primeiras linhas e a varredura para cedo. Ainda assim, a memória fica com uma lição de um arquivo que não entrou.
- **Correção.** Passar a checagem do teto para antes do `aprenderDaTela`, ou para dentro da tela (desabilitar o Confirmar no jeito ficha acima do teto, com o aviso na própria janela).

## B-18 (Baixa): `maxlength` não corta o valor inicial

- **Prova.** O `value` de `#colRel` vem do nome do arquivo, e `maxlength` só limita a digitação. Um arquivo com nome de mais de 200 caracteres grava `conjunto` sem corte, porque `Core.t(nomeRel.value)` não fatia. O efeito fica só no aparelho (quota do `localStorage`).
- **Correção.** `Core.t(nomeRel.value).slice(0, 200)` ao Confirmar (e no `value` inicial).

## Notas (sem nível)

- **Funcional, não segurança: no jeito ficha o vocabulário da memória fica vazio.** Na ficha, os rótulos ("Situação", "Tipo") são células do próprio arquivo. Como `hi0 = -1`, `linhas` é o arquivo inteiro, e o filtro tira todos. Medido com 300 fichas: o vocabulário cai de `[situacao, aberto, tipo, eletrica, fechado, hidraulica, civil]` para `[]`. É o lado seguro, e de quebra tira valores como "aberto" e "eletrica" que antes passavam. O efeito colateral: arquivo em ficha deixa de ensinar pista `rot:`/`viz:`, e só as raízes do livro continuam. Vale registrar no POP (D-133) como decisão ⚖️, ou excluir do filtro só as células que a fórmula marcou como rótulo.
- Se o próprio app achar o cabeçalho errado (uma linha de dados), essa linha fica fora do filtro e as palavras dela podem ir para a memória. É o comportamento anterior, limitado ao aparelho.

## Correções (F-109, 2ª rodada)

- Data: 01/12/2026. Cada achado com o teste escrito antes (`tests/test_f109.py`; 4 dos novos testes falhavam antes, 15 passam agora).
- **M-8**: `aprender` calcula o vocabulário uma vez e o passa a `guardarUso` (parâmetro opcional `vocabPronto`). Teste conta as leituras das linhas por Proxy: 18.000 antes (8 respostas, 2.000 linhas), no máximo 2 por linha agora. Resultado do aprendizado igual.
- **B-17**: a tela devolve `ensina`; `processar` só o chama depois de `importar` aceitar. Ficha recusada pelo teto deixa `respostas` em 0 (POP D-135).
- **B-18**: nome inicial e nome confirmado cortados em 200 caracteres (POP D-136).
- **Nota (ficha sem vocabulário)**: no jeito ficha as palavras de célula vêm só dos valores dos registros do arquivo inteiro (`m.tabela`); a ficha volta a ensinar rótulos e não guarda nome de pessoa nem valor (POP D-134; D-133 ajustada).
