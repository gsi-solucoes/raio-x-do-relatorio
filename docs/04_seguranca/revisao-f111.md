# Revisão de segurança — F-111 (Raio X do Relatório)

Data: 01/12/2026 · Escopo: `git diff a1b3041..HEAD` (branch `pub-f111`): regra nova em `analisar` (`src/core.js`, injetada em `index.html`) e a mesma regra no protótipo `docs/pesquisa/descoberta-de-padroes/prototipo/formula.py`; `tests/test_f111.py`; POP (D-145/D-147).
Método: cópia por `git archive` em `scratchpad/rev111/` (HEAD e a1b3041), medições no Node 22; suíte não rodada; working tree não tocado.

## Resultado

| Nível | Qtde |
|---|---|
| Crítica | 0 |
| Alta | 0 |
| Média | 0 |
| Baixa | 0 (da F-111) |
| Informativo (anterior à F-111) | 2 |

Não bloqueia a liberação.

## Checklist do pedido

1. **Custo (caso quadrático?)** — Não. O bloco novo é linear no número de células: agrupamento por (1º rótulo, tamanho) em uma passada; por grupo, uma passada por posição (pares: `Cont` + `mais(1)`, que ordena só os valores distintos daquela posição; ímpares: `Set`), e a conferência final O(L) por linha. Medido (base a1b3041 → F-111, `Core.formula` inteiro):
   - ficha sem dois-pontos, 150.001 linhas (30 mil O.S.): 1342 → 1358 ms;
   - tabela 100 mil × 10: 4532 → 4578 ms;
   - linhas largas de 1.000 células pares (rótulo/valor alternando): 1.500 linhas 7,6 → 7,3 s; 3.000 linhas 14,9 → 15,1 s; 6.000 linhas 29,7 → 32,1 s (cresce linear, diferença dentro do ruído/efeito a jusante de mais colunas de valor);
   - 3.000 linhas × 1.000 células com rótulos e valores distintos por posição (pior caso do `Cont.mais`): 86,0 → 85,4 s (lentidão já existente, ver I-2).
2. **`__proto__` / `constructor` como rótulo** — Sem efeito: a regra usa `Map`/`Set` (chave do grupo `rótulo + \u0001 + tamanho` em `Map`), `Cont` é `Map`; no Python, `dict`/`Counter`. Teste com ficha cujos rótulos são `__proto__`, `constructor`, `toString`, `hasOwnProperty`: grupos saem com esses nomes, `Object.prototype` intacto. Os sinais da memória usam prefixo (`'rot:' + tk`), sem chave crua.
3. **Valor de célula virando rótulo (memória/formato)** — Não pode: a regra só **tira** células da lista de rótulos da linha (`!(ehPar && n % 2)` manda a posição ímpar para `v`); o conjunto `rot` só é lido, nunca recebe nada. Os sinais `rot:`/`viz:` saem de `g.nome` e vizinhos (rótulos), então o conjunto de textos que pode ir à memória só diminui. Efeito colateral favorável: valores como "NÃO ATENDIDO" agora aparecem em célula de valor, e o filtro B-6 (`palavrasEmCelula`) passa a descartá-los como pista de rótulo.
4. **XSS / CSP / hash** — Nada novo: `app.js`/`app.html` não mudaram; a diferença no `index.html` é só o core reinjetado, `VERSAO` e o hash. Conferido: o único `<script>` embutido tem sha256 `xxycxvhJ/Fw6eORK+D8kWJRY92nscc/qIDCTu2MXCqY=`, igual ao da CSP; o trecho F-111 do `src/core.js` está idêntico no `index.html`. CSP segue sem `unsafe-inline` em script. Valor `<img src=x onerror=...>` em célula passa como texto de dado (render já existente, fora do diff).
5. **Checklist 6.3 (o que cabe)** — App estático, sem servidor/porta/sessão/bucket/segredo. Diff sem segredo, sem URL, sem chamada de rede; testes usam só dados fictícios gerados no próprio teste. Sem dublê/IA paga envolvidos.
6. **Paridade JS × Python** — `for/else` + `break` do Python equivale ao `return` dentro do `forEach` do grupo no JS; limiar 0,9, exigência de 3+ linhas e de posição ímpar variando iguais nos dois.

## Informativos (anteriores à F-111, não bloqueiam)

- **I-1 (robustez):** `Core.formula` lança `TypeError: Cannot read properties of undefined (reading 'ck')` em `registros` (`blocos...forEach(... info[k].ck)`, core.js:1049; na base, 1017) com um arquivo de ficha irregular (blocos de 2 linhas "rótulo, valor, rótulo, valor" seguidos de linhas de 4 células com outro rótulo; script em `scratchpad/rev111/bench/p2.js`). Mesmo erro na base a1b3041. O app captura (`try { m = Core.formula(...) } catch { m = null }`, app.js:977/989), então não derruba a tela. Sugestão: tarefa de robustez com teste de regressão (índice `k - recuo` negativo ou fora de `info`).
- **I-2 (desempenho):** arquivo com 3.000 linhas × 1.000 células de rótulos/valores todos distintos leva ~86 s no `Core.formula` (já na base). Só com arquivo atípico; a tela usa amostra (`AMOSTRA`) para arquivo grande. Sugestão: medir onde está o custo numa tarefa própria.

## Correções (F-112)

- **I-1:** o início de cada bloco de registro nunca fica antes da 1ª linha (`Math.max(0, k - recuo)` no core; `max(0, k - recuo)` no protótipo Python, onde o índice negativo dava a volta e lia o fim da lista). `Core.formula` não lança mais erro com a ficha irregular; Core e protótipo dão o mesmo número de registros e os mesmos grupos. Testes: `tests/test_f112.py::test_I1_*`.
- **I-2:** **não corrigido, limite conhecido.** Não há correção simples e segura: o custo está no `Cont.mais` sobre todas as combinações de rótulo/valor distintos, e mexer nisso muda a escolha do identificador. Registrado no POP (D-150). Na tela, o arquivo grande usa a amostra de 5.001 linhas.
