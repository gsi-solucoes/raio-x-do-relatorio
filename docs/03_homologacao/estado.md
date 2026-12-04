# Estado da homologação — etapa 1 (shell genérico)

Atualizado em 25/11/2026 pelo Construtor. Branch `etapa-1`. Nada publicado, nada no `main`.

## Pronto
- Junção (CA-81): arquivo com campo código de mesmo nome e códigos já existentes num conjunto entra nele campo a campo (só campos não vazios); sem códigos em comum, conjunto próprio.
- `src/core.js` novo e genérico: leitor CSV (`;` `,` tab, UTF-8/Windows-1252, cabeçalho automático), tipos por palpite, junção campo a campo, tempo entre datas em faixas e "h min", meta (padrão 90%), semelhança de texto (>= 80%), possíveis repetidos (peso por raridade).
- `src/app.js` + `src/app.html` novos: aba Painel (Total de registros, mais antigo/mais novo, barras por categoria e por mês, tempo entre datas, tabela de registros, filtros fechados no início: período tudo/mês/de–até, campo categoria, busca), aba Config (cliente, área, logo, metas, sinônimos vazios, formatos lembrados com "Esquecer", backup/restaurar/apagar, versão Excel com 4 passos).
- Importador "Esta coluna é o quê?" com formato lembrado (localStorage `raiox_fmt`); registros no IndexedDB `gos_hist` (store novo `registros`; o store antigo `os` fica intacto e é copiado uma vez como conjunto "Histórico anterior"); `gos_cfg` mantido.
- Janelas flutuantes (arrastar, minimizar para o rodapé, várias, chips, limpar seleção, imprimir A4, copiar).
- Excel (ExcelJS): capa com faixa de números, logo, período real e filtros; filtro automático, rodapé, impressão A4; formatos uma planilha por relatório / tudo numa / arquivos separados. Nome `RaioX_<relatório>_<data>.xlsx`; backup `historico_RaioX_<data>.json`.
- CSP por `<meta>` com hash do script embutido (calculado no `build.py`); texto de arquivo sempre por `textContent`/escape. Sem Google Fonts, sem CDN.
- `sw.js` v2 (inclui o `.bas` no cache; ignora outras origens), aviso "Versão nova instalada" (troca de versão do build ou troca do service worker).
- Conferido no Chrome/Playwright com CSV fictício fora do repositório: importa, total, tabela, janelas, Excel, backup, `.bas`, offline após 1º carregamento, 0 requisições externas, 390 px sem rolagem horizontal, termos proibidos = 0 no `index.html`.

## Falta / atenção
- `excel/RaioX_Relatorio.bas` ainda é o do caso de origem (CA-03/CA-16/CA-111 falham até ser reescrito; fora desta tarefa). Os passos falam da macro `Instalar`: confirmar o nome quando a macro nova existir.
- `README.md` e `docs/caminho-das-estrelas.md` não foram revisados.
- Migração do histórico antigo: campos viram os nomes das chaves guardadas (código = keyPath do store `os`); a regra do "genérico" da configuração antiga não é mantida (era do caso de origem).
- Cartão de repetidos olha até 5000 registros do filtro atual; CA-82 (72 mil) não medido.
- Etapas 2 a 7 não iniciadas.

## Conferência do coordenador (25/11/2026 14h55)
- Build da branch `etapa-1`: 0 termos proibidos no `index.html`.
- Suíte do Testador contra o build novo: **12 passam, 13 falham, 2 skip** (CA-15, CA-82).
- Causa das falhas: (1) a especificação não dá os **nomes dos botões e telas** (backup, restaurar, gerar Excel, campos cliente/área/logo, aba Histórico, tela "Esta coluna é o quê?"), então teste e app usaram textos diferentes; (2) macro `.bas` ainda é a antiga (CA-03, CA-16) — fica para a F-45.
- Próximo passo (nova sessão): Especificador acrescenta à seção 0 a **lista de nomes na tela** (rótulos exatos) e responde às dúvidas 1–3 do Testador (formato da mediana no CA-96; data no nome do arquivo no CA-98); depois Construtor e Testador alinham e a suíte roda de novo. Só então Revisor e publicação.

## Conferência do coordenador (25/11/2026 16h15)
- Suíte completa: **45 verdes, 2 skip** (etapa 1 + segurança + macro na oficina). Testes de segurança: 9 falham na versão anterior e passam nesta (servidor da suíte não reaproveita porta ocupada).
- Revisão de segurança: libera; M-1, M-3, M-4, B-2, B-4, B-6 corrigidos; pendentes: domínio próprio (M-2, Galindo), `frame-ancestors` e `style-src unsafe-inline` (B-3).
- Macro reescrita e rodando na oficina (LibreOffice); o que a oficina não cobre está no `roteiro-excel.md`.
- Publicada no `main` em `0e7d953` (25/11).

## Etapa 2 (F-46) — Construtor, 25/11/2026, branch `etapa-2` (sem commit)
- **Feito:** catálogo de indicadores (R-53 a R-61) com exemplo calculado; janela R-51 (abre sozinha após ler conjunto sem escolha; Cancelar não salva); botão `O que acompanhar`; blocos na ordem número, gráfico, registros; escolha salva por conjunto em `localStorage` `raiox_acomp` e incluída no backup/restauração (somar/substituir/apagar); tipo `Situação` (sugestão por nome: situa/status/estado; conta como categoria nos filtros e gráficos); `Seu painel` + `Entender este painel`; planilha `Como ler este relatório` (2ª aba, só com escolha confirmada). Sem escolha, painel da etapa 1 idêntico.
- **Reutilização (etapas 3 e 6):** `resumoBlocos(c, blocos, L)` em `src/app.js` gera o texto a partir de qualquer lista de blocos; `catalogo(c)` e `blocosEscolhidos(c)` entregam os blocos.
- **Conferido** (Playwright próprio, 390 px, sem rolagem horizontal, 0 erros no console): vendas e chamados, exemplos, Seu painel com filtros (`só região Sul; outubro/2026`), Excel com a 2ª aba, backup com `acomp`.
- **Decisões/riscos:** (1) mediana do tempo no formato da etapa 1 (`11 h 50 min`), não `1 d 4 h` do exemplo da especificação (os dois textos da 0.3 divergem); (2) indicadores `Por`/`<Número> por` também para o campo Situação (superset do CA-20); (3) o tipo `Data e hora` da R-65 não existe separado (`Data` cobre as duas); (4) `Mais antigo` mostra a hora quando a data tem hora; (5) em aberto: situação vazia conta como em aberto (regra literal da 0.3); (6) conjuntos já guardados mantêm os tipos antigos (Situação só em formato novo ou após `Esquecer`).
- **Falta:** testes de aceite do Testador; CA-28 adiado (etapas 3 e 6).

## Etapa 2 (F-46, 25/11/2026) — publicada no `main` (`4de9c40`)
- Branch `etapa-2`. Suíte: etapa 2 = 10 verdes + CA-28 adiado (etapas 3 e 6); suíte inteira sem a macro: 47 verdes, 3 skip (2 testes de teste corrigidos depois).
- Revisão de segurança: liberada, 0 Crítico/Alto/Médio; 4 Baixos (B-1 a B-4) na fila, ver `docs/04_seguranca/revisao-etapa2.md`. Falta teste de regressão de segurança da etapa 2.
- F-50 feita (25/11): B-1 a B-4 corrigidos, 6 testes de regressão em `tests/test_seguranca.py` (SEG2); suíte 53 verdes, 3 skip; no `main` (`5a6ca9b`). Testes da macro só rodam onde há LibreOffice/uno.
- Divergências decididas: mediana no formato da etapa 1 (não "1 d 4 h"); tipo `Data e hora` não criado (Data cobre).
- Publicada: 45 verdes conferidos no `main` (25/11 19h). Próximo: F-50 (Baixos + regressão) e F-51, etapa 3 (pedido escrito). Regra nova: etapa pronta vai ao `main` sozinha.

