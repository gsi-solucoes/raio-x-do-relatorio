# Revisão de segurança — F-125 / V2.18b (Raio X do Relatório)

Data: 02/12/2026 · Revisor de segurança (Método GSI, seção 6) · Branch `claude/jolly-euler-w37q29`
Escopo: `git diff origin/main -- src tests docs excel` (só leitura).

## Resultado

| Crítico | Alto | Médio | Baixo |
|---|---|---|---|
| 0 | 0 | 0 | 2 |

**Libera:** nada bloqueia.

## Checklist 6.3 (aplicado ao diff)

- **Segredos no repositório, no histórico e no HTML/JS:** nenhum no diff. Os testes (`test_f125.py`, `test_macro_f125.py`) usam só dados fictícios gerados na hora.
- **Sessão, tentativas, RLS, bucket, porta, senha na URL, logs:** não se aplica (app estático e offline, sem servidor). Dublês: não há (regra do projeto); nenhuma IA paga nem serviço cobrado.
- **CSP/hash:** rodei `build.py` numa cópia; o `index.html` saiu idêntico (`cmp`). O único `<script>` inline bate com o `sha256` da CSP. O resto da CSP não mudou.
- **XSS:** o nome aprendido (da memória ou de backup) só entra por `el(..., { text })` (quadro, janela, "em outro relatório"), e o Imprimir usa `esc()`. `src/app.js` continua com 0 `innerHTML`. Testei no node um backup com `<img onerror>` no nome: ele é guardado como texto e nunca vira HTML.
- **Isolamento entre clientes:** `Core.memoria.uso()` é a memória do cliente ativo (chave `CLI.mem`), e `aprendeIntervalo` grava pela mesma ponte. A memória de um cliente não lê a de outro, salvo pela corrida B-2 (pré-existente).
- **Backup forjado (`intervalosLimpos`):**
  - a chave precisa casar com `^[A-Z0-9 ]{1,300}→[A-Z0-9 ]{1,300}$`, o que barra `__proto__` e `constructor`;
  - a leitura usa `hasOwnProperty`;
  - nome com aspas, controle, bidi ou surrogate solto, ou com mais de 200 letras, é descartado (testei: fica só `{ok:1}`);
  - tetos: 400 chaves visitadas e 100 guardadas;
  - com 100 mil chaves, a limpeza levou cerca de 110 ms, quase tudo do próprio `JSON`.
  - `temposLimpo` (relatório) agora também recusa `"“”`, igual ao core.
- **Custo:** a ordenação só roda ao abrir a janela, com `COL_N` criado uma vez. O cache da 2ª volta compara a referência de cada registro (O(n), sem cópia funda). Não achei laço sem teto.
- **Macro (fórmula injetada):** rodei a macro no LibreOffice com um CSV forjado (`=1+1` na Data, `=2+3` no Valor, `=3+4` num texto).
  - Na aba Registros, nenhuma célula saiu como fórmula (`data_type` ≠ `f`). O texto saiu como `s`, com formato `@`.
  - A coluna Hora nova e as colunas Indicador/Detalhe (que levam nomes de coluna) são formatadas como `@` **antes** de `.Value`.

## Achados

**B-1 (Baixo) — o cache da 2ª volta segura registros na memória da página.** `cacheSV` guarda `vs` (referências aos `r.v`) de cada relatório. Ele não é limpo ao trocar de cliente (`app.js:3354`), ao apagar dados (`app.js:3364`) nem ao restaurar. Os dados apagados continuam na RAM da aba até ela recarregar. Não saem do aparelho nem aparecem na tela.
*Correção:* `cacheSV.clear()` junto do `regs = []` e da troca de cliente.

**B-2 (Baixo, pré-existente desde F-107; F-125 cria mais um caminho) — corrida em `Core.memoria.salvar`.** `salvar` faz `await ponte(novo)` e só depois `atual = novo`. Se o cliente mudar enquanto o IndexedDB grava, o B fica com a memória do A em uso, e a próxima gravação a escreve na chave do B.
*Prova no node:* uma ponte lenta, `definir({})` no meio e depois `uso().intervalos` mostrou o intervalo "Segredo A" no cliente B.
*Quando acontece:* só se a troca de cliente cair na janela de milissegundos da gravação. Fora isso, há perda de atualização em dois cliques muito rápidos.
*Correção:* guardar um número de geração em `definir` e só fazer `atual = novo` se ele não mudou. Mais um teste de regressão com a ponte lenta.

**Observação (fora de segurança):** com Data inválida vinda de fórmula no CSV, a macro escreve a data 0 e a hora `00:00`. É um caso para a fila de qualidade.
