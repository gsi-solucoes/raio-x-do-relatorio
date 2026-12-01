# Revisão de segurança: F-117 (Baixos da F-100 e da F-115)

Data: 01/12/2026. Revisor de segurança (Método GSI, seção 6). Alvo: branch `claude/jolly-euler-w37q29`, diff contra `origin/main` (`src`, `tests`, `docs`, `index.html`). Só leitura: nenhum código foi alterado.

## Resultado

**0 Crítico, 0 Alto, 1 Médio (M-13), 2 Baixos (B-38, B-39) e 2 informativos.** A liberação não fica bloqueada.
B-34 a B-37 da `revisao-f100.md` estão **fechados**. Também estão fechados os itens (a), (b) e (c) pedidos na F-117.
O M-13 já existia desde a F-115 e não foi criado pela F-117. Ele aparece aqui porque a F-117 mexeu exatamente nesse trecho.

## Checklist 6.3 (app estático, sem servidor)

| Item | Resultado |
|---|---|
| Segredos no repositório, no histórico e no HTML/JS | O diff não tem chave, token nem senha. Só traz código, testes e documentos. |
| Rede | Não entrou nenhum `fetch`, XHR, `eval`, `new Function` nem `innerHTML`. |
| CSP / build | Rodei `build.py` numa cópia por `git archive`. O `index.html` gerado é idêntico ao do branch. |
| Sessão, limite de tentativas, RLS, bucket, porta, logs, senha na URL | Não se aplica: o app não tem servidor, login nem armazenamento remoto. |
| Dublês (1.8) | Não se aplica: o projeto não tem dublês nem IA (regra do projeto). |
| Testes | `tests/test_f117.py`: 8/8 verdes. O conftest regerou `tests/dados/*.xlsx/zip`; voltei esses arquivos ao estado do commit. |

## O que foi conferido

- **B-34 (fechado):** `histLimpo` percorre os lotes do mais novo para o mais velho. Quando chega a `HIST_MAX`, as linhas seguintes só são validadas e não são copiadas. Os lotes que ficam vazios não entram. Código, campo e relatório são cortados em 300 caracteres e os valores em 32.000. Um tipo errado em qualquer lugar continua fazendo o backup inteiro ser recusado.
- **B-35 (fechado):** um lote só entra se `conjsOk[l.conjunto]` existir. `cj` vem de `nulo()` (`Object.create(null)`), então nomes como `constructor` e `__proto__` não enganam a checagem. Em "Somar", um lote de um relatório que só existe no aparelho também é descartado. Isso é mais restrito que a correção proposta e não traz risco.
- **B-36 (fechado):** se a leitura do histórico falha, `histIndisp` fica ligado. Com ele ligado, `histRegistrar` e `histDoBackup` não gravam nada e avisam. `cliCarregar` religa a leitura a cada troca de cliente, inclusive no "backup de todos", que chama `cliTrocar`.
- **B-37 (fechado):** `#bkTodos` recusa o backup durante uma restauração e espera `cargaP` durante uma leitura. Ver B-39.
- **(a) Janela "O que você quer acompanhar?":** a janela só abre depois do `finally` que solta a trava, e o laço sai quando `mudou()` é verdadeiro. `#acompOk` confere `CLI !== alvoCli` antes de salvar: se o cliente mudou, a resposta é descartada com aviso e nada é gravado em `acomp`/`layouts` do outro cliente. A janela é modal (`showModal`), então ninguém consegue soltar um arquivo nem trocar de cliente enquanto ela está aberta. `descartou()` devolve `undefined`, que vira `[]`.
- **(b) `Core.trocaCampoFormula`:** corta a fórmula em pedaços do mesmo jeito que `compilaFormula`, com os mesmos números, nomes, aspas e símbolos. O único operador de filtro é `=`. Testei no node:
  - `soma(Valor)/quantidade(Status=Valor)` muda só o campo. O valor do filtro e o nome da função ficam como estão.
  - Aspas abertas e não fechadas deixam a fórmula como está.
  - Fórmula de 300 caracteres roda em menos de 1 ms. Não há injeção, porque `renomearCampo` recusa aspas, `NOME_RUIM` e nomes com mais de 200 caracteres.