## Etapa 3 (F-51, 25/11/2026) — publicada no `main`
- Pedido escrito com "É isso?", sinônimos, Meus indicadores, CA-28. Suíte: 88 verdes, 3 skip. Revisão: 0 Crítico/Alto, 2 Médios (M-1, M-2) e 4 Baixos em `docs/04_seguranca/revisao-etapa3.md` → F-52 (correção + regressão). Próximo: F-52, depois etapa 4 (Excel seguindo o painel).
- F-52 feita (25/11): M-1, M-2 e B-1 a B-4 da etapa 3 corrigidos, 9 testes SEG3; suíte 97 verdes, 3 skip. Pendente (decisão de produto): "Somar" no restaurar backup troca ou junta a lista de Meus indicadores? Próximo: etapa 4 (Excel seguindo o painel).

## Etapa 4 (F-53, 26/11/2026) — publicada no `main`
- Excel segue o painel: planilha `Painel` por conjunto (cartões, tabelas Categoria/Valor/Barra, Meus indicadores, Registros), capa com `Registros de dd/mm/aaaa a dd/mm/aaaa`, sem fórmula nem macro, `window.__abasPainel`. Espec. v1.4 (seção 0.5). CA-40 e CA-44 adiados para a etapa 6.
- Suíte: etapas 1 a 3 + segurança + etapa 4 verdes (73 + 48 conferidos em duas rodadas; CA-49 ajustado), 5 skip. Revisão: 0 Crítico/Alto, 1 Médio (M-1 nome de planilha duplicado sem diferenciar maiúsculas) e 2 Baixos em `docs/04_seguranca/revisao-etapa4.md` → F-54.
- Pendente: painel na macro Excel (seção 9b); decisão de produto "Somar" no restaurar (F-52).
- F-54 feita (26/11): M-1, B-1 e B-2 da etapa 4 corrigidos, 3 testes SEG4; suíte 113 verdes, 5 skip; no `main`. Próximo: etapa 5 (contas personalizadas), painel na macro Excel (9b), decisão "Somar" no restaurar.

## Etapa 5 (F-55, 26/11/2026) — publicada no `main`
- Contas personalizadas: Config → `Contas personalizadas` (nome, fórmula, prévia, `Salvar conta`, `Remover`), interpretador próprio em `src/core.js` (`compilaFormula`/`avaliaFormula`, sem eval), conta no `O que acompanhar`, `Seu painel`, planilha `Painel`, pedido escrito ("ticket médio por região", `medida: "conta"`) e backup (`contas`). Espec. v1.5 (seção 0.6, decisões D-20 a D-23).
- Suíte: 151 verdes, 5 skip (37 novos em `tests/test_etapa5.py`). Revisão: 0 Crítico/Alto/Médio, 3 Baixos em `docs/04_seguranca/revisao-etapa5.md` → F-62. POP atualizado (P-y, D-20 a D-23).
- Próximo: F-62 (Baixos), F-56 (painel na macro), F-57 (etapa 6).

## Etapas 6 e 7 e painel na macro (26/11/2026) — publicadas no `main`
- F-56 painel na macro Excel (indicadores no painel e no relatório; 11 testes na oficina). F-57/F-63 etapa 6 editar layout (51 testes). F-58/F-66 etapa 7a (xlsx, xls, ods, JSON, XML, zip; SheetJS 0.20.3). F-64/F-67 etapa 7b (PDF com texto e tela de conferência; pdf.js 5.7.284). F-65/F-68 etapa 7c (OCR no aparelho; tesseract.js 7.0.0, 98,6% das células certas antes da conferência).
- Suíte: 280 verdes, 5 skip; o teste de tempo `SEG2_B2` (digitar na busca < 60 ms) oscila entre 61 e 81 ms nesta máquina e falha igual sem as mudanças. Os 11 testes da macro rodam com `PYTHONPATH=/usr/lib/python3/dist-packages` (uno); com esse caminho os testes de PDF forjado falham por conflito do PIL: rode os dois grupos em separado.
- Revisões de segurança etapas 6, 7a, 7b e 7c: 0 Crítico/Alto; Médios e Baixos corrigidos (F-63, F-66, F-67, F-68).
- Pendente do Galindo: F-69 homologação (POP primeiro), F-49 Excel real, F-59 decisão "Somar", design final, brilho/produção.


## Tela Relatório E3 (F-85, 30/11/2026) — publicada no `main`
- Gráficos novos em SVG próprio: rosca, velocímetro, radar, área e bolhas (9c.10, CA-250 a CA-259), no Painel (Editar layout → Forma) e nas partes do Relatório. Cada pedaço é focável e abre os registros. Valor negativo em rosca/radar/bolhas cai em barras com aviso (⚖️ D-85); bloco Tempo entre duas datas com Número ou Velocímetro (⚖️ D-86).
- Começado por um agente (branch `ccr-a10923cc-n2igcx-f85`) e terminado na sessão do Galindo: os 2 testes que faltavam falhavam por dado de teste pequeno (Valor só vira número com mais de 20 valores distintos), não por defeito do app.
- Suíte: 381 verdes, 5 skip; só o teste de tempo `SEG2_B2` falhou (94 ms; oscila nesta máquina, igual sem as mudanças). 20 testes novos em `tests/test_relatorio_e3.py`.
- Revisão `docs/04_seguranca/revisao-etapa-relatorio-e3.md`: 0 Crítico/Alto/Médio, 4 Baixos → F-89.
- Próximo: F-86 (Excel visual), F-87 (PDF), F-89.

## Tela Relatório E4 (F-86, 30/11/2026) — publicada no `main`
- Excel visual (9c.8, CA-260 a CA-271, inclui a F-76 itens 11 a 15): Capa com título sobre faixa e índice com links internos; `Como ler este relatório` sempre; `Resumo` (frases, cartões, achados) e `Análises` (partes visíveis com título e observação editados); faixa A1-A3 em toda planilha; tabelas zebradas com barra de dados no lugar de `█`; registros com filtro, cabeçalho congelado, datas sem `00:00` inventado e números `#,##0.00`. Continua sem fórmula, macro ou gráfico nativo.
- Testes: 37 novos em `tests/test_relatorio_e4.py`; testes antigos alinhados à 9c.8 (CA-29, 41, 45, 46, 61, 64 e `SEG_M1`, que agora aceita só links `#'<planilha existente>'!A1` na Capa).
- Suíte: 418 verdes, 5 skip; falharam só o `SEG2_B2` (tempo, oscila nesta máquina) e os 5 testes da E5 (PDF, F-87, ainda não construída; não foram ao `main` com esta etapa).
- Revisão `docs/04_seguranca/revisao-etapa-relatorio-e4.md`: 0 Crítico/Alto/Médio, 5 Baixos (B-5 feito; B-1 a B-4 → F-89). Decisões ⚖️ D-87 no POP (P-g).
- Conferência no Excel real fica para a homologação (CA-271).
- Próximo: F-87 (PDF), F-89.

