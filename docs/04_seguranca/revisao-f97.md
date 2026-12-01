# Revisão de segurança da F-97 (Raio X do Relatório, V2 E3: nova tela de colunas)

- Data: 01/12/2026. Revisor de segurança (Método GSI, seção 6). Só leitura, nada foi alterado no worktree da suíte.
- Escopo: `git diff 9896478..HEAD` no branch `pub-f97` (3238739): `src/app.js` (`validarBackup`, `telaColunas` e auxiliares, `processar`, `importar`, `editarFormato`), `src/app.html` (CSS e `#dlgCol`), `index.html`, POP (D-123 a D-130).
- Como: cópia por `git archive` em `scratchpad/rev97/`, scripts em `scratchpad/rev97scripts/`. As medidas foram feitas em Node com o `src/core.js` da cópia. Não subi servidor.

## Resumo

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 1 (M-7) |
| Baixo | 2 (B-15, B-16) |

Nada bloqueia a liberação.

## Checklist 6.3 (app estático e offline)

| Item | Resultado |
|---|---|
| Segredos no repositório, no histórico e no HTML/JS | O diff não tem chave, token nem URL de serviço. |
| Rede | Não há chamada nova (`fetch`, XHR, WebSocket, `sendBeacon`). Os únicos `import()` são os do pdf.js local, que já existiam. A CSP continua com `connect-src 'self'`. |
| CSP e hash | Rodei `build.py` na cópia e o `index.html` saiu idêntico ao do commit (`cmp`). O hash sha256 do único script inline confere com o da CSP. Não há handler inline (`on…=`) no HTML. |
| Sessão, RLS, bucket, porta, senha na URL | Não se aplica: sem servidor e sem conta. |
| Logs | Não há `console.*` novo, e nenhum dado de célula vai para log. |
| Dublês (5.5) | Não se aplica: o projeto não tem serviço externo, não usa IA paga e não tem rota de simulação. |

## XSS: sem achado

A tela nova monta tudo com `el()`. Esse helper usa `textContent` para `text`, cria nó de texto para filhos string e usa `setAttribute` para atributos. Nenhum `innerHTML`, `insertAdjacentHTML` ou `outerHTML` entra no diff. Tudo o que vem do arquivo ou da pessoa vira texto: o nome da coluna (`c.orig`, `c.nome`, `title` do `th`, `aria-label` do botão ×), o valor de célula (`td` com `text`, prévia de linhas cortada em 30 caracteres), o nome do relatório (atributo `value`), o nome digitado (`maxlength` 200), a explicação longa (`text`), a prova do `contraProva` e o `provaCurta` (`text`). O `querySelector('[data-f="…"]')` só recebe `'nome' + índice`, que o próprio app gera: não há outro `data-f` no app.

## Memória (D-112, D-116): nenhum valor de célula é mandado de propósito

`respostasDaTela` só manda `{parte, grupo, conceito, origem, antes}`. `grupo` é o rótulo da coluna ou do grupo, e nenhum valor de célula vai junto. Quem filtra é o core (`vocabularioGuardavel(mapa, true)`): ele tira toda palavra que aparece em célula **do mapa recebido**. A brecha está em qual mapa chega ao core: ver B-15.

## Backup com o formato de ficha: sem achado

- `fmts` e as linhas da tabela da fórmula não herdam de `Object.prototype` (`nulo()` e `Object.create(null)`). Testei `g` = `__proto__`, `constructor` e `__sem_id__` em `importar`: o resultado é `''` ou `'sim'`, sem poluição de protótipo.
- `modo` diferente de `'formula'` é descartado, e o `g` vai junto. No modo ficha, todo `g` precisa ser string de até 300 caracteres; tipo errado faz o backup ser recusado inteiro. Só `n`, `t` e `g` são copiados.
- Já existia antes, sem mudança: `camposOk` não limita o número de colunas nem o tamanho de `n`, e o teto é o do próprio backup (200 MB). Formato sem coluna `codigo` derruba `importar` (`fm.cols[-1].n`), mas o erro é pego pelo `try` de quem chama (linha 822).

## Achados

### M-7 (Médio) Arquivo em ficha ou sem cabeçalho passa inteiro pela fórmula, na thread principal
- **Prova:** quando o formato é `modo: 'formula'`, `processar` chama `Core.formula(rows)` com o arquivo todo. Isso vale para ficha, relatório agrupado e arquivo sem cabeçalho, que `jeitoDeMontar` manda para `formula` quando `hi < 0`. O teto da tela (`AMOSTRA` = 5001) não vale aqui. Medidas em Node, com o core da cópia:
  - tabela, 100 mil linhas: 2,8 s e 625 MB de heap;
  - ficha, 100 mil linhas: 3,0 s e 174 MB;
  - ficha, 300 mil linhas: 14,8 s e 483 MB (um pouco mais que linear).

  Um CSV de 50 MB (o limite `LIM.csv`) tem de 800 mil a 3 milhões de linhas. Isso dá de vários minutos com a aba congelada até falta de memória (estimativa: alguns GB), e a aba cai. O formato já foi gravado em `raiox_fmt` antes da importação. Por isso, cada nova tentativa com o mesmo arquivo pula a tela e cai de novo, até a pessoa tocar em "Esquecer" no formato. Não há perda de dado (o IndexedDB não é tocado antes) nem risco vindo de fora além de um arquivo mandado à pessoa. Antes da F-97, o caminho de tabela não passava pela fórmula na importação.
