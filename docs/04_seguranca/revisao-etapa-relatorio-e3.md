# Revisão de segurança: Raio X do Relatório, tela Relatório etapa E3 (F-85, gráficos novos)

- Data: 30/11/2026 · Revisor: Revisor de segurança (Método GSI, seção 6)
- Base: branch `claude/practical-keller-hzk3jw` em `c10e735`, comparado com `42fd3f5`. Escopo: `git diff 42fd3f5 -- src/ tests/` (`src/app.js`, `src/app.html`, `tests/test_relatorio_e3.py`, `tests/test_etapa6.py`), a seção 9c.10 da especificação (CA-250 a CA-259) e as revisões anteriores em `docs/04_seguranca/`.
- O que foi revisado: `pedaco`, `legenda`, `svgTxt`, `curto`, `n4`, `roscaSvg`, `radarSvg`, `areaSvg`, `area2Svg`, `velocSvg`, `bolhasSvg`, `gaugeTempo`, o `gauge` de `% por <situação>`, `FORMAS_TIPO`/`formasDe`, `LAY_FORMAS` em `layoutsLimpo`, a marca `outros` em `top10` e em `concDe`, `desenhaItem` (quedas para barras) e a forma padrão em `renderRel` (`d.formas[0]`).
- Como foi conferido: leitura do diff e dos auxiliares (`el`, `sv`, `cfgLimpa`, `relatoriosLimpo`, `Core.numero`, `Core.meta`, `Core.pctDentro`, `Core.concentracao`). No Node: `parseFloat('1'.repeat(400))` dá `Infinity`; a conta do eixo Y de `bolhasSvg` com média `1e308` (e também `5e307`) dá `-Infinity`; `Math.max(...arr)` com 200 mil itens lança `RangeError` no V8. A suíte não foi rodada nesta revisão.

## Veredito

**A E3 pode ser liberada**: não achei nada Crítico nem Alto. Há 4 Baixos, que a fábrica corrige sozinha.

| Severidade | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 0 |
| Baixo | 4 |

## Checklist 6.3 (o que cabe a um app estático e offline)

| Item | Resultado |
|---|---|
| Segredos no repositório, no histórico e no HTML/JS | O diff não tem senha, token nem chave. Os testes usam só dados fictícios ("Norte Teste", "Sul Teste"...). |
| Sessão, limite de tentativas, RLS, bucket, porta 127.0.0.1, senha fora da URL | Não se aplica: não há servidor, login nem banco remoto. |
| Logs sem conteúdo sensível | O diff não tem `console.*` novo. |
| Rede e execução | O diff não tem `fetch`, XHR, `sendBeacon`, `WebSocket`, `eval`, `new Function`, `innerHTML` nem `document.write`. |
| CSP | A `<meta>` de `src/app.html` não mudou. A única mudança no HTML é uma linha de CSS (`.graf svg ...`), sem `<script>` nem `on*`. Os `style=` novos (`width:14px;background:<cor>`) usam só cores fixas de `COR_PZ`. |
| Dublês (1.8) | Não se aplica: não há serviço externo nem IA paga. |
| Visão do atacante | Sem servidor, quem tem o link não vê dado de ninguém. As entradas são **um arquivo de dados** (nomes de grupo e valores que viram fatias, pontos e bolhas) e **um backup forjado** (`layout` e `relatorio` com `forma`). Nenhuma das duas executa código, faz rede ou polui protótipo. O pior que conseguem é desenhar um gráfico errado ou travar a tela no próprio aparelho da vítima (B-1, B-2, B-3). |

## O que foi conferido e está bom

