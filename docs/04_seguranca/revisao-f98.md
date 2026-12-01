# Revisão de segurança da F-98 (Raio X do Relatório, V2 E4: registro inteiro, vários arquivos, cruzamento, "Não pertence?", Editar)

- Data: 01/12/2026. Revisor de segurança (Método GSI, seção 6). Só leitura: o worktree da suíte (`scratchpad/f98`, branch `f98`, c62a428) não foi tocado.
- Escopo: `git diff bdd8765..HEAD -- src build.py tests/gerar_dados_v2.py docs/pesquisa` (`src/app.js`: `telaColunas` reescrita, `colunasDaEdicao`, miniatura/lupa, `mapaIds`/`cruzar`, `valoresDe`/`separa`/`naoPertence`, `prepararTabela`/`concluir`/`processarVarios`, `importar(…, ext)`, `editarFormato`; `src/core.js`: R5c, R8c, R14c, `linhas_do_registro`; CSS em `src/app.html`), POP D-137 a D-142.
- Como: cópia por `git archive` em `scratchpad/rev98/` (e `bdd8765` em `scratchpad/rev98antes/` para comparar), scripts em `scratchpad/rev98scripts/`, dados sintéticos em `scratchpad/rev98dados/`, `rev98semdata/`, `rev98xss/`. Custos medidos em Node (core da cópia) e no Chrome por Playwright, com servidor só em 127.0.0.1:8837.

## Resumo

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 1 (M-9) |
| Baixo | 1 (B-19) |

Nada bloqueia a liberação.

## Checklist 6.3 (app estático e offline)

| Item | Resultado |
|---|---|
| Segredos no repositório, no histórico e no HTML/JS | O diff não tem chave, token, senha nem URL de serviço. Os dados novos do gerador (`cruzar_a/b.csv`) são fictícios ("Cliente 00", capitais). |
| Rede | Nenhuma chamada nova (`fetch`, XHR, WebSocket, `sendBeacon`, `import()`). No Chrome, com dois arquivos e a tela aberta, nenhum pedido saiu de 127.0.0.1:8837. CSP sem mudança (`connect-src 'self'`). |
| CSP e hash | `build.py` na cópia gera `index.html` idêntico ao do commit (`cmp`). Um só script inline; o sha256 dele confere com o da CSP. Nenhum handler `on…=` no HTML. |
| Sessão, RLS, bucket, porta, senha na URL | Não se aplica: sem servidor e sem conta. |
| Logs | Nenhum `console.*` novo. |
| Dublês (5.5) | Não se aplica (sem serviço externo, sem IA paga). |

## XSS na miniatura, lupa e textos novos: sem achado

Tudo passa por `el()` (`textContent`, nó de texto, `setAttribute`) ou por `td.textContent`: valor de célula (`td`, `mark`), título da coluna na miniatura (atributo `data-rot`, mostrado pelo CSS `content: attr(data-rot)`, que não interpreta HTML), nome de arquivo (`miniArq`, "Este registro não aparece em …", rótulos com sufixo do arquivo), nome do registro, título de trecho (vira parte do nome do grupo e entra só como texto), valores da lista "Não pertence?" (filho texto do `label`), textos de consistência e de cruzamento. `style` só recebe números (`transform`, `height`). O `querySelector('[data-f="…"]')` só vê `nome<k>_<i>` gerado pelo app.
Prova no Chrome (`rev98scripts/pwx.py`): arquivo chamado `a<img src=x onerror=…>.csv`, títulos e valores com `<img onerror>` e `</td><script>`, "Corrigir" e "Não pertence?" abertos em todas as colunas: 0 `img`/`script` no diálogo, o gatilho não rodou, o texto aparece literal, `Object.prototype` intacto.

## Memória e formato lembrado (D-141)

