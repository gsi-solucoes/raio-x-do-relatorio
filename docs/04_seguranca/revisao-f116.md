# Revisão de segurança: Raio X do Relatório, F-116 (V2.17: leitor de CSV em partes, barra de progresso, quadros ligados ao registro)

- Data: 01/12/2026 · Revisor: Revisor de segurança (Método GSI, seção 6)
- Base: `fb61dac` (leitor CSV em partes) e `8870209` (barra de progresso e quadros ligados ao registro). Escopo: `git diff origin/main..HEAD -- src/ build.py` (`build.py` não mudou).
- O que foi revisado: `Core.csvLeitor`/`parseCSV` (`src/core.js:10-32`), `Prog`, `respira`, `lerCSVemPartes`, as chamadas de `Prog` em `tabelasDe`, `lerPdf`, `lerBuf`, `lerArquivo`, `processarVarios`, `carregar`/`carregarLer`; `unidade`, `unidadeAuto`, `unidN`, `relacoes`, `tempoRel`, `quadroAbre`, `quadrosTempoRel`, `quadrosSemValor`, `quadroMaisAntigo`; `abrirJanela(…, campos0)`, `tabela`, `copiar`, `imprimir` com `c.f`; `renderUnid` e o campo `unid` em `validarBackup`; o `#prog` e o CSS em `src/app.html`. Auxiliares lidos: `el`, `esc`, `store`, `NOME_RUIM`, `cliNome`, `ocupado`, a CSP.
- Como foi conferido: leitura do diff e **teste diferencial** do `parseCSV` antigo (`origin/main`) contra o novo, em Node: 30.000 textos aleatórios com `;` `,` tab, aspas, `""`, `\n`, `\r\n`, `\r` solto, BOM, acento e emoji, lidos inteiros e em partes de 1, 2, 3 e 7 caracteres (aspas dobradas e `\r\n` cortados na fronteira). Resultado: **0 divergências**; chamar `passo` de novo depois do fim não duplica a última linha. A suíte Playwright não foi rodada nesta revisão.

## Veredito

**A F-116 pode ser liberada**: nada Crítico nem Alto. Há 2 Baixos, que a fábrica corrige sozinha. Nenhum executa código, manda dado para fora do aparelho ou perde registro.

| Severidade | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 0 |
| Baixo | 2 |

## Checklist 6.3 (o que cabe a um app estático e offline)

| Item | Resultado |
|---|---|
| Segredos no repositório, no histórico e no HTML/JS | O diff não tem senha, token nem chave. |
| Sessão, limite de tentativas, RLS, bucket, porta 127.0.0.1, senha fora da URL | Não se aplica: não há servidor, login nem banco remoto. |
| Logs sem conteúdo sensível | O diff não tem `console.*` novo. |
| Rede e execução | O diff não tem `fetch`, XHR, `sendBeacon`, `WebSocket`, `eval`, `new Function`, `innerHTML`, `outerHTML` nem `document.write` novos. O `document.write` de `imprimir` já existia; a coluna calculada nova (`c.f`) passa por `esc()` como as outras. |
| XSS (texto do arquivo no DOM) | Todo texto novo vindo do arquivo ou do backup (nome do arquivo e do item do zip na barra, nome de coluna, valor de categoria, código, `unid`) entra por `el(..., { text })`, nó de texto ou `setAttribute` (`aria-label`, `title`). `#progTxt` usa `textContent`. Nada vira HTML. |
| CSP | A `<meta>` CSP não mudou. O diff só acrescenta CSS em `<style>` (coberto por `style-src 'unsafe-inline'`) e `style.width` via DOM. Nenhum `<script>` novo. |
| Fórmula na cópia (TSV) | `copiar` aplica o mesmo filtro `^[=+\-@]` à coluna calculada; ela só produz `Core.hm(...)` ou "datas invertidas". |
| IndexedDB / localStorage | O diff não muda gravação de registros. O único dado novo guardado é `conjs[c].unid` (em `raiox_conj`): na tela, só com `ocupado()` falso, `cliNome`, até 40 caracteres e sem `NOME_RUIM`; no backup, mesmo filtro, sobre `nulo()` (sem protótipo). |
| Travas e concorrência | `carregar` continua barrando segunda leitura (`lendo`/`restaurando`); só há uma origem de arquivos (`#arquivo`, que passa um Array). A barra sempre sai: `Prog.fim()` está no `finally` de `carregar`, e `inicio` limpa o temporizador anterior. Ver B-1 e B-2. |
| Regressão do `parseCSV` | Equivalente ao anterior (teste diferencial acima). BOM e encodings ficam com `Core.decode`, que não mudou. |
| Dublês (1.8) | Não se aplica: não há serviço externo nem IA paga. |
| Visão do atacante | Sem servidor, quem tem o link não vê dado de ninguém. As entradas continuam sendo **um arquivo de dados** e **um backup forjado**. Com o diff, o máximo que conseguem é um nome de registro estranho (filtrado por `NOME_RUIM` e 40 caracteres) ou quadros com muitos grupos (limitados a 6 relações, 10 grupos visíveis e 8 quadros "Sem valor"). |

## Achados

### B-1 (Baixo): um PDF no meio do envio desliga a barra dos arquivos seguintes
- Prova: `lerBuf` chama `await Prog.fim()` antes de `conferir` no caminho do PDF (`src/app.js`, bloco `extDe(arq) === 'pdf'`). `fim()` põe `ativo = false`. A partir daí `arquivo`, `parte` e `feito` não fazem nada: num envio "PDF + CSV grande", o CSV é lido sem barra. Não perde dado; a trava `lendo` segue valendo.
- Correção proposta: no PDF, só esconder a barra (ex.: `Prog.pausa()`, que esconde sem desligar) e religar depois de `conferir`; ou chamar `Prog.fim()` só quando o PDF for o último arquivo. Com teste: envio PDF + CSV, a barra volta no CSV.

### B-2 (Baixo): a leitura em partes abre a tela durante o CSV, e nem todo botão confere a trava
- Prova: `lerCSVemPartes` solta a tela a cada ~20 ms (`respira`), de propósito (CA-390). Durante isso, `apagarTudo`, restaurar e o novo `renderUnid` conferem `ocupado()`, mas o botão "Esquecer" de "Formatos lembrados" (`renderConfig`) não confere. Nem o "Editar" (`editarFormato`, `src/app.js:3014`): ele abre uma segunda tela de colunas e regrava `conjs[...].campos` a partir do formato, ao mesmo tempo que a importação pode estar acrescentando colunas ao mesmo conjunto (uma coluna nova pode sumir da lista até outro Editar). Esquecer um formato no meio da leitura só faz a tela de colunas perguntar de novo. Nenhum dos dois apaga registro do IndexedDB. A janela já existia na leitura de Excel e zip (assíncronas), mas agora vale também para CSV.
- Correção proposta: `if (ocupado()) return;` no "Esquecer" (e no "Editar" de formato), como já é feito nos outros botões que mexem em dado (F-115, M-12). Com teste: clicar "Esquecer" durante a leitura não muda `raiox_fmt`.

## Fora do escopo, sem achado
- A barra é `pointer-events:none` e some na impressão (`@media print`).
- `relacoes` e `quadrosSemValor` percorrem todos os registros uma vez por coluna (até 8 + 6); o custo é linear e não trava a tela de forma que permita abuso.