## Tela Relatório E5 (F-87, 30/11/2026) — publicada no `main`
- PDF pelo `Exportar arquivo` → `PDF` (9c.9, CA-280 a CA-284, ⚖️ D-81): impressão do navegador ("Salvar como PDF"), nome sugerido `RaioX_<RELATÓRIO>_<AAAA-MM-DD>`, A4, capa sozinha, partes sem quebrar, barras do Relatório em SVG (vetor), sem botões nem partes escondidas, rodapé em toda página. ⚖️ D-88 no POP.
- Testes: 5 de aceite em `tests/test_relatorio_e5.py` (o CA-281 passou a comparar o heading com a linha inteira: a capa tem "Registros de … a …") e 1 de regressão do M-1 (PDF tirado em modo edição levava a parte escondida; falhava antes da correção, passa depois).
- Suíte: 423 verdes, 5 skip; só o `SEG2_B2` de tempo falhou. Depois da correção do M-1, E5 + E1 + segurança: 56 verdes (só o `SEG2_B2`).
- Revisão `docs/04_seguranca/revisao-etapa-relatorio-e5.md`: 0 Crítico/Alto, 1 Médio (corrigido), 3 Baixos → F-89.
- Tela Relatório (F-77) completa: E1 a E5 no `main`. Próximo: F-89 (Baixos das revisões).

## Pendências das revisões (F-89, 30/11/2026) — publicadas no `main`
- Corrigidos os Médios/Baixos das revisões E1 a E5 com teste de regressão primeiro (`tests/test_f89.py`, 33 testes; 17 falhavam antes): números não finitos e enormes, máximos sem spread (300 mil pontos), teto de 200 relatórios e de tamanho, carga tolerante, Exportar desativado enquanto gera, "Outros" pela posição, legenda no radar e na área, Excel (valores longos como texto, altura até 409, nome de aba com emoji e `!`, apóstrofo no link), PDF (nome até 60 letras, rodapé numa linha). ⚖️ D-89 no POP.
- Não feito: trocar `role="img"` por `role="group"` nos gráficos (B-4 da E3), porque a especificação 9c.10 pede `role="img"`; fica como pergunta para a revisão de acessibilidade.
- Suíte (cópia do Construtor): 453 verdes; falharam só o `SEG2_B2` (tempo) e 4 testes de rede com porta fixa, que passaram aqui na porta normal.

## V2 etapa E1: o cérebro (F-95, 30/11/2026) — publicada no `main`
- Portão 2 da V2 aprovado pelo Galindo em 30/11/2026. `Core.formula` (fórmula R1–R23) e `Core.cerebro` (pensar, guardar, carga, livro) em `src/core.js`; carga (versão 1, 8 aulas) e livro de conceitos embutidos no `index.html` pelo `build.py` (+175 KB). Ainda sem tela: a tela de colunas liga o cérebro na E3 (F-97).
- Conferido campo a campo contra o protótipo da F-93 (cerca de 3 mil casos, 0 diferença). Prova de 40 arquivos (CA-303): 95,98%, 3 erros calados (0,80%), 43 perguntas (11,5%), igual ao protótipo; margem curta.
- Testes: 8 de aceite em `tests/test_v2_e1.py` (+ `tests/gerar_dados_v2.py`); suíte 465 verdes, 5 skip, só o `SEG2_B2` de tempo falhou.
- Revisão `docs/04_seguranca/revisao-v2-e1.md`: 0 Crítico/Alto, 3 Médios e 4 Baixos → F-104 (antes da E2 e da E3: desempenho com muitas colunas e nada de valor de célula na memória). ⚖️ D-110 no POP.
- Próximo: F-103 (cérebro aprendendo o dia todo na VM), F-104, F-96.

## Pendências da revisão do cérebro (F-104, 30/11/2026) — publicada no `main`
- Corrigidos os 3 Médios e 4 Baixos da revisão da V2 E1 com teste primeiro (`tests/test_f104.py`): coluna `__proto__` não some mais; fórmula sem custo cúbico (300×300 de mais de 2 min para menos de 2 s; 100 mil × 10 de 21 s para 3,4–4,5 s); memória e carga só guardam palavra de rótulo de coluna, nunca valor de célula; build e `cargaValida` mais estritos. ⚖️ D-111 no POP.
- Paridade permanente com o protótipo (`tests/test_v2_paridade.py`): 54 arquivos, 1.200 casos aleatórios e 30 tabelas largas, 0 diferença. CA-303 continua em 95,98%.
- A sala de aula da oficina passa o vocabulário à memória (gsi-oficina b37d8bf). A carga embutida ainda traz nomes fictícios: teste marcado `xfail` até a carga nova (F-103/F-106).
- Suíte (com o `index.html` regerado): 486 verdes, 5 skip, 1 xfail; só o `SEG2_B2` (tempo, também falha no `main` anterior) falhou.
- Revisão `docs/04_seguranca/revisao-f104.md`: 0 Crítico/Alto, 1 Médio (M-4: nome de pessoa como rótulo de coluna em tabela cruzada) e 1 Baixo → F-106, antes da E2 e de qualquer carga nova.
- Próximo: F-106, F-96.

## Nome em rótulo de coluna fora da carga (F-106, 30/11/2026) — publicada no `main`
- Lista permitida `rotulos_genericos` (184 palavras) no livro de conceitos; memória e carga só guardam pista de rótulo dessa lista; `cargaValida` e `build.py` recusam carga com pista fora dela; protótipo da sala de aula descarta; vocabulário sem cache (B-5). Carga embutida limpa: saíram os nomes e lugares fictícios da sala de aula. ⚖️ D-112 no POP.
- Testes: `tests/test_f106.py` (7 falhavam antes); paridade com o protótipo 0 diferença; xfail da carga com nomes virou verde. Suíte 496 verdes, 5 skip; só o `SEG2_B2` (tempo) falhou.
- Revisão `docs/04_seguranca/revisao-f106.md`: 0 Crítico/Alto/Médio, 1 Baixo (B-6: memória do uso antiga com rótulo fora da regra não é limpa) → entra na F-96.
- Próximo: F-96 (memória do uso, E2).

## V2 etapa E2: memória do uso (F-96, 30/11/2026) — publicada no `main`
- `Core.memoria` (IndexedDB, por cliente) e `Core.cerebro.aprender`/`regrasCriadas`/`apagarRegra`: o app aprende com as respostas da pessoa e cria regras (provisória em 3 arquivos, firme com 6 acertos; 2 correções apagam). Config "O que o Raio X aprendeu" com "Apagar o que aprendeu" e "Regras que aprendi"; memória no backup. B-6 da F-106 feito. ⚖️ D-113 a D-117 no POP.
- Ainda nenhum fluxo do app chama `aprender`: a tela de colunas nova (E3, F-97) liga a memória.
- Testes: `tests/test_v2_e2.py` 13/13 (CA-310 a 314) e `tests/test_f96_regressao.py` 4/4; paridade com o protótipo 0 diferença. Suíte 513 verdes, 5 skip; só o `SEG2_B2` (tempo) falhou.
- Revisão `docs/04_seguranca/revisao-f96.md`: 0 Crítico/Alto, 2 Médios (M-5 backup adulterado trava a aba; M-6 apagar não limpa outros clientes) e 3 Baixos → F-107, antes de a E3 ligar a memória.
- Próximo: F-105 (carga da sala de aula no app sozinha), F-107, F-97.

## Carga da sala de aula no app sozinha (F-105, 30/11/2026) — publicada no `main`
- Fluxo `.github/workflows/carga-automatica.yml` (GitHub, sem a cota do Claude): de hora em hora pega a última carga aprovada da sala de aula, tira pista fora da lista (F-106), gera o app, roda os testes do cérebro (CA-300 a 307, prova fixa incluída, F-104, F-106, paridade) e só publica se tudo passar. `scripts/importar_carga.py` só troca se a versão for maior. ⚖️ D-118 no POP.
- Primeira carga trazida à mão pelo mesmo caminho: versão 13 (44 aulas), 101 pistas com nome fictício tiradas; 59 testes do cérebro e da memória verdes.
- **Falta o Galindo:** segredo `OFICINA_LEITURA` (chave só leitura do gsi-oficina) no repositório; sem ele o fluxo avisa e não faz nada.

