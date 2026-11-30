# Revisão de segurança: Raio X do Relatório, tela Relatório etapa E4 (F-86, Excel visual)

- Data: 30/11/2026 · Revisor: Revisor de segurança (Método GSI, seção 6)
- Base: `4daf395` (ajuste do SEG_M1) sobre `08e55a7` (E4). Escopo: `git show 08e55a7 -- src/app.js`, `git show 4daf395 -- tests/test_seguranca.py`, a seção 9c.8 da especificação (CA-260 a CA-271) e as revisões anteriores em `docs/04_seguranca/`.
- O que foi revisado: `xFill`, `xAlt`, `xValor`, `xFolha`, `xTopo`, `xPeriodo`, `xTexto`, `xCartoes`, `xBarraCF`, `xTabela`, `xNos`, `xRelatorio`, `xFraseAba`, `capaCria`/`capa`, `comoLer`, `xHora`/`xRegCel`, `abaPainel`, `abasDoArquivo`, `aba` e a ordem nova em `gerarExcel`. Auxiliares lidos: `primitivo`, `primitivoXL`, `cortaCelula`, `celulaReg`, `nomeAba`, `relatoriosLimpo`, `filtrosResumo`, `tabelaTxt` e os pontos que a alimentam.
- Como foi conferido: leitura do diff. No Node, com o `vendor/exceljs.min.js` do projeto (ExcelJS 4.4, 19-10-2023), montei um arquivo de prova num rascunho fora do repositório. Resultados: o texto `=HYPERLINK("http://x")` sai como texto compartilhado (`t="s"`), sem `<f>`. O link `#'Nome'!A1` vira uma relação `TargetMode="External"` com `Target="#..."` e, quando o nome passa no `isInternalLink` (`/^[^!]+![a-zA-Z]+\d+$/`), também ganha `location="#..."`. `<`, `&`, `"` e `'` no nome saem escapados no XML. `Infinity` sai como `<v>Infinity</v>`. `ht=5000` é gravado sem corte. Um `numFmt` de 300 zeros é gravado inteiro. Nome de planilha com mais de 31 unidades UTF-16 é cortado pelo ExcelJS com `substring(0, 31)`. A suíte não foi rodada nesta revisão.

## Veredito

**A E4 pode ser liberada**: não achei nada Crítico nem Alto. Há 5 Baixos, que a fábrica corrige sozinha. Nenhum deles executa código, abre link externo ou mostra dado escondido. O pior caso é um arquivo que o Excel pede para "reparar", um número errado ou um link do índice que não abre.

| Severidade | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 0 |
| Baixo | 5 |

## Checklist 6.3 (o que cabe a um app estático e offline)

| Item | Resultado |
|---|---|
| Segredos no repositório, no histórico e no HTML/JS | O diff não tem senha, token nem chave. O teste usa só o domínio fictício `exemplo.invalido`. |
| Sessão, limite de tentativas, RLS, bucket, porta 127.0.0.1, senha fora da URL | Não se aplica: não há servidor, login nem banco remoto. |
| Logs sem conteúdo sensível | O diff não tem `console.*` novo. |
| Rede e execução | O diff não tem `fetch`, XHR, `sendBeacon`, `WebSocket`, `eval`, `new Function`, `innerHTML`, `outerHTML` nem `document.write`. |
| CSP | `src/app.html` não mudou (a `<meta>` CSP é a mesma). `index.html` muda só pelo build. |
| Dublês (1.8) | Não se aplica: não há serviço externo nem IA paga. |
| Visão do atacante | Sem servidor, quem tem o link não vê dado de ninguém. As entradas são **um arquivo de dados** (nomes de conjunto e de grupo, situações e valores que vão para tabelas, títulos de planilha e o índice da Capa) e **um backup forjado** (`relatorio` com título, observações e partes escondidas; `cfg` com área e cliente). Nenhuma das duas cria fórmula, link externo ou macro no Excel. O que conseguem: deixar o arquivo inválido (B-1, B-3), trocar um código por um número arredondado (B-1) ou quebrar um link do índice (B-2). |

## O que foi conferido e está bom

