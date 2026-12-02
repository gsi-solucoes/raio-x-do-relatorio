# Revisão de segurança F-101 (Compartilhar aprendizado com a GSI)

Resultado: **1 Alto (bloqueia), 2 Médios, 3 Baixos.** Devolver ao Construtor.

## Alto
- **A-1 Valor lido como rótulo vaza (src/core.js:2851 e 2198; src/app.js:3373).** A memória `rotulos` (F-127) tem como chave o próprio texto da célula que foi lido como nome de coluna (`aprendeRotulo`, valor "v"). Também `papeis`, `intervalos.nome` entram em `memoria` via `usoLimpo`. A peneira só considera valor com 3+ caracteres, com letra, e que não seja nome de coluna (`!colunas.has(x)`). Prova (dados fictícios, node): com fmts contendo coluna "Zeca Pagodinho" e valores com "Zeca Pagodinho", "12345678", "Jo", a saída trouxe `rotulos:{"12345678":"v","ZECA PAGODINHO":"v","JO":"v"}` e `formatos[].cols[].n:"Zeca Pagodinho"`. Ou seja: (a) valor que virou nome de coluna passa por causa da isenção; (b) valor numérico ou de 1-2 letras (CPF, matrícula, código, "Jo") nunca é peneirado. Correção: não enviar `rotulos`, `papeis` nem `intervalos` (ou só rótulos que existam no vocabulário do livro); remover a isenção de coluna, ou isentar só colunas que o livro conhece; peneirar também valores numéricos e curtos quando forem chave/texto fora do vocabulário (lista branca em vez de lista negra).

## Médio
- **M-1 Nomes de colunas dos formatos sem lista branca (src/core.js:2846-2848).** `cols[].n` vai inteiro (sem limite de tamanho, até 500 formatos x 200 colunas). Cabeçalho pode conter nome de cliente, pessoa ou conjunto ("Clínica X Total") que não seja valor de célula nem CLI.nome. Só a peneira por valores protege. Formatos de conjuntos já apagados ficam sem valores para comparar. Correção: lista branca (vocabulário do livro) ou limitar tamanho e deixar a pessoa marcar quais colunas vão, na janela "É isso que vai?".
- **M-2 Desempenho da peneira (src/core.js:2851-2852).** `suja` faz `lista.some(indexOf)` para cada string e cada chave do JSON (até ~10 mil pistas + 100 mil nomes de colunas) contra todos os valores únicos do app (pode passar de 100 mil). O custo é O(strings x valores) no thread principal, e trava a tela. Correção: Aho-Corasick, ou comparar por tokens/hash, ou limitar o que passa pela peneira (lista branca resolve também).

## Baixo
- **B-1 Regras e `frase` (src/core.js:2858).** O texto da frase é livre e só passa pela peneira; com valores curtos ou numéricos não há proteção (mesma causa de A-1).
- **B-2 Filtro com acento/pontuação.** `semAc` só normaliza acento e espaços; valor com pontuação diferente ("Silva, Maria" x "Maria Silva") não casa. Cobrir com tokens.
- **B-3 Sem teste de A-1.** `tests/test_f101.py` não cobre valor numérico, valor curto nem valor como nome de coluna/rótulo. Criar teste de regressão.

## Conferido sem achado
- Conjunto do formato (`fm.conjunto`), cliente, área, logo e código do registro não são copiados para a saída (só `cols` e `modo`).
- XSS: o JSON vai em `<pre>` por `text:` (textContent); título e textos são fixos.
- mailto: assunto e corpo fixos e com `encodeURIComponent`; o nome do arquivo vem da data ISO. Sem dado de usuário.
- Arquivo só é baixado depois do clique; sem rede nem servidor.

---

# 2ª revisão (02/12/2026, commit 55906fb)

Resultado: **0 Crítico, 0 Alto, 1 Médio (novo, M-3), 2 Baixos (novos). Sem bloqueio: A-1, M-1 e M-2 resolvidos.** Provas em node com dados fictícios (testes Playwright não rodaram aqui: falta o módulo `playwright` no ambiente).

## Conferência dos achados anteriores
- **A-1 resolvido.** `memoria` agora leva só `versao, tipo, data, regras, candidatas, respostas`. Prova: `uso` com `rotulos:{"12345678":"v","ZECA":"v"}`, `papeis` e `intervalos` saiu como memória vazia; `aprendeRotulo("Zeca Pagodinho")` produz uma memória cujas chaves de saída não incluem `rotulos`. Pistas `rot:/viz:` só entram com palavra do vocabulário (core.js:2045-2049), e a isenção de coluna foi removida. Valor numérico (4+ dígitos) agora é peneirado ("998877" em "quando 998877 for data" saiu).
- **M-1 resolvido em grande parte.** Nome de coluna com mais de 60 letras é descartado e passa pela peneira. Resíduo em M-3.
- **M-2 resolvido.** Peneira por Set: 150 mil valores x 500 formatos x 200 colunas = 450 ms; frase de 200 mil palavras = 477 ms (linear).

## Médio
- **M-3 A peneira por sequências de 1 a 6 palavras inteiras deixa passar o que a anterior (indexOf) pegava (src/core.js:2845-2849).** Prova (valores: "Aurora", "99887766", "Ana Maria", "Pedro Henrique de Souza Lima Costa Santos"; nomes de coluna testados): saíram no arquivo `"AuroraSul"` (valor no começo de palavra), `"AnaMaria"` (valor sem espaço), `"ID99887766X"` (número dentro de texto), `"Pedro Henrique de Souza Lima Costa Santos"` (valor de 7 palavras, também na `frase` de regra). Foram barrados: "Aurora-Sul", "Aurora_Sul", "Ana_Maria". Também passa CPF/código escrito sem a pontuação do valor ("12345678900" contra "123.456.789-00"). Os nomes de coluna (até 60 letras) e a `frase` são o caminho. Correção: para textos curtos (coluna até 60 letras, frase) comparar também por substring sobre o texto sem separadores (`ws.join('')` contém `x.replace(/ /g,'')` de cada valor de 5+ letras ou 4+ dígitos) e tratar valor de mais de 6 palavras por prefixo de 6 palavras; ou, melhor, lista branca (só colunas conhecidas do livro, ou a pessoa marca na janela "É isso que vai?").

## Baixo
- **B-4 Valores de 1 a 2 letras e números de até 3 dígitos não são peneirados** (ex.: coluna "Li", "Dr Li" sai com valor "Li"). Não era peneirado antes também; risco pequeno (nome curto isolado).
- **B-5 Ordem trocada e escritas não latinas.** "Pagodinho, Zeca" passa contra o valor "Zeca Pagodinho"; valor só em alfabeto não latino é cortado de `vals` (sem a-z), mas os testes mostram que "Иван Петров"/"李雷 公司" como coluna saíram do arquivo só por casar em sequência, e não por regra explícita. Aceitável; resolve-se com a lista branca de M-3.
- Os Baixos B-1 a B-3 da 1ª revisão: B-3 (teste de regressão) em parte coberto por `tests/test_f101.py` do commit; B-1 e B-2 seguem reduzidos por M-3.

## Liberação
Sem Crítico/Alto: pode seguir. M-3 e B-4/B-5 ficam como pendência da fábrica (corrigir e criar teste de regressão com "AuroraSul", "AnaMaria", "ID99887766X" e valor de 7 palavras).