## Pendências da revisão da memória (F-107, 30/11/2026) — publicada no `main`
- M-5 (backup adulterado travava a aba): corte antes de filtrar e `Set`; pior caso medido de mais de 120 s para 1 a 71 ms. M-6: "Apagar todos os dados", "Apagar o que aprendeu" e "Substituir" limpam a memória de todos os clientes. B-8: cliente novo começa vazio. B-9: formato estrito e `salvar` grava antes de trocar, com aviso na tela. ⚖️ D-119 a D-122 no POP.
- Testes: `tests/test_f107.py` (28; 17 falhavam antes). Suíte 544 verdes, 5 skip; só o `SEG2_B2` (tempo) falhou.
- Revisão `docs/04_seguranca/revisao-f107.md`: 0 Crítico/Alto/Médio, 3 Baixos (B-10 a B-12) → F-108.
- Próximo: F-108 (pequena) e F-97 (tela de colunas nova, liga o cérebro e a memória na tela).

## Baixos da revisão da memória (F-108, 30/11/2026) — publicada no `main`
- B-10 (`usoLimpo` lê no máximo 10 mil pistas e 50 conceitos por pista), B-11 (testes do M-5 que pegam o código antigo), B-12 (aviso quando a gravação da memória falha ao Somar, ao apagar regra e no Substituir). Revisão `docs/04_seguranca/revisao-f108.md`: 0 Crítico/Alto/Médio; B-13 e B-14 (testes) corrigidos na hora.
- Testes: `tests/test_f108.py` (10). Suíte 553 verdes, 5 skip; só o `SEG2_B2` (tempo) falhou.

## V2 etapa E3: tela de colunas nova, parte 1 (F-97, 01/12/2026) — publicada no `main`
- A tela de colunas é montada pelo cérebro (`Core.formula` + `Core.cerebro.pensar`): "Planilha montada", "Já identifiquei sozinho", "Preciso da sua ajuda", "Colunas tiradas" e "Vazias ou só sujeira"; ao confirmar, a memória do uso aprende (E2). Relatório em ficha (O.S. com rótulo à esquerda, caso do Galindo de 30/11) vira uma linha por registro com os campos separados. ⚖️ D-123 a D-130 no POP.
- Testes: `tests/test_v2_e3.py` 23/23 (CA-320 a 327 + relatório em ficha); 4 testes da grade 9a ajustados à tela nova. Suíte 577 verdes, 5 skip; só o `SEG2_B2` (tempo) falhou.
- Revisão `docs/04_seguranca/revisao-f97.md`: 0 Crítico/Alto, 1 Médio (M-7: ficha muito grande trava a aba) e 2 Baixos (B-15, B-16) → F-109.
- Fica para a E4 (F-98): registro inteiro com lupa, vários arquivos, consistência, "Editar" da Config com a tela nova.

## Pendências da revisão da tela de colunas nova (F-109, 01/12/2026) — publicada no `main`
- M-7: jeito ficha com teto de 150 mil linhas e aviso (a aba não trava; formato não fica gravado; "Esquecer" sai do laço). B-15/B-16: a memória confere o arquivo inteiro antes de guardar palavra; cabeçalho escolhido à mão não ensina. Notas: aviso de campo que só aparece depois da linha 5001; nome do relatório até 200 caracteres.
- 2ª rodada (revisão `docs/04_seguranca/revisao-f109.md`, 0 Crítico/Alto): M-8 (a correção varria o arquivo a cada resposta: 25 MB = 18 s) → uma varredura por arquivo; B-17 memória só aprende depois de a importação ser aceita; B-18 nome cortado em 200; no jeito ficha a memória separa rótulo de valor e volta a aprender os rótulos, sem guardar nome de pessoa. ⚖️ D-131 a D-136 no POP.
- Testes: `tests/test_f109.py` 15/15. Suíte 592 verdes, 5 skip; só o `SEG2_B2` (tempo) falhou.
- Próximo: F-98 (V2 E4: registro inteiro, lupa, vários arquivos, consistência).

## V2 etapa E4: tela de colunas, parte 2 (F-98, 01/12/2026) — publicada no `main`
- Registro inteiro em miniatura com lupa; vários arquivos numa tela só (arquivo do mesmo formato soma ao primeiro); cruzamento de 80% entre arquivos; consistência ("No outro relatório você chamou de…"); caixas "Mesmo valor em todas as linhas" e "Quase vazios"; "Não pertence?"; Config → Editar com a tela nova (a grade antiga saiu). Olhos nas fichas: rótulo e valor na mesma linha e título de trecho interno no nome. ⚖️ D-137 a D-142 no POP.
- Testes: `tests/test_v2_e4.py` 26/26 (CA-330 a 334); paridade com o protótipo 0 diferença; prova fixa CA-303 sem piorar (mesmos 11 erros, 2 calados). Suíte 618 verdes, 5 skip; só o `SEG2_B2` (tempo) falhou.
- Revisão `docs/04_seguranca/revisao-f98.md`: 0 Crítico/Alto, 1 Médio (M-9: vários arquivos grandes pesam demais) e 1 Baixo (B-19: título de trecho que é valor de célula) → F-110, com a nota do 2º par rótulo/valor na mesma linha (caso do Galindo).

## Pendências da revisão da E4 (F-110, 01/12/2026) — publicada no `main`
- M-9: cruzamento na amostra de 5.001, exemplos guardados (até 400 registros por coluna), miniatura com 21 colunas, teto do envio (600 mil linhas e 200 MB somados); 2 arquivos × 150 mil linhas: de 8,6 s para 1,3 s. B-19: título de trecho só se aparece em 80% dos registros. 2º par rótulo/valor da ficha quando o rótulo termina em ":". Memória confere as células de valor de todos os arquivos do envio. ⚖️ D-143 a D-146 no POP.
- Testes: `tests/test_f110.py` 11/11; paridade 0. Suíte 628 verdes, 5 skip; falharam o `SEG2_B2` (tempo) e o `test_M2` de tempo da F-104 (máquina carregada; passou 2 vezes sozinho).
- Revisão `docs/04_seguranca/revisao-f110.md`: 0 Crítico/Alto/Médio, 3 Baixos (B-20 teto em zip comprimido, B-21 CSV sozinho com mais de 600 mil linhas recusado, B-22 `mapaIds` varre arquivos inteiros) → F-112.
- Pendente (F-111): ficha SEM dois-pontos com valores repetidos ainda perde coluna (o relatório real de O.S. do Galindo).

## Ficha sem dois-pontos (F-111, 01/12/2026) — publicada no `main`
- Relatório de O.S. em ficha sem dois-pontos nos rótulos (caso real do Galindo): com 20 O.S. e valores repetidos a coluna "Tipo" sumia. Agora o rótulo é reconhecido pela posição (mesmo texto na mesma posição em 90% das linhas do grupo) e o que vem depois dele é valor, mesmo repetido ou constante ("NÃO ATENDIDO"). Mesma regra no protótipo. ⚖️ D-147 no POP.
- Testes: `tests/test_f111.py` 16/16 (3, 20, 200 e 2.000 O.S., protótipo e navegador); CA-303 igual (97,2%, 2 calados); suíte do Construtor 640 verdes (só os de tempo e de porta conhecidos); aqui 86 verdes nos arquivos da V2.
- Revisão `docs/04_seguranca/revisao-f111.md`: 0 achados; 2 informativos anteriores (I-1 ficha irregular dá erro capturado na fórmula; I-2 arquivo de 3.000 × 1.000 células distintas leva ~86 s) → F-112.