- **Texto vindo dos dados sempre como texto:** os nomes de grupo (`x[0]`), o título do gráfico (`tit`, que pode vir do título que a pessoa digitou no Relatório) e os rótulos de valor entram só por `createTextNode` (`svgTxt`, `<title>` em `pedaco`, `src/app.js:940-945`) ou `setAttribute` (`aria-label`). A `legenda` usa `el(..., { text })`. Os atributos geométricos (`d`, `points`, `cx`, `cy`, `r`, `font-size`) são montados só com números passados por `n4`. O `test_rotulo_com_html_vira_texto_nos_graficos_novos` cobre `<img src=x onerror=...>` em radar, bolhas e rosca.
- **Forma desconhecida:** no layout, `layoutsLimpo` só aceita `forma` de `LAY_FORMAS` e rejeita o backup inteiro fora disso (`test_backup_com_forma_desconhecida_e_rejeitado`). Na carga, `desenhaItem` (`src/app.js:1018`) ainda confere `formasDe(b)` e cai na forma de origem. No Relatório, `relatoriosLimpo` corta `forma` em 20 caracteres e `renderRel` só usa o valor se estiver em `d.formas` (senão `d.formas[0]`). `FORMA_NOME[f]` só é lido com `f` já validado.
- **`FORMAS_TIPO[tipoBloco(b)]`** (`src/app.js:888-890`): é um objeto comum, mas `tipoBloco` sempre devolve um prefixo fixo do catálogo (`cat`, `numcat`, `mes`, `sit`, `tempo`...), porque o nome do campo fica depois do `\u0001`. Um campo chamado `__proto__` ou `constructor` não chega até a chave. Se um dia o id de um bloco vier inteiro da pessoa, trocar por `Object.hasOwn(FORMAS_TIPO, t)`.
- **Negativos, `NaN` e `Infinity` em rosca, radar e bolhas:** `ruim` (`src/app.js:1023`) manda para barras qualquer item com valor não finito ou negativo, inclusive o "Outros". Um número de 400 dígitos (`Core.numero` devolve `Infinity`) e a soma `Infinity + -Infinity` (`NaN`) caem nesse caminho. `concentracao` já descarta grupo com total ≤ 0. A área só recebe contagens (meses), que nunca são negativas.
- **Divisões por zero:** rosca exige `tot > 0`; radar usa `mx || 1`; área usa `Math.max(1, ...)`; bolhas trata `nMax === nMin`, `mMax === mMin` e `sMax || 1`, e todo grupo tem pelo menos 1 registro; o velocímetro trata `pct` nulo ou não finito (mostra `—` e não cria botão) e prende o ponteiro e a marca da meta entre 0 e 100% (`Q`). `cfg.meta` e `cfg.prazoH` só entram pelo `cfgLimpa` como número finito (ou `meta: null`).
- **Arrays com spread nos gráficos novos:** rosca (até 8), radar (3 a 10) e bolhas (até 10) recebem listas curtas. Só a área depende do número de meses (B-2).
- **Teclado:** cada fatia, ponto, bolha e o velocímetro têm `role="button"`, `tabindex="0"`, `aria-label` e abrem com clique, Enter e espaço (CA-259).

## Achados

### B-1 (Baixo) Valores enormes, mas finitos, desenham bolhas fora da tela e rosca vazia, e a mensagem de queda fala só de "negativos"
- **Onde:** `src/app.js:1006-1016` (`bolhasSvg`, eixo Y: `(v - mMin) * (H - 2*P - 2*Rm) / (mMax - mMin)`), `src/app.js:946-957` (`roscaSvg`, `tot` somado sem conferir se continua finito) e `src/app.js:1023-1031` (`ruim` e o texto `... não mostra valores negativos`).
- **Prova:** com um grupo de média `5e307` (um valor de 308 dígitos, que `Core.numero` aceita como finito), a multiplicação antes da divisão estoura: no Node, `Y(5e307)` e `Y(1e308)` dão `-Infinity`. O `n4` mantém `-Infinity` e o `setAttribute('cy', '-Infinity')` gera erro de atributo no SVG: a bolha some, mas continua focável e anunciada. Na rosca, dois grupos de `1e308` passam no `ruim` (cada um é finito), mas a soma vira `Infinity`, toda fatia fica com `f = 0` e o gráfico sai sem fatias, com `∞` no centro. A pizza, que já existia, faz o mesmo. Quando a queda para barras é por `Infinity` ou `NaN`, a mensagem diz "não mostra valores negativos", o que confunde a pessoa. Só acontece com arquivo forjado ou corrompido; não executa nada.
- **Correção:** em `desenhaItem`, considerar `ruim` também quando a soma dos itens não for finita (`!Number.isFinite(it.reduce((a, x) => a + x[1], 0))`) e aplicar isso também à pizza. Em `bolhasSvg`, dividir antes de multiplicar (`(v - mMin) / (mMax - mMin) * (H - 2*P - 2*Rm)`, e o mesmo no X). Separar a mensagem: `... não mostra valores negativos` quando houver negativo e `... não mostra valores fora do comum: mostrando barras` quando houver `Infinity`/`NaN`. Teste de regressão: CSV com um valor de 400 dígitos e outro com dois valores de `1e308` em grupos diferentes, conferindo a queda para barras e nenhum erro no console.

