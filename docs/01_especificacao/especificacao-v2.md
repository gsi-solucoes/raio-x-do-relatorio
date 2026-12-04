# Raio X do Relatório — Especificação da versão 2.0 (o cérebro)

Versão 2.0 · 30/11/2026 · F-94 · **✅ portão 2 aprovado pelo Galindo em 30/11/2026** ("li tudo, tá tudo certo, pode meter bala e continuar"): as decisões ⚖️ D-100 a D-108 e as respostas provisórias de P-20 a P-23 valem como estão.
Fontes: concepção V2 (`docs/00_concepcao/concepcao-v2.md`, portão 1 aprovado em 30/11/2026), requisitos da tela
(`docs/pesquisa/descoberta-de-padroes/requisitos_tela.md`, 1 a 5 e 7 a 28; o 6 sai) e a prova do cérebro (F-93,
`docs/pesquisa/descoberta-de-padroes/resultado-f93-cerebro.md`).
Vale tudo que está em `especificacao.md` (v1.x), salvo onde este documento muda. A numeração nova não se mistura com a
antiga: critérios **CA-300 em diante**, decisões **D-100 em diante**, perguntas **P-20 em diante**.

## V2.0 O que entra e o que não entra
**Entra (concepção V2, seção 4):**
1. **O cérebro** (V2.1 a V2.3) e a **nova tela de colunas** (V2.4), que substitui a tela "Esta coluna é o quê?" (9a).
2. **Clientes ou contratos separados** (V2.5).
3. **Histórico de alterações** (V2.6).
4. **Compartilhar aprendizado com a GSI** (V2.7).
5. **OCR em outros idiomas** (V2.8).
6. **Fotos pela câmera, várias de uma vez** (V2.9).
7. **Regras criadas pelo próprio app** (pedido do Galindo de 30/11/2026, V2.3).

**Não entra:** a macro Excel para baixar fica para a V3 (o botão que gera o arquivo Excel continua). Também ficam de
fora: IA de fora, Gemini Nano, WebGPU, download de modelo e o requisito 6. Nada online: os arquivos da pessoa e o que o
app aprende não saem do aparelho, exceto quando a própria pessoa manda (V2.7).

## V2.1 O cérebro no app (`src/core.js`)
O mesmo desenho provado na F-93, passado de Python para JavaScript, sem biblioteca nova.

| Parte | No app |
|---|---|
| Olhos | O leitor atual (CSV/planilha/PDF/OCR → linhas) + a **fórmula R1–R23** (`formula.py` → `Core.formula`): mapa do arquivo, grupos, vizinhos e linha do tempo |
| Neurônios | `Core.cerebro.neuronios(grupo, mapa)`: as pistas da F-93 (cara do valor, repetição, preenchimento, decimais, centavos, apelido de categoria, palavras do rótulo sem as vazias, vizinhos, linha do tempo, ano) + o neurônio **regra** (resposta das 23 regras) + cruzamento entre relatórios (R22/R22b) como pista |
| Ligações | Tabela `pista → conclusão → força`, carregada da **carga de fora** (`src/memoria_carga.json`, gerada na sala de aula, embutida no `index.html` no build, como o core) somada à memória do uso (V2.2) |
| Raciocínio | Soma sinal × força. A certeza é a fatia do 1º colocado (softmax) |
| Senso crítico | (a) um papel de data por coluna; (b) a ordem no tempo tem que bater com a ordem natural (troca os papéis se o tempo for prova forte, senão pergunta); (c) um identificador por registro; (d) **discordou das regras, pergunta**, salvo rótulo já confirmado pela pessoa |
| Boca | Certeza ≥ 75% → "Já identifiquei sozinho"; abaixo → "Preciso da sua ajuda", sempre com a **conclusão pronta e a prova curta** (requisitos 17 e 18) |

Duas decisões por coluna: **tipo de campo** (Categoria, Código que identifica o registro, Código, Data, Tempo (duração),
Valor (R$), Número, Texto) e, se for data, **qual data é** (Abertura / pedido, Compra de material, Início do serviço, Fim
do serviço / executado, Encerramento / baixa, Previsão / programada, Nascimento, Competência / período, Outra).
O **livro de conceitos** (`src/livro_de_conceitos.json`) vem do protótipo e é lido antes de pensar.

## V2.2 Memória no aparelho
- **Curta:** o arquivo de agora (papéis já usados, conclusões tiradas). Some quando a tela fecha.
- **Longa, do uso (IndexedDB, por cliente, V2.5):**
  - O que a pessoa **confirma ou corrige** fica **firme**.
  - O que o app conclui sozinho fica **provisório**, com peso 0,3 ⚖️ D-100.
  - Guarda só o vocabulário (palavras do rótulo e dos vizinhos). As pistas gerais só a escola ajusta ⚖️ D-101.
  - Correção da pessoa: a conclusão certa sobe e a errada desce.
- **Config → "O que o Raio X aprendeu"**:
  - Contagem do que foi aprendido e lista das regras criadas (V2.3).
  - Botão **"Apagar o que aprendeu"**, com confirmação. Ele zera o uso e as regras criadas, mantém a carga de fora e não
    apaga os registros.
  - Texto fixo: "Fica só neste navegador."
- Backup (`Baixar backup`) leva a memória do uso. Restaurar traz de volta. Backup de outra versão sem memória continua
  funcionando.

## V2.3 Regras criadas pelo próprio app (auto-aprendizado, Galindo 30/11/2026)
O app cria regras novas sozinho a partir do que se repete nas confirmações:
- **Combinação** = palavras do rótulo (sem as vazias) + cara do valor + conclusão.
  Exemplo: "admissao" + data recente → Abertura / pedido.
- **Nasce provisória:** a mesma combinação confirmada pela pessoa em **3 arquivos diferentes**, sem nenhuma correção ⚖️ D-102.
  A regra vira uma pista nova com força inicial igual à do neurônio regra.
- **Vira firme** depois de mais 3 acertos sem correção.
- **Perde força** a cada correção da pessoa. Com **2 correções**, sai da lista.
- Na tela, conclusão tirada por regra criada mostra a prova "regra que aprendi: …".
- Em Config → "O que o Raio X aprendeu" → **Regras que aprendi**: lista com a frase da regra, quantas vezes acertou e
  **Apagar** em cada uma.
- **Limite:** um tipo de pista que o app nunca teve (exemplo: código de barras) continua precisando ser escrito uma vez
  na fábrica. As regras criadas só combinam pistas que ele já tem.

## V2.4 Nova tela de colunas (substitui a 9a; requisitos 1–5 e 7–28)
Aparece depois de carregar um formato que o app ainda não conhece, ou quando o cérebro tem dúvida.
- **Topo:** a planilha sendo montada na hora (req. 1), com um **×** no título de cada coluna para tirá-la. Acima dela, a
  lista "Colunas tiradas", com **Voltar** em cada uma (req. 23).
- **"Já identifiquei sozinho"** (certeza ≥ 75%): uma linha por coluna, no formato "Nome = tipo", com a prova curta e o
  botão **Corrigir**. Corrigir abre a mesma pergunta da outra lista (req. 17).
- **"Preciso da sua ajuda"**: só as dúvidas (grupo sem nome, células que não encaixam, data com certeza baixa, grupo
  raro). Cada pergunta vem com a **conclusão pronta** ("Parece X, porque …. Confere?") e os botões **Sim** /
  **Não, é…** (req. 18, 16b).
  - **Tipos oferecidos:** os 8 tipos da V2.1. Data tem o botão próprio **Compra de material**, separado de Abertura /
    pedido (req. 16a).
  - **Campo "Entra na planilha como:"** sempre visível e editável. Em data, vem preenchido pelo papel descoberto. O nome
    original do arquivo aparece como dica (req. 22).
  - **Explicação:** nome digitado com mais de 6 palavras vira explicação, e o app sugere um nome curto (req. 25a).
- **Registro inteiro em miniatura** em cada pergunta (req. 8, 9, 10, 11 e 15):
  - **O que mostra:**
    - O registro todo, no desenho original do arquivo, com a célula perguntada destacada.
    - O mesmo registro (pelo identificador) em todos os outros arquivos carregados. A data igual à perguntada fica em
      verde. Se o registro não aparece num arquivo, a tela diz isso.
  - **Como navegar:**
    - Abre com a folha inteira cabendo na janela.
    - A lupa (🔍+ / 🔍− / "ver o registro inteiro") aproxima e afasta a folha inteira.
    - A pessoa arrasta com o dedo ou o mouse.
    - O texto nunca é abreviado.
  - **Nome do registro:** vem do arquivo (rótulo do identificador + valor, exemplo "Pedido 9100"). Sem rótulo, "Registro N".
  - **Exemplos:** 3 por pergunta, escolhendo os que desempatam: registro em que a data bate com uma só data dos outros
    arquivos (req. 13).
- **Sem nenhum rótulo,** a tela escreve o raciocínio da linha do tempo ("vem ~2 dias depois de A e ~1h30 antes de B"),
  e quem calcula é o app (req. 12 e 18).
- **Resposta contra prova forte** (cruzamento ≥ 80% ou ordem no tempo em ≥ 90%): a tela mostra a prova e pergunta "Quer
  manter mesmo assim?", com os botões **Manter minha resposta** / **Usar a sugestão** (req. 14).
- **Caixas que abrem para baixo** (req. 5 e 26), com caixinhas de marcar, **Selecionar todas** e **Excluir**:
  - "Vazias ou só sujeira": traço, asterisco, pontuação ou um caractere repetido.
  - "Mesmo valor em todas as linhas".
  - "Quase vazios": preenchido em menos de 5% dos registros.