## Baixos das revisões da F-110 e da F-111 (F-112, 01/12/2026) — publicada no `main`
- B-20 teto de 200 MB conta o que o zip vira; B-21 arquivo sozinho com mais de 600 mil linhas entra (o teto de linhas é da soma); B-22 `mapaIds` escolhe o identificador pela amostra; I-1 ficha irregular não derruba a fórmula (mesma correção no protótipo); I-2 (3.000 × 1.000 células distintas, ~86 s) fica como limite conhecido. B-23 da revisão: arquivo sozinho tem teto de 1 milhão de linhas, com aviso. ⚖️ D-148 a D-150 no POP.
- Testes: `tests/test_f112.py` 7/7. Suíte do Construtor 647 verdes (só os de tempo e de porta conhecidos).
- Revisão `docs/04_seguranca/revisao-f112.md`: 0 Crítico/Alto/Médio; o único Baixo (B-23) corrigido na hora.

## V2 etapa E5: clientes separados (F-99, 01/12/2026) — publicada no `main`
- Seletor "Cliente ▾" com abas de cor própria; novo, renomear e apagar cliente (pede o nome digitado); cada cliente com registros, formatos, Config, sinônimos e memória próprios; backup de um cliente e "Baixar backup de todos". Migração da v1 e da V2 sem clientes: nada é copiado, o que existe vira o cliente 1, sem perder nem duplicar. ⚖️ D-151 a D-157 no POP (revêem D-113, D-119, D-120).
- Testes: `tests/test_v2_e5.py` 17/17 (CA-340 a 342, com o app v1 congelado em `tests/congelado/`); `tests/test_f99.py`; ajustados `test_etapa1.backup` (botão exato), `test_f107` M-6/B-8 e `test_f108` B-12 ao modelo de clientes. Suíte 675 verdes, 5 skip; só o `SEG2_B2` (tempo) falhou.
- Revisão (`docs/04_seguranca/revisao-f99.md`, entra com a F-113): 0 Crítico/Alto; 1 Médio (M-10: arquivo cai no cliente errado se trocar de cliente durante a leitura) e 7 Baixos (B-24 a B-30) → F-113.

## Pendências da revisão dos clientes (F-113, 01/12/2026) — publicada no `main`
- M-10: leitura trava a troca de cliente e descarta o resultado se o cliente mudar. B-24 a B-29 (nome de reserva livre, mensagem antiga some, memórias antigas no apagar do cliente 1, `cli` do cliente sempre vale, número de cliente nunca reaproveitado). Novo botão "Apagar tudo do aparelho" (confirmação digitando APAGAR TUDO). B-30: cópia da v1 dos testes em `.gz` (o Pages não a serve como página). ⚖️ D-158 a D-162 no POP.
- Testes: `tests/test_f113.py` 10/10 (0 passavam antes). Suíte do Construtor 681 verdes (só os de tempo e de porta conhecidos); aqui 33 verdes nos testes de clientes.
- Revisão `docs/04_seguranca/revisao-f113.md`: 0 Crítico/Alto; 1 Médio (M-11: restaurar "backup de todos" durante uma leitura joga tudo no cliente aberto) e 1 Baixo (B-31) → F-114.

## Restaurar e ler sem cair no cliente errado (F-114, 01/12/2026) — publicada no `main`
- M-11: restaurar o "backup de todos" é recusado durante uma leitura, e ler, trocar de cliente e apagar são recusados durante uma restauração (trava `restaurando`, solta no `finally`). B-31: `importar` confere o cliente antes de gravar. ⚖️ D-170 a D-172 no POP.
- Testes: `tests/test_f114.py` 5/5 (4 falhavam antes); 32 verdes nos testes de clientes; suíte do Construtor 686 verdes (só os de tempo e de porta conhecidos).
- Revisão `docs/04_seguranca/revisao-f114.md`: 0 Crítico/Alto; 1 Médio (M-12: backup de um cliente e "Apagar o que aprendeu" fora da trava) e 2 Baixos (B-32, B-33) → junto com a F-115.

## V2 etapa E6: histórico de alterações (F-100, 01/12/2026) — publicada no `main`
- Histórico por cliente no IndexedDB (loja `hist`, banco versão 5): a primeira carga é a base; depois, cada campo mudado vira uma linha e cada código novo "(registro novo)". Janela "Histórico de alterações" com filtros Campo e Período; "Exibir histórico" no registro; cartão no Painel com os registros mudados na última carga; aba "Histórico" no Excel com "Incluir histórico" (desmarcado por padrão); backup leva e restaura; os apagar limpam; limite de 200 mil linhas com aviso. ⚖️ D-163 a D-169 no POP.
- Testes: `tests/test_v2_e6.py` 13/13 (CA-350, CA-351, D-104; o D-104 corrigido pelo coordenador para contar só o histórico do backup e esperar a 1ª leitura acabar). Suíte 702 verdes, 5 skip; falharam o `SEG2_B2` (tempo) e o D-104 antes da correção do teste.
- Desempenho com 100.500 linhas: carga de 6,0 s para 5,6 a 6,6 s; abrir o histórico 0,14 s.
- Revisão `docs/04_seguranca/revisao-f100.md`: 0 Crítico/Alto/Médio; 4 Baixos (B-34 a B-37) → F-117.

## V2.16 Tabelas e colunas pelo uso (F-115, 01/12/2026) — publicada no `main`
- Pedido do Galindo ao homologar com o relatório real de O.S.: toda tabela num quadro com as duas barras de rolagem e cabeçalho fixo; renomear coluna clicando no título de "Registros" (vale em todo o app e no formato lembrado); ordem automática (código, data de abertura, outras datas, resto, mais vazias por último); ◀ ▶, arrastar e × em "Registros" (tirar esconde; volta por "Mostrar colunas tiradas"); painel sem quadros quando o cliente não tem registros (print de 01/12). Travas M-12, B-32, B-33 da revisão da F-114. ⚖️ D-180 a D-190 no POP (P-p).
- Testes: `tests/test_v2_16.py` 19/19 (o CA-380 rola até o quadro antes de medir); `tests/test_f115.py` 8/8. Suíte (já junto com a F-100) 726 verdes, 5 skip; só os conhecidos de tempo e de porta.
- Revisão `docs/04_seguranca/revisao-f115.md`: 0 Crítico/Alto/Médio; 3 Baixos (renomear troca nome de função nas contas; sinônimos não acompanham o renomear; `scrollLeft` e `comDado` custam ~12 ms por tecla na busca) → F-117.

## F-117 Baixos da F-100 e da F-115 (01/12/2026)
- B-34 (backup do histórico percorre do mais novo e para em 200 mil linhas; código, campo e relatório até 300 caracteres, valores até 32 mil), B-35 (lote de relatório que o backup não tem é descartado), B-36 (leitura do histórico falhou → nada é gravado até recarregar, D-196), B-37 ("Baixar backup de todos" espera a carga). (a) a janela "O que você quer acompanhar?" abre com a trava solta e a resposta só vale para o cliente que leu. (b) renomear coluna usa o tokenizador do Core (`Core.trocaCampoFormula`): nome de função e valor de filtro não mudam; sinônimos acompanham. (c) busca por tecla: texto normalizado guardado por registro e cabeçalho de "Registros" montado uma vez (medição ~38 → ~30 ms em 1500 × 60).
- Testes: `tests/test_f117.py` 8/8 (7 falhavam antes). `tests/medicao_f117_busca.py` apagado.