### B-2 (Baixo) A área usa `Math.max(...)` com um argumento por mês e pode quebrar o Relatório no Safari com arquivo forjado
- **Onde:** `src/app.js:970-977` (`areaSvg`: `Math.max(1, ...it.map(x => x[1]))`), `src/app.js:979-989` (`area2Svg`: `Math.max(1, ...ls.map(...))`) e a linha que já existia em `src/app.js:1688` (Entrou e saiu, barras e linha).
- **Prova:** o número de meses vai até o número de chaves `aaaa-mm` diferentes, e o `dataISO` aceita anos de 0000 a 9999 (até 120 mil meses). Um arquivo forjado com mais de cerca de 65 mil linhas, cada uma num mês diferente, passa do limite de argumentos do JavaScriptCore (Safari/iPhone, ver E1 M-1). No V8, o limite fica entre 120 mil e 200 mil (200 mil lançou `RangeError` no Node). Além do erro, a área desenharia dezenas de milhares de círculos focáveis, e o Tab ficaria preso no gráfico. A linha 1688 já tinha esse risco antes da E3; a E3 o repete em dois lugares novos.
- **Correção:** trocar o spread por `reduce` (`it.reduce((a, x) => x[1] > a ? x[1] : a, 1)`) nas três funções. Acima de, por exemplo, 120 pontos, cair para tabela ou barras com aviso, como a rosca faz acima de 8 fatias. Teste de regressão: `areaSvg` com 100 mil meses no Node sem erro.

### B-3 (Baixo) Um grupo de verdade chamado "Outros" faz o "Outros" sintético abrir os registros errados e confunde o radar
- **Onde:** `src/app.js:1611` (`concDe`: `x.nome === 'Outros' && !listas.has('Outros') ? resto : listas.get(x.nome)`).
- **Prova:** se o arquivo tem uma categoria chamada literalmente `Outros` entre as 10 maiores e mais de 10 grupos, `concentracao` devolve duas linhas `Outros` (a real e a soma do resto). Como `listas.has('Outros')` é verdadeiro, a linha sintética recebe a lista da categoria real e **não** ganha a marca `outros`. Clicar no "Outros" sintético abre os registros da categoria real, e não os do resto (o número mostrado e a lista não batem). Na E3, o radar conta 11 grupos "reais" e cai para barras com a mensagem `Radar precisa de 3 a 10 grupos`, que não explica o que houve. A troca de lista já existia na E1; a marca nova depende do mesmo teste por nome. Não expõe dado de outro conjunto, mas mostra dado errado.
- **Correção:** marcar o "Outros" pela posição, não pelo nome: em `Core.concentracao`, devolver a linha do resto com `outros: true` e, em `concDe`, usar `x.outros ? resto : listas.get(x.nome)`. Teste de regressão: CSV com 12 regiões, uma delas `Outros` entre as maiores, conferindo que o "Outros" do resto abre a soma das menores.

### B-4 (Baixo) Os botões ficam dentro de um `svg role="img"`, e radar e área não têm alternativa em texto
- **Onde:** `src/app.js:946-1016` (todos os `sv('svg', { role: 'img', ... })` com `pedaco` dentro) e `radarSvg`/`areaSvg`, que não têm `legenda`.
- **Prova:** pela especificação ARIA, os filhos de `role="img"` são apresentacionais. Leitores de tela (VoiceOver, NVDA) podem anunciar só "Radar: <título>, imagem" e ignorar os `role="button"` de dentro, mesmo que o Tab pare neles. Rosca e bolhas têm a `legenda` em botões HTML como alternativa, mas radar e área (no Painel) não têm. Nas bolhas, a ordem do Tab segue o tamanho da bolha, e não a ordem da legenda. Não é falha de segurança, mas impede que parte das pessoas confira os números por trás do gráfico. A pizza, que já existia, tem o mesmo padrão.
- **Correção:** no `svg` que tem pedaços clicáveis, usar `role="group"` com o mesmo `aria-label` em vez de `role="img"`. Dar ao radar e à área a mesma `legenda` (ou a `tabelaForma`) abaixo do gráfico. Teste: `get_by_role("button", name="<grupo>: <valor>")` deve achar o pedaço dentro do SVG.

## O que fica para as próximas etapas

- E4 (Excel) e E5 (PDF): os gráficos novos têm que sair pelo mesmo caminho de texto puro. No Excel, manter a defesa de fórmula do SEG_M1 para os nomes de grupo que viram rótulos de série. No PDF, não serializar o SVG com `outerHTML` para outro contexto sem `XMLSerializer`. Os nomes já entram como nós de texto, então a serialização escapa sozinha.
- O M-1 da E1 (`Math.max.apply` em `estat`) e o da E2 (A3) continuam valendo. O B-2 desta revisão deve ser corrigido junto com eles, com um só teste no `webkit` do Playwright.
