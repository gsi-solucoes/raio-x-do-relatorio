# Revisão de segurança: Raio X do Relatório, tela Relatório etapa E5 (F-87, PDF pela impressão do navegador)

- Data: 30/11/2026 · Revisor: Revisor de segurança (Método GSI, seção 6)
- Base: `ddfc966` (E5) e `3a5b10e` (ajuste do teste CA-281). Escopo: `git show ddfc966 -- src/`, `git show 3a5b10e -- tests/`, a seção 9c.9 da especificação (CA-280 a CA-284) e as revisões anteriores em `docs/04_seguranca/`.
- O que foi revisado: a opção `PDF` na janela `Exportar arquivo` (`src/app.html`, `iniciaRel`), `exportarPdf` (`src/app.js:1948`), o bloco `@media print` (`src/app.html:93-104`), o rodapé `#relRodape` (`src/app.js:1939`), `barrasSvg` (`src/app.js:563`) e a flag `barrasVetor` em `renderRel` (`src/app.js:1913-1932`). Auxiliares lidos: `el`, `sv`, `svgTxt`, `pedaco`, `curto`, `n4`, `slug` (`Core.norm`), `hojeISO`, `agoraTxt`, `abas`, o modo edição de `renderRel` e do resumo executivo, e a carga do backup (`conjs`).
- Como foi conferido: só leitura do diff e dos auxiliares. A suíte e o `build.py` não foram rodados nesta revisão, porque estavam rodando em outra sessão.

## Veredito

**A E5 pode ser liberada**: não achei nada Crítico nem Alto. Há 1 Médio e 3 Baixos, que a fábrica corrige sozinha. Nenhum deles executa código nem manda dado para fora do aparelho. O pior caso é o M-1: um PDF tirado **no modo edição** leva as partes que a pessoa escondeu e as caixas de edição. Esse PDF pode ir para um terceiro.

| Severidade | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 1 |
| Baixo | 3 |

## Checklist 6.3 (o que cabe a um app estático e offline)

| Item | Resultado |
|---|---|
| Segredos no repositório, no histórico e no HTML/JS | O diff não tem senha, token nem chave. |
| Sessão, limite de tentativas, RLS, bucket, porta 127.0.0.1, senha fora da URL | Não se aplica: não há servidor, login nem banco remoto. |
| Logs sem conteúdo sensível | O diff não tem `console.*` novo. |
| Rede e execução | O diff não tem `fetch`, XHR, `sendBeacon`, `WebSocket`, `eval`, `new Function`, `innerHTML`, `outerHTML` nem `document.write`. O PDF sai pelo próprio navegador (`window.print`), sem biblioteca e sem rede (D-81, CA-284). |
| CSP | A `<meta>` CSP de `src/app.html` não mudou. O diff só acrescenta CSS em `<style>` (já coberto por `style-src 'unsafe-inline'`) e um `style.cursor` via DOM. Nada de `<script>` novo, então o hash `/*CSPHASH*/` continua sendo do build. |
| Dublês (1.8) | Não se aplica: não há serviço externo nem IA paga. |
| Visão do atacante | Sem servidor, quem tem o link não vê dado de ninguém. As entradas continuam sendo **um arquivo de dados** (nomes de conjunto, de grupo e valores que viram barras, rótulos e rodapé) e **um backup forjado** (nome de conjunto sem limite de tamanho, título e observações do relatório). Nenhuma das duas executa código no PDF nem muda o nome do arquivo para um caminho. O que conseguem: desenhar barras inválidas (B-1), cobrir o conteúdo da página com o rodapé (B-2) ou sugerir um nome de arquivo enorme (B-3). |

## O que foi conferido e está bom