- **Injeção de fórmula:** todo valor que vem de dado ou de edição chega à célula como primitivo (`primitivo`/`primitivoXL`/`cortaCelula`) ou como número de `xValor`/`XI`/`XD`. Nenhum caminho novo monta `{ formula }`, `{ sharedFormula }`, `{ richText }` nem `{ hyperlink }` com dado. Texto começando com `=`, `+`, `-` ou `@` fica como texto compartilhado (`t="s"`), conferido no Node. `xValor` só aceita `-?` + dígitos + vírgula opcional + `%`, então `+1`, `@SOMA`, `=1+1` e `-1+1` seguem como texto. O título do relatório (`relG[c].titulo`) e o das partes só entram pelo `relatoriosLimpo`, que exige `string` e corta em 80 caracteres, e passam de novo por `primitivo` em `xTexto`/`xTopo`. O SEG_M1 continua barrando `<f>` e `HYPERLINK(` em todas as planilhas.
- **Links:** o único link criado (`src/app.js:1517`) é `"#'" + w.name + "'!A1"`, montado com os nomes das planilhas que o próprio app criou. Ele sempre começa com `#`, então nunca aponta para fora do arquivo, seja qual for o nome. O ExcelJS escapa `<`, `&`, `"` e `'` no `.rels` e no `<hyperlink>`, então um nome não consegue fechar o atributo nem injetar XML. Um link vindo do arquivo continua virando texto (SEG_M1).
- **`xNos` lê só texto:** todo valor sai de `textContent` (`tx`), com espaços normalizados. Atributos, `href`, `style`, `on*` e o SVG não são lidos. Só a estrutura (`TABLE`, `.tw`, `.achados`, `OL/UL`, `.relNums`, `.bars`, `P`, `H4`, `.card`) decide a forma. O que a tela desenha já passou por `el(..., { text })` e `createTextNode` (E1 a E3).
- **Partes escondidas não vazam:** `xRelatorio` e `comoLer` usam só as partes com `!oculto`; `painelVisivel` tira as planilhas do painel quando "Do seu painel" está escondida (CA-268). O texto editado (`obs`) entra com o aviso "Texto editado por você" quando o número de registros mudou.
- **Barra de dados e formatos:** `xBarraCF` usa regras fixas (`num 0` a `max`) e uma referência montada só com letra de coluna e números de linha. Em `abaPainel`, a coluna da barra recebe `Number.isFinite(q) ? q : 0`, e `put` troca valor não finito por `—`. O rodapé escapa `&` do nome da organização (`&&`), então o nome não injeta código de cabeçalho/rodapé.
- **Laços:** não há `Math.max(...)` nem `apply` novo sobre listas grandes. A largura das colunas de `aba` olha no máximo 400 linhas. As tabelas de `xNos` têm o tamanho do que a tela mostra (até 10, 12 ou 5 linhas).

## Achados

### B-1 (Baixo) `xValor` transforma texto do arquivo em número sem limite: códigos longos perdem dígitos e um valor de 309 dígitos grava `Infinity` e estraga o arquivo
- **Onde:** `src/app.js:1398-1403` (`xValor`), chamado por `xTabela` (`src/app.js:1453`) em toda coluna depois da primeira e por `xNos` nos cartões (`src/app.js:1472`). Texto cru do arquivo chega a essas colunas: a situação em "Mais tempo em aberto" (`src/app.js:1818`, 4ª coluna) e o grupo em "Maiores e menores" (`src/app.js:1847`, 2ª coluna).
- **Prova:** o padrão `\d+` não tem limite de tamanho e não há `Number.isFinite`. (a) Uma situação ou um grupo `12345678901234567890` (protocolo, código de barras) vira o número `12345678901234567000` com formato `#,##0`: a planilha mostra outro código. `0123` fica como texto, mas `1.234` vira `1234` e `2,5` vira número. (b) Um valor com 309 ou mais dígitos vira `Infinity`. O ExcelJS grava `<v>Infinity</v>` (conferido no Node), e o Excel abre o arquivo pedindo reparo e apaga a célula. Se for a coluna da barra, ela também recebe `Infinity`. (c) Uma vírgula seguida de centenas de dígitos gera um `numFmt` `0.000…` do mesmo tamanho. O ExcelJS grava o formato inteiro, mas o Excel aceita no máximo 255 caracteres por formato e pede reparo. Só acontece com arquivo forjado ou com valores atípicos; nada é executado.
- **Correção:** em `xValor`, devolver texto quando o resultado não for `Number.isFinite`, quando a parte inteira tiver mais de 15 dígitos ou quando houver mais de 10 casas decimais. Melhor ainda: converter só as colunas que a tela formatou como número (passar de `tabelaTxt` quais colunas são numéricas, ou marcar o `<td>` com `data-num`) e deixar como texto as colunas de rótulo (situação, grupo, código). Em `xTabela`, só usar o valor na barra se `Number.isFinite(x.v)`. Teste de regressão: CSV com situação `12345678901234567890`, outra com 400 dígitos e um grupo `1,` + 300 zeros. Conferir no xlsx que essas células são texto (`t="s"`), que não há `Infinity` em nenhuma `<v>` e que nenhum `formatCode` passa de 255 caracteres.