- **Sinônimos:** os sinônimos são trocados só quando nenhum outro relatório tem uma coluna com o nome antigo. Usam `Object.keys` e `store.set` do cliente ativo, e o renomear já é recusado com `lendo || restaurando`.
- **(c) Desempenho:** `textoBusca` guarda o texto num `WeakMap` cuja chave é o objeto `r.v`. Os valores nunca são alterados no mesmo objeto: `Core.juntar`, o renomear e a restauração sempre criam um objeto novo (`ant.v = nv`, `r.v = v`, `a.v = ...`), e o cache também confere o `codigo`. O `WeakMap` não segura memória de registro apagado. `Intl.Collator` e `NumberFormat` são criados uma vez. O cabeçalho é montado uma vez e os nomes continuam saindo por `textContent`.

## Achados

### M-13 (Média): renomear pode passar uma conta de 300 caracteres, e aí o backup do cliente inteiro deixa de ser restaurado
- **Prova (leitura do código e node):**
  - `trocaCampoFormula` troca cada nome de campo sem aspas por `"novo"`. Isso acrescenta 2 caracteres mais a diferença de tamanho entre os nomes, e o novo nome pode ter até 200.
  - `renomearCampo` não confere o tamanho da fórmula que resulta.
  - Com mais de 300 caracteres, `compilaFormula` recusa a conta ("passa de 300 caracteres").
  - Pior: no backup, `contasLimpo` faz `x.formula.length > 300 → return null`, e `validarBackup` faz `if (!co) return null`. O backup **inteiro** do cliente (registros, histórico, memória) é recusado na hora de restaurar.
  - Ninguém é avisado quando o backup é gerado.
- **Já existia:** o mesmo acontecia com a `trocaNaFormula` antiga, da F-115.
- **Correção:**
  1. Em `renomearCampo`, calcular as fórmulas novas antes de gravar qualquer coisa. Se alguma passar de 300 caracteres, recusar o renomear com aviso ("a conta X ficaria grande demais").
  2. Em `contasLimpo`, descartar só a conta inválida, com aviso, em vez de recusar o backup todo. Assim os backups que já foram baixados voltam a abrir.
  3. Teste de regressão: uma conta de 290 caracteres, renomear para um nome longo, e conferir que o renomear foi recusado e que o backup restaura.

### B-38 (Baixa): `histLimpo` confere o relatório pelo nome inteiro e depois corta o nome em 300 caracteres
- **Prova:** `validarBackup` não limita o tamanho do nome do relatório em `b.conjs`. Um lote de um relatório com mais de 300 caracteres passa em `conjsOk[l.conjunto]` e é gravado com `conjunto` cortado. Esse nome já não bate com o relatório, e o lote fica órfão: é a mesma situação do B-35, só que vindo de um backup adulterado ou estranho. Não há vazamento nem execução de código.
- **Correção:** cortar o nome antes de conferir e conferir com o nome cortado, ou limitar os nomes de relatório do backup a 300 caracteres em `validarBackup`.

### B-39 (Baixa): "Baixar backup de todos" não segura a trava enquanto monta o arquivo
- **Prova (leitura do código):** depois de esperar `cargaP`, o laço `backupDoCliente` faz várias leituras assíncronas do IndexedDB. Nesse meio-tempo nada impede começar uma carga ou uma restauração (`lendo`/`restaurando` não são ligados). O arquivo pode sair com um cliente fora de compasso. O risco é bem menor que o original do B-37 e não mistura clientes.
- **Correção:** ligar uma trava própria durante o laço (ou reaproveitar `restaurando`) e fazer `carregar` e a restauração respeitarem essa trava.

### Informativo
- Depois de "Apagar todos os dados", `histIndisp` continua ligado até recarregar a página. Isso é conservador e coerente com o D-196; não precisa mudar.
- Há dois achados com o mesmo número: os rótulos B-34 a B-36 existem tanto em `revisao-f100.md` quanto em `revisao-f115.md`, com assuntos diferentes. Daqui em diante a numeração segue a partir de B-38. A leitura e a gravação de `scrollLeft` a cada tecla (B-36 da F-115) continuam iguais; isso é desempenho, não segurança.
