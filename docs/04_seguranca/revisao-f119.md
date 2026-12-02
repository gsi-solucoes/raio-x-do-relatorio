# Revisão de segurança — F-119 / V2.18 (Raio X do Relatório)

Data: 02/12/2026 · Revisor de segurança (Método GSI, seção 6) · Branch `claude/jolly-euler-w37q29`, commits `afdb802` a `a4b3594` (6)
Escopo: `git diff origin/main -- src tests docs` (só leitura).

## Resultado

| Crítico | Alto | Médio | Baixo |
|---|---|---|---|
| 0 | 0 | 0 | 2 |

**Libera:** nada bloqueia.

## Checklist 6.3 (aplicado ao diff)

- **Segredos no repositório, no histórico e no HTML/JS:** nenhum no diff; `tests/test_v2_18.py` usa só dados fictícios.
- **Sessão no servidor, limite de tentativas, RLS, bucket, porta 127.0.0.1, senha fora da URL, logs:** não se aplica (app estático e offline, sem servidor nem API).
- **XSS (nomes de coluna e valores de arquivo/backup forjados):** tudo o que é novo (nome do intervalo, "de A até B", "Por que esse nome", aviso do senso crítico, KPI, "O que dá para tirar", Hora do par) entra por `el(..., { text })` ou nó de texto (`textContent`); o campo de Renomear usa `setAttribute('value')`. `src/app.js` continua com 0 `innerHTML`. Imprimir passa por `esc()`; Copiar (TSV) mantém a trava `'` contra fórmula; a Hora no Excel sai de `horaDe` (5 letras, gravada como valor).
- **Prototype pollution:** `conjs[c].tempos` nasce de `nulo()` (sem herança) na restauração (`temposLimpo`), no aprendizado e no Renomear; leitura com `hasOwnProperty`. As chaves sempre têm `→`. No core, `vistos` é `{}`, mas o nome do intervalo vem do livro ou começa com "Tempo de ", e `RANK_M`/`ARTIGO_M` só são indexados por papéis do livro.
- **Backup forjado:** campo `hora` só é aceito com `par` igual a uma Data do mesmo relatório (senão o backup é recusado); `tempos` limitado a 100 chaves de até 700 letras, nome até 200 e sem `NOME_RUIM`.
- **Tetos de custo:** `Core.momentos` corta em 12 datas (matriz 12x12 por registro, linear em N); `intervalos` dá no máximo 12 pares (seguidos + primeiro→último, sem combinação de todos os pares); categorias ≤ 6 (`relacoes`). Ver B-1.
- **CSP/hash:** `python3 build.py` refeito gera `index.html` idêntico (`cmp`); o hash `sha256-eRChB2q…` do CSP confere com o único `<script>` inline.

## Dublês (Método 1.8)

Não se aplica: sem dublês, serviço externo, IA paga nem Secret.

## Achados

- **B-1 (Baixa, disponibilidade local):** cada intervalo monta na hora, a cada `render()`, a lista inteira ordenada com `localeCompare` numérico (`todosT`) e mais até 6 quadros por categoria; com até 12 intervalos o custo por render é ~12x o da V2.17 (antes 1 par). Num relatório perto do teto (1 milhão de linhas), clicar em Renomear/Sim pode travar a aba por muito tempo. Só afeta o próprio navegador. **Correção:** ordenar `todosT` só dentro do `abrirJanela` (preguiçoso) e/ou guardar `segundaVolta`/`tempoRel` em cache até os dados mudarem.
- **B-2 (Baixa, consistência):** `aprendeIntervalo` recusa nome com aspas, mas `temposLimpo` (restauração de backup) aceita. Hoje o nome só vai para `textContent` e `esc()`, então não há injeção; é só regra diferente entre tela e backup. **Correção:** aplicar a mesma regra (`/["“”]/`) em `temposLimpo`.