- **"Não pertence?":** células marcadas dentro de um grupo, com a pergunta "vai para o grupo X ou para um grupo novo?"
  (req. 3).
- **Consistência entre relatórios:** mesma informação com nome ou tipo diferente gera o aviso "No outro relatório você
  chamou de X / tratou como Y. Usar o mesmo?". O app propõe o mesmo nome para a mesma informação, para juntar tudo numa
  planilha só (req. 19, 24 e 25b).
- **Data sem nome com papel definido:** recebe o nome sugerido (exemplo "Início do serviço"), não "Grupo 2" (req. 25c).
- **Grupo de um trecho interno** (exemplo "Ordem de Serviço Relacionadas"): recebe o nome do título do trecho, exemplo
  "Tipo (OS relacionada)", em vez de "(2)" (req. 20b).
- **Vários arquivos de uma vez** fazem parte do fluxo normal: `Carregar relatório` aceita vários. O cruzamento roda antes
  das perguntas, e um grupo resolvido pelo cruzamento deixa de ser pergunta (req. 15 e 19).
- **Olhos:** melhorar a leitura de fichas com 4 células por linha (30 colunas não achadas na prova da F-93).
- **Ao confirmar:**
  - O formato fica lembrado, como hoje (CA-91).
  - As respostas viram memória do uso (V2.2).

## V2.5 Clientes ou contratos separados
- **No topo, o seletor "Cliente ▾"**:
  - Traz a lista dos clientes, **+ Novo cliente** e **Renomear**.
  - Cada cliente tem uma **aba de cor própria**, dentro da paleta do app (8 cores, a próxima livre) ⚖️ D-103.
  - Cliente apagado pede confirmação digitando o nome.
- **Cada cliente tem os seus:** relatórios, nome, logo, metas, indicadores, layout do painel, contas, formatos lembrados,
  memória do uso, regras criadas e backup. Nada vaza de um cliente para outro.
- **Na primeira abertura da V2**, tudo o que já existe vira o cliente da Config atual. Se não houver nome, ele se chama
  "Meu cliente". Nada se perde.
- **O backup sai por cliente.** "Baixar backup de todos" faz um arquivo com todos os clientes.

## V2.6 Histórico de alterações
- **O que guarda:** a cada carga que muda um registro já existente, uma linha com data e hora da carga, nome do
  arquivo, identificador do registro, campo, valor antigo e valor novo. Registro novo entra como "novo" (sem uma linha
  por campo).
- **Onde se vê:** na janela de um registro, o botão **Exibir histórico** mostra o histórico dele. No Painel,
  **Histórico de alterações** mostra tudo, com filtro de período e de campo.
- **Excel:** a aba "Histórico" leva as mesmas colunas, quando a pessoa marcar "Incluir histórico" em `Exportar arquivo`.
- **Limite:** 200 mil linhas por cliente. Passou disso, as mais antigas saem, com aviso ⚖️ D-104. O backup leva o
  histórico.

## V2.7 Compartilhar aprendizado com a GSI
- **O botão:** Config → "O que o Raio X aprendeu" → **Compartilhar aprendizado com a GSI**. Ele gera o arquivo
  `aprendizado_RaioX_AAAA-MM-DD.json` e abre o e-mail da pessoa (`mailto:solucaogsi@gmail.com`) com assunto e texto
  prontos, pedindo para anexar o arquivo baixado ⚖️ D-105. O app não tem servidor, então o envio é sempre feito pela pessoa.
- **O que vai no arquivo:**
  - A memória do uso **sem os valores**: só pistas, conclusões e forças, com as palavras dos rótulos.
  - As regras criadas.
  - Os formatos lembrados (nomes de colunas e tipos).
  - A versão do app.
- **O que nunca vai:** registros, valores de célula, nomes de pessoas que estejam nos dados, nome ou logo do cliente.
- **Antes de mandar,** a tela mostra o conteúdo do arquivo em texto e pergunta "É isso que vai?".
- **Na GSI,** o arquivo entra na sala de aula como matéria nova, depois de conferido (fábrica).

## V2.8 OCR em outros idiomas
- **Na leitura de imagem ou PDF escaneado,** aparece o campo "Idioma do documento": Português (padrão), Inglês,
  Espanhol ou Português + Inglês.
- Os arquivos de idioma do OCR vêm no próprio app e ficam guardados para uso offline. Nada é baixado de outra origem ⚖️ D-106.
- O idioma escolhido fica lembrado por cliente.

## V2.9 Fotos pela câmera, várias de uma vez
- **Botão "Tirar fotos"** (câmera traseira no celular) abre a fila de fotos:
  - Miniaturas com **X** para retirar cada uma.
  - **+ Adicionar foto** e **Fechar** (X).
  - **Ler as fotos** manda todas pelo OCR, na ordem, como páginas de um mesmo documento.
- Sem câmera ou sem permissão, aparece o aviso "Não consegui abrir a câmera" e o caminho normal de escolher arquivo
  continua funcionando.
- As fotos não ficam guardadas: depois de lidas, saem da memória.

## V2.10 Sala de aula e carga de fora (fábrica, fora do app)
- **A escola é a 3ª bancada da oficina** (`gsi-oficina/sala-de-aula/`):
  - `gerador.py` cria planilhas fictícias com gabarito.
  - `aula.py` treina o cérebro e grava a carga.
- **Matéria nova** (ramo, rótulo, formato, ou aprendizado compartilhado pela V2.7 e conferido) entra no gerador, e a
  carga é refeita.
- **A carga só substitui a do app se passar no oráculo** (CA-301 a CA-304) **e** não piorar a prova fixa da sala de aula
  (nota, perguntas e erros calados).
- **A carga tem versão** (`versao`, `aulas`). O app mostra em Config "Conhecimento de fábrica: versão N".
- **Aula sem parar (Galindo, 30/11/2026: "depois de criado, colocar o cérebro pra ficar o dia todo aprendendo sem parar"):** depois da E1, a sala de aula roda **em ciclo contínuo, o dia todo**: gera exercícios novos e variados, treina, passa na prova fixa e no oráculo, e só então grava uma carga nova (versão + 1). Carga que não melhora ou piora é descartada, com registro. ⚖️ D-109 (provisório): roda no runner da VM (`gsi`), com prioridade baixa e teto de CPU/memória para não atrapalhar os outros projetos da VM, um ciclo atrás do outro, com relatório diário (aulas, nota, versão da carga) na Diretoria; a carga nova chega ao app pelo `main` do projeto, com a suíte verde. Tarefa F-103.

## V2.11 Segurança (soma à seção 10)
- **Memória, regras criadas e histórico:** são dados do aparelho, separados por cliente, e nada disso vai para fora (CSP
  `connect-src 'self'`, como hoje).
- **Rótulos e valores vindos do arquivo:** sempre entram como texto, na tela de colunas, na miniatura, no histórico e na
  lista de regras.
- **Arquivo de aprendizado (V2.7):** um teste garante que nenhum valor de célula dos dados de teste aparece nele.
- **Carga de fora e livro de conceitos:** são JSON lidos com `JSON.parse`, sem `eval`. Carga com formato errado é
  rejeitada e o app segue só com as regras.
- **Câmera:** só abre quando a pessoa toca no botão. A permissão é do navegador.

## V2.12 Critérios de aceite
**Dados:** `tests/dados/v2/`, gerados por uma **cópia** do gerador da sala de aula com semente fixa
(`tests/gerar_dados_v2.py`; regra da oficina: copiar, nunca compartilhar): `prova_*.csv` (ramos de prova) com
`gabarito.json`, os arquivos fictícios do protótipo (`lote1`, `lote-serio`, `familia`) e `cruzar_a.csv` + `cruzar_b.csv`
(mesmos registros, nomes diferentes). Relógio fixo em 30/11/2026 12:00.
"Oráculo" = gabarito do gerador ou conta feita no próprio teste.

**E1 — cérebro no core (Node, sem tela)**
- CA-300: `Core.formula` dá os mesmos grupos, registros e papéis de data que `formula.py` nos 14 arquivos fictícios
  (gabarito tirado do Python e guardado em `tests/dados/v2/formula_esperada.json`).
- CA-301: **dia zero** (sem carga e sem uso): o cérebro concorda com as regras em todos os arquivos fictícios (oráculo A
  da F-93).
- CA-302: com a carga: nenhuma data que as regras acertam no `gabarito_datas` fictício vira erro calado (oráculo B).
- CA-303: nos 40 arquivos `prova_*`, com a carga do app: nota ≥ 95%, erros sem perguntar ≤ 1%, perguntas ≤ 12% das
  conclusões.
- CA-304: a carga com formato errado (ou ausente) faz o app seguir com as regras (resultado do CA-301), sem erro na tela.
- CA-305: arquivo com duas colunas de código que não se repetem → só a primeira é "Código que identifica o registro".
- CA-306: duas datas cuja ordem no tempo contradiz os papéis (≥ 90% dos registros) → os papéis são trocados e a prova
  diz "a ordem no tempo não batia".
- CA-307: 2.000 linhas × 10 colunas → o cérebro decide em ≤ 1 s em notebook comum (medido no CI).

**E2 — memória do uso e regras criadas**
- CA-310: a pessoa corrige o papel de uma data. No próximo arquivo com o mesmo rótulo, o app usa a correção sem
  perguntar.
- CA-311: "Apagar o que aprendeu" + confirmar → o mesmo arquivo volta a ter exatamente as perguntas do dia zero. Os
  registros continuam.
