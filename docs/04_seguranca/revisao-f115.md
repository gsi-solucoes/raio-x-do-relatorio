# Revisão de segurança: F-115 (V2.16), Raio X do Relatório

- **Data:** 01/12/2026. **Revisor:** Revisor de segurança (Método GSI, seção 6).
- **Escopo:** `git diff 951b3ee..HEAD` no branch `pub-f115` (HEAD `0fde3a3`): rolagem e cabeçalho fixo; renomear, ◀ ▶, arrastar e × nas colunas de "Registros"; `Core.ordemColunas`; quadros só com coluna que tem dado; ordem, nomes e colunas tiradas no formato lembrado e no backup; correções M-12, B-32 e B-33 da revisão F-114.
- **Como testei:** fiz uma cópia com `git archive` em `scratchpad/rev115/app` e a versão base `951b3ee` em `rev115/base`. O servidor rodou só em `127.0.0.1:8881`, e o Chrome foi controlado pelo Playwright. Os scripts estão em `rev115/scripts/`: `ataque114.py` e `ataque114b.py` (os mesmos da F-114, só com a porta trocada), `ataque115.py`, `ataque115b.py` e `perf.py`. Não rodei a suíte e não mexi no código.

## Veredito

**Pode ser liberada.** Não há achado Crítico, Alto nem Médio. M-12, B-32 e B-33 estão **fechados**. Ficam 3 achados Baixos (B-34, B-35 e B-36), e a fábrica corrige sozinha.

| Gravidade | Quantos |
|---|---|
| Crítica | 0 |
| Alta | 0 |
| Média | 0 |
| Baixa | 3 (B-34, B-35, B-36) |

## Achados da F-114: situação

| Achado | Situação | Prova |
|---|---|---|
| M-12 | **Fechado** | `ataque114b.py`: escolhi o backup de um cliente durante a restauração do "backup de todos". A pergunta **não abre** e o `#bkArq` é recusado logo na entrada. Depois, c1 continua com `vendas#500`. Na barreira depois da pergunta (`ataque115.py`), abri a pergunta do backup de um cliente, troquei o cliente por código e respondi "Substituir": recusado com "O cliente aberto mudou durante a pergunta. Nada foi alterado.", e nenhum cliente perdeu dados. "Apagar o que aprendeu" foi testado igual e deu a mesma recusa. Durante a restauração, `#cfgCliente` agora ignora o que é digitado. |
| B-32 | **Fechado** | `ataque114.py` C: forcei `aplicarBackup` a lançar erro no 1º cliente. Aparece o aviso "A restauração parou: deu erro ao gravar o cliente “Cliente X” (sem espaço no aparelho?)…", o app volta para `c1:Meu cliente`, a trava solta e o `#cliSel` é liberado. Não houve nenhum `pageerror`, e a leitura seguinte entrou em c1. D (falha no `cliCarregar`) e E (restauração normal) continuam certos. |
| B-33 | **Fechado** | Com uma restauração em andamento, outro "backup de todos" mostra "Espere terminar a restauração. Nada foi alterado." |

## Pontos pedidos

| Ponto | Resultado |
|---|---|
| XSS no renomear | **Nada injetado.** Renomeei pela tela (toque no título, digitar, Enter) e por `renomearCampo` para `<img src=x onerror=…>` e `=HYPERLINK(…)<img…>`. Não apareceu nenhum `img[src=x]` e `window.__x` não foi definido, no Painel, na janela flutuante, na Config e no Relatório. O nome entra sempre por `el(…,{text})`, por `title` ou por `toast` (`textContent`). No `.xlsx`, o nome vai para `sharedStrings` como texto e não existe nenhum `<f>` (fórmula). O título de `#regTiradas` é atributo, não HTML. |
| Injeção nas contas (D-186) | **Não há injeção.** `renomearCampo` recusa aspas (`"“”`), caracteres invisíveis e de controle (`NOME_RUIM`, que também barra o separador `\u0001` usado em `trocaSeg`) e nomes com mais de 200 caracteres. `trocaNaFormula` escreve o nome novo **entre aspas**. Testei `x) + soma(Valor`: virou `soma("x) + soma(Valor")`, que é um único campo, sem expressão nova. O `compilaFormula` é um interpretador próprio, sem `eval`/`Function`. O que sobra é um problema de integridade (B-34). |
| Nomes perigosos | Renomeei colunas para `__proto__`, `constructor`, `toString` e `hasOwnProperty`. `r.v` continua sem protótipo (`nulo()`), os valores ficaram certos, `Object.prototype` não foi poluído e não houve `pageerror`. Nome igual a outro (mesmo ignorando maiúsculas), aspas, `‮`, 201 caracteres e só espaços: tudo recusado, e o nome não mudou. |
| Backup adulterado | `validarBackup` testado com `x:1` na coluna-código (descartado), `x:"1"` (descartado), `manual:"sim"` (descartado), `ordem` com objeto dentro (ordem descartada), `ordem` como objeto `{length:5}` (descartada), `ordem` com 1001 itens (descartada) e 1000 × 300 caracteres (aceita, limitada pelo `LIM.backup`), além de colunas `__proto__`/`constructor`. Depois do "Substituir", o painel desenha, a coluna `__proto__` com `x:1` fica oculta e "Mostrar colunas tiradas (1)" traz ela de volta. Nada quebrou. Em `fmts.cols`, o `x:1` na coluna-código continua guardado, mas é inofensivo: `importar` e `tirarCampo` nunca tiram o código. |
| Custo da ordem e do "quadro só com dado" | `ordemAuto` é O(colunas × registros) e roda uma vez por importação e por carga de cliente, o que é aceitável. A amostra da planilha montada lê no máximo 1000 linhas e fica guardada em cache. `comDado` só faz a varredura completa nas colunas **vazias**, mas é refeito em cada `render` e em cada `catalogo` (ver B-36). |
| Busca SEG2_B2 (~120 ms) | **A maior parte não vem desta tarefa.** Rodei o mesmo cenário do teste (1500 × 61), 10 rodadas, mediana por tecla: **base 951b3ee 73–77 ms**, **F-115 88–90 ms**, **F-115 sem a leitura e gravação de `tw.scrollLeft` 74–79 ms**. A F-115 acrescenta cerca de 12 ms, por causa do layout forçado em cada `render` (B-36). Neste ambiente, a base já passa dos 60 ms. Os ~120 ms vistos na suíte devem vir da carga da máquina somada a isso. |
| CSP / hash | Só há um `<script>` inline, e o hash `sha256-4ekTz7Ng…` do CSP bate com ele. O `src/app.js` está inteiro no `index.html`, e o `src/core.js` também, menos os 2 marcadores do build. Não há `innerHTML`, `eval` nem `new Function` novo. |
| Rede | Não houve nenhum pedido para fora de `127.0.0.1:8881` em todo o roteiro (importar, renomear, relatório, Excel, backup). |

