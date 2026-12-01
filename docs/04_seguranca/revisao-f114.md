# Revisão de segurança: F-114 (Raio X do Relatório)

Data: 01/12/2026. Commit revisado: `302e003` (corrige M-11 e B-31 da `docs/04_seguranca/revisao-f113.md`; D-170 a D-172 no POP).
Como: leitura do diff; cópia por `git archive 302e003` em `scratchpad/app114/`; servidor local só em 127.0.0.1:8869; ataques em `scratchpad/rev114/scripts/` (`ataque113.py` = os da F-113 com a porta trocada; `ataque114.py` e `ataque114b.py` = novos). A suíte não foi rodada.

## Veredito
**Pode ser liberada**: nada Crítico nem Alto. M-11 e B-31 estão **fechados** para os ataques da F-113. A trava `restaurando` não fica presa. Ficam 1 Médio novo (M-12: o backup de **um** cliente escolhido durante a restauração do "backup de todos" vai para outro cliente, e "Substituir" apaga o cliente errado) e 2 Baixos (B-32, B-33). A fábrica corrige sozinha. O M-12 deve sair antes da homologação, pelo mesmo motivo do M-10 e do M-11.

| Gravidade | Quantidade |
|---|---|
| Crítica | 0 |
| Alta | 0 |
| Média | 1 (M-12) |
| Baixa | 2 (B-32, B-33) |

## Conferência das correções

| Item | Resultado | Prova |
|---|---|---|
| M-11 | **Fechado** | Roteiro da F-113 (A com 500, leitura lenta de `chamados.csv`, restaurar "backup de todos" no meio): recusado com "Espere terminar a leitura para restaurar. Nada foi alterado."; c1 = `chamados,vendas` (800), c2 = 0, nenhum `ZX`/`ZB`. Barreira depois da pergunta: pergunta aberta, leitura começa (só por código, porque o `showModal` deixa o fundo inerte), clique em Restaurar: recusado, nada gravado. No sentido inverso (restauração lenta em andamento): `#arquivo` → "Espere terminar a restauração."; `cliTrocar('c1')` → recusado; "Apagar todos os dados" e "Apagar tudo do aparelho" → recusados; outro "backup de todos" → recusado. Abas e `#cliSel` ficam `disabled`. Restauração normal: `X1` só em "Cliente X", `B1` só em "Dois", volta para c1. |
| B-31 | **Fechado** | Com `CLI` forçado para B dentro de `concluir`: B continua com 0, não aparece `raiox_conj@c2` nem `raiox_fmt@c2`, a memória continua só com a chave de c1, e o aviso de descarte agora diz a verdade. De `importar` até `IDB.put` o código é síncrono, então não sobra janela entre a conferência e a gravação. |
| Trava presa? | **Não fica presa** | `restaurando` volta a `false` no `finally`. (1) `aplicarBackup` lança erro no 1º cliente: trava solta, `#cliSel` liberado, app usável (mas ver B-32). (2) `cliCarregar` falha numa troca: `cliTrocar` devolve `false`, a restauração para com o aviso "A restauração parou…" e volta para c1. Se o IndexedDB nunca responder, a trava fica ligada até recarregar a página. Ela só existe em memória, então recarregar resolve. |
| CSP / XSS | Sem novidade | O hash `sha256-P6VF…` do CSP bate com o único `<script>` inline do `index.html`. As 14 linhas novas aparecem igual em `src/app.js` e no `index.html`. Nenhum `innerHTML`, `eval` ou `new Function` novo. Os avisos novos são texto fixo, mostrado por `textContent`. Aba com nome `<img onerror>`: nada injetado. Nenhum pedido de rede para fora da página. |

## Achados novos

