# Revisão de segurança: F-104 (correções da revisão V2 E1)

**Data:** 30/11/2026 · **Revisor:** Revisor de segurança da Fábrica GSI (Método, seção 6) · **Escopo:** `git diff f48be32..49601f6`
(5 commits): `src/core.js`, `build.py`, `index.html` gerado, `tests/test_f104.py`, `tests/test_v2_paridade.py`,
`tests/paridade_v2.js`, `docs/pesquisa/descoberta-de-padroes/prototipo/*.py`. Revisão anterior: `revisao-v2-e1.md`.

## Veredito

**Liberada.** Nenhum achado Crítico ou Alto. Os 3 Médios e os 4 Baixos da revisão V2 E1 estão fechados, com prova
abaixo. Apareceram **1 Médio novo (M-4, resíduo do M-3)** e **1 Baixo novo (B-5)**, que a fábrica corrige sozinha.
O **M-4 precisa estar resolvido antes da E2** (memória do uso gravada) e antes de qualquer carga nova da F-103.

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 1 (M-4) |
| Baixo | 1 (B-5) |

## Conferência dos achados anteriores

| Item | Situação | Prova (Node, `src/core.js` desta revisão) |
|---|---|---|
| M-1 | Fechado | Cabeçalho `Código;__proto__;constructor;Data`: `Object.keys(tabela[0])` traz as 4 colunas, `tabela[0].__proto__` é `['Setor 0']` (própria), `Object.getPrototypeOf(tabela[0])` é `null`, e o `JSON.stringify` mostra as 4. |
| M-2 | Fechado | `enderecar` sem chave longa por consulta; `test_M2_*` com teto de 3 s (300 × 300) e 5 s (100 mil × 10); paridade permanente com o protótipo. A recomendação de Worker na E3 continua valendo para arquivo maior que isso. |
| M-3 | Fechado para o caso relatado | Título de bloco não entra em `rotulos_de_coluna`; palavra que aparece em valor de célula sai do vocabulário. Ver o M-4: nome de pessoa que é **rótulo de coluna** ainda passa. |
| B-1 | Fechado | `parse_constant` recusa `NaN`/`Infinity`, `allow_nan=False`, força `type(w) in (int, float)` e finita (sem `bool`), `versao`/`aulas` inteiros ≥ 0. |
| B-2 | Fechado | `/` vira `\/` no literal (nenhum `/*` sobra na carga nem no livro); troca dos marcadores numa passada (`re.sub` com função, sem interpretar `\` da troca); `/*CSPHASH*/` e `/*CORE*/` proibidos no script antes do hash. `index.html` atual: 1 script, hash igual ao da CSP, nenhum marcador sobrando. |
| B-3 | Fechado | `cargaValida({versao: NaN, ...})` e `cargaValida('{"versao":1.5}')` dão `false`; conceito só do livro; teto de 20 MB de texto antes do `JSON.parse` e 50 mil pistas. |
| B-4 | Fechado | `guardar({}, {parte:'tipo', conceito:'x', ...}, '__proto__', true, mapa)` devolve `{}`. Uso hostil vindo de `JSON.parse` com chave `__proto__` própria: `guardar` não troca protótipo e não polui (`({}).a` continua `undefined`); `U[f]` com protótipo diferente de `Object.prototype` é recriado. |

**Poluição de protótipo, injeção no build e CSP:** nada novo. Os sinais continuam com prefixo (`rot:`, `viz:` …), `certo`
e `conceito` só do livro, `cargaValida` e `usoValido` só copiam para `Map`. O core não ganhou rede, `eval` nem `Function`.
Os testes novos rodam Node/Python em subprocesso com caminho fixo e fazem o build numa cópia em pasta temporária. Nenhum
segredo no diff.

## Achados novos

### M-4 (Médio) Nome de pessoa que é rótulo de coluna (tabela cruzada) vai para o vocabulário da memória
- **Onde:** `vocabularioGuardavel` (`src/core.js:1835`) e `vocabulario_guardavel` no protótipo (`cerebro.py`): o
  vocabulário é "palavras dos rótulos de coluna menos as que aparecem em célula". Em tabela cruzada, o rótulo de coluna
  **é** o dado (vendedor, cliente, paciente por coluna; meses por linha), e esse nome não aparece em nenhuma célula.
- **Prova:** arquivo `Mês;Fulano Beltrano;Cicrana Souza;Total` com 12 linhas de valores. `rotulos_de_coluna` traz
  `Fulano Beltrano` e `Cicrana Souza`; `Core.cerebro.vocabulario(mapa)` dá `mes, fulano, beltrano, cicrana, souza, total`;
  depois de `pensar` e `guardar` (pela pessoa), o uso fica com `rot:fulano`, `rot:beltrano`, `viz:fulano`, `viz:souza` etc.
  O mesmo acontece com rótulo à esquerda (`Fulano Beltrano:` seguido de valor). Relatório cruzado de ERP é comum. A V2.11
  exige que nenhum dado do cliente vá para o aprendizado, e pelo protótipo (`Memoria.aprender(vocab=...)`) o mesmo
  vocabulário alimenta a carga da sala de aula, que vai para o `index.html` público. Hoje `guardar` ainda não grava nada
  (E2) e a sala de aula usa dados fictícios, por isso é Médio e não Alto.
- **Correção:** trocar a regra de "rótulo de coluna" para **lista de permissão**: guardar `rot:`/`viz:` só de palavra que
  também é vocabulário geral conhecido (raízes de `SIGNIFICADOS`/livro, ou uma lista de palavras de cabeçalho conferida na
  sala de aula), ou exigir que a palavra apareça como rótulo em N arquivos distintos antes de ir para a carga. Na F-103,
  recusar carga com pista `rot:`/`viz:` fora dessa lista (o teste `xfail` da carga deve conferir isso, não só os nomes
  dos dados de teste). Teste de regressão: a tabela cruzada acima, conferindo que `fulano`, `beltrano`, `cicrana` e
  `souza` não aparecem no uso devolvido por `guardar` nem no vocabulário do protótipo.

### B-5 (Baixo) Vocabulário guardado em cache pelo objeto do mapa fica velho se o mapa mudar
- **Onde:** `vocabCache` (`WeakMap` por `mapa`, `src/core.js:1834`).
- **Prova:** a 1ª chamada de `guardar`/`vocabulario` congela o vocabulário daquele objeto. Se a E3 mexer no mesmo mapa
  (Corrigir renomeia grupo, junta colunas, acrescenta valor), as palavras novas de célula não saem do vocabulário e
  podem ser guardadas. Hoje o mapa não é alterado depois da fórmula, então não há caminho de ataque.
- **Correção:** calcular o vocabulário sem cache (o custo é linear e pequeno perto da fórmula), ou congelar o mapa
  (`Object.freeze` raso em `grupos`/`rotulos_de_coluna`) e documentar que a E3 faz cópia antes de alterar. Teste: mudar
  o mapa depois de `vocabulario(m)` e conferir que o resultado acompanha.

## Observações (sem achado)

- **Carga embutida com nomes fictícios** (`ana`, `bruno`, `alves`…): pendência conhecida da F-103, com teste
  `xfail(strict=True)`. São dados de teste fictícios, não dado de cliente; sai quando a carga for refeita com `vocab`.
- **`guardar` copia o uso inteiro** (`JSON.parse(JSON.stringify(uso))`) a cada conclusão: com uso grande e muitas
  conclusões o custo cresce (uso × conclusões). Só afeta a própria aba; na E2, guardar as conclusões de um arquivo numa
  cópia só.
- **Livro sem validação interna** (raiz vazia, lista trocada por texto): continua como na revisão anterior; o build só
  confere os 3 campos de cima.
- **Árvore de trabalho:** `docs/pesquisa/descoberta-de-padroes/prototipo/memoria_carga.json` aparece modificado fora dos
  commits revisados; não faz parte desta revisão.

## Checklist 6.3 (o que cabe a um app estático e offline)

| Item | Situação |
|---|---|
| Segredos no repositório e no histórico (diff) | Nenhum. |
| Segredos no HTML/JS | Nenhum; o `index.html` só embute carga e livro. |
| Sessão no servidor, limite de tentativas, RLS, bucket, porta, senha na URL | Não se aplica: sem servidor, sem conta, sem rede (`connect-src 'self'`). |
| Logs sem conteúdo sensível | O core não registra nada; os testes imprimem só contagens e tempos. |
| Visão do atacante | Quem tem o link não vê dado de ninguém. A entrada hostil é o arquivo do cliente e a carga gerada por processo automático: nenhuma executa código nem troca protótipo; o que sobra é o M-4 (nome de coluna na memória). |
| Dublês (5.5) | Não há dublê neste projeto (regra do projeto); dados de teste fictícios em `tests/dados/`. Sem IA paga. |