- "Não pertence?": os valores marcados (`c.np.marcados`, `ext.vals`) ficam só na tela e em `importar` desta importação. O formato gravado em `raiox_fmt` é montado só com `{conjunto, cols:{n,t[,g]}, hi|modo}`; `ext` não entra. Em `conjs` entra só o nome da coluna nova ("Separado de <coluna>"), nome e não valor.
- A coluna nova nasce com `mapa: null`, e `respostasDaTela` pula quem não tem mapa: nada dela vai para a memória.
- O cruzamento e "Usar o mesmo" mudam só tipo/nome; `respostasDaTela` continua mandando `{parte, grupo, conceito, origem, antes}`, sem valor.
- Exceção: o título de trecho interno pode ser um valor e acabar no nome da coluna. Ver B-19 (na memória não entra; foi testado).

## Backup: sem achado

O formato lembrado não mudou de forma. `linhas_do_registro` e `ext` não são gravados. `validarBackup` não mudou. Em `colunasDaEdicao`, `TIPO_DE[x.t]` só recebe `t` já validado por `TIPOS_OK`. `r.v` vem de `nulo()`, então `r.v['__proto__']` não herda.

## Protótipo e `__proto__`: sem achado

Estruturas novas indexadas por texto do arquivo: `Map`/`Set` (`cacheIds`, `idx`, `cont`, `mas`, `_porReg`, `d.trecho`, `porCk`). `abertas` e `c['m_'+rot]` usam só rótulos fixos do app. Teste em Node (`rev98scripts/ficha.js`): ficha com rótulos `__proto__:`/`constructor:` e título de trecho `__proto__`. Saíram os grupos `__proto__` e `Tipo (__proto__)`, `tabela[0]` sem protótipo e `Object.prototype` limpo. O `usados = {}` do Confirmar (que renomeia uma coluna `__proto__`/`constructor` para "… 2") já existia antes.

## Custo (DoS)

| Medida | Resultado |
|---|---|
| Core.formula, ficha com 20 mil registros (140 mil linhas), antes × depois (R5c, R8c, R14c) | 935 ms × 956 ms, heap 257 × 276 MB: sem regressão |
| Chrome, 1 arquivo 100 col × 3 mil linhas, antes × depois | tela em 2,0 × 2,1 s; redesenho 0,02 × 0,20 s |
| Chrome, 1 arquivo 30 col × 150 mil linhas (37 MB), antes × depois | tela em 2,0 × 2,9 s; redesenho 0,01 × 0,05 s |
| Chrome, **2 arquivos** 100 col × 3 mil linhas (2,5 MB cada, 25 colunas de data) | tela em **11,1 s**; **6,9 s a cada clique**; 30 mil `td` e 144 miniaturas |
| Chrome, 2 arquivos 100 col × 3 mil linhas, sem datas | tela em 3,7 s; redesenho 0,09 s |
| Chrome, **2 arquivos** 30 col × 150 mil linhas | tela em **9,9 s**; redesenho 0,71 s |
| Node, `cruzar` (2 arquivos): 30 col × 150 mil / 200 col × 5 mil / 200 col × 25 mil | 8,6 s / 2,3 s / 21 s (`mapaIds` + comparação) |
| Node, `exemplosDe`, 1 coluna de data sem "bate", outro arquivo com 30 / 200 colunas | 97 / 557 ms **por redesenho, por coluna de data** |
| Node, `valoresDe` com 150 mil valores distintos | 242 ms (aceitável) |
| Node, CSV analisado retido em memória | 37,6 MB de CSV = 214 MB de heap; 2 arquivos = 391 MB |
| Editar com 500 registros | Custo O(500 × colunas). Sem cruzamento e sem "Não pertence?"; as colunas nascem resolvidas, e só "Corrigir" abre miniaturas (3 linhas). Desprezível. |

### M-9 (Médio) Tela com vários arquivos: cruzamento sem teto, exemplos de data refeitos a cada clique e todos os arquivos na memória ao mesmo tempo