### B-2 (Baixo) Link do índice da Capa quebra quando o nome da planilha tem apóstrofo ou `!`
- **Onde:** `src/app.js:1517` (`hyperlink: "#'" + w.name + "'!A1"`) e `nomeAba` (`src/app.js:1385-1388`), que tira `'` só das pontas e não mexe em `!`.
- **Prova:** um conjunto chamado `D'Ávila` gera o link `#'D'Ávila'!A1`. Pela regra do Excel, o apóstrofo dentro do nome precisa ser dobrado (`'D''Ávila'`), então o clique dá "Referência inválida". Um nome com `!` (`Vendas!Norte`) não passa no `isInternalLink` do ExcelJS: o `<hyperlink>` sai sem `location`, e o salto depende só da relação externa `#...`. Além disso, mesmo nos nomes comuns o ExcelJS grava `location` com o `#` na frente (`location="#'Norm'!A1"`), coisa que a norma não prevê. Isso precisa ser conferido no Excel 2016 e no LibreOffice do simulador da oficina. Não é falha de segurança, porque o alvo sempre começa com `#` e fica dentro do arquivo. Mas o índice (CA-261/CA-269) pode não funcionar.
- **Correção:** montar o alvo com `"#'" + w.name.replace(/'/g, "''") + "'!A1"`. Em `nomeAba`, trocar `!` por espaço junto com os outros proibidos, para todo nome passar no `isInternalLink`. Se o simulador mostrar que o `#` no `location` impede o salto, registrar no diário e avaliar uma versão do ExcelJS que grave `location` sem `#`. Não pós-processar o XML à mão. Teste de regressão: conjunto `D'Ávila` e conjunto `Vendas!Norte`, abrindo no LibreOffice headless e conferindo que cada link da Capa leva à planilha certa.

### B-3 (Baixo) Altura de linha sem teto: texto longo grava `ht` acima de 409 e o Excel pede reparo
- **Onde:** `src/app.js:1396` (`xAlt`), usado em `xTopo` (linhas 1 a 3 de toda planilha), em `xTexto` com mescla e em `xCartoes` (subtítulos).
- **Prova:** `xAlt` cresce com o número de linhas estimadas, sem limite. O Excel aceita no máximo 409 pontos de altura. O ExcelJS grava o que receber (`ht="5000"` foi gravado no Node). Entram em `xTopo` e `xTexto` o nome do conjunto, a observação editada (até 500 caracteres), as frases da tela com nomes de grupo vindos do arquivo e a linha A3 com `filtrosResumo()`, que inclui o valor do filtro de categoria e a busca digitada (até 32.000 caracteres pelo `cortaCelula`). Com uma categoria de alguns milhares de caracteres filtrada, a A3 passa de 409 pontos em todas as planilhas. Nada é executado, mas o arquivo abre com aviso de reparo ou com as alturas descartadas.
- **Correção:** prender em `xAlt`: `Math.min(409, Math.max(16, ...))`. Para a A3 e os títulos, cortar o texto exibido (por exemplo, 300 caracteres com `…`), já que o filtro completo continua na Capa. Teste de regressão: filtro por uma categoria de 5.000 caracteres e conferência de que nenhuma `<row ht=...>` passa de 409.