- **Nome sugerido do arquivo (`document.title`):** `exportarPdf` monta `'RaioX_' + slug(c) + '_' + hojeISO()`. O `slug` passa o nome do conjunto pelo `Core.norm`, que põe em maiúsculas, tira acentos e **troca tudo o que não for `A-Z`, `0-9` ou espaço por espaço**. Depois os espaços viram `_`. Então `/`, `\`, `..`, `:`, `*`, `?`, `"`, `<`, `>`, `|`, caracteres de controle, quebra de linha e caracteres de direção (RLO, U+202E) não chegam ao título. Nome vazio depois da limpeza vira `Relatorio`. O título que a pessoa editou (`tituloRel`) **não** entra no nome do arquivo, só o nome do conjunto. O título antigo volta num `finally`, então um erro no `print` não deixa o título trocado. Falta só um teto de tamanho (B-3).
- **Texto no SVG e no rodapé:** `barrasSvg` põe o nome com `svgTxt(curto(nome, 17))` e o valor com `svgTxt(String(...))`, que usam `document.createTextNode`. O `aria-label` e o `<title>` de cada barra (`pedaco`) usam `setAttribute` e `createTextNode`. As chaves dos atributos do `sv` são fixas no código, então nenhum dado vira nome de atributo (`onload`, `href`). O rodapé usa `el('p', { text })`, que vira `textContent`. Não há `innerHTML` em nenhum caminho novo.
- **Flag `barrasVetor`:** ela é ligada logo antes do laço das partes e desligada num `finally` (`src/app.js:1913` e `1932`). Um erro em qualquer `d.desenha` desliga a flag do mesmo jeito, então o Painel não passa a desenhar barras em SVG. O `render()` do Painel chama `renderRel()` só no fim (`src/app.js:627`), fora do laço. Os cliques nas barras (`abrir`) rodam depois, com a flag já desligada. Se um `renderRel` rodasse dentro de outro, o de dentro desligaria a flag antes da hora. O resultado seria só barras em HTML no resto do Relatório, sem risco de segurança. Hoje isso não acontece, porque `mut` com `rerender` só roda num evento.
- **O que fica fora da impressão:** o `@media print` esconde `header.top`, as abas, a barra do Relatório, o dock, a ajuda, o toast, o `footer`, **todo `dialog`** (a janela de registros, a de exportar e as perguntas), os `.relCtl`, os `.info` e os botões das partes, menos os que mostram número (`.kpi`, `.bar`, `Registro…`). As outras abas (Painel, Config) ficam com `hidden` enquanto o Relatório está aberto (`abrirRel`, `abas`), então não entram no PDF. Os dados de outros conjuntos não estão no DOM do Relatório: `renderRel` limpa `#relCorpo` (`textContent = ''`) e monta só o conjunto aberto. **Fora do modo edição**, as partes escondidas nem são criadas (`vis` filtra por `!oculto`), e o índice, o "Como ler" e o rodapé usam `naLista` (só as visíveis).
- **Rodapé:** o rodapé leva o mesmo texto da capa (título, período, filtros, data, fonte), nada a mais. Na tela ele fica com `display:none` e `aria-hidden`, então o leitor de tela não lê o texto duas vezes.
- **Acessibilidade:** cada barra em SVG é um `g` com `role="button"`, `tabindex="0"`, `aria-label` = `<nome>: <valor>` e Enter/espaço (`pedaco`), com contorno visível no foco. Não achei nada que afete a segurança. Ver a observação sobre `role="group"`.

## Achados

### M-1 (Médio) PDF tirado no modo edição leva as partes escondidas e as caixas de edição
- **Onde:** `exportarPdf` (`src/app.js:1948-1953`), o botão `Exportar arquivo` (`#relExportar`, que fica na barra também no modo edição) e o `@media print` (`src/app.html:93-104`).
- **Prova:** no modo edição, `renderRel` cria **todas** as partes, inclusive as escondidas (`vis = ordem.filter(d => ed || !relCfg(c, d.id).oculto)`), e só as marca com `data-escondido="true"`. A tela as mostra com `opacity:.45`. O CSS de impressão não esconde `[data-escondido=true]`, e `exportarPdf` não sai do modo edição. Então `Editar relatório` → `Esconder` uma parte → `Exportar arquivo` → `PDF` gera um PDF com a parte escondida inteira: título, gráfico, tabela, "Os 10 mais antigos", os 100 primeiros registros. A parte só sai mais clara. O mesmo vale para `Ctrl+P` no modo edição. Também vão para o PDF a caixa `Título do relatório` da capa e a caixa `Texto do resumo executivo`, porque elas não ficam dentro de `.relCtl`. A 9c.9 pede "sai igual à tela **fora do modo edição** … partes escondidas fora". Quem esconde uma parte normalmente quer tirá-la do que vai mandar (um cliente, uma área, um valor), então o vazamento é de dado que a pessoa decidiu não mostrar. O CA-281 só testa fora do modo edição.
- **Correção:** (a) no CSS de impressão, acrescentar `.relParte[data-escondido=true]` e os `label.f` / `input` / `textarea` do `#relCorpo` à lista com `display:none!important`, o que cobre também o `Ctrl+P`. (b) Em `exportarPdf`, se `relEd` estiver ligado, sair do modo edição antes (`relEd = false; renderRel();`) e só depois chamar `print`. Teste de regressão (variação do CA-281): editar, esconder uma parte, exportar PDF **ainda no modo edição** e conferir que o heading da parte escondida, `Título do relatório` e `Texto do resumo executivo` não estão no texto do PDF. Repetir com `page.pdf()` direto, sem `exportarPdf`, para cobrir o `Ctrl+P`.