- **Correção proposta:** pôr um teto de linhas para o modo ficha (por exemplo, 200 mil linhas, medido com folga), com aviso claro ("arquivo grande demais para o jeito ficha: X linhas; o limite é Y"), antes de chamar `Core.formula`. Outra saída é rodar a fórmula num Worker (`worker-src 'self' blob:` já permite) com aviso de progresso. Fazer um teste de regressão com um arquivo sintético acima do teto que confira o aviso e que a aba continua respondendo.

### B-15 (Baixo) Em arquivo com mais de 5001 linhas, a memória pode guardar palavra que aparece em célula (D-116)
- **Prova:** o mapa entregue a `aprender` é o da amostra. Em `processar`, a fórmula roda em `rows.slice(0, AMOSTRA)`, e `colunasDaTabela` usa `corpo.slice(0, AMOSTRA)`. O filtro do core só vê as células dessa amostra. Teste em Node (`rev97scripts/mem.js`): cabeçalho com uma coluna `Raimunda` e a palavra `Raimunda` como valor só na linha 6000. Com o mapa da amostra, a memória guarda `rot:raimunda` e `viz:raimunda`; com o arquivo inteiro, não guarda nada. Isso quebra o texto da D-116 ("nunca palavra que aparece em célula do arquivo do momento"). O alcance é pequeno: a palavra precisa ser rótulo de coluna, a memória fica só no aparelho e no backup (que já leva os registros), e o caso do nome no cabeçalho já é risco aceito na D-122.

  Um caso parecido: no caminho `faltam` (`grupoDaColuna`), o mapa sintético só leva as células das colunas sem grupo. Uma palavra de rótulo dessas colunas que aparece em célula de **outra** coluna não é filtrada.
- **Correção proposta:** em `aprenderDaTela`, mandar ao core também o conjunto de palavras de todas as células do arquivo inteiro. O custo é linear e só roda ao Confirmar. Pode ser um mapa auxiliar `{grupos: [{valores: …}]}` com as colunas completas, ou um parâmetro novo em `aprender`/`vocabularioGuardavel`. Teste de regressão: o caso acima (6000 linhas, palavra na linha 6000) não pode deixar `rot:` dela no uso.

### B-16 (Baixo) "O cabeçalho está em outra linha" deixa usar uma linha de dados como rótulos para a memória
- **Prova:** se a pessoa escolhe uma linha de dados como cabeçalho, `colunasDaTabela` monta `nomes` com os valores dessa linha e roda a fórmula só sobre `[nomes] + linhas de baixo`. As linhas de cima, onde podem estar os mesmos nomes, ficam de fora do filtro. Ao Confirmar, as palavras dessa linha (nomes de pessoa, por exemplo) podem ir para a memória como `rot:`. A pessoa fez a escolha, e o efeito é o mesmo da D-122 (só no aparelho; "Apagar o que aprendeu" limpa).
- **Correção proposta:** junto com o B-15, passar ao filtro as células do arquivo inteiro, contando as linhas acima do cabeçalho escolhido. Também resolve: não ensinar a memória quando `S.hi` for diferente do cabeçalho que o app achou. Outra opção é registrar o caso na D-122 como risco aceito.

## Notas (sem nível)
- A tela decide os grupos pela amostra (5001 linhas), e a importação em ficha roda a fórmula no arquivo todo. Um grupo que só aparece depois da linha 5001 não tem `g` no formato e sai calado. Isso é integridade, não segurança; vale um aviso na tela ou no POP.
- O campo "Nome do relatório" (`#colRel`) não tem `maxlength`, assim como a grade antiga. O efeito fica só no próprio aparelho (quota do `localStorage`).

## Correções (F-109)

- Data: 01/12/2026. Corrigido pela Fábrica, cada achado com o teste escrito antes (`tests/test_f109.py`; 9 dos 11 testes falhavam antes).
- **M-7**: teto de 150 mil linhas (`TETO_LINHAS_FICHA`) no jeito ficha / sem cabeçalho. Acima dele, `processar` avisa na tela ("arquivo grande demais para o jeito ficha (N linhas; o limite é 150.000)") e devolve `null` antes de gravar o formato, então não há laço. Formato já gravado: o mesmo aviso, com a saída (Esquecer, em Configurações). Escolhido o teto em vez do Worker por ser o mais simples e robusto (POP D-131).
- **B-15**: `Core.cerebro.aprender(uso, mapa, respostas, arquivo, linhas)` aceita as linhas do arquivo inteiro; `vocabularioGuardavel` também tira a palavra que aparece nelas. O app manda `rows` (sem a linha do cabeçalho) ao Confirmar, nos dois caminhos (grupos da fórmula e `faltam`). O parâmetro é opcional: a saída do cérebro sem ele não muda.
- **B-16**: com o cabeçalho escolhido à mão (`S.hi` diferente do achado pelo app) a tela não ensina a memória, e as linhas acima do cabeçalho também entram no filtro (POP D-133).
- **Notas**: campo que só aparece depois da linha 5001 agora gera aviso na importação (D-132); `#colRel` ganhou `maxlength` 200.