### B-4 (Baixo) Nome de planilha com emoji ou outro caractere astral pode ser cortado no meio pelo ExcelJS e repetir outro nome
- **Onde:** `nomeAba` (`src/app.js:1385-1388`), chamado agora também para `Resumo - <conjunto>`, `Análises - <conjunto>` e `<painel> - <conjunto>` (`xRelatorio`, `abasDoArquivo`).
- **Prova:** `nomeAba` corta em 28 **pontos de código** (`Array.from`) e confere se o nome se repete **antes** do corte do ExcelJS. O ExcelJS corta em 31 **unidades UTF-16** com `substring(0, 31)`, só avisando no console. Com emoji no nome do conjunto (2 unidades cada), a planilha pode: (a) ficar com um substituto UTF-16 sozinho no fim, o que gera XML inválido e um arquivo que o Excel recusa ou repara; (b) ficar com o mesmo nome de outra planilha depois do corte, por exemplo `Resumo - 😀😀😀…A` e `Resumo - 😀😀😀…B`. A falha existia antes (M-1 da etapa 4), mas a E4 multiplica os caminhos que montam nomes a partir do nome do conjunto. A Capa também usa `w.name` no link, que passaria a apontar para o nome cortado.
- **Correção:** em `nomeAba`, medir e cortar em unidades UTF-16 sem partir um par (cortar por `Array.from` até a soma de `.length` chegar a 28, ou 26 com o sufixo), e conferir a repetição com o nome já cortado. Teste de regressão: dois conjuntos cujos nomes começam com 16 emojis iguais. O arquivo tem que abrir com nomes de planilha distintos e sem substituto sozinho.

### B-5 (Baixo) O SEG_M1 ajustado aceita qualquer link na Capa que comece com `#` e só barra o domínio de teste
- **Onde:** `tests/test_seguranca.py:53-65` (commit `4daf395`).
- **Prova:** a nova regra permite um link quando a planilha é `Capa`, o alvo começa com `#` e não contém `exemplo.invalido`. Nos `.rels`, ela procura só esse domínio. Uma regressão que levasse um link do arquivo para a Capa com outro domínio (`https://...`) passaria nos `.rels`. Se uma versão futura do ExcelJS gravasse um `location` que veio de dado, ela também passaria na verificação das células. O teste ficou mais fraco do que a regra do CA-261/CA-269 ("só links internos do índice").
- **Correção:** no teste, montar o conjunto esperado `{"#'" + nome + "'!A1"}` com os nomes das planilhas do arquivo. Exigir que todo link (célula e `.rels`) pertença a esse conjunto, que esteja só na Capa, na coluna A, a partir da linha 11, e que todo `Target` de relação `hyperlink` comece com `#`. Em qualquer outra planilha, continuar exigindo zero links.

## Observações (sem achado)

- **Memória com muitos registros:** a E4 põe borda e, nas linhas ímpares, preenchimento em cada célula de registro (`aba` e a lista de registros de `abaPainel`), e cria um objeto `xFill` novo por célula. O ExcelJS guarda o estilo por célula até o `writeBuffer`, então o arquivo de 200 mil linhas × 20 colunas pesa bem mais no navegador do que na versão sem estilo. Isso não é falha de segurança, mas vale medir no teste de volume da oficina. Se a aba travar, reaproveitar um só objeto de estilo (`const zeb = xFill(XC.zeb)`) e, acima de um limite de linhas, gravar os registros sem zebra.
- **`xNos` com nó faltando:** `tx(k.querySelector('b'))` e `tx(b.querySelector('span'))` quebram com `TypeError` se um cartão ou uma barra da tela vier sem `<b>`/`<span>`. Hoje a tela sempre cria os dois, mas uma mudança futura em `relNums`/`barras` derrubaria o Excel inteiro. Usar `n && n.textContent` em `tx`.
- **`xFraseAba` pelo nome:** uma planilha de registros cujo conjunto se chama `Resumo…` ou `Análises…` ganha a frase errada na Capa. É só texto, mas fica mais simples marcar o tipo ao criar a planilha (guardar `{ nome, tipo }`) do que deduzir pelo nome.
- **Lido do E3:** os rótulos de série dos gráficos novos chegam ao Excel só por `textContent` e pela tabela, como pedia a revisão da E3. O M-1 da E1, o M-1 da E2 e o B-2 da E3 (`Math.max(...)`) continuam abertos e não foram mexidos aqui.