### B-1 (Baixo) Valor não finito nas barras em SVG gera `width="NaN"`
- **Onde:** `barrasSvg` (`src/app.js:563-573`).
- **Prova:** `max = Math.max(1, ...itens.map(i => Math.abs(i[1])))` e `width: n4(Math.max(2, BW * Math.abs(n) / max))` não conferem `Number.isFinite`. Uma soma `Infinity` aparece quando um valor do arquivo tem 309 ou mais dígitos (ver o B-1 da E4). Com ela, `max` vira `Infinity` e a barra dela recebe `Infinity/Infinity = NaN`. As outras barras ficam com 2 px. Com `Infinity` e `-Infinity` no mesmo conjunto, a soma vira `NaN`. Nesse caso `Math.max` devolve `NaN`, e **todas** as barras recebem `width="NaN"`. O `setAttribute` não quebra a tela, mas o navegador descarta o atributo e o gráfico do PDF sai sem barras ou errado. O texto do valor sai como `Infinity`/`NaN`. Nada é executado. A versão em HTML já tinha o mesmo problema (`width:NaN%`). O spread `Math.max(...)` é sobre no máximo 10 a 12 itens (`top10`, faixas, meses), então não estoura a pilha.
- **Correção:** em `barrasSvg` (e em `barras`), calcular `max` só com os valores finitos e usar `Number.isFinite(n) ? n : 0` na largura. O valor não finito deve aparecer como `—`. Teste de regressão: CSV com um valor de 400 dígitos num campo Número, abrir `Relatório` e conferir que nenhum `rect` tem `width` `NaN` ou `Infinity`.

### B-2 (Baixo) O rodapé fixo não tem limite de tamanho e pode cobrir o conteúdo da página
- **Onde:** `#relRodape` (`src/app.js:1939`; CSS em `src/app.html:103`).
- **Prova:** o rodapé junta título (até 80), período, `Filtros: ` + `filtrosResumo()` e `Fonte: ` + o nome do conjunto. O texto dos filtros inclui o valor da categoria filtrada e a busca digitada, e o nome do conjunto não tem limite quando vem de um backup. O rodapé é `position:fixed; bottom:-9mm`, então cresce **para cima** quando quebra em várias linhas. Com um filtro ou um nome de alguns milhares de caracteres, ele cobre parte do conteúdo de **toda** página do PDF, e o leitor perde números da parte de baixo sem aviso. Nada é executado. É um problema de integridade do documento, não de sigilo.
- **Correção:** no CSS de impressão, prender o rodapé numa linha (`white-space:nowrap; overflow:hidden; text-overflow:ellipsis`). Ou cortar no JS cada pedaço (filtros e fonte, por exemplo, em 120 caracteres com `…`), já que o texto completo está na capa. Teste de regressão: filtro por uma categoria de 3.000 caracteres e conferência de que a altura do rodapé na mídia de impressão é de uma linha.

### B-3 (Baixo) Nome sugerido do PDF sem teto de tamanho
- **Onde:** `exportarPdf` (`src/app.js:1950`), com `slug(c)`.
- **Prova:** o `slug` limpa os caracteres, mas não corta. Um conjunto com nome de milhares de caracteres (possível por backup forjado, já que a carga de `conjs` só exige nome não vazio) vira um `document.title` do mesmo tamanho. O navegador corta o nome do arquivo sem padrão. Em alguns sistemas, um nome acima de 255 bytes faz o "Salvar como PDF" falhar ou sumir com o `_AAAA-MM-DD` do fim. Nada é executado, e o nome continua sem caracteres de caminho.
- **Correção:** cortar o slug, por exemplo `slug(c).slice(0, 60)`, e usar a mesma regra no nome do Excel (CA-98), para os dois arquivos terem o mesmo nome. Teste de regressão: conjunto com nome de 500 caracteres e conferência de que o título durante o `print` tem no máximo 80 caracteres e termina em `_AAAA-MM-DD`.

## Observações (sem achado)

- **`window.print` que não bloqueia:** em alguns navegadores de celular (Safari no iOS, Firefox no Android), `print()` volta antes de a janela de impressão ler o título. O `finally` então devolve o título normal antes da hora, e o nome sugerido vira o título do app. Não é falha de segurança, mas vale conferir no simulador de navegador da oficina. Se acontecer, trocar o título no `beforeprint` e devolver no `afterprint`.
- **Ajuste do CA-281 (`3a5b10e`):** o teste agora procura o heading da parte entre as **linhas inteiras** da 1ª página. Isso é mais estreito que antes: se o `pdftotext` juntar um heading com outro texto na mesma linha, a parte invadindo a capa não seria pega. O motivo do ajuste é bom (a capa tem `Registros de … a …`, que contém o nome da parte `Registros`). Para não enfraquecer o teste, a alternativa é conferir também que a 1ª página não tem nenhum texto que só existe nas partes (por exemplo, `Mostrando os` / `Mostrando 100 de`).
- **`role="group"` no SVG das barras:** a 9c.10 pede `role="img"` com `aria-label` = `<Forma>: <título>` nos gráficos em SVG. As barras usam `role="group"` e `aria-label="Gráfico de barras"`, sem o título. `role="group"` é o certo para um SVG com filhos focáveis, mas o rótulo fica genérico. É assunto do Revisor de acessibilidade, não de segurança.
- **Logo da Config na capa:** continua como `img src` de `cfg.logo`, coberto por `img-src 'self' data: blob:`. A E5 não mudou isso.
- **Lido das etapas anteriores:** o B-1 da E4 (`xValor` e `Infinity`) tem a mesma raiz do B-1 daqui. Vale corrigir os dois juntos, com um só teste de "valor de 400 dígitos". Os M-1 da E1 e da E2 e os B-1 a B-5 da E4 continuam abertos e não foram mexidos aqui.
