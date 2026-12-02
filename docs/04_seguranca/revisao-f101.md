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