- CA-312: lote de 15 arquivos de prova respondido → num lote novo dos mesmos ramos, há menos perguntas que antes (como
  na F-93: 14 → 10).
- CA-313: a mesma combinação confirmada em 3 arquivos diferentes → aparece em "Regras que aprendi" como provisória. Com
  mais 3 acertos, vira firme. Com 2 correções, some.
- CA-314: `Baixar backup` → `Apagar todos os dados` → `Restaurar backup` traz de volta a memória do uso e as regras
  criadas. Backup antigo (v1, sem memória) restaura sem erro.

**E3 — tela de colunas, parte 1**
- CA-320: arquivo de prova carregado → "Já identifiquei sozinho" lista as colunas com certeza ≥ 75%, cada uma com prova
  e **Corrigir**. "Preciso da sua ajuda" lista só as outras. A soma das duas é igual ao número de colunas.
- CA-321: cada pergunta traz "Parece X" com X = conclusão do cérebro e os botões **Sim** / **Não, é…**. Com **Sim**, a
  coluna entra na planilha montada com esse tipo.
- CA-322: o campo "Entra na planilha como:" muda o título na planilha montada. Passando o mouse, aparece o nome original.
- CA-323: o **×** tira a coluna da planilha montada e ela aparece em "Colunas tiradas". **Voltar** a devolve.
- CA-324: colunas só com "-", "*" ou vazias vão juntas para a caixa "Vazias ou só sujeira". **Selecionar todas** +
  **Excluir** tira todas num clique.
- CA-325: data com o papel **Compra de material** disponível e separado de Abertura / pedido.
- CA-326: resposta que contradiz prova forte → aparece "Quer manter mesmo assim?". **Manter minha resposta** guarda a
  resposta e **Usar a sugestão** guarda a sugestão.
- CA-327: nome com mais de 6 palavras digitado em "Entra na planilha como:" → vira explicação, e o campo mostra o nome
  curto sugerido.

**E4 — tela de colunas, parte 2 (registro inteiro e vários arquivos)**
- CA-330: a pergunta mostra o registro inteiro em miniatura, com a célula perguntada destacada. Abre com a folha inteira
  visível, e 🔍+ aproxima.
- CA-331: `cruzar_a.csv` + `cruzar_b.csv` carregados juntos → a miniatura mostra o mesmo registro nos dois, com a data
  igual em verde. Registro ausente num deles → aparece "não aparece em cruzar_b.csv".
- CA-332: o grupo de `cruzar_b` com conteúdo igual (≥ 80%) a um grupo com nome de `cruzar_a` fica resolvido sem
  pergunta, com a prova "igual a X em N de M".
- CA-333: mesma informação com nome diferente nos dois arquivos → aviso "No outro relatório você chamou de X. Usar o
  mesmo?".
- CA-334: em 390 px de largura, a miniatura não cria rolagem horizontal na página (a folha arrasta dentro da janela).

**E5 — clientes separados**
- CA-340: **+ Novo cliente** "Cliente B" → painel vazio. Voltar para o "Meu cliente" → tudo como antes. Cada aba tem cor
  diferente.
- CA-341: correção da memória feita no Cliente B não muda as perguntas no "Meu cliente".
- CA-342: dados v1 existentes → ao abrir a V2, viram um cliente só, com a mesma contagem de registros.

**E6 — histórico**
- CA-350: carregar `vendas.csv` e depois uma versão com 3 valores mudados → o histórico tem 3 linhas, com campo, valor
  antigo e valor novo iguais ao oráculo. **Exibir histórico** no registro mostra a linha dele.
- CA-351: `Exportar arquivo` com "Incluir histórico" → o Excel tem a aba "Histórico" com as mesmas linhas.

**E7 — compartilhar aprendizado**
- CA-360: o arquivo gerado não contém nenhum valor de célula dos arquivos carregados (busca de cada valor no JSON = 0).
  Contém pistas, conclusões e regras.
- CA-361: o link de e-mail é `mailto:solucaogsi@gmail.com`, com assunto e corpo prontos.

**E8 — OCR em outros idiomas e câmera**
- CA-370: imagem de teste em inglês com "Idioma do documento" = Inglês → texto lido = oráculo (≥ 95% das palavras).
  Nenhuma requisição a outra origem.
- CA-371: com câmera falsa do navegador, 3 fotos na fila → **X** em uma → **Ler as fotos** lê 2 páginas, na ordem.
- CA-372: sem permissão de câmera → aparece "Não consegui abrir a câmera" e escolher arquivo continua funcionando.

**Todas as etapas:** CA-02 (nada de outra origem), CA-100 (texto do arquivo nunca vira HTML), suíte v1 inteira verde.

## V2.13 Etapas de construção (uma tarefa por etapa, nesta ordem)
| Etapa | O que faz | Critérios | Modelo |
|---|---|---|---|
| E1 | Fórmula e cérebro no `core.js`, carga e livro embutidos no build, dados v2 | CA-300 a 307 | forte (arquitetura) |
| E2 | Memória do uso, "Apagar o que aprendeu", regras criadas, backup | CA-310 a 314 | forte |
| E3 | Tela de colunas, parte 1 | CA-320 a 327 | normal |
| E4 | Registro inteiro, lupa, vários arquivos, consistência, olhos nas fichas | CA-330 a 334 | normal |
| E5 | Clientes separados (com a migração da v1) | CA-340 a 342 | forte (migração de dados) |
| E6 | Histórico de alterações | CA-350 a 351 | normal |
| E7 | Compartilhar aprendizado | CA-360 a 361 | normal |
| E8 | OCR em outros idiomas e câmera | CA-370 a 372 | normal |
| E5b | Tabelas e colunas pelo uso (V2.16, pedido do Galindo 01/12) | CA-380 a 383 | normal |
| E5c | Barra de progresso e tempos relacionados ao registro (V2.17, Galindo 01/12) | CA-390 a 394 | forte |
Cada uma segue a ordem: Testador → Construtor → suíte → Revisor → main → POP. A V2 entra na linha depois das F-85 a
F-89 (combinado na concepção), salvo ordem do Galindo.

## V2.16 Tabelas e colunas pelo uso (Galindo, 01/12/2026, homologação do relatório de O.S.)
Pedido do Galindo ao usar o app com o relatório real (prints de 01/12/2026). Vale para a versão web.
1. **Rolagem nas tabelas:** toda tabela do app (janela do painel ao clicar num quadro, "Registros", planilha montada,
   miniatura, relatório na tela) fica num quadro de altura limitada com a **barra vertical e a barra horizontal sempre
   visíveis no próprio quadro** (a horizontal não pode ficar só no fim do conteúdo). Cabeçalho fixo ao rolar.
2. **Nome da coluna depois de confirmar:** em "Registros" o título de cada coluna pode ser renomeado (clique no título →
   campo → Enter). O nome novo vale em todo o app (painel, relatório, Excel, PDF, filtros) e fica no formato lembrado,
   valendo para os próximos arquivos do mesmo formato. Ex.: "Ordem de Serviço · 2" → "Descrição do serviço".
3. **Ordem automática das colunas** (tabelas e o que é mostrado por coluna): 1º o código que identifica o registro;
   2º a data (e hora) de abertura/pedido; depois as outras datas na ordem natural do tempo (livro de conceitos);
   depois as demais colunas na ordem do arquivo; **as colunas mais vazias por último** (mais de 50% sem valor, da mais
   cheia para a mais vazia). No painel, os quadros "Sem valor em …" seguem a mesma ordem das colunas (mais vazios por
   último). A ordem que a pessoa escolher (item 4) vale mais que a automática.
4. **Arrumar as colunas em "Registros":** arrastar o título para mudar a coluna de lugar (e botões ◀ ▶ para quem não
   arrasta, inclusive no celular); **×** no título tira a coluna (esconde em todo o app; o dado não é apagado; volta
   pela Config → Editar ou "Mostrar colunas tiradas"). Ordem, nomes e colunas tiradas ficam no formato lembrado, por
   cliente, e entram no backup.
- ⚖️ D-180 tirar coluna esconde, não apaga; ⚖️ D-181 a ordem manual vence a automática; ⚖️ D-182 "mais vazia" = mais de
  50% sem valor.
- CA-380: com o relatório de O.S. em ficha (fictício), a janela de um quadro do painel e "Registros" mostram as duas
  barras de rolagem no quadro sem rolar até o fim (o quadro tem `overflow: auto` e altura limitada; a barra horizontal
  fica dentro da área visível do quadro).
- CA-381: renomear "Ordem de Serviço · 2" para "Descrição do serviço" em "Registros" → o nome aparece no painel, no
  relatório e no Excel gerado; carregar outro arquivo do mesmo formato → já vem com o nome novo.
- CA-382: arquivo com colunas na ordem [Setor, Data Final, Código, Data Pedido, Observações(90% vazia), Tipo] →
  "Registros" mostra [Código, Data Pedido, Data Final, Setor, Tipo, Observações].
- CA-383: arrastar (ou ◀ ▶) a coluna "Tipo" para a 2ª posição → a ordem fica e vale depois de recarregar; × em
  "Setor" → some de "Registros", do painel e do Excel; "Mostrar colunas tiradas" → volta.

## V2.17 Barra de progresso e tempos relacionados ao registro (Galindo, 01/12/2026)
1. **Barra de progresso ao carregar:** enquanto um arquivo é lido (CSV, Excel, PDF, imagem com OCR, zip, vários
   arquivos), aparece uma barra com a porcentagem e o nome do arquivo ("Lendo vendas.csv — 42%"); some ao terminar.
   Para arquivo que lê em menos de meio segundo, pode nem aparecer. A tela não congela enquanto a barra anda.
