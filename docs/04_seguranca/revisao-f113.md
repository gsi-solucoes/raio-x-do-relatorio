# Revisão de segurança: F-113 (Raio X do Relatório)

- Data: 01/12/2026. Revisor de segurança (Método GSI, seção 6).
- Base: worktree `f113`, branch `pub-f113`, `git diff 6c95114..HEAD` (commits 4dd105b, 421ad6e, 8d5f6e9, 911b5c1). Corrige o M-10 e os B-24 a B-30 de `docs/04_seguranca/revisao-f99.md` (D-158 a D-162 no POP).
- Como: cópia por `git archive` em `scratchpad/rev113/app`, servida só em 127.0.0.1:8861; ataques em Playwright em `scratchpad/rev113/scripts/ataque113.py`, `ataque113b.py` e `ataque113c.py` (refazem os de `rev99/scripts/` e acrescentam novos). A suíte não foi rodada. Nenhum código foi alterado.

## Veredito

**Pode ser liberada**: nada Crítico nem Alto. O M-10 está fechado para o caminho que foi atacado, mas a trava abriu um caminho vizinho com o mesmo efeito: **M-11** (restaurar o "backup de todos" durante uma leitura joga os dados de todos os clientes do backup no cliente aberto). Há também 1 Baixo novo (B-31). A fábrica corrige sozinha; o M-11 deve sair antes da homologação, pelo mesmo motivo que o M-10.

| Gravidade | Quantidade |
|---|---|
| Crítica | 0 |
| Alta | 0 |
| Média | 1 (M-11) |
| Baixa | 1 (B-31) |

## Conferência das correções

| Item | Resultado | Prova |
|---|---|---|
| M-10 | **Fechado** para o ataque original | Com A (500 `vendas`) e B vazio, atraso de 2 s em `lerArquivo`, escolhi `chamados.csv` em A: aba de B e `#cliSel` ficam `disabled` (o clique não acontece), e `cliTrocar('c2')` chamado pelo código é recusado com "Espere terminar a leitura…". Resultado: A com 800, B com 0, nada `@c2` no localStorage, nenhuma memória `\u0001c2`. Segunda barreira: forçando `CLI = B` durante `lerArquivo`, aparece o aviso de descarte e B continua com 0. |
| B-24 | Fechado | Com cliente local "Cliente 2", um backup de todos com nome `"\u0007"` criou "Cliente 3" (novo), e o `Z1` foi para ele, não para o "Cliente 2" daqui. O campo `cli` forjado no registro não aparece. |
| B-25 | Fechado (leitura) | `cliCarregar` limpa `#status`. |
| B-26 | Fechado | Memória `sobra-nome` gravada; apagar o cliente "Dois" pelo menu (nome digitado) deixou `memKeys` vazio. |
| B-27 | Fechado (leitura) | `Object.assign({}, x, { cli: c.id })`: o cliente manda. |
| B-28 | Fechado | Ver "Apagar tudo do aparelho" abaixo. |
| B-29 | Fechado | Com `c2` tendo registro e `raiox_conj@c2`, adulterei `raiox_clientes` (duas `mem` iguais): a lista caiu para o cliente 1, e o próximo "Novo cliente" virou **c3**; o registro e a chave de `c2` ficaram intactos. |
| B-30 | Fechado | `tests/congelado/index_v1.html` não existe mais (404). O `.gz` é servido como `application/gzip`, sem `Content-Encoding`: o navegador baixa o arquivo e não o abre como página. O GitHub Pages serve `.gz` do mesmo jeito. A v1 continua no histórico do git, mas o Pages publica só o HEAD. |

### "Apagar tudo do aparelho" (D-160)
- **Confirmação digitada:** `apagar tudo` (minúsculas) é recusado e a janela continua aberta com 802 registros. `APAGAR TUDO ` (espaço no fim) é aceito, porque a janela apara o texto; isso é aceitável. Durante uma leitura, recusa com "Espere terminar a leitura".
- **Apaga de fato:** antes havia 3 clientes, `registros` 802, `regcli` 60, `os` 1 (v1), `memoria` 3 (incluindo uma sobra) e 12 chaves no localStorage (`gos_cfg`, `raiox_sin`, `@c2`…). Depois, **todas as 4 lojas do IDB ficam com 0** e o localStorage fica só com `raiox_clientes` (recriado como "Meu cliente") e `raiox_ver` (hash da versão). Depois de recarregar, o resultado é o mesmo e não sobra texto de A na tela. Os dados de clientes órfãos (`@cN` fora da lista, B-29) também saem: a regex pega qualquer `@c\d+`, e `regcli`/`memoria` são limpas inteiras.
- Ficam de propósito, sem conteúdo do cliente: `raiox_layaviso` e `raiox_migrado` (preferência e contador) e o cache do service worker (só arquivos do app).