## F-118 Pendências da F-116 (01/12/2026)
- B-1 (PDF no meio do envio só esconde a barra: `Prog.pausa()`), B-2 ("Esquecer" e "Editar" de Formatos lembrados respeitam a trava), quadros de tempo por categoria também com indicadores escolhidos, linha "Contando <unidade> · coluna X" em todo quadro do catálogo (painel escolhido), D-190 da V2.17 renumerado para D-197. `tests/test_f118.py` 4/4 (todos falhavam antes). Suíte: 738 verdes; `test_f104::M2_100_mil_linhas` oscila em 5,1–5,4 s (meta 5 s), também no `main` anterior à F-118; os 4 de PDF da `test_etapa7b` voltaram a passar depois do ajuste do relógio da barra. Revisor 0 Crítico/Alto/Médio, 1 Baixo → F-122.
- Fica para a F-122: unidade e coluna de origem no Relatório e na macro Excel.

## F-121 e F-123 (02/12/2026)
- F-121: M-13 (renomear recusa conta acima de 300 caracteres; backup com conta grande só perde essa conta), B-38 (relatório conferido já cortado), B-39 ("Baixar backup de todos" segura a trava enquanto monta). `tests/test_f118.py` 9/9; 509 verdes nos arquivos de backup/contas/renomear.
- F-123: decisão provisória ⚖️ D-198 — a unidade e a coluna de origem ficam só no painel do app; a planilha Excel mantém a tabela como está (a macro rodou 11/11 no simulador com o `python3` do sistema, que tem `uno`; no ambiente de testes do pytest do projeto o `uno` não existe). Reabrir só se o Galindo quiser a 4ª coluna.

## V2.18 2ª volta do cérebro: o registro inteiro (F-119, 02/12/2026) — no branch, aguarda Revisor
- Especificação V2.18 (`especificacao-v2.md`, CA-395 a CA-402, ⚖️ D-199 a D-204; nota na V2.17 de que "Tempo entre X e Y" virou o nome do intervalo e a D-194 deixou de valer) e concepção V2 seção 2 ("2ª volta: o registro inteiro").
- (a) par Data + Hora; (b) `Core.momentos` (rótulo, ordem, andamento, senso crítico), `Core.intervalos`, `Core.relatoriosDoRegistro`; quadro "O que dá para tirar deste relatório"; (c) quadros com o nome do intervalo, KPI "Tempo médio de atendimento", "Já identifiquei sozinho"/"Por que esse nome", "Preciso da sua ajuda"/"É isso?", aprendizado no relatório e "Renomear"; (d) livro de conceitos com `momentos_do_registro`, `intervalos`, `relatorios_do_registro` e `exercicios_momentos` (gabarito).
- Testes: `tests/test_v2_18.py` 9/9 (falhavam antes); `test_v2_17.py` com o título novo (CA-400).
- **Falta (próximas tarefas):** F-119b — 2ª volta corrigindo cabeçalho × valor em ficha e datas por colaborador (= trabalho), aprendizado do intervalo também na memória do cérebro, macro Excel com o par Data + Hora e os nomes dos intervalos; F-119c — exercícios com gabarito na sala de aula da oficina (`gsi-oficina`), a partir de `exercicios_momentos` do livro.

## F-125 Pendências da F-119 (02/12/2026) — no branch `claude/jolly-euler-w37q29`, aguarda Revisor
- B-1 (revisão F-119): a lista de cada intervalo só é montada e ordenada ao abrir a janela; a 2ª volta (`Core.momentos`) fica guardada por relatório até mudar um registro, as datas, a situação ou a unidade. B-2: o backup recusa nome de intervalo com aspas, como a tela.
- `test_CA390` (V2.17) robusto: CPU da página 8x mais lenta (CDP) com o mesmo arquivo de 200 mil linhas; antes a leitura acabava antes de 0,5 s (D-191) e a barra não aparecia. 3 rodadas seguidas verdes.
- F-119b (parte): V2.18b na especificação (itens 8 e 9, CA-403 a CA-405, ⚖️ D-205 a D-207). Aprendizado do intervalo também na memória do cérebro do cliente (`Core.cerebro.aprendeIntervalo` / `intervaloAprendido`; vale em outro relatório com as mesmas datas, "Nome confirmado por você em outro relatório"). Macro Excel: a data guarda a hora; "Registros" do relatório com a Data (dia) e a Hora ao lado; "Indicadores" com os intervalos com nome (rótulo + ordem; datas que nunca aparecem juntas formam grupos separados). Correção na macro: `PapelDoCampo` pela área usada (no LibreOffice o `End(xlUp)` falhava com a pasta do relatório ativa).
- F-119c: exercícios com gabarito na sala de aula da oficina (`gsi-oficina/sala-de-aula/momentos.py` + `test_momentos.py`, branch `claude/jolly-euler-w37q29` da oficina): 100% em 65 exercícios, 0 erro calado, perguntou 13/13.
- Testes: `tests/test_f125.py` 6/6 (todos falhavam antes); `tests/test_macro_f125.py` 3/3 e `test_macro_oficina.py` 11/11 com `/usr/bin/python3` (tem `uno`); ligados: `test_v2_18`, `test_v2_17`, `test_f118`, `test_f107`, `test_f108`, `test_f109`, `test_f110`, `test_f99`, `test_v2_e2`, `test_v2_e5`, `test_seguranca` verdes; `test_etapa1` CA03/CA16 verdes.
- **Falta (F-119b, resto):** 2ª volta corrigindo cabeçalho × valor em ficha e datas por colaborador (= trabalho). Na ficha os valores de cada linha de serviço chegam juntos numa célula ("a; b"), então a data por colaborador hoje não vira data: precisa de um modelo de "linhas do registro" antes (tarefa grande, modelo forte).

## F-126 Pendências da F-125 (02/12/2026) — no branch `claude/jolly-euler-w37q29`, aguarda Revisor
- B-1 (revisão F-125): `cacheSV.clear()` ao apagar dados, ao restaurar backup (somar ou substituir) e ao trocar de cliente.
- B-2: contador de geração em `Core.memoria.definir`; `salvar` só troca a memória em uso se o cliente não mudou durante a gravação (a gravação vale para o cliente antigo). Teste de regressão com ponte lenta (falhava antes).
- Macro: Data/Valor de fórmula no CSV ("=1+1", "+3", "-2", "@x") fica vazio (⚖️ D-208). Causa achada: no LibreOffice, função Variant que sai sem atribuir devolve o tipo da última resposta (depois de uma data, a data 0); `ParseData`, `ParseNumero` e `ConverterValor` agora devolvem `Null` para "sem valor". No Excel o texto "=1+1" ia para a aba Dados e virava fórmula.
- Item 1 (F-119b, resto): especificação V2.18c (itens 10 a 13, CA-406 a CA-410, ⚖️ D-209 a D-212) e núcleo `Core.linhasDoRegistro` (cabeçalho × colunas da linha alinhadas pela linha do arquivo, trabalho da linha, correção do rótulo lido como valor). Sem falso positivo nas fichas de `tests/dados/v2`; 5 mil O.S. em ~0,2 s.
- Testes: `tests/test_f126.py` 3/3, `tests/test_v2_18c.py` 4/4 (falhavam antes), `tests/test_macro_f126.py` 3/3 com `/usr/bin/python3`; ligados verdes: `test_f107`, `test_f108`, `test_f125`, `test_v2_e5`, `test_v2_18`, `test_v2_paridade`, `test_seguranca`, `test_macro_f125`, `test_macro_oficina`, `test_etapa1` CA03/CA16.
- **Falta (próxima tarefa, modelo forte):** CA-409 e CA-410 na tela — aplicar `Core.linhasDoRegistro` em `colunasDaFormula` (nomes corrigidos com "Corrigi sozinho" + porquê + desfazer, resposta como aprendizado), gravar o conjunto "<conjunto> · linhas" em `importar` (código "<registro> · n", coluna "Registro", Data + Hora), painel do trabalho ("Tempo trabalhado por Colaborador" com "Por que esse nome" citando a linha de serviço), backup/histórico do conjunto novo; e o sentido inverso do cabeçalho × valor (texto que é nome de coluna numa ficha e valor da linha em outras: "ALESSANDRO"), que precisa de um arquivo de prova em que a 1ª volta erre.