2. **Tempos relacionados ao registro:** toda conta de tempo entre duas datas do mesmo registro (ex.: Data Pedido →
   Data Final, Data Inicial → Data Final) é mostrada **ligada ao registro e às colunas de categoria dele**:
   - o título diz de onde vem: "Tempo entre Data Pedido e Data Final (por Ordem de Serviço)";
   - o painel mostra o mesmo tempo **por cada categoria relacionada** que o registro tem (ex.: por Funcionário, por
     Especialidade, por Setor, por Tipo): média, mediana, maior e quantos registros, em quadros com o nome da relação
     ("Tempo de atendimento por Especialidade");
   - ao abrir um quadro de tempo (clique), a lista mostra, para cada registro: o código, as duas datas, o tempo e as
     colunas de categoria daquele registro (quem, qual especialidade, qual setor);
   - categoria = coluna de texto com valores que se repetem (o cérebro já sabe o tipo); coluna de código único,
     descrição longa e coluna quase vazia (>50% sem valor) não viram relação;
   - os nomes vêm das colunas (renomeáveis, V2.16), e o título do quadro também pode ser renomeado.
3. **Toda informação ligada ao registro (não só tempo; Galindo 01/12):** todo quadro, número, barra ou gráfico do
   painel e do relatório diz **a que se refere**: a unidade contada ("O.S." = nome do registro, que vem da coluna que
   identifica) e a coluna de origem — ex.: "51 O.S. sem valor em Localidade", "Por Tipo (contando O.S.)",
   "Mais antigo em aberto: O.S. 279074, Data Pedido 02/10/2026". Ao abrir qualquer quadro, a lista traz o código do
   registro e as colunas de categoria dele (as mesmas relações do item 2), para a pessoa ver de qual O.S., de quem, de
   qual especialidade e de qual setor é cada valor. O nome do registro ("O.S.", "pedido", "contrato") é tirado do
   título da coluna que identifica e pode ser renomeado na Config.
- CA-394: no relatório de O.S. fictício, o quadro "Sem valor em Localidade" diz "O.S." e, ao abrir, cada linha traz o
  código da O.S. e o Funcionário, a Especialidade e o Setor dela; "Mais antigo em aberto" mostra o código da O.S.
- ⚖️ D-197 relação = colunas de categoria do mesmo registro (até 6 por tempo, as mais preenchidas primeiro);
  ⚖️ D-191 barra só depois de 0,5 s; ⚖️ D-192 tempo negativo (data final antes da inicial) não entra na média e aparece
  contado como "datas invertidas".
- CA-390: arquivo de 200 mil linhas → durante a leitura aparece uma barra com "%" que cresce até 100 e some ao fim;
  a página continua respondendo (um clique em outra aba funciona durante a leitura).
- CA-391: relatório de O.S. fictício com Data Pedido, Data Final, Funcionário, Especialidade, Setor → o painel tem
  "Tempo entre Data Pedido e Data Final" e os quadros por Funcionário, por Especialidade e por Setor, com média,
  mediana, maior e contagem certas (oráculo calculado no teste).
- CA-392: clicar no quadro de tempo → a lista traz, por O.S., o código, as duas datas, o tempo e o Funcionário, a
  Especialidade e o Setor daquela O.S.
- CA-393: coluna "Descrição" (texto longo, quase sem repetição) e coluna 90% vazia não aparecem como relação;
  registro com data final antes da inicial não entra na média e é contado em "datas invertidas".
- **Nota (V2.18, F-119):** os títulos "Tempo entre X e Y" dos itens acima foram **trocados pelo nome do intervalo**
  ("Tempo até resolver (por Ordem de Serviço)", "Tempo de atendimento por Especialidade"; ver V2.18 item 3). O quadro
  geral "Tempo entre duas datas" (com os dois seletores) continua com esse nome. A ⚖️ D-194 (um par só) deixa de valer:
  agora entram todos os intervalos que fazem sentido.

## V2.18 Segunda volta do cérebro: o registro inteiro (Galindo, 01/12/2026, por voz; F-119)
Evolução da V2.17. A 1ª volta (V2.1, concepção V2 seção 2) classifica **célula a célula**. A 2ª volta roda as mesmas 5
partes (age → lembra → pensa → entrega → guarda) sobre o **registro inteiro já classificado** (a O.S. como um todo).
1. **Data e hora na mesma célula.** Coluna de data em que pelo menos metade dos valores preenchidos traz hora diferente
   de 00:00 vira **um par**: o campo **Data** (o nome de sempre) e o campo **Hora** ao lado ("Data Pedido" → "Hora
   Pedido"; "Data/Hora Abertura" → "Hora Abertura"; sem a palavra "Data" → "Hora de <nome>"). Os dois são **o mesmo
   momento**: em "Registros" e nas listas, a Data mostra só o dia e a Hora só "hh:mm"; cada um pode ser renomeado,
   mudado de lugar e tirado (V2.16) separadamente; tirar a Hora faz a Data voltar a mostrar dia e hora. Toda conta de
   tempo usa o par junto (dia + hora). A Hora não é guardada duas vezes: sai do momento guardado na Data.
2. **2ª volta: o papel de cada data (momento do registro).** Para cada coluna de data o cérebro decide o papel no
   andamento do registro — **Abertura** (abertura/solicitação/pedido), **Início** (início do serviço), **Fim**
   (fim/conclusão/encerramento) ou **Outra** (previsão/prazo fica fora das contas de tempo) — somando as pistas:
   a) **rótulo e vocabulário** (livro de conceitos, `momentos_do_registro`); b) **ordem das datas no registro** (em
   quase todos os registros A vem antes de B ⇒ A é anterior); c) **andamento**: data que só existe quando o registro
   está concluído (preenchida nos concluídos e vazia nos em aberto) = Fim; d) **senso crítico**: abertura não vem
   depois do fim; se o rótulo desmente a ordem, vale a ordem e a certeza cai (pergunta). Com **nomes neutros**
   ("Data 1", "Data 2", "Data 3") só a ordem e o andamento decidem: a primeira é Abertura, a última é Fim, a do meio é
   Início.
3. **Nome do INTERVALO, não das datas** (regra do Galindo). Abertura → Início = **"Tempo de atendimento"**; Início →
   Fim = **"Tempo trabalhado"**; Abertura → Fim = **"Tempo até resolver"**; outro par = "Tempo de <A> até <B>". Com 2
   momentos, 1 intervalo; com 3 ou mais, **os pares seguidos e o primeiro → último** (todas as contas que fazem
   sentido). Cada intervalo tem o quadro principal "<Nome> (por <coluna que identifica>)" e os quadros por relação
   "<Nome> por <Categoria>" (mesmas regras da V2.17: média, mediana, maior, contagem, datas invertidas, lista ao
   tocar). Abaixo do título, a origem: "de <A> até <B>". O intervalo de atendimento traz o KPI **"Tempo médio de
   atendimento"**.
4. **Boca (entrega) e aprendizado.** Cada intervalo diz **"Já identifiquei sozinho"** (certeza ≥ 75%, ⚖️ D-107) com o
   botão **"Por que esse nome"** (as pistas: rótulo, ordem, andamento) ou **"Preciso da sua ajuda"** com a conclusão
   pronta e **"É isso?"** (Sim / Não, renomear). A resposta **vira aprendizado**: fica no relatório (formato lembrado,
   entra no backup) e na próxima carga o intervalo já vem confirmado, sem perguntar. Todo nome de intervalo é
   **renomeável** ("Renomear") e o nome novo vale para o quadro principal e os quadros por relação.
5. **O que dá para tirar (relatórios e indicadores com nome).** O painel mostra o quadro **"O que dá para tirar deste
   relatório"**: a lista, com nome, dos indicadores que o registro inteiro permite (os intervalos; o KPI de
   atendimento; "<Nome> por <Categoria>" para cada relação; "Em aberto há mais tempo" se há situação; "Entrada por
   mês" se há abertura; "Sem valor em …" se há coluna incompleta).
6. **Cabeçalho × valor (2ª volta corrigindo a 1ª)** — em ficha (cabeçalho da O.S. × linhas de serviço por
   colaborador), confirma que "Colaborador" é coluna e "Alessandro" é valor dela e corrige a 1ª volta se o todo
   desmentir; datas por colaborador = trabalho (Início/Fim do trabalho de cada um). **Fica para a próxima parte
   (F-119b)**: depende da tela de colunas (V2.4) e da ficha; nesta parte entram 1 a 5.
7. **Ensino (d).** Papéis das datas, nomes dos intervalos e tipos de relatório entram no **livro de conceitos**
   (`momentos_do_registro`, `intervalos`, `relatorios_do_registro`). Os exercícios com gabarito na **sala de aula da
   oficina** (`gsi-oficina`) são tarefa separada (F-119c).
- ⚖️ D-199 par data+hora: metade ou mais dos valores com hora ≠ 00:00; a Hora é calculada da Data (não é guardada à
  parte); a Data mantém o nome original.
- ⚖️ D-200 papéis por ordem: A antes de B quando isso vale em pelo menos 80% dos registros que têm as duas; datas
  neutras: primeira = Abertura, última = Fim, meio = Início; previsão/prazo fica fora dos intervalos.
- ⚖️ D-201 andamento: "só existe quando concluído" = preenchida em pelo menos metade dos concluídos e em no máximo 10%
  dos em aberto (com 3 ou mais em aberto).
