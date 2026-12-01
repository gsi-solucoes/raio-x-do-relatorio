# Revisão de segurança F-112, Raio X do Relatório (01/12/2026)

Branch `f112` (f6d3b5a) contra `origin/main`. Medições numa cópia (`git archive` em `scratchpad/rev112/app`; base em `rev112/base`), Chrome do sistema via Playwright, servidor em 127.0.0.1:8851. Dados fictícios gerados no scratchpad. A suíte não foi rodada.

| Nível | Qtde |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 0 |
| Baixo | 1 (B-23) |

Liberação: **não bloqueia**.

## Conferência dos itens

| Item | Medido | Situação |
|---|---|---|
| B-20: zip conta o que vira | 5 zips de 0,7 MB, cada um com um CSV de 45 MB: o 3º sai pelo teto de 600 mil linhas, o 5º sai com "ficou de fora: ... 200 MB somados (o zip conta o que tem dentro)". Na base os 5 passavam no teto de bytes (3,5 MB de `f.size`) | Fechado |
| B-21: arquivo sozinho entra | `medio.csv` (700 mil linhas) sozinho: a tela de colunas abre sem aviso; Confirmar leva 42,8 s, "700000 lidos". Na base: "ficou de fora". `medio`+`pequeno`: o pequeno fica de fora; `pequeno`+`medio`: o médio fica de fora (depende da ordem, e o aviso "envie separado" agora está correto) | Fechado (resíduo em B-23) |
| B-21 × teto ficha | `TETO_LINHAS_FICHA` (150 mil) continua em `concluir` (app.js:989) e em `processarVarios` (app.js:1015). Nenhum dos dois depende de `n0`. O jeito ficha segue limitado | OK |
| B-22: `mapaIds` pela amostra | Lido: o laço de escolha vai até `min(Q.M.total, AMOSTRA)`. O índice completo é montado só para a coluna escolhida. O teste do Construtor conta de 7,99 para 6,49 milhões de `Core.t` | Fechado |
| I-1 | `rev111/bench/p2.js` em Node: base `TypeError ... info[k].ck` (core.js:1049); F-112: `registros 50`, grupos `Alfa, Beta`, sem erro. `Object.prototype` intacto. O Python usa `max(0, k - recuo)` (o índice negativo dava a volta) | Fechado |
| I-2 | Registrado como limite (D-150). A tela usa a amostra | Aceito |
| `TETO_ENVIO_BYTES` como `let` | Fica como ligação léxica global do script clássico, que só código da própria página alcança. A CSP só permite `'self'` e o hash do único script embutido, então não há como injetar código que a mude. Quem abre o DevTools já controla a própria aba. Nada novo | OK |
| CSP/hash | sha256 do único `<script>` embutido = `r4QGvvZF...DT0=`, igual ao da CSP. Os outros 3 scripts são `vendor/` (`'self'`). Continua sem `unsafe-inline` em script | OK |
| XSS / `__proto__` | O diff não tem `innerHTML`, `eval` nem `Function`. Os avisos novos (nome da entrada do zip `x.p`) passam por `toast`, que usa `textContent`. O `p2.js`, com `<img onerror>` em célula, não poluiu o protótipo | OK |
| Checklist 6.3 | App estático: sem servidor, sessão, bucket, porta ou segredo. O diff não tem segredo, URL nem rede. Os testes usam dados fictícios. Sem dublê e sem IA paga | OK |

## Achados

### B-23 (Baixo) Arquivo sozinho com milhões de linhas (jeito coluna) entra, e o Confirmar fica minutos sem terminar
- **Prova:** CSV fictício de 50 MB (`LIM.csv`) com 3.774.860 linhas curtas, enviado sozinho. A tela de colunas abre em 3,3 s com 725 MB de heap. Depois do Confirmar, **705 s sem concluir** (o status não preencheu) e 1,2 GB de heap. Com 700 mil linhas o Confirmar leva 42,8 s, portanto o custo cresce com as linhas. Na base, o mesmo arquivo era recusado em 1,6 s pelo teto de 600 mil. É o comportamento de antes da F-110 (o jeito coluna não tinha teto por arquivo), devolvido pela correção do B-21. Não há perda de dado: `importar` grava num único `IDB.put` no fim, então nada fica pela metade. É só a disponibilidade da própria aba, num envio do próprio usuário.
- **Correção proposta:** um teto próprio para o arquivo sozinho (por exemplo 1 milhão de linhas, ou o que der cerca de 60 s no Confirmar), com aviso específico: "arquivo com N linhas; o limite para um arquivo é ...". Ou importar em lotes, com progresso e cedendo a thread. Teste de regressão: CSV sozinho acima do teto novo recebe aviso, e o de 700 mil continua entrando.

## Notas
1. A quem o teto de linhas recusa depende da ordem dos arquivos (o grande primeiro entra sozinho; depois dele, o pequeno sai). É coerente com a regra "a soma de vários", mas vale uma linha no POP (D-149).
2. `lerZip` descomprime o zip inteiro (até `ZIP.total` = 200 MB) antes de o laço recusar entradas. O pico com um zip é de 200 MB de buffers, liberados depois. Já existia antes e é limitado.

## Correções (F-112, coordenador)
- **B-23:** arquivo sozinho com teto próprio de 1 milhão de linhas (`TETO_ARQUIVO_LINHAS`), com aviso específico; teste `test_B23_arquivo_sozinho_acima_do_teto_proprio_fica_de_fora_com_aviso` (falhava antes). A ordem dos arquivos no teto da soma ficou registrada na D-149.