### Nada novo
- **XSS:** o código novo só põe na tela textos fixos e `CLIS.lista.length`; o nome hostil `<img src=x onerror=…>` em aba e restauração não gerou `img` e não disparou `alert`.
- **CSP:** a `<meta>` é idêntica; mudou só o `sha256`. Refiz o build na cópia, e o `index.html` sai byte a byte igual ao do commit (versão `77e8ccc685`).
- **Rede:** nenhum pedido fora da origem em todos os roteiros, e o diff não tem `fetch`, `innerHTML` nem `eval`.

## Achados

### M-11 (Médio): restaurar o "backup de todos" durante uma leitura soma todos os clientes do backup no cliente aberto
- **Prova:** A aberto, leitura lenta de `chamados.csv` (3 s). Durante a leitura, em Config, Restaurar backup com um "backup de todos" de 2 clientes ("Cliente X" com `ZX/X1` e o nome de B com `ZB/B1`), depois Restaurar. Resultado: o aviso diz "Backup de todos restaurado.", mas **`X1` e `B1` (conjuntos `ZX` e `ZB`) foram gravados em A** (c1 ficou com `['ZB','ZX','chamados','vendas']`). "Cliente X" foi criado vazio e B não recebeu nada. Isso aparece no relatório e no backup de A.
- **Causa:** `restaurarTodos` faz `await cliTrocar(c.id)` e depois `aplicarBackup(...)` no `CLI` da hora. Com a trava nova `lendo`, o `cliTrocar` só mostra um aviso e retorna sem trocar, e o `restaurarTodos` não percebe. A F-99 propunha travar "`carregar` (e a restauração)", mas só o `carregar` ganhou a trava. O caso inverso também existe na leitura do código: escolher um arquivo enquanto o `restaurarTodos` está no meio faz a leitura travar no cliente intermediário e as próximas trocas falharem.
- **Correção proposta:** (1) `restaurarTodos` recusa se `lendo` e liga a mesma trava enquanto roda; o `carregar`, o `#arquivo`, o `cliApagarAparelho` e o "Apagar todos os dados" recusam enquanto ela estiver ligada. (2) `cliTrocar` devolve se trocou, e o `restaurarTodos` confere `CLI === c` antes de cada `aplicarBackup`, parando com aviso se não for. Teste de regressão: o roteiro acima, esperando `X1` só em "Cliente X", `B1` só em B e A sem mudança.

### B-31 (Baixo): a segunda barreira do M-10 chega tarde e o aviso de descarte pode mentir
- **Prova:** as conferências `mudou()` ficam **depois** de `processarVarios` e `lerImagens`, mas quem grava é o `importar`, que roda dentro deles (`concluir → importar → IDB.put(c = CLI)`, `store.set` de `fmts`, memória). Forçando `CLI = B` dentro de `concluir`, B recebeu 60 registros, `raiox_conj@c2` e a memória `\u0001c2`, e mesmo assim a tela disse "…O arquivo foi descartado e nada foi gravado." Hoje só dá para chegar aqui burlando a trava (o único caminho real era o M-11), por isso é Baixo.
- **Correção proposta:** conferir `mudou()` também no começo do `importar` (ou passar `alvo` até `IDB.put`/`store.set`, que já aceitam o cliente), recusando antes de gravar. Teste de regressão com a troca forçada dentro de `concluir`.

## Observação (fora do escopo, não conta)
- `docs/pesquisa/descoberta-de-padroes/prototipo/*.html` (3 páginas com `<script>` inline e sem CSP) e `src/app.html` (modelo sem core) também são publicados na mesma origem. Nenhuma delas lê localStorage ou IndexedDB nem faz pedidos de rede, e o `app.html` fica inerte (hash e `vendor/` não batem). Isso já existia antes da F-113. Quando o B-30 for revisto de novo, vale publicar só o que o app usa, como a própria F-99 sugeria.

## Checklist 6.3 (o que se aplica a um app estático)
Não há segredo no diff nem no HTML/JS. Não há servidor, rota, sessão, bucket nem porta. Não há log com conteúdo. Não há senha. Não há dublê nem IA paga. Os dados de teste são fictícios (`tests/dados`).

## Correções (F-114)

Todas com teste que falhava antes (`tests/test_f114.py`, 5 testes; 4 falhavam, o quinto é o caminho feliz da restauração).
- **M-11:** `restaurarTodos` recusa durante a leitura (antes e depois da pergunta) e liga a trava `restaurando`; `carregar`, trocar de cliente, "Apagar todos os dados" e "Apagar tudo do aparelho" recusam enquanto ela está ligada. `cliTrocar` devolve se trocou; a restauração só chama `aplicarBackup` se trocou e `CLI` é o cliente certo, senão para com aviso (D-170, D-171).
- **B-31:** `importar` confere o cliente da leitura (`alvoLeitura`) antes de gravar e devolve `null` se mudou; o aviso de descarte vem das conferências de `carregarLer` (D-172).
