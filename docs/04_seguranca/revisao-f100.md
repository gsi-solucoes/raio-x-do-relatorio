# Revisão de segurança: F-100 (V2 etapa E6, histórico de alterações)

Data: 01/12/2026. Revisor de segurança (Método GSI, seção 6). Alvo: branch `pub-f100`, diff `e9c23d5..4775eed` (6 commits).
Cópia por `git archive` em `scratchpad/rev100`; servidor `127.0.0.1:8875` (versão antiga em `/old/`, nova em `/new/`, mesma origem para testar a migração). Roteiros: `scratchpad/t100/din.py`, `din2.py`, `x.js`. Nenhum código alterado.

## Resultado

**0 Crítico, 0 Alto, 0 Médio novo, 4 Baixos (B-34 a B-37) e 1 informativo.** Não bloqueia a liberação.
O M-12 da F-114 continua aberto (backup de um cliente fora da trava, previsto para a F-115). Com a F-100 ele passa a pegar também o histórico: "Substituir" no cliente errado troca o histórico desse cliente.

## Checklist 6.3 (app estático, sem servidor)

| Item | Resultado |
|---|---|
| Segredos no repositório, no histórico e no HTML/JS | Nada no diff (só código, testes e documentos com dados fictícios). |
| Rede | Nenhum `fetch`, XHR, WebSocket ou `sendBeacon` novo; `connect-src 'self'` sem mudança. |
| CSP / hash | `build.py` refeito na cópia dá um `index.html` idêntico. O único `<script>` inline tem o hash `sha256-bZ84I7wl…`, que bate com o do CSP. |
| Sessão, RLS, bucket, porta, logs, senha na URL | Não se aplica (sem servidor, sem login, sem armazenamento remoto). |
| Dublês (1.8) | Não se aplica (o projeto não tem dublês nem IA). |

## O que foi conferido

- **Isolamento entre clientes:** as chaves do store `hist` são `[cli, n]` e a leitura usa a faixa `[c.id]..[c.id, []]`, o que separa `c1` de `c10`. Na prova, A ficou com 3 linhas e B, recém-criado, com backup de histórico vazio. Depois de restaurar em B um backup com 9 milhões de linhas, contei `{c2: 200000}` e A não mudou. "Apagar todos os dados" chama `histClear(CLI)`; apagar um cliente passa por `cliLimpaDados`, que chama `histClear(c)`; "Apagar tudo do aparelho" faz `clear()` no store `hist`. `cliOcupado` também olha o histórico, então um id reaproveitado não herda lotes. No "backup de todos", cada `aplicarBackup` roda depois de `cliTrocar`, que recarrega `hist` do cliente certo.
- **Migração v4 → v5:** abri a versão antiga, carreguei `vendas.csv` (500 registros) e abri a nova na mesma origem. O banco ficou na versão 5 com os stores `hist, memoria, os, regcli, registros`, e continuaram lá os 500 registros e a memória. O `onupgradeneeded` só cria o que falta e não apaga nada.
- **Backup adulterado:** um lote com `conjunto` igual a `__proto__`, campo `__proto__`, valor objeto, `<img onerror>`, `=HYPERLINK(...)` e número. Nada quebrou: os valores viram texto (`paraTexto`), o objeto vira JSON e o `__proto__` aparece como texto. Sem erro de página e sem alerta. Tipos errados, como `linhas` que não é lista ou data inválida, fazem o backup inteiro ser recusado.
- **Teto e custo:** um backup de 178,9 MB com 9 milhões de linhas foi restaurado em 7,2 s no Chrome de computador, cortado para 200.000 linhas com aviso. Com 1,5 milhão de linhas levou 2,8 s. O arquivo de backup continua limitado a 200 MB (`LIM.backup`).
- **XSS:** a janela, o cartão do Painel, a janela do registro e o `title` montam tudo com `el(..., {text})`, que usa `textContent`. Na prova, o texto `<img src=x` apareceu 7 vezes como texto e foram criadas 0 tags `img`.
- **Excel e fórmula injetada:** testei o ExcelJS do `vendor` com `=1+1`, `+cmd`, `-2+3`, `@SUM(A1)` e `=HYPERLINK(...)`. Todos foram gravados como `t="s"` (texto compartilhado), nenhum como fórmula. As células são cortadas em 32.000 caracteres.
- **DoS na abertura:** a janela mostra 500 linhas por vez. `histCods` só refaz o conjunto de códigos quando o histórico muda. O corte de 200 mil é por cliente.

## Achados

### B-34 (Baixa): `histLimpo` não tem teto antes do corte nem limite de tamanho por campo
- **Prova:** a restauração de 9 milhões de linhas montou cópias de todas elas antes de `histCorta` (7,2 s no computador; no celular pode faltar memória e a aba cair). Código do registro, nome do campo, `conjunto` e valores não têm limite de tamanho: um valor de vários MB vai inteiro para o IndexedDB e para a célula da tela. Os registros do backup já não tinham esse limite, então a F-100 mantém o mesmo nível.
- **Correção:** percorrer os lotes do mais novo para o mais velho e parar em `HIST_MAX` linhas. Cortar código, campo e `conjunto` em 300 caracteres e os valores em 32.000, como faz `cortaCelula`. Teste: backup com 1 milhão de linhas e um valor de 1 MB, conferindo 200 mil linhas e o valor cortado.

### B-35 (Baixa): o histórico do backup aceita relatório que não existe
- **Prova:** os registros exigem `cj[x.conjunto]`, mas `histLimpo` aceita qualquer `conjunto`. Os lotes `Z` e `__proto__` entraram no cliente B, que não tinha nenhum relatório, e aparecem na janela. Na exportação para Excel (`histLinhas({conj: cs})`) eles nunca saem, porque o filtro só deixa passar relatórios com registros.
- **Correção:** descartar os lotes cujo `conjunto` não está nos `conjs` do backup nem nos do cliente.

### B-36 (Baixa): se a leitura do histórico falha, a gravação seguinte sobrescreve o histórico guardado
- **Prova (leitura do código):** se `IDB.histAll()` falha, `cliCarregar` deixa `hist = []`. A próxima carga grava o lote `n = 1` com `put` e substitui o lote 1 que está no aparelho. Um "Somar" de backup faz `histMuda(hist, antigos=[])`, que grava `n = 1..k` por cima dos lotes existentes. É risco de integridade, sem vazamento entre clientes.
- **Correção:** quando a leitura falhar, marcar o histórico como indisponível e não gravar até recarregar a página, ou calcular `n` a partir da maior chave que está no IndexedDB.

### B-37 (Baixa): "Baixar backup de todos" não espera a carga em curso
- **Prova (leitura do código):** `#bkBaixar` espera `cargaP`, mas `#bkTodos` não espera. Durante uma leitura, o backup de todos pode sair com registros e histórico do cliente ativo fora de compasso.
- **Correção:** fazer `#bkTodos` esperar `cargaP` ou recusar enquanto `lendo || restaurando`.

### Informativo
- **Excel:** as células do histórico são texto e não executam nada ao abrir o arquivo. Se o usuário editar uma célula que começa com `=` (F2 e Enter), o Excel passa a tratá-la como fórmula. O "Copiar" já põe `'` na frente desses valores. Se quiser o mesmo comportamento no Excel, dá para pôr o prefixo nas colunas "Valor antigo" e "Valor novo" (não é obrigatório).
- **M-12 (F-114, aberto):** ao corrigir na F-115, incluir no teste de regressão que o histórico do cliente certo não muda.