- ⚖️ D-202 certeza: rótulo + ordem de acordo = 90%; ordem + andamento = 85%; rótulo coerente sem a ordem = 80%; só a
  ordem = 65% (pergunta); rótulo desmentido pela ordem = 40% (pergunta, com o aviso do senso crítico). A certeza do
  intervalo é a menor das duas datas.
- ⚖️ D-203 nomes: "Tempo até resolver" (a fala "tempo em aberto / tempo até resolver"; um nome só no título); outro par
  = "Tempo de A até B"; nome repetido entre intervalos ganha "(até <B>)".
- ⚖️ D-204 aprendizado do intervalo fica no relatório (por cliente, no backup); "Sim" = confirmado; renomear =
  confirmado com o nome novo.
- CA-395 (data+hora): O.S. fictícia com "Data/Hora Abertura" ("dd/mm/aaaa hh:mm") → "Registros" mostra "Data/Hora
  Abertura" só com o dia e, ao lado, "Hora Abertura" com "hh:mm"; renomear "Hora Abertura" para "Hora do chamado" vale
  e, carregando o mesmo arquivo de novo, não aparece outra coluna de hora; tirar a coluna de hora → a Data volta a
  mostrar dia e hora; o tempo de atendimento usa dia + hora (oráculo em horas, ±0,5 h).
- CA-396 (nomes neutros): colunas "Data 1", "Data 2", "Data 3" (na ordem do arquivo trocada: 3, 1, 2) com Situação →
  o painel mostra "Tempo de atendimento" (Data 1 → Data 2), "Tempo trabalhado" (Data 2 → Data 3) e "Tempo até
  resolver" (Data 1 → Data 3), com média, mediana, maior e contagem certas (oráculo).
- CA-397 (rótulos): "Data Abertura", "Data Início", "Data Conclusão" → os três intervalos com "Já identifiquei
  sozinho"; "Por que esse nome" cita o rótulo e a ordem; o quadro de atendimento traz "Tempo médio de atendimento".
- CA-398 (senso crítico e ajuda): "Data Abertura" que vem DEPOIS de "Data Encerramento" em todos os registros → o
  intervalo vem com "Preciso da sua ajuda" e "É isso?"; responder "Sim" → recarregar a página e carregar de novo:
  sem a pergunta (aprendizado). "Renomear" para "Prazo de entrega" → título do quadro principal e dos quadros por
  relação mudam e ficam depois de recarregar.
- CA-399 (andamento): duas datas neutras "Data A" e "Data B" em que "Data B" só existe nas O.S. concluídas → "Data B"
  é Fim ("Tempo até resolver") e "Por que esse nome" cita que ela só existe quando a O.S. está concluída.
- CA-400 (V2.17 trocada): no relatório de O.S. da V2.17 (Data Pedido, Data Final) o quadro principal é "Tempo até
  resolver (por Ordem de Serviço)" e não existe quadro "Tempo entre Data Pedido e Data Final".
- CA-401 (o que dá para tirar): com Data Abertura, Data Início, Data Conclusão, Funcionário e Situação → o quadro
  "O que dá para tirar deste relatório" lista "Tempo de atendimento", "Tempo trabalhado", "Tempo até resolver",
  "Tempo médio de atendimento", "Tempo trabalhado por Funcionário" e "Em aberto há mais tempo".
- CA-402 (núcleo): `Core.momentos` com 2 datas neutras e ordem 100% → [Abertura, Fim], certeza 65%; com rótulos de
  acordo → 90%; com abertura depois do fim → 40% e aviso; `Core.intervalos` com 3 momentos → 3 intervalos com os
  nomes certos.

### V2.18b (F-125, 02/12/2026): aprendizado do intervalo no cérebro e macro Excel
8. **Aprendizado também na memória do cérebro.** "Sim" e "Renomear" de um intervalo, além de ficarem no relatório
   (D-204), vão para a memória do cérebro do cliente (a mesma do "O que o Raio X aprendeu", que entra no backup). Em
   **outro relatório** do mesmo cliente com as mesmas duas colunas de data (nomes iguais, sem diferença de acento e
   maiúscula), o intervalo já vem **confirmado**, com o nome aprendido e a frase "Nome confirmado por você em outro
   relatório". Outro cliente não herda. O relatório vale primeiro (o que foi dito nele ganha da memória).
9. **Macro Excel (Excel 2016):** a data guarda a hora quando o arquivo traz; coluna de data com hora (D-199) sai na aba
   "Registros" do relatório como par: a Data com o dia ("dd/mm/aaaa") e, ao lado, a Hora ("hh:mm", nome pela mesma
   regra da tela). A aba "Indicadores" ganha os **intervalos com nome** (mesmas regras da V2.18, itens 2 e 3, pelo
   rótulo e pela ordem; o andamento e o aprendizado ficam só na versão web): para cada intervalo, as linhas
   "<Nome> | Média (horas) · de <A> até <B>", "Mediana (horas)", "Maior (horas)", "Registros com as duas datas" e, se
   houver, "Datas invertidas (fora da média)"; o de atendimento traz também "Tempo médio de atendimento". As contas
   usam dia + hora.
- ⚖️ D-205 memória do intervalo no cérebro: chave = os dois nomes de coluna normalizados (sem acento, maiúsculas,
  espaços simples); até 100 intervalos por cliente (o mais antigo sai); nome até 200 letras, sem aspas e sem caracteres
  invisíveis; a memória do relatório (D-204) ganha da do cérebro.
- ⚖️ D-206 macro: a Hora só aparece no relatório (aba "Registros"); na aba "Dados" a data fica com dia e hora no mesmo
  valor (formato "dd/mm/aaaa hh:mm"); papéis na macro só por rótulo e ordem (80%, D-200), sem andamento.
- ⚖️ D-207 macro: tempos em horas com 2 casas (número, não texto), para a planilha somar e ordenar.
- CA-403 (memória): no cliente X, relatório 1 com "Data Abertura" e "Data Encerramento" invertidas → "Sim" no "É
  isso?"; um relatório 2 do mesmo cliente (outra coluna de código, outro arquivo) com as mesmas datas → o intervalo vem
  sem "Preciso da sua ajuda", com "Nome confirmado por você em outro relatório"; "Renomear" no relatório 1 para
  "Prazo de entrega" → o relatório 2 carregado depois mostra "Prazo de entrega"; no cliente Y o mesmo arquivo pergunta.
  Núcleo: `Core.cerebro.aprendeIntervalo` / `intervaloAprendido` respeitam o teto e recusam nome com aspas.
- CA-404 (macro, data+hora): O.S. fictícia com "Data/Hora Abertura" e "Data Início" com hora → aba "Registros" com
  "Data/Hora Abertura" (dia) e "Hora Abertura" ("hh:mm") ao lado, valores certos.
- CA-405 (macro, intervalos): O.S. fictícia com "Data Abertura", "Data Início", "Data Conclusão" (com hora) → aba
  "Indicadores" com "Tempo de atendimento", "Tempo trabalhado", "Tempo até resolver" (média, mediana, maior e
  contagem certas, ±0,05 h) e "Tempo médio de atendimento"; datas neutras "Data 1/2/3" na ordem trocada dão os mesmos
  nomes pela ordem.

### V2.18c (F-126, 02/12/2026): linhas do registro e cabeçalho × valor (2ª volta corrigindo a 1ª)
Detalha o item 6 da V2.18. Hoje, numa ficha (cabeçalho da O.S. + linhas de serviço), os valores de cada linha de serviço
chegam juntos numa célula ("ANA; BRUNO", "01/09/2026 09:00; 01/09/2026 13:00"), então a data de cada colaborador não
vira data e não há conta de tempo por colaborador. E a 1ª volta às vezes troca cabeçalho por valor (numa ficha com
título "ORDEM DE SERVIÇO" em cima, os rótulos "O.S.", "Abertura", "Cliente", "Situação" viram **valores** de colunas
"ORDEM DE SERVIÇO · 1..4").
10. **Linhas do registro (o modelo).** Na ficha (jeito "formula", V2.4), cada valor que a fórmula lê guarda a linha do
    arquivo de onde veio. A 2ª volta separa as colunas do registro em dois tipos:
    a) **coluna do cabeçalho**: um valor por registro (O.S., Abertura, Cliente, Situação);
    b) **coluna da linha**: em pelo menos 2 registros traz 2 ou mais valores, cada um numa linha diferente do arquivo
       (Colaborador, Início, Fim).
    Colunas da linha que aparecem nas mesmas linhas do arquivo formam **uma tabela de linhas** (Colaborador + Início +
    Fim); duas tabelas que nunca dividem linha do arquivo ficam separadas (ex.: serviços e materiais). Cada linha da
    tabela é **uma linha do registro**: os valores ficam **alinhados pela linha do arquivo** (linha sem "Fim" fica com Fim
    vazio; nada escorrega para a linha de baixo). A ordem das linhas é a ordem da ficha.
11. **Gravação das linhas (sem mudar o registro).** Ao confirmar a ficha, além do conjunto dos registros (que continua
    como hoje, com "a; b" para leitura), o Raio X grava o conjunto **"<conjunto> · linhas"**: uma linha do registro por
    registro guardado, com código **"<código do registro> · <n>"** (n = posição da linha na ficha), a coluna
    **"Registro"** (código do registro, tipo Código) e as colunas da linha com o tipo que a tela de colunas deu (data
    vira data, com o par Data + Hora da V2.18 item 1). Carregar o mesmo arquivo de novo não duplica (mesmo código).