## Achados novos

### B-34 (Baixo): renomear troca também nome de função e valor de filtro dentro das contas
- **Prova** (`ataque115.py`): a conta `T1 = soma(Valor) / quantidade(Situação = Entregue)`. Renomeei uma coluna para `soma` e depois `soma` para `Vend2`. A conta virou `"Vend2"("x) + …") / …` e o `compilaFormula` passou a dar o erro "não entendi '"Vend2"' na fórmula". O mesmo acontece com o **valor** de um filtro (`Situação = Entregue`) quando existe uma coluna com o mesmo nome desse valor. Nada vaza e nada executa: o risco é a conta quebrar ou mudar de sentido sem aviso.
- **Correção proposta:** trocar só os tokens que são **referência a campo**. Um token seguido de `(` é função; um token à direita de `=` num filtro é valor. O caminho mais seguro é usar o próprio tokenizador do `Core.compilaFormula`, por exemplo um `Core.renomearNaFormula(f, de, para)`. Teste de regressão: coluna chamada `soma` renomeada sem quebrar `soma(...)`, e valor de filtro igual ao nome da coluna intacto.

### B-35 (Baixo): renomear não atualiza os sinônimos
- **Prova:** com `raiox_sin = {apelidoR: "Região"}`, renomeei `Região`. O sinônimo continuou apontando para `"Região"`, uma coluna que não existe mais. Um pedido escrito com o apelido deixa de achar a coluna. É um problema de integridade e não traz risco de segurança.
- **Correção proposta:** em `renomearCampo`, trocar os valores de `raiox_sin` iguais a `de` pelo nome novo (a mesma lista do D-186) e testar.

### B-36 (Baixo, desempenho): `render` força layout síncrono a cada tecla
- **Prova:** veja a tabela acima. Tirando só `sx = tw.scrollLeft` e `tw.scrollLeft = sx`, a busca volta ao tempo da base (cerca de 12 ms a menos por tecla em 1500 × 61). Além disso, `comDado` (`todos.some(...)`) varre todos os registros a cada coluna vazia, duas vezes por `render`: uma vez no `render` e outra no `catalogo`. Em arquivo grande com muitas colunas vazias, isso soma.
- **Correção proposta:** (1) ler e restaurar `scrollLeft` só quando ele não for 0, ou só quando a tabela for redesenhada por uma ação de coluna; ou guardar o valor no evento `scroll` em vez de ler dentro do `render`. (2) Calcular uma vez o conjunto de colunas com dado por conjunto e invalidar ao importar, restaurar ou renomear. Para não mascarar regressão, rodar o SEG2_B2 com a base como referência.

## Checklist 6.3
Não há segredo no diff nem no HTML/JS (procurei key, secret, token, senha e URL nas linhas novas). O app é estático: não tem servidor, rota, sessão, limite de tentativas, RLS, bucket nem porta. O servidor do teste rodou só em 127.0.0.1:8881. Não há log com conteúdo nem senha em URL.

## Dublês (5.5)
O projeto não tem dublês nem simulador, por decisão do Galindo de 25/11/2026. Não há IA paga nem serviço cobrado. Os dados do teste são fictícios (`tests/dados/vendas.csv` e um CSV sintético 1500 × 61).
