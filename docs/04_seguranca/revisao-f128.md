# Revisão de segurança F-128 (commit 600a129)

Resultado: 0 Crítico, 0 Alto, 0 Médio, 2 Baixos. Pode liberar.

## Conferido, sem problema
- XSS: a janela "O que conta como cancelado?" monta tudo com `el()` (textContent / nó de texto); `cb.value` vai por `setAttribute`. Nenhum innerHTML novo com dado do usuário.
- Backup (`cancel`): src/app.js:39 exige array, até 60 itens, cada um string de até 100 caracteres, e copia com `slice()`. Valor inválido é ignorado, não derruba a restauração.
- Sem coluna de situação: `cancInfo` dá `sits: []`, então `ehCanc` é falso e nada quebra. `cancel: []` (nada marcado) também é tratado (`lista` vazia, nenhum cancelado).
- Contas: `numeros`, `comNum`, soma por grupo, KPI, relatório e exportação passam por `ehCanc`. Não achei ponto novo que some cancelados (src/app.js:1803-1806, 1882, 3048).
- Cache: `cancCache` e `jeitoCache` são zerados em `render()` (1553) e `salvaConjs` (112). `var` evita o erro de usar antes de declarar. Custo por linha é um `Map.get` mais um `some` nas colunas de situação, aceitável com 50 mil linhas. `jeitoDe` olha só 200 valores.

## Achados
- Baixo: src/app.js:1802 `semCanc` está definida e não é usada (código morto). Remover.
- Baixo: src/app.js:1800-1801 o cache de `cancInfo` tem a chave só no conjunto. Hoje é seguro porque troca de cliente e restauração chamam `render()`. Se algum dia `conjs[c].cancel` mudar sem `salvaConjs()` ou `render()`, a conta fica velha. Vale um comentário ou um teste.