12. **Datas da linha = trabalho.** Na tabela de linhas, as datas são o **trabalho de cada um**: com uma data só, ela é a
    "Data do trabalho"; com duas ou mais, a que vem antes (ordem, ⚖️ D-200; o rótulo ajuda) é o **Início do trabalho** e
    a que vem depois é o **Fim do trabalho**. O intervalo entre elas é **"Tempo trabalhado"** e a coluna de pessoa da
    linha (a categoria da tabela de linhas, ex.: Colaborador) dá **"Tempo trabalhado por <Colaborador>"**. "Por que esse
    nome" diz que são datas da linha de serviço (o trabalho de cada um), não do registro.
13. **Cabeçalho × valor.** A 2ª volta confere o todo e corrige a 1ª: uma coluna que traz **sempre o mesmo texto** com
    cara de rótulo (em 90% ou mais dos registros), na **linha do arquivo logo acima** e na **mesma posição** de outra
    coluna do registro (também em 90% ou mais), é o **nome** dessa outra coluna, não valor: a outra coluna passa a se
    chamar por esse texto ("ORDEM DE SERVIÇO · 1" → "O.S.") e a coluna do rótulo some. O contrário também vale: um texto
    que é nome de coluna numa ficha e aparece como valor de uma coluna da linha em 2 ou mais registros é valor (ex.:
    "ALESSANDRO" é valor de "Colaborador"). Cada correção aparece na tela de colunas com "Corrigi sozinho" e o porquê;
    a pessoa pode desfazer, e a resposta vira aprendizado (V2.2).
- ⚖️ D-208 (macro, F-126): na macro Excel, Data ou Valor que não é data/número e começa por "=", "+", "-" ou "@" (cara
  de fórmula) fica **vazio** no registro (antes virava data 0 / hora 00:00 ou fórmula na aba Dados); outro texto
  inválido continua como texto.
- ⚖️ D-209 coluna da linha: 2 ou mais valores em linhas diferentes do arquivo em pelo menos 2 registros (ou em todos, se
  a ficha tem só 1 registro com linhas); colunas de contexto (título de bloco) não entram.
- ⚖️ D-210 o registro continua com "a; b" nas colunas da linha (nada muda para quem já usa); as linhas vão para o
  conjunto "· linhas", ligado pelo código. Linha identificada pela posição na ficha: se a ficha mudar a ordem das linhas
  numa nova carga, a linha de mesma posição é atualizada (não somada).
- ⚖️ D-211 cabeçalho × valor: o mesmo texto em 90% das vezes em que a coluna aparece, e 90% dessas vezes na linha do
  arquivo logo acima e na mesma coluna de um valor da outra (pela linha do arquivo, não pelo registro: o rótulo da
  ficha seguinte pode cair no registro de cima); o texto nunca aparece como valor da outra coluna; a coluna
  corrigida fica com "Corrigi sozinho" (certeza 85%); abaixo de 90% não corrige e só pergunta se passar de 60%.
- ⚖️ D-212 trabalho: papéis da linha só por ordem e rótulo (sem andamento); a coluna de pessoa é a 1ª coluna de texto
  da tabela de linhas que repete valores (categoria).
- CA-406 (núcleo, modelo): `Core.linhasDoRegistro(mapa)` com a ficha de alunos (`tests/dados/v2/2_ficha_alunos.csv`)
  → cabeçalho [Matrícula, Nome, Turma, Nascimento] e uma tabela de linhas [Ocorrência, Data]; a matrícula 20260 tem 3
  linhas alinhadas (ESQUECEU MATERIAL 08/11/2026, ESQUECEU MATERIAL 17/11/2026, FALTA JUSTIFICADA 18/11/2026); a
  20261 tem 0 linhas.
- CA-407 (núcleo, alinhamento e trabalho): ficha fictícia de O.S. com título, cabeçalho e linhas "Colaborador | Início
  | Fim" (uma linha sem Fim) → a linha sem Fim fica com Fim vazio e as outras linhas do mesmo registro não mudam; a
  tabela de linhas diz Início do trabalho = "Início", Fim do trabalho = "Fim", intervalo "Tempo trabalhado", pessoa =
  "Colaborador".
- CA-408 (núcleo, cabeçalho × valor): na mesma ficha, as colunas "ORDEM DE SERVIÇO · 1..4" passam a "O.S.",
  "Abertura", "Cliente", "Situação"; as colunas que só traziam esses rótulos somem; a correção traz o porquê.
- CA-409 (tela e gravação): carregar a ficha de O.S. e confirmar → a tela de colunas mostra "O.S.", "Abertura",
  "Cliente", "Situação" com "Corrigi sozinho"; os conjuntos "<conjunto>" e "<conjunto> · linhas" existem; o "· linhas"
  tem uma linha por colaborador com "Registro", Início e Fim como data (e Hora); carregar de novo não duplica.
- CA-410 (painel do trabalho): no conjunto "· linhas" o painel mostra "Tempo trabalhado" e "Tempo trabalhado por
  Colaborador" com média, mediana e maior certas (oráculo ±0,5 h); "Por que esse nome" cita a linha de serviço.
- Macro Excel: a macro não lê ficha (só tabela), então 10 a 13 não se aplicam a ela (quando ler, segue as mesmas regras).
- Decisões provisórias da construção (F-127, detalhe no POP): ⚖️ D-232 (onde ficam as células do valor lido como nome), D-233/D-234
  (desfazer vira aprendizado só para rótulo, nunca nome de pessoa), D-235 (colunas do "· linhas"), D-236 ("Tempo trabalhado" no painel),
  D-237 (formatos antigos não mudam), D-239 (só coluna com nome inventado pela 1ª volta vira rótulo ou é renomeada).

## V2.19 Cérebro do significado: do "o que é" para "o que significa" (Galindo, 01/12/2026; F-69, teste no link)
Aprovado pelo Galindo em 01/12/2026 (~20h05: "aprovo tudo, por mim pode colocar tudo isso"). Pesquisa e fontes:
`docs/pesquisa/cerebro-do-significado/pesquisa.md`; apontamentos do teste (H-01 a H-07):
`docs/pesquisa/cerebro-do-significado/registro-v219-rascunho.md`. A V2.18 deu nome aos **tempos**; a V2.19 dá
significado a **todo o resto**: cada categoria, cada número e cada frase do painel. Tudo genérico (nada fixo de um ramo);
**sem macro Excel** (regra da fila: a macro não se mexe na V2; vai para a V3).
1. **O que é cada linha (a cena).** O cérebro decide o tipo de registro — venda, compra, atendimento/chamado, ordem de
   serviço, entrega, pagamento, estoque ou "registro" (genérico) — somando as pistas: rótulos das colunas, papel das
   datas (V2.18), tema da tabela inteira (item 4) e o que a memória já confirmou. O livro de conceitos ganha o capítulo
   **`cenas`**: para cada cena, os **papéis** (quem faz, quem recebe, onde, o quê, dinheiro, quantidade, momento), os
   **verbos** de cada papel ("vende", "compra", "atende", "pede", "entrega") e o **substantivo** da linha ("venda",
   "chamado", "O.S."). Base: FrameNet / FrameNet Brasil.