- **Prova:**
  1. `cruzar()` roda antes de a tela abrir, na thread principal, para cada par de arquivos de formato novo. O custo é Ca × Cb × M, com M = todos os registros em comum, sem o teto `AMOSTRA`. Medido: 2 arquivos de 30 colunas e 150 mil linhas levam 8,6 s em Node e 9,9 s no Chrome; 200 × 200 colunas com 25 mil linhas levam 21 s. O número de pares cresce com o quadrado do número de arquivos: com 5 formatos diferentes no mesmo envio são 10 pares, perto de 1 min 30 s de aba congelada. `cruzar()` roda de novo inteiro a cada "O cabeçalho está em outra linha" e "O arquivo não tem cabeçalho".
  2. `exemplosDe` (coluna de data, com outro arquivo no envio) só para quando acha 2 "que desempatam". Quando nenhum desempata (data ausente, repetida no outro arquivo ou num formato diferente), varre 3 000 registros e, em cada um, chama `trechoDe` + `isoDe` em todas as células do registro do outro arquivo. Isso é refeito a cada `monta()`, ou seja, a cada clique na tela. Medido: dois CSV de 2,5 MB (100 colunas, 25 de data) levam 6,9 s por clique, o que deixa a tela praticamente inutilizável. Com um arquivo só, o redesenho é de 0,20 s.
  3. Antes da F-98, cada tabela era analisada e importada em sequência. Agora `carregar` analisa **todos** os arquivos (e todas as entradas do zip) em `tabs` antes de processar, e `telaColunas` segura `rows`/`corpo` de todos. Medido: cerca de 5,7 MB de heap por MB de CSV. Um envio de 4 a 5 CSVs de 50 MB (ou um zip de 200 MB) passa de 1 a 1,5 GB só de linhas; no celular, a aba cai. O seletor `#arquivo` é `multiple`, sem limite de arquivos.
  4. A miniatura de tabela desenha a linha inteira (todas as colunas) 3 vezes por pergunta e por arquivo. Isso dá O(colunas² × arquivos) células por redesenho (30 mil `td` no caso de 100 colunas). O CSV não tem `MAXCOL`.
  Não há perda de dado nem laço: nada é gravado antes do Confirmar e o formato só é lembrado depois. O efeito é aba congelada ou derrubada por um envio legítimo, porque juntar relatórios de sistemas diferentes é justamente o uso previsto.
- **Correção proposta:**
  - Em `mapaIds`/`cruzar`, usar no máximo `AMOSTRA` pares, em amostra fixa (primeiros N ou passo regular). Guardar `Core.norm` por coluna uma vez só, em vez de refazer por par.
  - Em `exemplosDe`, guardar o resultado por coluna e só recalcular quando mudar o identificador, o cabeçalho ou "Não pertence?". Baixar o teto de 3 000 para cerca de 200 registros examinados, ou parar ao ter os 3.
  - Limitar a soma de linhas (ou de MB) de um envio na tela única, por exemplo igual ao teto do zip (200 MB), com aviso. Ou, acima de um limite, voltar ao processamento um a um.
  - Na miniatura de tabela, mostrar só uma janela de colunas em volta da célula perguntada (por exemplo ±10), com a lupa para o resto.
  - Teste de regressão: 2 CSVs sintéticos (100 colunas, 25 de data, 3 mil linhas) com tempo máximo para abrir a tela e para um redesenho. Mais um teste com 5 formatos diferentes de 30 mil linhas.

### B-19 (Baixo) O "trecho interno" (R14c) pode pôr um valor de célula no nome da coluna, e o nome vai para o formato lembrado

- **Prova:** R14c usa como título de trecho qualquer linha "só rótulo" (`soTitulo`), ou seja, uma linha sozinha que se repete pelo menos 2 vezes no arquivo, vinda depois de rótulos com valor no mesmo registro. Teste em Node (`rev98scripts/trecho.js`): numa ficha em que uma linha solta traz o nome do responsável (`Raimunda Albuquerque` / `Josefa Bezerra`, cada um em 6 registros) antes de um 2º `Tipo:`, os grupos saem como `Tipo (Raimunda Albuquerque)` e `Tipo (Josefa Bezerra)`. Esses nomes vão para `g`/`n` do formato em `raiox_fmt`, para a assinatura `sigF`, para os campos em `raiox_conj` e para o backup. Isso contraria a intenção da D-141 ("sem valor de célula no formato"). A memória **não** guarda a palavra: testei `aprender` com `valoresDosRegistros` e não houve vazamento. O alcance é pequeno: tudo fica no próprio aparelho, que já guarda os registros, e o caso é da mesma família da D-122 (rótulo que é nome). Efeito de integridade junto: o mesmo campo se divide numa coluna por pessoa, e a assinatura muda a cada arquivo com outras pessoas, o que faz a tela ser perguntada de novo.
- **Correção proposta:** só aceitar como título de trecho uma linha que apareça em **todos** os registros (ou em quase todos, por exemplo ≥ 80%) com o mesmo texto e na mesma posição relativa. Um valor que varia entre registros não pode ser título. Caso contrário, manter "Tipo (2)". Teste de regressão: o caso acima tem que dar "Tipo" e "Tipo (2)" e nenhum nome de pessoa nos grupos. Outra saída é registrar o caso na D-122 como risco aceito.

