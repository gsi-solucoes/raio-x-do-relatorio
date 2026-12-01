# Revisão de segurança da F-110 (Raio X do Relatório), 01/12/2026

Escopo: `git diff 72f897f..HEAD` do branch `pub-f110` (commits 8fcfa44 e 4fdb239), que fecha M-9, B-19 e as notas de `docs/04_seguranca/revisao-f98.md`.
Método: cópia por `git archive` em `scratchpad/rev110` (servidor dos testes trocado para a porta 8843 só na cópia), scripts da revisão anterior rodados contra o `core.js` novo (`scratchpad/rev110scripts`), `build.py` refeito numa 2ª cópia (`rev110b`). Nenhum código do worktree foi alterado.

## Resumo

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 0 |
| Baixo | 3 (B-20, B-21, B-22) |

Liberação: **não bloqueia**. M-9 e B-19 estão fechados (ver tabela). As notas da F-98 foram tratadas, com 2 resíduos registrados abaixo.

## Conferência de M-9 e B-19

| Item | Medido nesta revisão | Antes (F-98) | Situação |
|---|---|---|---|
| Cruzamento com teto de 5.001 pares, 30 col. × 150 mil linhas (Node, mesmo laço do app) | cruzar 161 ms + mapaIds 1.131 ms | 8,6 s | Fechado (resíduo em B-22) |
| Cruzamento, 200 × 200 col. × 25 mil linhas | cruzar 1.908 ms + mapaIds 1.029 ms | 21 s | Fechado (resíduo em B-22) |
| Exemplos guardados e teto de 400 registros (teste do navegador, 29 colunas de data sem "bate") | 47.936 conversões de data ao abrir e cerca de 9 mil por clique | 470 mil ao abrir, refeitos a cada clique | Fechado |
| Miniatura com 21 colunas (arquivo de 100 colunas) | no máximo 2 × 21 + 2 `td` por miniatura (teste verde) | 100 colunas × 3 linhas por arquivo | Fechado |
| Teto de 600 mil linhas no envio | 2 × 350 mil: o 2º arquivo fica de fora, com aviso | sem teto | Fechado (ver B-20 e B-21) |
| Teto de 200 MB no envio | conta `f.size` antes de ler | sem teto | Fechado para CSV/XLSX; o zip passa (B-20) |
| B-19, caso `rev98scripts/trecho.js` | grupos `Pedido, Tipo, Cidade, Tipo (2), Data`; memória sem os nomes | `Tipo (Raimunda Albuquerque)` / `Tipo (Josefa Bezerra)` | Fechado |
| B-19, mesmo nome em 50%, 75%, 85% e 100% dos registros | 50% e 75%: `Tipo (2)`; 85% e 100%: `Tipo (Raimunda Albuquerque)` | | Regra de 80% funcionando; resíduo aceito pela proposta (nota 2) |
| Testes `tests/test_f110.py` (11) na cópia | 11 verdes | | OK |

Outros pontos conferidos, sem achado:
- **2º par rótulo/valor:** `ficha2.js` agora dá a coluna `Setor`; `ficha.js` com `__proto__:` e `constructor:` como rótulos continua sem poluir protótipo (`Object.getPrototypeOf(m.tabela[0]) === null`). A regra só muda o que é rótulo e o que é valor (menos rótulos, não mais), então não põe valor de célula em nome de coluna.
- **Filtro da memória com todos os arquivos:** `celulasDosOutros` junta as células de valor dos outros arquivos do envio (sem as linhas de cabeçalho) ao filtro de `aprenderDaTela`. O teste com "Raimunda" como célula no arquivo A e como cabeçalho no B passa, e a pré-condição (B sozinho ensina) também. Resíduo na nota 1.
- **XSS:** nenhum `innerHTML`, `insertAdjacentHTML`, `eval` ou `Function` novo. Os nomes de arquivo nos avisos novos passam por `toast`, que usa `textContent`.
- **CSP/hash:** o `index.html` é idêntico ao que sai de `build.py`. Há um único script inline e o hash dele bate com o `sha256-xmDEF…` da CSP.
- **`__proto__`:** os caches novos (`cacheEx`, `cacheIso`, `emBlocos`) são `Map`; nenhum objeto comum com chave vinda de célula.
- **Rede:** nada novo (zero `fetch`, XHR, WebSocket ou `sendBeacon` no diff).
- **try por tabela:** cada tabela tem o seu; o aviso só leva o nome do arquivo.

## Achados

### B-20 (Baixo) O teto de 200 MB do envio conta o zip comprimido, não o que ele vira na memória
- **Prova:** `lerArquivo` soma `f.size` (tamanho comprimido) a `envio.bytes`. Já `lerZip` só limita cada zip a `ZIP.total` (200 MB descomprimidos). Assim, 4 zips de cerca de 40 MB cada, com 200 MB de CSV dentro de cada um, somam 160 MB, abaixo do teto, mas viram cerca de 800 MB de CSV. Com linhas largas (cerca de 1,3 KB por linha), isso fica abaixo das 600 mil linhas. A conta é de cerca de 6 MB de memória por MB de CSV (medida na F-98), ou seja, 4 GB ou mais, e a aba cai. Nada é gravado antes do Confirmar: não se perde dado, só se derruba a própria aba com um envio legítimo.
- **Correção proposta:** somar a `envio.bytes` o tamanho descomprimido de cada entrada lida do zip (`r.n` em `lerZip`, ou `x.buf.byteLength` em `lerArquivo`) e deixar de fora a entrada que estoura, com o mesmo aviso. Teste: 2 zips cujo conteúdo somado passa de 200 MB (ou um teto reduzido no teste) e o aviso "ficou de fora".