2. **Papel de cada categoria.** Neurônios de papel para colunas de categoria, como já existe para as datas: rótulo e
   vocabulário (`cenas`), família de palavras (item 5) e a cena. Com certeza baixa, **pergunta uma vez** ("Vendedor é
   quem vende ou quem compra?"), com a conclusão pronta, e guarda a resposta (memória do cliente, entra no backup).
3. **Jeito de somar de cada número e ciclo de situação (H-07).** Cada coluna numérica ganha um jeito de somar:
   **soma** (valor de venda, quantidade), **média ou último** (saldo, estoque: não soma no tempo) ou **nunca soma**
   (preço unitário, porcentagem, nota, temperatura: só média, mínimo e máximo; % de grupo = soma das partes dividida
   depois). O senso crítico barra "Soma de <porcentagem>". A coluna de situação ganha o **ciclo**: aberto, andamento,
   concluído e **cancelado/desfeito**; **registros cancelados ficam fora das somas e médias de dinheiro e quantidade**
   e aparecem à parte ("Cancelados: N, R$ X"); a contagem de registros diz se inclui ou não os cancelados.
4. **Tema e hierarquia.** Neurônio de **tema**: as colunas juntas indicam a cena (Vendedor + Cliente + Valor = venda),
   e isso ajuda a decidir as colunas duvidosas (Sato). Neurônio de **hierarquia**: quando cada valor de A cai sempre no
   mesmo valor de B (cidade → região, setor → área), A está **dentro** de B; o painel oferece "abrir <B> por <A>" e as
   linhas que fogem da regra viram achado ("3 registros com <A> na <B> diferente da maioria"). Base: TANE.
5. **Família de palavras.** Um recorte pequeno do OpenWordNet-PT (CC BY 4.0, atribuição no "Sobre"), só com palavras
   de planilha, dentro do app: "Comprador" ≈ "Cliente", "Solicitante" ≈ "quem pede". O que vem do dicionário é
   **lembrança provisória** (certeza menor) até a pessoa confirmar ou o gabarito bater.
6. **A boca do painel fala pelo cérebro (H-01, H-03, H-04, H-05, H-06).** Títulos, rodapés, "Resumo executivo" e "O
   que o Raio X encontrou" deixam de ser frase fixa (`src/app.js`, "X: quem concentra", "Entrou por mês (Data)",
   "Valor (soma, média e mediana)", "Os 3 primeiros de X fazem…") e passam a ser **frases-modelo** montadas pelo papel,
   pelo verbo e pela medida: Vendedor + dinheiro = "**Vendedor que mais vendeu**"; Cliente + dinheiro = "**Cliente que
   mais comprou**"; Região + dinheiro = "**Região que mais vendeu**"; Setor + contagem num relatório de chamados =
   "**Setor que mais abriu chamados**"; "Entrou por mês" = "**Vendas por mês** (pela data da venda)". **Todo número diz
   de onde vem**: a unidade ("62 vendas", "R$ 127.189,42"), sobre o quê ("as 500 vendas, todas as regiões", filtro
   ligado) e a conta em linguagem simples ("soma", "valor típico de uma venda (mediana)"). A frase só sai se o número
   conferir com a conta (senso crítico); sem papel conhecido, o título fica neutro e honesto ("Total de <medida> por
   <categoria>"). Mais:
   - **H-03:** cada quadro mostra gráfico **ou** tabela, com "Ver como tabela / Ver como gráfico"; o que a tabela tem a
     mais (% do total, % acumulado) vai junto do gráfico. O relatório em Excel continua com a tabela inteira.
   - **H-04:** o quadro de distribuição ganha o seletor "de quem": **cada <linha> / por <categoria>** (média, mínimo,
     máximo e 5 maiores/menores do total de cada categoria).
   - **H-05:** o número da barra fica sempre visível, fora da barra, em qualquer largura de tela.
7. **Atraso com origem (H-02).** O KPI "Atrasados" diz de onde vem o prazo ("mais de 24 h em aberto — prazo da
   Config", com atalho para mudar). Quando todos os em aberto estão atrasados, o painel avisa e o cérebro **sugere** um
   prazo pelos dados (a mediana do "Tempo até resolver" da V2.18, quando houver), sem trocar sozinho.
8. **Ensino.** Capítulos novos no livro de conceitos (`cenas`, `jeito_de_somar`, `ciclo_de_situacao`,
   `frases_modelo`, `familias`); exercícios com gabarito de cena, papel, título e jeito de somar na **sala de aula da
   oficina** (`gsi-oficina`), com relatórios fictícios de vários ramos (vendas, chamados, O.S., compras, estoque),
   como tarefa separada. Os gabaritos são o oráculo.
- ⚖️ D-213 cena: certeza ≥ 75% (D-107) para "Já identifiquei sozinho"; abaixo, título neutro + pergunta; cena
  "registro" (genérica) quando nenhuma passa de 50%.
- ⚖️ D-214 cancelado fora das somas: valores do ciclo "cancelado/desfeito" pelo vocabulário (`cancel`, `desfeit`,
  `estorn`, `anulad`, `devolv`); a pessoa pode marcar outro valor como cancelado; o total de registros mostra "(N
  cancelados fora das contas de valor)".
- ⚖️ D-215 jeito de somar: pelo rótulo (`preco`, `unit`, `%`, `taxa`, `media`, `nota`, `saldo`, `estoque`) e pelos
  valores (todos entre 0 e 100 com "%" = porcentagem); na dúvida, soma, com o aviso no "Por que".
- ⚖️ D-216 hierarquia: A dentro de B quando vale em pelo menos 95% das linhas com os dois preenchidos e A tem mais
  valores distintos que B; as linhas que fogem viram achado só se forem até 5% do total.
- ⚖️ D-217 família de palavras: recorte de até 300 palavras, embutido no `index.html` pelo `build.py`; certeza da
  lembrança vinda do dicionário = 60% (pergunta).
- CA-411 (títulos de venda): `vendas.csv` → quadros "Vendedor que mais vendeu", "Cliente que mais comprou", "Região que
  mais vendeu" e "Vendas por mês (pela data da venda)"; nenhum título "quem concentra" nem "Entrou por mês"; os números
  de contagem com a unidade ("62 vendas") e os de dinheiro com "R$".
- CA-412 (outro ramo): `chamados.csv` (fictício) → títulos com o verbo da cena de atendimento (ex.: "Setor que mais
  abriu chamados", "Chamados por mês (pela data de abertura)"); nenhuma palavra de venda.
- CA-413 (nomes neutros): colunas "Categoria A", "Categoria B", "Número 1" sem rótulo conhecido → títulos neutros
  ("Total de Número 1 por Categoria A") e "Preciso da sua ajuda" com a pergunta do papel; responder → título muda e
  fica depois de recarregar.
- CA-414 (cancelado, H-07): `vendas.csv` → a soma de Valor exclui as linhas "Cancelado" (oráculo: soma das não
  canceladas, ±0,01) e o painel mostra "Cancelados: N, R$ X" à parte; marcar outro valor como cancelado muda as contas.
- CA-415 (não soma): coluna "Preço unitário" e coluna "% desconto" → nenhum "Soma de"; aparecem média, mínimo e máximo.
- CA-416 (de onde vem, H-01): cada KPI do "Números principais" e cada quadro mostra unidade, sobre o quê e a conta; com
  filtro de região ligado, a frase cita o filtro.
- CA-417 (gráfico ou tabela, H-03): nenhum quadro mostra gráfico e tabela com os mesmos números ao mesmo tempo; "Ver
  como tabela" alterna; o Excel gerado continua com a tabela.
- CA-418 (de quem, H-04): no quadro de distribuição de Valor, "por Vendedor" → média, mínimo e máximo do total de cada
  vendedor (oráculo) e 5 maiores/menores vendedores.
- CA-419 (barra, H-05): em 360 px, 768 px e 1366 px de largura, nenhum número de barra coberto pela barra (teste mede
  as caixas).
- CA-420 (atraso, H-02): o KPI "Atrasados" cita o prazo e a Config; com todos os em aberto atrasados, aparece o aviso e
  a sugestão de prazo, e nada muda sem a pessoa aceitar.
- CA-421 (hierarquia): arquivo fictício com Cidade → Região (98% fiel) → painel oferece "abrir Região por Cidade" e o
  achado das linhas que fogem, com a contagem certa.
- CA-422 (família): coluna "Comprador" num relatório de venda → papel "quem recebe" com certeza 60% e pergunta;
  confirmar → em outro relatório do mesmo cliente vem confirmado.
- CA-423 (núcleo): `Core.cerebro` decide a cena e os papéis de `vendas.csv` e `chamados.csv` como no gabarito; o jeito
  de somar de "Preço unitário", "%", "Saldo" e "Valor" como no gabarito; frases-modelo sem papel nunca usam verbo.
- Etapas (uma tarefa cada, nesta ordem): **E19a** H-07 + jeito de somar (itens 3; CA-414, CA-415) — provável erro de
  conta, primeiro; **E19b** livro de cenas, papéis e frases-modelo + boca do painel (itens 1, 2, 6; CA-411 a CA-413,
  CA-416, CA-423); **E19c** H-03, H-04, H-05 e H-02 (itens 6 e 7; CA-417 a CA-420); **E19d** tema, hierarquia e
  família de palavras (itens 4 e 5; CA-421, CA-422); **E19e** aulas na sala de aula da oficina (item 8). Depois:
  novo teste do Galindo no link (F-69).

## V2.14 Decisões provisórias ⚖️ (vão ao quadro do POP)
- ⚖️ D-100: lembrança do que o app conclui sozinho vale 0,3 até ser conferida.
- ⚖️ D-101: memória do uso guarda só o vocabulário; pistas gerais só a escola ajusta.
- ⚖️ D-102: regra criada nasce com 3 confirmações em arquivos diferentes, fica firme com mais 3 e sai com 2 correções.
- ⚖️ D-103: 8 cores de aba de cliente, a próxima livre.
- ⚖️ D-104: histórico até 200 mil linhas por cliente; acima disso saem as mais antigas, com aviso.
- ⚖️ D-105: compartilhar = arquivo baixado + e-mail pronto (o app não envia sozinho, porque não tem servidor).
- ⚖️ D-106: OCR em Português, Inglês e Espanhol, com os idiomas dentro do app (deixa o app maior, mas funciona offline).
- ⚖️ D-107: limiar de 75% para "Já identifiquei sozinho" (o mesmo da F-93).
- ⚖️ D-108: "discordou das regras, pergunta" (a não ser com rótulo já confirmado), para quase nunca errar calado.

## V2.15 Perguntas abertas (PERGUNTAR AO GALINDO; nenhuma trava a linha)
- **P-20** Idiomas do OCR: só Português, Inglês e Espanhol bastam? (Cada idioma aumenta o app; provisório: esses 3.)
- **P-21** Regra criada pelo app: 3 confirmações para nascer está bom, ou prefere que nasça mais rápido? (Provisório: 3.)
- **P-22** Compartilhar aprendizado: manda só quando a pessoa clica, ou o app lembra de tempos em tempos ("Quer
  compartilhar o que aprendi?")? (Provisório: só quando clica.)
- **P-23** Clientes separados: precisa de senha por cliente no mesmo aparelho? (Provisório: não; é um aparelho de uma
  pessoa só.)

## V2.20 Relatório com mais escrita (Galindo, 03/12/2026; F-138)
Pedido: "esse aprendizado também tem que ter na elaboração dos relatórios, tem que ter mais escrita, ser mais relatório".
Cada parte do Relatório ganha um **parágrafo em linguagem simples**, escrito pelo cérebro (`Core.cerebro.escrita`), com
frases-modelo do livro (capítulo novo **`frases_do_relatorio`**), a cena e os papéis da V2.19. Sem IA paga, sem servidor.
O texto é **honesto**: só afirma o que os números contados pelo app mostram; fato que falta = frase que não sai; verbo só
pelo título do quadro, que já vem do papel (sem papel, nada de verbo, como no CA-423). Nada fixo de um ramo.
1. **Abertura** (no início do "Resumo executivo"): o que é o relatório (nome do arquivo), quantos registros com a unidade
   da cena ("500 vendas"), o período (ou o aviso de que não há coluna de data), o filtro ligado, "Cada linha é uma venda"
   (só com a cena firme) e o que vem a seguir.
2. **O que os números significam** ("Números principais"): total, em aberto e atrasados com o prazo da Config, soma de
   cada número (sem os cancelados), o valor típico (mediana) e a média, e o que a distância entre as duas quer dizer;
   número que não se soma diz média, menor e maior.
3. **Comparação com o período anterior** ("Números principais"): quantos entraram no período e no anterior, a variação em
   %, e a soma de cada número de um para o outro; sem data ou sem período anterior, diz isso.
4. **Destaques**: em cada quadro por categoria, o primeiro lugar com valor e % do total, e se o total está concentrado ou
   espalhado; no quadro por mês, o mês com mais e com menos e a média por mês; na distribuição, o valor típico e de quanto
   a quanto vão os valores; nas pendências, quantos passaram do prazo e há quanto tempo espera o mais antigo.
5. **Pontos de atenção** ("O que o Raio X encontrou"): quantos achados e o primeiro, com o convite a conferir os registros.
6. **Fechamento**: parte "Para fechar" depois das partes (antes do "Como ler"): quantidade e período, a comparação, o
   primeiro destaque e o ponto de atenção principal, e de onde vêm os números.
7. **Excel** exportado pelo app: os mesmos parágrafos, nas mesmas partes (Resumo e Análises); "Para fechar" no fim da
   planilha Resumo. PDF: o mesmo da tela.
- ⚖️ D-245 lugar: a abertura fica no início do "Resumo executivo" (some se a pessoa esconder essa parte; o resumo editado
  pela pessoa não apaga a abertura); "Para fechar" é fixa, fora do índice (como a capa), sem controles de edição.
- ⚖️ D-246 interpretação: média acima de 1,2 × mediana = "poucos valores altos puxam a média para cima" (abaixo de 0,8 ×:
  "para baixo"; no meio: "nenhum grupo pequeno puxa a média"), os mesmos limiares da `fraseDist`; concentração só com 5
  nomes ou mais: 80% do total com até 20% dos nomes = "concentrado", com 60% ou mais = "espalhado", no meio não se diz nada.
- ⚖️ D-247 partes sem parágrafo novo: "Os 10 mais antigos em aberto", "Tempo entre duas datas", "Do seu painel" e
  "Registros" (são lista ou tabela e já têm texto próprio).
- ⚖️ D-248 macro Excel (`excel/RaioX_Relatorio.bas`): fica sem os parágrafos nesta etapa (regra da V2.19: a macro não se
  mexe na V2; vai para a V3); o Excel exportado pelo app leva todos.
- ⚖️ D-249 edição: o parágrafo não se edita à parte; para dizer outra coisa, a pessoa usa a "Observação" da parte.
- CA-424 (abertura): `vendas.csv` → o Resumo executivo começa por "Este relatório reúne 500 vendas do arquivo “vendas”,
  de <menor data> a <maior data>" (oráculo: datas do arquivo) e "Cada linha é uma venda".
- CA-425 (números): o parágrafo dos Números principais diz a soma de Valor sem os cancelados (oráculo: soma das não
  canceladas, ±0,01, e o número de cancelados), a mediana e a média e, com média > 1,2 × mediana, a frase de "puxam".
- CA-426 (comparação): o parágrafo diz "Comparando <mês> com <mês anterior>" com as quantidades de cada mês e a variação
  em % (oráculo: contagem por mês em Python); arquivo sem data → "não tem coluna de data" e nada de período.
- CA-427 (destaques): "Vendedor que mais vendeu" → "Primeiro lugar em “Vendedor que mais vendeu”: <vendedor de maior soma>,
  com R$ <soma> (<%> do total)" (oráculo); o quadro por mês diz o mês com mais e com menos vendas (oráculo).
- CA-428 (outro ramo e pendências): `chamados.csv` → parágrafos sem nenhuma palavra de venda; "Dos <N> chamados em aberto"
  com N do oráculo.
- CA-429 (atenção e fechamento): com achados, "Pontos de atenção: o Raio X separou <N>" (N = total de achados) e a parte
  "Para fechar" com a quantidade, o período e o ponto de atenção principal; ela não entra no índice.
- CA-430 (Excel): o Excel gerado traz na planilha Resumo a abertura, o parágrafo dos números e "Para fechar" (mesmo texto
  da tela) e, na Análises, os parágrafos de destaque e dos meses.
- CA-431 (núcleo, honestidade): `Core.cerebro.escrita` devolve '' sem os fatos; nenhuma frase traz verbo de cena que não
  venha do título; os modelos vêm do livro (`frases_do_relatorio`) e ensinar outro modelo no livro muda o texto.

## V2.21 Montar indicador arrastando colunas (Galindo, 04/12/2026; F-152) — APROVADA ("ok" do Galindo, 04/12/2026)

**O que ele disse (1ª vez):** "a pessoa já tem as colunas, então ela mostra as colunas que quer que interajam. [...] A coluna 1 é a de abertura, a coluna 2 é a do primeiro atendimento. Aí ainda pode colocar o nome que quer dar."

**O que ele disse (2ª vez, com esboço `docs/04_design/esbocos/2026-12-04-montador-galindo.png`):** "Escolha a coluna. Vai aparecer as colunas que o sistema identificou, só o nome de cada uma. [...] Você vai pegar uma e a outra, quais você quer que tenham relação, e essa relação você vai dar um nome. Eu peguei hora de abertura mais hora de início, que vai dar um tempo de espera. E com isso você vai conseguir todos os tipos de relatório em relação ao tempo: por setor, especialidade, solicitante, todas as categorias. [...] Indo mais além, uma relação de categorias: comparar os números do Leandro com os do Afonso, dois vendedores; coloco os dois lá, dou o nome, comparação Leandro-Afonso, ou diferença entre os dois. Não só tempo, outras coisas. A gente pega aquilo que tem, arrasta lá, e o sistema entende se é para somar, diminuir, e mostra os tipos de relatório que dá para fazer para a pessoa escolher; não só fala, mas mostra."

**O que quero (desenho do esboço):** o "Meus cálculos" vira uma tela de três faixas, sem fórmula:
1. **Faixa de cima: "Escolha as colunas".** Cada coluna que o app identificou vira uma pecinha só com o nome (Abertura, Início, Setor, Técnico, Valor…).
2. **Faixa de baixo: a relação.** Duas casas: `[ peça 1 ] + [ peça 2 ] = [ nome ]`. A pessoa arrasta (no celular: toca na pecinha e depois na casa). Exemplo do Galindo: `Abertura` + `Hora de início` = **Tempo de espera**.
3. **O app entende e mostra.** Pelo tipo das peças, o app propõe o que dá para fazer e **mostra cada opção já com o número/gráfico de verdade** (miniatura), para a pessoa escolher tocando:
   - duas datas → tempo entre elas (média e valor típico; maior e menor);
   - dois números → diferença, soma, razão (%);
   - uma data + um número → o número ao longo do tempo (dia/semana/mês);
   - uma coluna sozinha → contagem, soma, média.
4. **Quebrado por todas as categorias, automático.** Escolhida a relação (ex.: duas datas), o app já monta sozinho o gráfico dessa diferença para **cada** coluna de categoria do arquivo (especialidade, setor, tipo, solicitante, técnico…) e no tempo (dia/semana/mês), tudo no mesmo quadro com seletor da F-153 (d), sem espalhar gráficos. Cada barra diz o tempo, **quantas solicitações** entraram e o **período** ("Hidráulico: espera típica 3 dias · 12 OS · de 01/09/2026 a 30/11/2026"). Galindo (04/12): "vai ter que mostrar o gráfico de todas as categorias que tem nessas datas; quanto tempo o hidráulico demorou para atender as tantas solicitações que teve durante tanto tempo, o setor, tudo aquilo que a gente tinha falado."
5. **Comparar valores de uma categoria (modo "comparar").** Tocando numa coluna de categoria, aparecem os valores dela como pecinhas (Leandro, Afonso…). Arrasta dois (ou mais) para as casas e o app mostra lado a lado em todos os indicadores que já existem (quantidade, soma, tempo) e a diferença entre eles; nome sugerido "Leandro × Afonso", editável.
6. **Nome e "que tempo é esse".** O nome que a pessoa dá (ex.: "Tempo de espera") vira o rótulo do bloco, junto com as colunas de origem e quantos registros entram ("Tempo de espera: Abertura → Início · valor típico · 29 OS"). Atende a F-153 (c) e a regra "todo gráfico diz o que mede".
7. **Salvar.** O indicador vira bloco do Painel e vai ao Relatório e ao Excel.

**O que NÃO quero:** fórmula obrigatória; termos técnicos (mediana só como "valor típico"); indicador que não diz o que mede; o app escolher sozinho sem mostrar as opções; muitos gráficos de tempo espalhados.
**Macro Excel:** fica para a V3 (regra de 01/12: a macro não se mexe na V2) ⚖️ proposta do coordenador, confirmar.
**Conferir antes:** simulação com o arquivo de O.S. fictício (Abertura + Início = Tempo de espera, quebrado por setor) e com o de compras/vendas fictício (comparar dois vendedores).
**Oráculo:** teste montando "Tempo de espera" só arrastando; o número bate com a conta em Python sobre o CSV; a quebra por categoria bate; a comparação Leandro × Afonso (nomes fictícios dos dados de teste) bate; aparece no Painel, no Relatório e no Excel com o nome e o rótulo.
**Por baixo:** o montador gera a mesma conta do "Meus cálculos" (fórmula escrita só no "modo avançado", recolhido).