## Notas (sem nível)

- **Memória com vários arquivos.** O filtro de "palavra que aparece em célula" (D-116/B-15) usa só as linhas do próprio arquivo (`aprenderDaTela(Cp, P.arquivo, P.rows…)`). Um rótulo do arquivo B que é valor de célula no arquivo A do mesmo envio pode ir para a memória. Pelo texto da D-116 ("arquivo do momento") está dentro da regra, mas na tela única o "momento" são todos os arquivos. Sugestão barata: passar ao filtro as linhas de todas as partes do envio.
- **Falha em uma tabela derruba as outras.** Em `carregar`, um `try` único em volta de `processarVarios`: se uma tabela lança erro no meio, as seguintes não são importadas e o resumo das anteriores some, embora estas já estejam no IndexedDB. É integridade, não segurança. Melhor um `try` por tabela.
- **Arquivo que segue usa o cabeçalho do líder.** O arquivo que "segue" (mesma assinatura) recebe o `hi` do líder (`fm.hi`). Se o cabeçalho dele estiver em outra linha, as primeiras linhas de dados saem ou entram erradas. O mesmo já acontecia com o formato lembrado; vale um aviso.
- **Olhos, D-142 (integridade).** Na ficha sintética de `ficha2.js` (`Situação: | ABERTO | Setor: | Elétrica` sem identificador por linha), o 2º par ("Setor") não virou coluna. Conferir com a prova da F-93 se é o esperado.

## Correções (F-110)

Branch `f110`, a partir da F-98 (c62a428). Testes novos em `tests/test_f110.py` (9 de M-9/B-19/ficha + 2 da nota da memória); antes das correções 8 falhavam (o 9º é guarda de que o título válido continua valendo). Decisões ⚖️ D-143 a D-146 no POP.

- **M-9 (corrigido, D-143).** Cruzamento limitado a 5.001 pares; exemplos por coluna guardados (chave: identificador, cabeçalho, tipo, "Não pertence?") e com teto de 400 registros; datas do registro do outro arquivo lidas uma vez só (de 470 mil conversões ao abrir a tela de 30 colunas para cerca de 48 mil); miniatura de tabela só com ±10 colunas em volta da célula; teto do envio de 600 mil linhas e 200 MB somados, com aviso "ficou de fora". Testes contam chamadas de `Core.norm` e `Core.dataISO` e células desenhadas, sem relógio.
- **B-19 (corrigido, D-144).** Título de trecho só se aparece igual em 80% dos registros; senão o 2º rótulo vira "Tipo (2)". Mesma regra no protótipo Python.
- **Nota "2º par rótulo/valor" (corrigida, D-145).** Causa: valor repetido ("Elétrica") era tomado por rótulo e a linha ficava sem valor. Agora vale o que vem depois de um rótulo com ":". Teste com a ficha de O.S. (24 registros, 6 campos). Resíduo: ficha sem ":" com valores repetidos ainda falha (risco registrado).
- **Nota da memória com vários arquivos (corrigida, D-146).** O filtro olha as células de valor de todos os arquivos do envio.
- **Nota "falha em uma tabela derruba as outras" (corrigida, D-146).** `try` por tabela em `processarVarios`.
- **Nota do cabeçalho do líder:** não feita (só aviso), registrada na D-146.