### B-21 (Baixo) Um arquivo sozinho com mais de 600 mil linhas é recusado, e o aviso manda "enviar separado"
- **Prova:** teste na cópia (`tests/test_rev110.py`) com um único CSV de 700 mil linhas (cerca de 9 MB, abaixo de `LIM.csv` de 50 MB). Aviso: "unico.csv ficou de fora: o envio passaria de 600.000 linhas somadas. Envie este arquivo separado dos outros." Ele já estava sozinho. `cabeNoEnvio` não distingue "estourou sozinho" de "estourou somado". Antes da F-110, um CSV no jeito coluna não tinha teto de linhas. É perda de função para um uso legítimo (disponibilidade), e o aviso induz o usuário a repetir a mesma coisa.
- **Correção proposta:** se o arquivo estoura sozinho (`n0 === 0` ou só ele acima do teto), aceitar e processar sem cruzamento (um a um), como a própria D-143 cita entre as opções; ou dar um aviso próprio ("arquivo com mais de 600 mil linhas; o limite é …"). Teste de regressão: CSV único de 700 mil linhas.

### B-22 (Baixo) `mapaIds` continua varrendo os arquivos inteiros, e o custo do cruzamento por par ainda passa de 1 s
- **Prova:** `mapaIds(Q, P)` percorre todas as colunas de Q × todas as linhas (`Q.M.total`), sem `AMOSTRA`. Medido em Node: 1,1 s por par com 30 col. × 150 mil linhas; 1,0 s + 1,9 s de cruzamento com 200 × 200 col. × 25 mil. Com 5 formatos diferentes (10 pares, dentro do teto de 600 mil linhas), são cerca de 10 a 30 s de aba parada ao abrir a tela e de novo a cada "O cabeçalho está em outra linha" (`reinicia` limpa `cacheIds`). Já era 10 vezes melhor que antes, por isso fica Baixo.
- **Correção proposta:** em `mapaIds`, escolher a coluna-identificador olhando só as primeiras `AMOSTRA` linhas de Q e montar `idx` só se ela for escolhida; ou limitar o número de formatos novos por envio na tela única (por exemplo 3). Teste: contar chamadas de `cru`/`Core.t` com 2 arquivos de 30 mil linhas.

## Notas (sem nível)

1. **Filtro da memória × amostra.** Para outro arquivo no jeito ficha, `celulasDosOutros` usa `valoresDosRegistros(Q.m0)`, e `m0` é a fórmula só das primeiras 5.001 linhas (`prepararTabela`). Para o próprio arquivo usa-se `mFull`. Uma palavra que só é célula depois da linha 5.001 do arquivo A pode ser aprendida como rótulo do arquivo B. Alcance pequeno (fica no aparelho). Sugestão: usar o `m` completo quando o `concluir` do outro arquivo já o tiver calculado, ou passar `Q.rows` inteiras.
2. **B-19, resíduo aceito.** Um valor que aparece igual em 80% ou mais dos registros (por exemplo, um único responsável em quase todas as fichas) ainda vira título de trecho: medido `Tipo (Raimunda Albuquerque)` com 85% e 100%. Está dentro da correção proposta (≥ 80%), e a memória não guarda o nome. Vale registrar na D-144 como risco aceito.
3. **Integridade, `isosDe`.** Chama `trechoDe(Q, j)` sem `centro`. No jeito coluna com mais de 21 colunas, olha só as colunas 0 a 20 do outro arquivo. Uma data igual depois da coluna 20 não "desempata", e uma data repetida fora da janela pode ser tomada como única. Isso muda só a escolha dos exemplos, não grava nada. Parte da queda de 470 mil para 48 mil conversões vem desse recorte. Sugestão: em `isosDe`, ler a linha inteira (`Q.M.corpo[j]`), já que ela é guardada por registro.
4. **Integridade, 2º par.** Com a regra nova, um rótulo sem ":" logo depois de um rótulo com ":" de valor vazio (célula vazia não entra em `cel`) vira valor do primeiro. Raro nas fichas reais. Fica registrado junto do resíduo da D-145.

## Correções (F-112)

- **B-20:** o teto de 200 MB soma o tamanho lido (`buf.byteLength`, e de cada entrada do zip), não o `f.size` do zip. A entrada que estoura fica de fora, com o aviso "ficou de fora ... somados". Teste: `tests/test_f112.py::test_B20_*` (teto reduzido no teste; 2 entradas de ~0,5 MB em um zip pequeno).
- **B-21:** `cabeNoEnvio` deixa passar o arquivo que está sozinho (`n0 === 0`); o teto de 600 mil linhas vale para a soma de vários. Teste: CSV único de 650 mil linhas entra, sem aviso.
- **B-22:** `mapaIds` escolhe a coluna-identificador olhando só as primeiras `AMOSTRA` linhas de Q; o índice completo é montado só para a coluna escolhida. Chamadas de `Core.t` com 2 arquivos de 30 mil linhas × 30 colunas: 7,99 milhões antes, 6,49 milhões depois (o resto é do cruzamento e da importação).