## F-127 Pendências da F-126 (02/12/2026) — branch local `f127-trabalho`, aguarda Revisor
- CA-409 (tela e gravação): `colunasDaFormula` usa `Core.corrigirMapa` (correções da 2ª volta aplicadas ao mapa da fórmula); cada correção aparece na coluna com "Corrigi sozinho", o porquê e "Desfazer" (refaz a tela sem a correção). Ao confirmar, o formato guarda `corr.desfeitas`; a carga aplica as mesmas correções e grava "<conjunto> · linhas" (`importarLinhas`: código "<registro> · n", "Registro", colunas da linha com o tipo da tela, Data + Hora) com histórico e backup (`conjs[..].trabalho`, limpo no backup). ⚖️ D-235, D-237.
- CA-410: no "· linhas" o intervalo Início → Fim é "Tempo trabalhado" (certeza ≥ 85%, "Por que esse nome" cita a linha de serviço) e sai "Tempo trabalhado por Colaborador" (pessoa = Categoria). ⚖️ D-236.
- Sentido inverso (item 13): valor da linha lido como nome de coluna volta a ser valor (`fichaCorrigida` no núcleo), com ficha fictícia em que a 1ª volta erra ("Fulano Teste" sem horário). ⚖️ D-232. Desfazer vira aprendizado: `cerebro.aprendeRotulo/rotuloAprendido` (memória `rotulos`), só para rótulo, nunca nome de pessoa. ⚖️ D-233, D-234.
- Falso positivo da D-211 achado ao ligar na tela (ficha "rótulo | valor" do `test_v2_e3`: Situação constante acima de Solicitante): só coluna com nome inventado pela 1ª volta pode ser rótulo ou ser renomeada. ⚖️ D-239, teste de regressão.
- Baixos da revisão F-126: B-1 cabeçalho das abas Dados e Registros da macro sempre texto; B-2 registro inteiro e dentro da tabela (teto 200 mil); B-3 cabeçalho e linhas sem protótipo.
- Testes regravando `tests/dados/`: o conftest gera numa pasta temporária (`RAIOX_DADOS`), mesma interface `DADOS`.
- Testes: `tests/test_f127.py` 11/11 (vermelhos no código antigo, menos os dois de falso positivo); `tests/test_macro_f127.py` 1/1 com `/usr/bin/python3 -m pytest ... --noconftest` (vermelho antes); ligados verdes: `test_f126`, `test_v2_18`, `test_v2_18c`, `test_f125`, `test_macro_f126`.
- Fica para depois: renomear coluna no relatório principal não renomeia a do "· linhas"; formatos lembrados antes da F-127 não ganham a correção (D-237).

## F-128 (V2.19 E19a) — 02/12/2026
- Cancelados fora das somas e médias (⚖️ D-214: `Core.cancelado`, valores marcáveis em Config) e jeito de somar (⚖️ D-215: `Core.jeitoSomar`; preço, %, nota, taxa = média/mínimo/máximo, sem "Soma de"). "Cancelados: N, R$ X" no quadro do número e no Relatório. Bolhas: média só dos que entram na soma.
- Testes: `tests/test_f128.py` 6/6 (CA-414, CA-415, D-214, D-215). Oráculos antigos de soma (etapas 2, 3, 4, 7a, relatórios E1/E3/E4) passaram a excluir cancelados.
- Já falhava no `main`, sem relação: `test_relatorio_e2::test_CA236…[chamados.csv]` ("Campo vazio: Hora de Abertura") e `test_macro_oficina` (falta o módulo uno nesta máquina).

## F-129 (V2.19 E19b) — 02/12/2026
- Livro de conceitos: capítulos `cenas` (venda, compra, chamado, O.S., entrega, pagamento, estoque, registro; papéis quem faz / quem recebe / onde / o quê, com pergunta, verbo [singular, plural] de cada lado e substantivo), `medidas.dinheiro`, `_frases_modelo` e `exercicios_cenas` (gabaritos). Só língua geral.
- Núcleo: `Core.cerebro.cena`, `papeis` (pergunta única com a conclusão pronta), `frase`, `fraseTop`, `porMes`, `ehDinheiro`; memória do papel no cérebro do cliente (`aprendePapel` / `papelAprendido`, `usoLimpo` com `papeis`, até 200). ⚖️ D-213, D-219.
- Tela: relatório com frases-modelo ("Vendedor que mais vendeu", "Cliente que mais comprou", "Vendas por mês (pela data da venda)", "Responsável que mais atendeu chamados"), resumo e "Números principais" com unidade, sobre o quê (filtro citado) e a conta (`.deOnde`); painel com a frase de cima nos quadros por categoria; quadro "O que é cada categoria" com "Preciso da sua ajuda" (resposta no relatório `conjs[c].papeis` + memória; backup limpa `papeis`; renomear coluna leva a resposta). ⚖️ D-218, D-220, D-221.
- Testes: `tests/test_f129.py` 14/14 (CA-411, CA-412, CA-413, CA-416, CA-423, D-213). Títulos antigos nos testes do relatório (E1, E3, E4, F-89) trocados pelos da V2.19 (a especificação mudou: CA-411 proíbe "quem concentra" e "Entrou por mês").
- Pendente (E19c em diante): H-03 gráfico ou tabela, H-04 "de quem", H-05 barra, H-02 atraso; distribuição ("Valor: como os valores se distribuem") ainda com o título antigo; nomes do catálogo do painel mantidos (D-218); "O que o Raio X encontrou" (Core.achadosDe) ainda com as frases de antes.

## F-130 (V2.19 E19c) — 02/12/2026
- Relatório: cada quadro com gráfico e tabela (por mês, por categoria) mostra **um ou outro**; botão "Ver como tabela / Ver como gráfico"; % do total e % acumulado vão junto do gráfico; Excel segue com a tabela (D-222). Distribuição com o seletor "De quem" (cada <linha> / por <categoria>, D-223). Barras em SVG com a coluna do número do tamanho do maior número (D-224). "Atrasados" com "prazo da Config", aviso quando todos os em aberto estão atrasados e sugestão pela mediana do tempo até resolver, com "Usar N h" (D-225).
- Testes: `tests/test_f130.py` (CA-417 a CA-420; vermelho no código antigo, verde no novo). E1 a E5 e F-129 do relatório sem regressão (D-226).
- Pendente: nomes antigos do painel ("Por Cliente", "Valor (soma, média e mediana)", D-218); E19d (tema, hierarquia, família de palavras) e E19e (aulas).

## F-131 (V2.19 E19d) — 02/12/2026
- Núcleo: `Core.cerebro.hierarquia` (TANE: A dentro de B ≥ 95%, linhas que fogem viram achado até 5% do total; D-216, D-227), tema da tabela inteira em `Core.cerebro.cena` (`tema`, coluna em dúvida decidida pelo resto da tabela; D-228), família de palavras `Core.cerebro.familia`/`familias` com lembrança provisória de 60% e pergunta em `papeis` (D-217).
- Dicionário: `src/familias_de_palavras.json` (65 famílias, 161 palavras do OpenWordNet-PT), gerado por `scripts/recorte_wordnet.py` e embutido pelo `build.py` (marcador FAMILIAS); atribuição CC BY 4.0 no "Sobre" do rodapé (D-230). Livro: "compr" saiu de "quem compra" da venda.
- Tela: quadro "Uma categoria dentro da outra" no painel ("Abrir Região por Cidade", achado com "Ver os N registros"); achado A10 "Fora da hierarquia" no relatório (D-229).
- Testes: `tests/test_f131.py` 15/15 (CA-421, CA-422). A macro Excel não muda (V2.19 é sem macro).
- Pendente: trocar a fonte do recorte pela do repositório OWN-PT (CC BY 4.0) quando houver acesso (D-230); E19e (aulas na oficina).


