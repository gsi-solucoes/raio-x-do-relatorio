# Revisão de segurança da F-127 (Raio X do Relatório)

- Data: 02/12/2026. Revisor de segurança (Método GSI, seção 6). Só leitura.
- Escopo: `git diff dd5d188..2bf5419 -- src excel tests` (corrigirMapa, "Corrigi sozinho", conjunto "· linhas", macro, B-1/B-2/B-3).

## Resumo
Crítico 0 · Alto 0 · Médio 0 · Baixo 3. Nada bloqueia a liberação. B-1, B-2 e B-3 da F-126 estão corrigidos.

## Checklist 6.3
App estático e offline: sem segredo, servidor, banco, porta ou API; itens de rota/RLS/bucket não se aplicam. Sem `console.log` novo de dados. Sem dublê nem serviço pago.

## Conferido
- XSS: a tela "Corrigi sozinho" usa `el()` com `textContent`/`createTextNode` e `setAttribute`; valor do arquivo não vira HTML.
- Memória (D-234): só `aprendeRotulo` grava, com o rótulo constante (tipo 'nome'); a correção tipo 'valor' (nome de pessoa) não vai à memória; `corrigirMapa` tira o valor de `rotulos_de_coluna`. Chaves da memória limitadas a `^[A-Z0-9 ]{1,200}$` (sem `__proto__`), até 200, `hasOwnProperty` na leitura.
- Backup: `corr.desfeitas` (até 200 strings de até 300) e `trabalho` (`trabalhoLimpo`: nomes de colunas existentes, textos curtos, `NOME_RUIM`) são validados; o conjunto "· linhas" é um conjunto comum.
- B-1: cabeçalho com `NumberFormat = "@"` antes do `.Value` nas duas abas. B-2: `Number.isInteger(r) && r < min(ntab, 200000)`. B-3: `Object.create(null)` em cabeçalho e linhas.
- D-237: formato sem `corr` segue o caminho antigo; memória sem `rotulos` continua válida.

## Achados (Baixo)
- **B-1 (Baixo)** `src/core.js:2505` + `src/app.js:769`: a chave da correção tipo 'valor' é o nome do grupo, ou seja, o texto que era nome de pessoa. Ao desfazer, ela vai em `fm.corr.desfeitas` e fica no formato guardado e no backup (não na memória, então D-234 em si vale). Correção: guardar só um hash/índice da chave, ou avisar que o backup tem esse texto.
- **B-2 (Baixo)** `src/core.js:2479`: o laço valor×cabeçalho é G×G×registros e roda a cada redesenho (`app.js:282` calcula `corrigirMapa` duas vezes, mais `linhasDoRegistro`). Em arquivo grande com muitas colunas pode travar a aba. Correção: guardar o resultado por (mapa, desfeitas) e limitar G.
- **B-3 (Baixo)** `src/app.js:1287`: o nome "<conjunto> · linhas" pode colidir com conjunto que a pessoa já tenha com esse nome (não verificado se o `importarH` recusa colunas diferentes). Correção: sufixo numérico quando o nome já existir com outras colunas, e teste.