### M-12 (Médio): o backup de UM cliente escolhido durante a restauração do "backup de todos" vai para outro cliente; "Substituir" apaga o cliente errado
- **Prova** (`ataque114b.py`): c1 "Meu cliente" com 500 `vendas`. Comecei a restaurar um "backup de todos" (com `aplicarBackup` atrasado em 1,5 s) e, no meio, escolhi em Config um backup de um cliente só. A pergunta disse "Vai para o cliente **“Cliente X”**" (o cliente intermediário da restauração). Quando respondi, a restauração já tinha voltado para c1. Cliquei em **Substituir**: **as 500 `vendas` de "Meu cliente" sumiram** e c1 ficou só com `ZU#1`, enquanto o "Cliente X" citado na pergunta não mudou. Com "Somar" (`ataque114.py`, B), o `U1` foi para c1 mesmo com a pergunta citando "Cliente X". Se a resposta vier antes de a restauração voltar, o backup cai no cliente intermediário, e o usuário não escolheu esse cliente.
- **Causa:** o caminho do backup de um cliente em `#bkArq.onchange` não confere `lendo`/`restaurando` e não confere se `CLI` mudou entre a pergunta e o `aplicarBackup`. A trava da F-114 cobre o `carregar`, a troca, "Apagar todos os dados", "Apagar tudo do aparelho" e o próprio `restaurarTodos`, mas deixa de fora esse caminho. Na leitura do código, o mesmo padrão (pergunta citando `CLI.nome` e ação no `CLI` da hora da resposta) aparece em "Apagar o que aprendeu" (`zeraMemoria`). Durante a restauração, o campo Cliente da Config (`#cfgCliente`) também renomeia o cliente intermediário.
- **Correção proposta:** (1) `#bkArq.onchange` recusa logo no começo se `lendo || restaurando` (antes de abrir o arquivo), e o mesmo vale para `#apagarAprendeu`. (2) Guardar `const alvo = CLI` antes de cada pergunta e, depois da resposta, recusar com "Nada foi alterado" se `CLI !== alvo` ou se `restaurando`/`lendo` estiverem ligados. Uma saída mais simples é travar a Config inteira enquanto `restaurando`. Teste de regressão: o roteiro acima com "Substituir", esperando c1 com 500 e a restauração de um cliente recusada.

### B-32 (Baixo): erro no meio da restauração deixa o app, sem aviso, no cliente intermediário
- **Prova** (`ataque114.py`, C): `aplicarBackup` lançou erro no 1º cliente. A trava soltou, mas não apareceu aviso (só um `pageerror` "Uncaught (in promise)"), o cliente ativo ficou sendo "Cliente X" (`CLIS.ativo` gravado) e a próxima leitura (`chamados.csv`) entrou nele. A tela mostra o cliente certo, por isso é Baixo. Um caso real que leva a isso é falta de espaço no `IDB.put` com backup grande.
- **Correção proposta:** pôr o `aplicarBackup` num `try/catch` dentro do laço (erro = `parou`, com o mesmo aviso "O que veio antes já foi gravado; o resto não") e o `cliTrocar(volta, true, true)` no `finally`, conferindo o retorno.

### B-33 (Baixo): aviso errado quando já há restauração em andamento
- `restaurarTodos` recusado por `restaurando` diz "Espere terminar a **leitura** para restaurar", mas ninguém está lendo. Isso confunde o usuário, sem risco para os dados. Correção: usar o mesmo texto condicional do `carregar` ("a restauração" / "a leitura").

## Checklist 6.3
Não há segredo no diff nem no HTML/JS. Não há servidor, rota, sessão, bucket nem porta: o app é estático, e o servidor do teste rodou só em 127.0.0.1. Não há log com conteúdo nem senha. Não há dublê nem IA paga. Os dados de teste são fictícios (`tests/dados`).

## Correções (F-115)
| Item | Correção | Teste de regressão (`tests/test_f115.py`, falhavam antes) |
|---|---|---|
| M-12 | `#bkArq` recusa logo no começo se `lendo`/`restaurando` (nem abre o arquivo) e confere de novo depois da pergunta, com `CLI === alvo`; o mesmo em "Apagar o que aprendeu". O campo Cliente da Config não renomeia durante leitura/restauração. Aviso: "Espere terminar a restauração/leitura. Nada foi alterado." ou "O cliente aberto mudou durante a pergunta. Nada foi alterado." | `test_M12_backup_de_um_cliente_durante_a_restauracao_de_todos_e_recusado` (roteiro do `ataque114b.py`: c1 continua com todas as `vendas`, nenhum `ZU`), `..._se_a_leitura_comecou_depois_da_pergunta`, `..._se_o_cliente_mudou_depois_da_pergunta`, `test_M12_apagar_o_que_aprendeu_recusado_durante_restauracao_e_depois_da_pergunta` |
| B-32 | `aplicarBackup` em `try/catch` dentro do laço (erro = para, com "A restauração parou: deu erro ao gravar o cliente … O que veio antes já foi gravado; o resto não."); `cliTrocar(volta)` no `finally`, antes de soltar a trava, com o retorno conferido (se não voltar, o aviso diz) | `test_B32_erro_no_meio_da_restauracao_volta_ao_cliente_original_com_aviso` |
| B-33 | O aviso de recusa do `restaurarTodos` diz "a restauração" ou "a leitura", conforme o caso | `test_B33_restaurar_todos_durante_outra_restauracao_fala_da_restauracao` |