## F-132 V2.19 E19e — aulas na sala de aula e capítulos do livro (02/12/2026)
- Livro de conceitos: capítulos novos `jeito_de_somar`, `ciclo_de_situacao`, `frases_modelo` e `familias` (com explicação `_<capítulo>`); `cenas` aprendeu "defeito"/"avaria" (O.S.) e "grupo" (o quê do estoque) na aula.
- Núcleo: `Core.jeitoSomar` e `Core.cancelado` leem o vocabulário do livro (antes fixo no código); mesmas respostas de antes.
- Sala de aula da `gsi-oficina`: `sala-de-aula/significado.py` (exercícios de 5 ramos + nomes neutros, gabarito de cena, papel, título e jeito de somar) e `test_significado.py`. Prova: 90,9, 0 erros calados, títulos 32/32, jeito 55/55.
- Testes: `tests/test_f132.py` 4/4. Feito pelo coordenador em Opus (conversa do Galindo; modelo normal pela regra). Sem macro (V3).

## F-133 Pendências da F-127 e vermelhos antigos da suíte (02/12/2026)
- B-1: a chave da correção "valor lido como nome" é um código curto (`v:…`), não o texto (nome de pessoa); o formato antigo com o texto continua desfazendo.
- B-2: a 2ª volta da tela de colunas é guardada por (mapa da 1ª volta, desfeitas): o redesenho não refaz a conta; teto de 80 grupos ⚖️ D-241.
- B-3: o conjunto "<conjunto> · linhas" não grava por cima de um relatório da pessoa com o mesmo nome (sufixo " (2)").
- CA236 chamados: a coluna de hora separada da data não vira "Campo vazio" ⚖️ D-240. `test_macro_oficina` pula com motivo sem o `uno` (roda com /usr/bin/python3: 11/11).
- Testes: `tests/test_f133.py` 5/5. Feito pelo coordenador em Opus (conversa do Galindo; modelo normal pela regra).

## F-101 V2 E7 — Compartilhar aprendizado com a GSI (02/12/2026)
- Núcleo: `Core.aprendizadoGSI` monta o arquivo (memória limpa, regras, formatos com nomes e tipos, versão) e peneira todo texto que contém valor de célula (CA-360).
- App: Config → "Compartilhar aprendizado com a GSI" → "É isso que vai?" com o texto do arquivo → baixa `aprendizado_RaioX_AAAA-MM-DD.json` e abre `mailto:solucaogsi@gmail.com` com assunto e corpo (CA-361) ⚖️ D-105.
- Testes: `tests/test_f101.py` 3/3. Feito pelo coordenador em Opus (conversa do Galindo; modelo normal pela regra).

## F-134 Pendências da F-101 (02/12/2026)
- Lista branca no arquivo de aprendizado: nome de coluna só vai se todas as palavras são do livro; senão só o tipo ⚖️ D-242 (resolve B-4 e B-5 da 2ª revisão). Teste em `tests/test_f101.py`.

## F-102 V2 E8 — OCR em outros idiomas e fotos pela câmera (02/12/2026)
- "Idioma do documento" (Português, Inglês, Espanhol, Português + Inglês), lembrado por cliente; arquivos `eng`/`spa` (`@tesseract.js-data` 1.0.0, 4.0.0_best_int) em `vendor/ocr/lang`, com SHA-256 em `vendor/ocr/SHA256.txt` ⚖️ D-106.
- "Tirar fotos": câmera traseira, fila com miniaturas e X, "+ Adicionar foto", "Ler as fotos" (páginas de um documento, na ordem) e Fechar; sem câmera: "Não consegui abrir a câmera".
- Testes: `tests/test_f102.py` 4/4 (CA-370 tabela em inglês ≥ 95%, idioma lembrado, CA-371 câmera falsa, CA-372 sem permissão). Feito pelo coordenador em Opus (conversa do Galindo).

## F-135 Pendência da F-102 (02/12/2026)
- O cache do OCR no aparelho (`sw.js`) leva no nome a impressão de `vendor/ocr/SHA256.txt` (feita pelo `build.py`): arquivo de idioma novo = cache novo, o velho é apagado na ativação. Testes: `tests/test_f135.py` 3/3; OCR offline e service worker verdes.

## F-90 Selo de versão (02/12/2026)
- Canto de cima: "✓ Versão mais recente: data/hora" (VERSAO_DATA gravada pelo build.py); versão nova = botão "Nova versão disponível: atualizar"; sem internet = versão rodando + aviso. O sw.js deixa a conferência (`?conferir=`) ir direto à rede ⚖️ D-243. Testes: `tests/test_f90.py` 3/3.

## F-136 Destravar o aprendizado + Conhecimento de fábrica (03/12/2026)
- Causa da trava (sala de aula: nota 97,49 desde 01/12; em 02/12, 3 aprovadas em 1.079): (1) no `cerebro.py` (escola) a carga, que só cresce, passava por cima da correção firme da pessoa → oráculo D reprovava ~60% das aulas; (2) o próprio teste D media "antes" sem a pista "visita", que a escola já ensina ("Última Visita" = Outra) → reprovava aula boa.
- Correção: a resposta firme da pessoa nas mesmas pistas fica acima da melhor da escola no `cerebro.py` (escola) ⚖️ D-244; o `core.js` (app) já garantia isso pela memória do uso (provado no test_f136 com o código antigo) e a mesma regra nele piorou o CA312 (perguntas 33 → 62): ficou só na escola; teste D mede "antes" com as mesmas pistas. Oráculo TUDO OK; 24 aulas locais: o D não reprova mais.
- O que ainda limita: os 10 erros da prova fixa são datas com rótulos que a escola nunca viu (eventos/laboratório: "Serviço Pronto", "Retorno Combinado", "Check-in", "Desembarque", "Data do Pedido de Material"; 2 calados). Subir daqui pede matéria nova no gerador da escola.
- Config: "Conhecimento de fábrica: versão N (X aulas…)". Testes: `tests/test_f136.py` 4/4.

## F-138 Relatório com mais escrita (03/12/2026)
- Cada parte do Relatório ganha parágrafo em linguagem simples (`Core.cerebro.escrita`, livro `frases_do_relatorio`): abertura, números, comparação, destaques, atenção e "Para fechar"; também no Excel do app (macro fica para a V3, ⚖️ D-248). Espec. V2.20 (CA-424 a CA-431, ⚖️ D-245 a D-249); POP P-l. Testes: `tests/test_f138.py`.

## F-153 (04/12/2026, robô em Sonnet)
Feito: (a) abertura explica o app; (b) prazo padrão 24 h removido (sem prazo, sem cartões de prazo/atrasados); (c)(f) nome do tempo pelo par de colunas + linha "quem mede" (período, quantos); (d) quadro de tempo com seletor (faixa/dia/semana/mês/categoria) e situação; (e) linha de período nos blocos do alto do Painel. Falta: (e) no Relatório/Excel/blocos acompanhados e renomear o tempo; macro. Testes novos: tests/test_f153.py. CA326 (v2_e3) falha também no main (anterior a esta tarefa).

## F-152 (04/12/2026, robô em Sonnet) — parte 1
Montador em Config ("Montar indicador"): colunas como pecinhas (toque ou arraste), duas casas, opções com número real, nome sugerido/editável, quebra por categorias (lista), salva como conta. Teste `test_f152_montar_indicador_sem_formula` (número bate com Python). Falta (F-155): comparar valores de categoria, data+número no tempo, valor típico do tempo, gráficos na quebra, macro (V3).
