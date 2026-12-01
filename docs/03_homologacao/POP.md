# POP — Como o Raio X do Relatório funciona

*Procedimento Operacional Padrão · primeiro item da homologação (Galindo, 26/11/2026)*

Este POP diz, passo a passo, **como o programa funciona hoje**: o que a pessoa faz, o que o programa faz em resposta,
as regras e os limites. Onde a fábrica tomou uma **decisão importante sem o Galindo** (provisória ou não), aparece o selo ⚖️ com o número.

**Na homologação:** o Galindo lê o POP antes de testar e marca cada ⚖️ no quadro do fim: **Fica** ou **Muda (como)**.
Cada "Muda" vira tarefa com teste. A fábrica atualiza o POP a cada etapa publicada.

## Procedimentos
Ordem de uso: abrir e configurar (P-a, P-b), carregar e dizer o que é cada coluna (P-c), escolher o que acompanhar e entender o painel (P-d), usar o painel e os filtros (P-e), pedir por escrito (P-f), gerar o Excel (P-g), backup e apagar (P-x, P-h); depois os recursos das etapas 5 a 7 (P-y em diante).
*P-a a P-h e P-x conferidos no app em 26/11/2026 (navegador da oficina, `vendas.csv` de teste), F-61.*

### P-a. Abrir, instalar e usar sem internet
**Para que serve:** usar o Raio X no celular ou no computador como um aplicativo, mesmo sem internet.

| Você faz | O programa faz |
|---|---|
| Abre o link https://gsi-solucoes.github.io/raio-x-do-relatorio/ | Mostra "Raio X do Relatório", o botão **Carregar dados** e as abas **Painel** e **Config** |
| Escolhe "Adicionar à tela inicial" (celular) ou "Instalar" (computador) no navegador | Vira um ícone, como um app |
| Abre de novo sem internet | Funciona igual (tudo foi guardado na 1ª abertura); só a leitura de foto precisa de internet uma vez (P-t) |
| Abre com internet depois de uma atualização | Baixa a versão nova por trás; na próxima abertura aparece "Versão nova instalada" |

**Regras e limites:** nada sai do aparelho: sem login, sem servidor, sem envio de dados. Os dados ficam só naquele navegador daquele aparelho; para levar a outro, use o backup (P-x).

### P-b. Pôr o nome do cliente, a área e o logo (Config)
**Para que serve:** o relatório sair com a cara do cliente, sem nada fixo no programa.

| Você faz | O programa faz |
|---|---|
| Abre **Config** (em quatro seções com título e linha: **Aparência**, **Regras dos números**, **Pedido escrito e cálculos**, **Dados deste aparelho** ⚖️ nomes provisórios) → **Empresa e logo** e escreve **Cliente** e **Área** | Salva sozinho a cada letra, sem botão Salvar ⚖️ D-02; o topo passa a mostrar "Raio X do Relatório · Área · Cliente" |
| Toca em **Escolher logo** e escolhe uma imagem | Reduz a imagem e mostra no topo, na impressão e na capa do Excel ⚖️ D-03 |
| Toca em **Apagar logo** | Tira o logo do topo e da capa |
| Em **Metas**, muda a meta (padrão 90%) e o prazo "dentro do prazo" (padrão 24 h) | O bloco **Tempo entre duas datas** (só ele) mostra "Dentro de 24 h: X%" e, embaixo, "Acima da meta de 90%" ou "faltam X pontos para a meta de 90%"; o prazo novo muda o "dentro de". Sem esse bloco, a meta não aparece. Meta vazia: some a frase da meta |

**Linguagem simples (F-82):** o **Seu painel** e o ⓘ de cada bloco falam em palavras do dia a dia (ex.: "Quantas linhas o arquivo tem. Período: de 03/01/2026 a 27/11/2026. Sem filtros."; "valor do meio (metade das linhas fica abaixo dele)" no lugar de mediana). Só as contas suas e os indicadores pedidos por escrito mostram "Conta: …". A janela de registros também tem ⓘ (o que fazem _, □ e ×, e os botões Limpar seleção, Imprimir e Copiar).
**Regras e limites:** logo até 2 MB (vira imagem de até 240 px). Config fica só neste aparelho e entra no backup.
**Ajuda ⓘ (F-78):** ao lado de cada caixa da Config, dos botões do painel, dos filtros, da faixa Total/Mais antigo/Mais novo, das telas "Esta coluna é o quê?", "Conferir leitura" e "Seu painel" e de cada bloco do painel há um **ⓘ**. Toque (celular) ou passe o mouse (computador): abre uma caixinha com **O que é**, **Como faz** e **Exemplo**; toque fora ou **Esc** fecha. Nomes novos: "Meus cálculos" (antes Contas personalizadas), "Apelidos para o pedido escrito" (antes Sinônimos), "Palavras que significam a mesma coisa (para achar repetidos)" (antes Palavras parecidas). O cartão "Versão Excel para o PC" ficou escondido até a versão 2 (a macro). O traço solto ao lado de "Escolher logo" sumiu.

### P-c. Carregar um relatório e dizer o que é cada coluna
*(F-79: o botão agora se chama **Carregar dados**; o texto "Nenhum arquivo escolhido" do navegador não aparece mais; o campo Número é mostrado sempre com 2 casas e milhar, ex.: 1.841,60; o card **Gerar Excel** fica antes da lista Registros; o link "Baixar versão Excel para o PC" do rodapé ficou escondido até a versão 2; sem logo não sobra espaço no topo.)*
**Para que serve:** trazer os registros de um arquivo extraído de qualquer sistema (aqui, CSV; outros formatos em P-v, P-u e P-t).

| Você faz | O programa faz |
|---|---|
| Toca em **Carregar dados** e escolhe um ou vários arquivos | Acha a linha do cabeçalho sozinho e lê cada arquivo no aparelho |
| (formato que ele nunca viu) | **V2, E3 (F-97): nova tela de colunas** (substitui a prévia da F-80). O cérebro lê o arquivo primeiro (a fórmula acha os grupos e os registros; o cérebro conclui o tipo de cada coluna e, se for data, qual data é) e a tela **Esta coluna é o quê?** mostra, de cima para baixo: **Nome do relatório**; **Colunas tiradas** (cada uma com **Voltar**); a **Planilha montada** (as 10 primeiras linhas como vão entrar, cada título com um **×** para tirar a coluna; passando o mouse no título aparece o nome no arquivo) ⚖️ D-130; **Já identifiquei sozinho** (certeza de 75% ou mais: "Nome = tipo", a prova curta e **Corrigir**); **Preciso da sua ajuda** (o resto: "Parece X, porque …. Confere?" com **Sim** / **Não, é…** e o campo **Entra na planilha como:**); a caixa **Vazias ou só sujeira** (abre com um toque; caixinhas, **Selecionar todas**, **Excluir**). Embaixo continuam **O cabeçalho está em outra linha**, **O arquivo não tem cabeçalho**, **Qual coluna identifica cada linha?** e **Qual coluna mostra o andamento?** ⚖️ D-123 |
| Toca em **Não, é…** | Mostra os 8 tipos (Categoria, Código (identifica o registro), Código, Data, Tempo (duração), Valor (R$), Número, Texto) e, se for data, as 9 datas, com **Compra de material** separada de **Abertura / pedido**. Escolher uma data põe o nome dela em "Entra na planilha como:" (se a pessoa não digitou outro) ⚖️ D-124, D-128 |
| Responde uma data contra a ordem no tempo (ex.: diz que a data que vem sempre antes é o Encerramento) | Mostra a prova ("vem antes de … em 40 de 40 registros") e pergunta **Quer manter mesmo assim?**: **Manter minha resposta** ou **Usar a sugestão**. Enquanto não responder, **Confirmar** pede a resposta ⚖️ D-129 |
| Digita em "Entra na planilha como:" e sai do campo (Tab ou Enter) | O título da planilha muda na hora. Mais de 6 palavras: o texto vira **Explicação** e o campo fica com um nome curto sugerido ⚖️ D-126 |
| Relatório em **ficha** (rótulo à esquerda, ex.: O.S. com Situação/Solicitante) ou agrupado | A planilha mostra **uma linha por registro** (uma por O.S.), com cada rótulo virando uma coluna; o título do relatório não vira coluna ⚖️ D-123 |
| Relatório em ficha (ou sem cabeçalho) com **mais de 150 mil linhas** | O programa **não importa** e avisa: "arquivo grande demais para o jeito ficha (N linhas; o limite é 150.000)". O formato **não** é gravado, então não cai de novo; a aba não trava. Se o formato já estava lembrado, o aviso diz para tocar em **Esquecer** nele (Configurações). Para esse arquivo, dividir em partes menores ⚖️ D-131 |
| Relatório em ficha com campo que só aparece **depois da linha 5.001** | A tela de colunas olha as primeiras 5.001 linhas; ao importar, o programa avisa quantos campos ficaram de fora ("só aparece depois da linha 5001"); para incluir, **Esquecer** o formato e enviar de novo ⚖️ D-132 |
| Confere a planilha, responde as perguntas e toca em **Confirmar** | Guarda os registros e o que aprendeu com as respostas (memória do uso, P-m: o que a pessoa respondeu fica firme; o que o app concluiu sozinho e ninguém mexeu fica provisório) ⚖️ D-127. Lembra o formato: da próxima vez, o mesmo conjunto de colunas não pergunta de novo. **Linhas totalmente em branco** saem sozinhas, com o aviso "N linhas em branco deixadas de fora" |
| Carrega o mesmo arquivo outra vez (ou uma versão nova) | Não duplica: registro com o mesmo código é atualizado campo a campo; valor vazio no arquivo novo não apaga o que já havia ⚖️ D-06. No topo: "vendas: 500 lidos, 0 novos" |
| Carrega outro arquivo com o mesmo campo código e códigos que já existem | Junta no relatório que já tem esses códigos, somando os campos novos ⚖️ D-05 |
| Em **Config → Formatos lembrados**, toca em **Esquecer** | Na próxima carga desse formato, pergunta de novo |
| (cabeçalho errado) Toca em **O cabeçalho está em outra linha** e toca na linha dos títulos (ou em **O arquivo não tem cabeçalho**: os nomes viram Campo 1, 2, 3…) | A planilha montada e as listas se refazem com a linha escolhida; o programa lembra a escolha para esse formato |
| Em **Config → Formatos lembrados**, toca em **Editar** | **V2, E4 (F-98):** abre a **tela nova** (Planilha montada, listas, caixas), montada com os registros já guardados desse formato (o app não guarda o arquivo). Os nomes ficam fixos; dá para tirar coluna (×), trocar o tipo (Corrigir) e **Confirmar** ⚖️ D-137 |
| Em cada pergunta (ou depois de **Corrigir**) | **V2, E4 (F-98): registro inteiro em miniatura.** 3 exemplos, cada um numa janela com o nome do registro ("Pedido 9003"; sem rótulo, "Registro N"), o registro no desenho original do arquivo (ficha: as linhas da ficha; tabela: a linha, com os títulos) e a célula perguntada destacada. Abre com a folha inteira cabendo; **🔍+** aproxima, **🔍−** afasta, **Ver o registro inteiro** volta; arrasta com o dedo ou o mouse. O texto nunca é abreviado. Exemplos escolhidos: primeiro os que desempatam (a data bate com uma só data do outro arquivo), depois um que falta no outro arquivo, depois os primeiros ⚖️ D-138 |
| Carrega **vários arquivos de uma vez** (formatos novos) | **Uma tela só** para todos. A planilha montada junta as colunas de mesmo nome; cada item diz de que arquivo é. A miniatura mostra o mesmo registro (pelo identificador) em cada arquivo, com a data igual à perguntada **em verde**; se faltar: "Este registro não aparece em <arquivo>". Arquivo com o mesmo formato de outro do envio não pergunta de novo: as linhas dele entram na mesma planilha e ele é importado com o mesmo formato ⚖️ D-140 |
| (vários arquivos) Coluna com o mesmo conteúdo de uma coluna com nome de outro arquivo | **Cruzamento** antes das perguntas: igual em 80% ou mais dos registros que aparecem nos dois (mínimo 3) = resolvida, em **Já identifiquei sozinho**, com a prova "igual a Cidade em 35 de 40" e o mesmo tipo da outra. Se o nome (ou o tipo) for diferente: "No outro relatório você chamou de Cidade. Usar o mesmo?" com **Usar o mesmo** (aí as duas viram uma coluna só). Responder um tipo diferente do da outra coluna pergunta **Quer manter mesmo assim?** ⚖️ D-139 |
| Abre **Mesmo valor em todas as linhas** ou **Quase vazios** (embaixo das listas) | Como em "Vazias ou só sujeira": uma caixinha por coluna, **Selecionar todas** e **Excluir**. "Mesmo valor": preenchida com o mesmo valor em todos os registros. "Quase vazios": preenchida em menos de 5% dos registros |
| Toca em **Não pertence?** numa coluna | Lista os valores do grupo (os de formato raro primeiro, até 300), cada um com caixinha. Marcando algum: "O que você marcou vai para o grupo X ou para um grupo novo?" com **Para o grupo X** e **Grupo novo**. Os marcados saem da coluna e vão para a outra (ou para a coluna nova "Separado de …", que entra em Preciso da sua ajuda). Vale para esta importação ⚖️ D-141 |
| Relatório em ficha com **2 rótulos e 2 valores por linha** ("Situação · NÃO ATENDIDO · Tipo · Elétrica") | **Olhos (F-98):** cada rótulo vira uma coluna (antes a linha era tomada por cabeçalho e saíam "Local 2"/"Prioridade 2"); "Ordem de Serviço · 301" repetido com números diferentes é o identificador da ficha, não linha de total ⚖️ D-142 |
| Ficha com um **trecho interno** ("Ordem de Serviço Relacionadas" e um 2º "Tipo" embaixo) | O 2º rótulo leva o título do trecho: **Tipo (Ordem de Serviço Relacionadas)**, em vez de "Tipo (2)" ⚖️ D-142 |
| Toca em **Apagar tudo e carregar de novo** (ao lado de Carregar dados) | O mesmo da Config: pergunta "Apagar mesmo?" antes de limpar |

**Regras e limites:** linha sem código é deixada de fora, sem aviso ⚖️ D-04. Categoria é sugerida quando a coluna tem até 30 valores diferentes e muita repetição; Situação, quando o nome lembra "situação", "status" ou "estado" ⚖️ D-08. O arquivo original não é guardado, só os registros. Cada arquivo até 50 MB.

### P-d. Escolher "O que você quer acompanhar?" e ler "Seu painel"
**Para que serve:** montar o painel só com o que interessa, a partir do que os dados permitem calcular.

| Você faz | O programa faz |
|---|---|
| (logo depois de carregar um relatório novo) | Abre sozinho **O que você quer acompanhar?**: só os indicadores que dá para calcular com os seus campos, cada um com o resultado real como exemplo (ex.: "Total de registros — 500 registros", "% por Situação — Cancelado: 28,4%") |
| Marca os que quer (nada vem marcado ⚖️ D-07) e toca em **Confirmar** | Cria um bloco por indicador: primeiro os números, depois os gráficos, a lista **Registros** sempre no fim; e abre **Seu painel** |
| Confirma sem marcar nada | "Marque pelo menos um indicador." |
| Toca em **Cancelar** | Mantém o painel padrão (todos os blocos automáticos) e não salva nada |
| Lê **Seu painel** (ou toca depois em **Entender este painel**) | Uma linha por bloco: o que mostra, a conta em palavras ("soma do campo Valor, separada por Região"), os campos, o período e os filtros do momento |
| Toca em **O que acompanhar** | Reabre a lista com as marcas atuais, para tirar ou pôr indicadores |

**Catálogo possível:** Total de registros; Por <categoria>; <Número> (soma, média e mediana); <Número> por <categoria>; Evolução por mês; Tempo entre duas datas (só com 2 datas); % por <situação>; Sem valor em <campo>; Mais antigos em aberto (data + situação). "Em aberto" é a situação que não começa com conclu-, finaliz-, encerr-, fechad-, entreg-, cancel-, resolvid- ou pag- ⚖️ D-09.
**Regras e limites:** a escolha vale por relatório, fica guardada e entra no backup. Gráfico por categoria mostra os 10 maiores e junta o resto em "Outros". Acima dos blocos fica sempre a faixa com Total, Mais antigo e Mais novo ⚖️ D-15.

### P-e. Usar o painel: filtros e números clicáveis
**Para que serve:** olhar um recorte (um mês, uma região) e ver os registros por trás de qualquer número.

| Você faz | O programa faz |
|---|---|
| Abre **Filtros** e escolhe **Relatório**, **Período** (Tudo, Mês ou De–até), **Campo de data**, **Campo categoria** e **Valor**, ou escreve em **Buscar texto** | Recalcula todos os blocos, o "Seu painel" e o Excel com o recorte |
| Toca em qualquer número ou barra, em **Mais antigo** / **Mais novo** (registros daquele dia) ou no **título** de um bloco (ele traz um ›: todos os registros do bloco) | Abre uma janela com os registros por trás dele: dá para arrastar, **Minimizar**, **Maximizar (□)** e voltar, filtrar, **Imprimir**, **Copiar** ("Copiado.") e **Limpar seleção** |
| Na janela, toca nos botões de uma fileira (ex.: Região "Centro") | As outras fileiras se ajustam, como a segmentação do Excel: a contagem passa a valer só para a seleção e o que ficou com 0 aparece apagado. Cada fileira mostra os 8 maiores e **mais…** mostra todos; os selecionados não somem |
| Chega ao fim da lista da janela | **Mostrar mais** traz mais 100 registros |

**Regras e limites:** a lista Registros mostra os 50 mais novos primeiro; **Mostrar mais** traz mais 100 de cada vez; o Excel leva todos.

### P-f. Pedir um indicador por escrito ("É isso?")
**Para que serve:** criar um bloco que não está no catálogo, escrevendo como se fala.

| Você faz | O programa faz |
|---|---|
| Escreve em **Peça um indicador** (ex.: "soma do valor por cliente em outubro") e toca em **Pedir** (ou Enter) | Mostra **Entendi assim: Soma de Valor · por Cliente · outubro/2026**, a **Prévia** já calculada e pergunta **É isso?** |
| Toca em **Sim** | O bloco entra em **Meus indicadores** no painel, no "Seu painel" e no Excel; aviso "Indicador adicionado ao painel." |
| Toca em **Não** | Aparecem os botões **Medida**, **Campo**, **Agrupar por**, **Filtro**, **Período**; cada um abre as opções reais dos dados; **Aplicar** atualiza o resumo e a prévia |
| Escreve algo que ele não entende (ex.: "bom dia") | "não entendi: bom dia" e **Tente um destes:** com 3 frases montadas com os seus campos (ex.: "soma de Valor por Cliente"); tocar numa já pede. Nada entra no painel |
| Em **Config → Sinônimos**, cadastra um **Apelido** e o que ele **Significa** (ex.: "fat" = Valor) | Passa a entender "fat por cliente" como soma de Valor por cliente |

**Entende:** medida (quantidade, soma, média, mediana, mínimo, máximo, percentual), campo, agrupar por (campo ou mês), filtros por valor e período (mês pelo nome, ano, "este mês", "mês passado", "este ano", "de dd/mm a dd/mm", "últimos N dias").
**Regras e limites:** nunca chuta: o que não entendeu aparece como "não entendi: <trecho>". Aceita erro de digitação, sem acento e no plural, com semelhança de 80% ou mais ⚖️ D-11. "Este mês", "mês passado" e "últimos N dias" contam a partir da data mais recente dos registros, não do relógio ⚖️ D-10; "outubro" sem ano é o outubro mais recente dos dados. Até 50 indicadores pedidos por relatório; até 200 sinônimos.

### P-g. Gerar o relatório e exportar o arquivo (F-83, etapa 1 da tela Relatório)
**Para que serve:** o **Painel** serve para *acompanhar* (você escolhe os números e mexe). O **Relatório** serve para *entender e mostrar*: o programa monta tudo o que importa e você ajusta. Depois exporta para Excel.

| Você faz | O programa faz |
|---|---|
| No Painel, toca em **Gerar relatório** (fica desligado sem registros) | Abre a tela **Relatório** do relatório aberto, com os mesmos filtros do Painel ⚖️ D-64: capa (título, área, cliente, logo, período, filtros, fonte), **índice** com links, **resumo** de até 5 frases, **números principais** (com a comparação com o período anterior e a meta), e as partes que os seus dados permitem: **pendências por idade**, **os 10 mais antigos em aberto**, **entrou e saiu por mês**, **distribuição** (média e valor do meio, menores e maiores), **quem concentra** (quem responde por 80%), **tempo entre datas**, **do seu painel**, **registros** (os 100 primeiros) e **como ler este relatório** |
| Toca em **Editar relatório** | Dá para trocar o título, o texto do resumo, o título e a observação de cada parte, subir/descer, esconder e mudar a forma do gráfico. Número não se edita. Texto editado não se refaz sozinho quando os dados mudam e ganha um aviso ⚖️ D-74. **Voltar ao padrão** (com confirmação) desfaz tudo. **Concluir edição** sai |
| Toca em **Exportar arquivo** → **Excel** → escolhe o **Formato** → **Exportar** | Baixa o `.xlsx` com o visual novo (F-86): planilhas **Capa** (título grande sobre faixa azul-marinho, período, filtros, gerado em, fonte e **O que tem neste arquivo** com link para cada planilha), **Como ler este relatório** (uma linha por parte visível), **Resumo** (frases, números principais em cartões, achados), **Análises** (as partes visíveis, com o título e a observação que você editou), **Painel** e as planilhas de registros. Toda planilha tem no topo `<relatório> · <Área> · <Cliente>`, o nome numa faixa escura e o período/filtros/hora. Gráficos viram tabela com **barra de dados** (a barrinha azul dentro da célula); tabelas zebradas; registros com filtro e cabeçalho congelado; datas sem `00:00` inventado; valores com `1.192,30`. Continua sem fórmula, macro ou gráfico nativo |
| Toca em **Exportar arquivo** → **PDF** → **Exportar** (F-87) | Abre a janela de impressão do navegador; escolha **Salvar como PDF**. O nome sugerido é `RaioX_<RELATÓRIO>_<AAAA-MM-DD>`. O PDF sai em A4, com a capa sozinha na 1ª página, cada parte sem quebrar no meio quando couber, gráficos nítidos (vetor), sem botões nem partes escondidas, e um rodapé em toda página com relatório, período, filtros, gerado em e fonte. Funciona sem internet ⚖️ D-81 |
| Toca em **Voltar ao painel** | Volta ao Painel |

⚖️ **Decisões da construção (provisórias):** a janela **Exportar arquivo** fecha ao tocar em **Exportar** e a mensagem ("Gerando…", "Excel gerado.") aparece na barra do Relatório (a especificação R-159 punha na janela); **Gerar relatório** só fica desligado quando não há nenhum registro guardado (com o filtro zerando tudo, o relatório abre vazio). Muda se o Galindo preferir outra coisa (F-88).

**O que o Raio X encontrou (F-84):** parte do Relatório que mostra, por regras (sem IA), até **5 achados** (no máximo 2 por regra), cada um com uma frase simples e o botão **ver os registros**: valores fora da curva (mais de 3 vezes o valor do meio); mudança brusca de um mês para o outro; concentração escondida; buracos (coluna vazia em muitos registros, dias sem registro); possíveis repetidos; datas estranhas (no futuro; conclusão antes da abertura); pendentes crescendo; parados há muito tempo. ⚖️ Os limites (3×, 30 dias, 3 meses, 15 pontos com pelo menos 20 registros, 20% vazio, 14 dias) são provisórios, D-72. Os achados usam os registros do filtro atual (D-73). Quando não há nada, a parte diz que não encontrou nada fora do normal. ⚖️ Escolhas da construção: só meses até hoje entram nas comparações e tendências; no período "Tudo", a comparação do resumo ignora datas no futuro; "dias sem registro" mede dias inteiros sem nenhum registro.

**Regras e limites:** a edição fica guardada neste aparelho e entra no backup. Só valores no Excel: nenhuma fórmula, macro ou gráfico nativo (D-12). A idade conta até **hoje**, pelo relógio do aparelho ⚖️ D-65; "atrasado" usa o prazo da Config ⚖️ D-66. ⚖️ **Decisões da construção do Excel visual (F-86, provisórias, D-87):** sem painel escolhido, a planilha **Painel** padrão continua saindo (só some com `Do seu painel` escondida); o título da Capa é o título do relatório (com vários: `Relatório vendas, chamados`); uma data só ganha hora se algum registro tem hora diferente de 00:00; nas tabelas o número da tela vira número de verdade no Excel (percentual com `%`), menos a 1ª coluna e códigos com zero à esquerda; o **Tempo entre duas datas** sai como tabela de faixas mesmo se a forma na tela for velocímetro; **Registros** e **Do seu painel** não entram em `Análises` (têm planilha própria); no `Como ler`, as linhas do painel escolhido vêm depois das partes, sob "Indicadores do painel que você escolheu". ⚖️ **Decisões da construção do PDF (F-87, provisórias, D-88):** no Relatório as barras são desenhadas em vetor (para o PDF sair nítido), com o nome cortado em 17 letras no desenho e inteiro ao passar o dedo/leitor de tela; no Painel continuam as barras de antes; na impressão ficam só os botões que mostram conteúdo (cartões, legendas) e somem os de ação (ver os registros, ⓘ); a mensagem "Na janela que abrir, escolha Salvar como PDF" aparece na barra do Relatório. **Gráficos novos (F-85):** rosca, velocímetro, radar, área e bolhas também valem nas partes do Relatório (Editar relatório → forma do gráfico), com as mesmas regras do P-w. Excel visual (F-86) e PDF (F-87) já existem. Decisões ⚖️ D-64 a D-84 estão no quadro do fim e aguardam o Galindo (F-88), sem travar nada.

### P-x. Fazer backup e restaurar
**Para que serve:** guardar os dados e as escolhas e trazê-los de volta (outro aparelho ou depois de apagar).

**Passo a passo**
| Você faz | O programa faz |
|---|---|
| Abre **Config → Dados deste aparelho** e toca em **Baixar backup** | Baixa `historico_RaioX_<data>.json` com tudo: registros, Config, formatos lembrados, escolhas do painel, Meus indicadores, sinônimos, contas, layout e a memória do que o Raio X aprendeu (P-m) |
| Toca em **Restaurar backup** e escolhe o arquivo | Confere se é mesmo um backup do Raio X (se não for: "Esse arquivo não é um backup do Raio X… Nada foi alterado.") e pergunta: "O backup tem N registros. Somar aos dados atuais ou substituir tudo?" |
| Toca em **Substituir** | Apaga tudo do aparelho e põe o backup no lugar, Config inclusive |
| Toca em **Somar** | Junta os registros do backup aos atuais (mesmo código: campo a campo, como em P-c). Em "Meus indicadores", junta a lista atual com a do backup, sem repetir, até 50; o que passar fica de fora com aviso ⚖️ D-01. Contas e sinônimos também se juntam. A escolha de "O que acompanhar" e os formatos lembrados do backup valem por cima dos atuais; a Config atual fica ⚖️ D-14 |
| Toca em **Cancelar** | Nada muda |

**Regras e limites:** backup até 200 MB. Ao final: "Backup restaurado.". Layout: ver ⚖️ D-32.

### P-h. Apagar todos os dados
**Para que serve:** limpar o aparelho (troca de dono, teste, dados errados).

| Você faz | O programa faz |
|---|---|
| Abre **Config → Dados deste aparelho** e toca em **Apagar todos os dados** | Pergunta: "Isso apaga os N registros deste aparelho. Baixe um backup antes se quiser guardar. Apagar mesmo?" |
| Toca em **Apagar** | Apaga registros, escolhas do painel, Meus indicadores, contas, layouts e o que o Raio X aprendeu (P-m); mostra "Dados apagados." |

**Regras e limites:** **ficam** a Config (cliente, área, logo, metas), os formatos lembrados e os sinônimos ⚖️ D-13: assim o próximo relatório do mesmo sistema entra sem perguntar de novo. Não tem volta sem backup.

### P-y. Criar uma conta personalizada
**Para que serve:** ter no painel um número que é uma conta feita com os campos do relatório (ex.: ticket médio = soma do valor ÷ quantidade de registros).

**Passo a passo**
| Você faz | O programa faz |
|---|---|
| Abre **Config → Contas personalizadas** (com um relatório carregado) | Mostra as contas já salvas desse relatório |
| Escreve o **Nome da conta** e a **Fórmula** (`+ - * /`, parênteses, `quantidade()`, `soma(campo)`, `media(campo)`, `mediana(campo)`, `dias(data1, data2)`, `distintos(campo)`; filtro opcional `situação = cancelado`) | Mostra na hora a **Prévia da conta** com os dados; se há erro, diz qual (ex.: "campo 'valr' não existe; você quis dizer 'valor'?") e não deixa salvar |
| Toca em **Salvar conta** | Guarda a conta; ela aparece em **O que acompanhar** e no **Seu painel**. Nome repetido troca a conta antiga ⚖️ D-23 |
| Pede por escrito "ticket médio por região" | Entende a conta pelo nome e calcula a fórmula em cada região |
| Toca em **Remover** | Apaga a conta |

**Regras e limites:** até 50 contas por relatório; nome até 60 e fórmula até 300 caracteres. A fórmula nunca executa código. Divisão por zero ou sem dados mostra "sem dados". `dias` é a média de dias entre as duas datas ⚖️ D-20. Contas valem só para o relatório em que foram criadas ⚖️ D-23. Entram no backup.

### P-z. Usar a versão Excel (macro) e ver os indicadores
*Fica para a versão 2.0 (Galindo, 26/11/2026): não entra na homologação atual.*

**Para que serve:** quem prefere o Excel no PC importa os arquivos, vê o painel e gera o relatório, com a mesma estrutura do app.

| Você faz | O programa faz |
|---|---|
| Importa os arquivos e diz o que é cada coluna | Junta os registros pelo código |
| No Painel escolhe período, campo de data, campo de categoria, categoria e **campo número** | Mostra o total, a contagem por categoria e a tabela **Indicadores** (soma, média, mediana, mínimo, máximo, sem valor, soma por categoria, registros por mês) |
| Clica em **Gerar relatório** | Cria um arquivo novo com Capa, Resumo, Indicadores e Registros, só com valores ⚖️ D-24 |

**Regras e limites:** ficam de fora da versão Excel: pedido escrito, contas personalizadas, Editar layout, leitura de PDF e imagem, % por situação e tempo entre duas datas (Excel 2016 não comporta bem). O app tem tudo isso.

### P-w. Editar o layout do painel
**Para que serve:** organizar os blocos do painel do seu jeito (ordem, abas, tamanho, forma) sem mexer nos dados. Vale por relatório, entra no backup e no Excel.

**Como é a edição (F-79):** ao tocar em **Editar layout** aparece no topo uma faixa que explica ("Arraste um bloco… Toque nele…"; some com **Entendi, não mostrar de novo**). Cada bloco tem uma alça **⠿**. **Tocar** num bloco o seleciona (borda azul grossa) e só ele mostra as opções (Subir, Descer, Esconder, Duplicar, Mover para…, Tamanho, Forma). **Arrastar** deixa o bloco meio apagado, uma sombra azul mostra onde ele cai, a aba sob o dedo acende e o bloco solto pisca. Em edição, tocar no título não abre a janela de registros.

| Você faz | O programa faz |
|---|---|
| Toca em **Editar layout** (só aparece quando há blocos escolhidos em "O que acompanhar") | Mostra a barra de abas e os controles em cada bloco; o botão vira **Concluir edição** |
| **Subir** / **Descer** (ou arrasta) um bloco | Muda a ordem na tela, no "Seu painel" e no Excel |
| **Nova aba**, **Renomear aba**, **Aba à esquerda/direita** | Cria e organiza abas (nome até 30 letras, sem repetir) |
| **Mover para…** outra aba | O bloco passa para a aba escolhida |
| **Apagar aba** e confirma | Os blocos dela vão para o fim da primeira aba; a pergunta diz "O bloco dela vai…" (1 bloco) ou "Os N blocos dela vão…" ⚖️ D-35 |
| **Tamanho** (Pequeno, Médio, Grande) | Muda a largura na tela; o Excel não muda ⚖️ D-33 |
| **Esconder** / **Mostrar** | Bloco escondido some da tela, do "Seu painel" e do Excel |
| **Duplicar** | Cria uma cópia logo depois, na mesma aba ⚖️ D-31 |
| **Forma** | Troca entre Número, Barras, Linha, **Área**, Pizza, **Rosca**, **Radar**, **Velocímetro**, **Bolhas** e Tabela, só as que o dado permite ⚖️ D-34 e D-77: por mês (Barras, Linha, Área, Pizza, Rosca, Tabela); por grupo (Barras, Pizza, Rosca, Radar, Tabela; valor por grupo também Bolhas); % por andamento (também Velocímetro, mostrando `Concluídos`); **Tempo entre duas datas** (Número ou Velocímetro, com o % dentro do prazo da Config) ⚖️ D-86. Quando o dado não cabe na forma, vira barras com aviso: pizza ou rosca com mais de 8 fatias; radar com menos de 3 ou mais de 10 grupos; bolhas com menos de 2 grupos; **valor negativo em rosca, radar ou bolhas** ("<Forma> não mostra valores negativos: mostrando barras") ⚖️ D-85. Cada fatia, ponto ou bolha pode ser tocada (ou focada e Enter) e abre os registros dela (F-85) |
| **Voltar ao padrão** e confirma | Apaga o layout daquele relatório |

**Regras e limites:** até 20 abas e 200 blocos por relatório. A primeira aba chama **Painel** ⚖️ D-30. O Excel gera uma planilha por aba, na ordem; a tabela de registros só vai na primeira planilha ⚖️ D-36. Restaurar backup com "Somar" só traz o layout de relatório que ainda não tem layout ⚖️ D-32.

### P-v. Carregar relatórios de planilha, JSON, XML ou zip
**Para que serve:** trazer os dados de qualquer arquivo de tabela, sem digitar nada. (PDF e foto com leitura de texto vêm em etapa seguinte.)

| Você faz | O programa faz |
|---|---|
| Toca em **Carregar dados** e escolhe um ou vários arquivos (.csv, .txt, .xlsx, .xls, .ods, .json, .xml, .zip) | Lê cada arquivo no próprio aparelho; nada sai dele |
| (planilha com várias abas) | Cada aba vira um relatório separado, chamado "arquivo - aba" ⚖️ D-40 |
| Responde **Esta coluna é o quê?** na primeira vez | Lembra o formato; o mesmo conjunto de colunas em CSV, planilha, JSON ou XML não pergunta de novo ⚖️ D-41 |
| Escolhe um **.zip** | Abre e lê cada arquivo de dentro; os que não consegue ler ele avisa e segue com os outros |

**Regras e limites:** números saem com vírgula e sem milhar, datas como dd/mm/aaaa ⚖️ D-41; só os valores contam (fórmulas e macros nunca rodam; .xlsm, .xlsb e planilha com senha não são lidos ⚖️ D-42); cada arquivo até 50 MB; zip até 50 arquivos e 200 MB depois de aberto ⚖️ D-43. Mensagens: "Não achei o cabeçalho em <arquivo>.", "Não consegui ler <arquivo>.", "<arquivo>: formato não suportado.".

### P-u. Carregar um relatório em PDF e conferir a leitura
**Para que serve:** trazer os dados de um relatório PDF que tem texto (não escaneado), conferindo antes de guardar.

| Você faz | O programa faz |
|---|---|
| Toca em **Carregar dados** e escolhe o PDF (ou um .zip com PDF dentro) | Lê o texto de cada página no próprio aparelho, acha as colunas pela posição, tira título, rodapé e cabeçalhos repetidos ⚖️ D-52 |
| Vê a janela **Conferir leitura** | Mostra a tabela lida, "Linhas lidas" e "Células marcadas"; células que parecem erradas ficam destacadas ⚖️ D-50 |
| Corrige o que estiver errado direto na tabela | Guarda a correção |
| **Confirmar** | Segue para "Esta coluna é o quê?" (só na primeira vez deste formato) e guarda os registros |
| **Descartar** (ou Esc) | Não guarda nada |

**Regras e limites:** se o PDF não tem tabela (um contrato, por exemplo) aparece "Não encontrei uma tabela neste arquivo" e nada é guardado. PDF com senha ou danificado: "Não consegui ler <arquivo>.". Até 200 páginas e 20 mil linhas; acima disso o programa lê só até o limite e avisa "O arquivo foi cortado em 200 páginas." / "O arquivo foi cortado em 20 mil linhas." ⚖️ D-51.

### P-t. Carregar uma foto ou PDF escaneado (leitura por OCR)
**Para que serve:** trazer os dados de uma foto, print ou PDF escaneado de um relatório, sem digitar. Tudo acontece no aparelho, sem enviar nada para a internet.

| Você faz | O programa faz |
|---|---|
| Toca em **Carregar dados** e escolhe uma ou várias fotos (JPG ou PNG), um PDF escaneado ou um .zip com elas | Melhora a imagem (cinza, contraste, endireita) e lê o texto em português; mostra "Lendo a imagem… n%" |
| Escolhe várias fotos do mesmo relatório de uma vez | Junta tudo numa só conferência, com o cabeçalho uma vez ⚖️ D-62 |
| Vê **Conferir leitura** (foto ao lado) | Marca as células em que o leitor tem dúvida e as que ele corrigiu sozinho (O→0 em código e número) ⚖️ D-60 |
| Corrige o que estiver errado e toca em **Confirmar** (ou **Descartar**) | Guarda só o que você confirmou |

**Regras e limites:** a primeira vez precisa de internet **uma vez** para o aparelho guardar o leitor (cerca de 9 MB, uma só vez); depois funciona sem internet. Sem tabela na imagem: "Não encontrei uma tabela neste arquivo". Até 20 imagens por vez e 120 segundos por imagem ⚖️ D-62. Só português ⚖️ D-63. Modelo de idioma leve ⚖️ D-61: erra um pouco mais, por isso a conferência é obrigatória.

### P-m. Ver, apagar e levar o que o Raio X aprendeu (V2, E2 — F-96)
**Para que serve:** o programa lembra do seu uso (o que você confirmou ou corrigiu sobre as colunas) para perguntar menos da próxima vez. Aqui você vê o que ele guardou, apaga e leva no backup. Nada sai do aparelho (**Fica só neste navegador.**).

| Você faz | O programa faz |
|---|---|
| Abre **Config → O que o Raio X aprendeu** | Mostra "Aprendi com N respostas suas: N palavras de rótulo e N regras criadas." (ou "Ainda não aprendi nada com o seu uso."), o texto "Fica só neste navegador." e a lista **Regras que aprendi** |
| Lê uma regra da lista | Cada linha traz a frase (ex.: `rótulo com "zorgado" + datas recentes → Início do serviço`), **provisória** ou **firme**, quantos acertos e correções teve, e o botão **Apagar** |
| Toca em **Apagar** numa regra | Tira só aquela regra (sem pergunta; ela pode nascer de novo se o padrão se repetir) |
| Toca em **Apagar o que aprendeu** | Pergunta "Isso apaga o que o Raio X aprendeu com o seu uso e as regras que ele criou. Os seus registros continuam. Apagar mesmo?" |
| Toca em **Apagar** (na janela) | Zera a memória e as regras criadas. O mesmo arquivo volta a gerar exatamente as perguntas do primeiro dia. A carga de fábrica e os seus registros ficam. **Cancelar** não muda nada |
| **Baixar backup** → (**Apagar todos os dados**) → **Restaurar backup** | O backup leva a memória (chave `memoria`); **Apagar todos os dados** também zera a memória; **Substituir** traz de volta a memória e as regras. Backup antigo, sem memória, restaura sem erro e a memória fica vazia |

**Como o programa aprende (E2, sem tela ainda: a tela de colunas e o uso desta memória ao carregar chegam na E3):**
- **Palavra de rótulo:** quando você confirma ou corrige o papel de uma coluna, ele guarda a palavra do rótulo da coluna e a dos vizinhos ligada ao que você disse (**firme**). O que ele conclui sozinho é **provisório** (peso 0,3) e não basta para deixar de perguntar. A correção vale já na primeira vez; a conclusão errada perde força.
- **Regra criada:** a mesma combinação (palavras do rótulo + cara do valor, ex. "datas recentes" + conclusão) confirmada por você em **3 arquivos diferentes**, sem nenhuma correção, vira uma regra **provisória**. Com mais **3 acertos** vira **firme**. Cada **correção** tira força (a firme volta a provisória); com **2 correções** a regra sai da lista. A prova mostra "regra que aprendi: …". Regra provisória sugere, mas ainda pergunta; regra firme deixa de perguntar.
- **O que nunca é guardado:** valor de célula, nome de pessoa que está nos dados, nome do arquivo. Uma palavra que aparece em célula do arquivo do momento é ignorada.

⚖️ **Decisões desta etapa (F-96, provisórias):** D-113 a D-117 no quadro do fim.

## Anotações da leitura com o Galindo (26/11/2026)
**Meta (P-b), corrigida na F-71 (26/11):** campo da meta **vazio = sem meta** (o bloco mostra só o percentual dentro do prazo); **0** vale 0%; quem não mexe continua com 90%.

**Versão 2.0 (mudanças grandes, não entram agora; F-72):**
0. **Macro do Excel (`excel/RaioX_Relatorio.bas`, P-z, D-24, F-49):** inteira para a V2; o Galindo não vai testar no Excel real agora. O botão **Gerar Excel do app** (P-g) continua na versão atual.
1. **Clientes ou contratos separados:** seletor "Cliente ▾" no topo, com "+ Novo cliente"; cada um com relatórios, nome, logo, metas, painel e backup próprios; trocar com um toque, sem misturar (hoje é um cliente por aparelho e códigos iguais de clientes diferentes se juntam, D-05).
2. **Histórico de alterações:** a cada carga, comparar registro a registro com o guardado; onde algum campo mudou, guardar a data da carga, o campo, o valor antigo e o novo. Mostrar ao passar o mouse no registro, botão "Exibir histórico" (todas as versões na lista) e extrair no Excel. Só aparece em registro que teve alteração (D-06, "Se mudar").
3. **Compartilhar aprendizado com a GSI:** janela com campo de texto e print colado com Ctrl+V (só texto e print; nenhum outro arquivo; o app redesenha a imagem antes; aviso para não mandar dado pessoal; quem tem imagem salva abre, tira print e cola). Vai junto um arquivo só com as configurações (formatos de coluna, indicadores, sinônimos, contas), nunca os registros. Envio por e-mail para **solucaogsi@gmail.com**: no celular pelo compartilhar do aparelho (anexo junto); no computador baixa o pacote e abre o e-mail pronto. O app continua sem servidor.
4. **OCR em outros idiomas** (D-63).
5. **Fotos pela câmera, várias de uma vez:** tirar várias fotos seguidas e enviar juntas; na tela das fotos, "Adicionar outra foto", "Retirar" a que não ficou boa e um X no canto para fechar.

## Quadro das decisões (marcar na homologação)
*Marcado pelo Galindo em 26/11/2026, na leitura com a conversa: 35 Fica, 2 Muda (D-35, D-51 → F-73), 2 V2 (D-24, D-63).*
| ⚖️ | Onde (procedimento) | Decisão (como funciona) | Por quê | Se mudar | Provisória? | Galindo: Fica / Muda |
|---|---|---|---|---|---|---|
| D-01 | Backup e restaurar | "Somar" junta "Meus indicadores" (sem repetir, até 50). Espec. seção 13, P-06; implementado na F-60 (26/11/2026, com teste) | Não perde o que o usuário já escolheu | "Troca": tarefa pequena, com teste | Sim | **Fica** (26/11) |
| D-02 | Config | Config salva sozinha a cada letra; não há botão Salvar | Menos um passo; nada se perde | Pôr botão Salvar: trivial | Não | **Fica** (26/11) |
| D-03 | Config | Logo até 2 MB, reduzido para até 240 px e guardado no aparelho | Não pesar no aparelho nem no Excel | Mudar os números: trivial | Sim | **Fica** (26/11) |
| D-04 | Carregar relatório | Linha sem valor no Código fica de fora sem aviso | Sem código não dá para juntar nem atualizar | Avisar quantas ficaram de fora: tarefa pequena | Sim | **Fica** (26/11) |
| D-05 | Carregar relatório | Arquivo com o mesmo campo código e códigos já guardados entra no relatório que já os tem (mesmo com outro nome de arquivo) | Juntar relatórios complementares do mesmo sistema | Perguntar antes de juntar: tarefa pequena | Sim | **Fica** (26/11) |
| D-06 | Carregar relatório | Mesmo código: valor novo preenchido substitui o antigo; vazio não apaga | Arquivo novo é o mais atual; arquivo parcial não estraga | Guardar histórico de cada mudança: tarefa maior | Não | **Fica** (26/11) |
| D-07 | O que acompanhar | Nada vem marcado; Cancelar mantém o painel padrão sem salvar | A escolha é da pessoa (nada fixo) | Já vir marcado o essencial: trivial | Sim | **Fica** (26/11) |
| D-08 | Esta coluna é o quê? | A coluna do andamento (antigo Situação) é sugerida pelo nome da coluna (situação, status, estado); a pessoa troca | Situação não dá para adivinhar pelos valores | Outras palavras: trivial | Sim | **Fica** (26/11) |
| D-09 | O que acompanhar | "Em aberto" = situação que não começa com conclu-, finaliz-, encerr-, fechad-, entreg-, cancel-, resolvid-, pag- | Sem lista fixa de um ramo; serve para a maioria dos sistemas | Deixar a pessoa marcar quais situações são "fechadas": tarefa média | Sim | **Fica** (26/11) |
| D-10 | Pedido escrito | "Este mês", "mês passado", "últimos N dias" contam a partir da data mais recente dos registros, não de hoje | Relatório antigo continua dando resposta | Usar a data de hoje: trivial | Sim | **Fica** (26/11) |
| D-11 | Pedido escrito | Erro de digitação aceito com semelhança de 80% ou mais | Equilíbrio entre entender e não chutar | Mudar o número: trivial | Sim | **Fica** (26/11) |
| D-12 | Excel | Sem fórmula, macro ou gráfico nativo; gráfico vira tabela com barra em texto (█) | Segurança e Excel igual à tela em qualquer versão | Gráfico nativo do Excel: tarefa média | Sim | **Fica** (26/11) |
| D-13 | Apagar todos os dados | Apagar mantém Config, formatos lembrados e sinônimos | Próximo relatório entra sem perguntar de novo | Apagar tudo mesmo: trivial | Sim | **Fica** (26/11) |
| D-14 | Backup / Somar | No "Somar", escolha do painel e formatos do backup valem por cima dos atuais; Config não muda (só no Substituir) | O backup traz o arranjo mais completo; não troca o cliente do aparelho | Perguntar item a item: tarefa média | Sim | **Fica** (26/11) |
| D-15 | Painel | A faixa Total / Mais antigo / Mais novo fica sempre no topo, mesmo com escolha | Dá o tamanho e o período do relatório de relance | Esconder quando há escolha: trivial | Sim | **Fica** (26/11) |
| D-16 | Esta coluna é o quê? | Tipos reduzidos a 4 (Número, Data, Grupo, Texto) + Aparece? (Sim/Não) + duas perguntas (qual identifica cada linha; qual mostra o andamento). Data com hora é Data (não há "Data e hora" separado) | Linguagem para quem não sabe Excel; menos escolhas (Galindo, 26/11) | Mudar nomes: trivial | Não (decisão do Galindo) | **Fica** |
| D-20 | Criar conta personalizada | `dias(data1, data2)` devolve a **média** de dias entre as duas datas | A especificação não dizia qual estatística | Trocar por mediana: tarefa pequena, com teste | Sim | **Fica** (26/11) |
| D-21 | Criar conta personalizada | Divisão por zero (ou resultado indefinido) mostra "sem dados" em vez de mensagem de erro | Espec. CA-53 pede "sem dados" | Mostrar erro: tarefa pequena | Não | **Fica** (26/11) |
| D-22 | Criar conta personalizada | A sugestão de campo no erro sai em minúsculas ('valor'), como no exemplo da especificação | Seguir o CA-52 ao pé da letra | Mostrar o nome exato do campo: troca de texto | Sim | **Fica** (26/11) |
| D-23 | Criar conta personalizada | Contas valem por relatório (não são globais); nome repetido substitui a antiga | Campos mudam de um relatório para outro | Contas globais: tarefa maior | Sim | **Fica** (26/11) |
| D-24 | Versão Excel | O catálogo na macro é só o que cabe no Excel 2016: total, soma/média/mediana/mínimo/máximo, soma por categoria e registros por mês; o campo número é escolhido no Painel (B11) | Espec. 9b e seção 12 (fora do escopo: pedido escrito, layout, OCR) | Levar também % por situação e tempo entre datas: tarefa média | Sim | **V2** (26/11: macro do Excel inteira fica para a versão 2.0) |
| D-30 | Editar layout | A primeira aba chama `Painel` | Mesmo nome da planilha do Excel (etapa 4) | Outro nome: trivial | Não | **Fica** (26/11) |
| D-31 | Editar layout | Duplicar cria a cópia na mesma aba, logo depois do original | Espec. não dizia onde | Cópia na aba escolhida: tarefa pequena | Sim | **Fica** (26/11) |
| D-32 | Editar layout / Backup | Restaurar com "Somar" só traz layout de relatório sem layout | Evita desfazer o arranjo atual | Sobrescrever: trivial | Sim | **Fica** (26/11) |
| D-33 | Editar layout | Tamanho não muda o Excel | Planilha não tem largura de bloco | Nenhum efeito possível | Não | **Fica** (26/11) |
| D-34 | Editar layout | Formas permitidas por tipo de bloco: número só Número; por categoria Barras/Pizza/Tabela; por mês também Linha | "quando o tipo de dado permite" | Liberar mais formas: tarefa média | Sim | **Fica** (26/11) |
| D-35 | Editar layout | A mensagem de apagar aba diz "Os N blocos dela vão para a primeira aba." (inclusive com 1 bloco) | Texto literal da espec. | Singular: trivial | Sim | **Muda** (26/11), feito na F-73: com 1 bloco, "O bloco dela vai para a primeira aba." |
| D-36 | Editar layout / Excel | A tabela de registros só aparece na primeira planilha de painel de cada relatório | Não repetir milhares de linhas em cada aba | Repetir em todas: trivial | Sim | **Fica** (26/11) |
| D-40 | Carregar planilha | Cada aba da planilha vira um relatório à parte, "arquivo - aba" | Espec. 7: "cada aba vira um conjunto candidato" | Juntar abas num só: tarefa média | Sim | **Fica** (26/11) |
| D-41 | Carregar planilha/JSON/XML | Número com vírgula e sem milhar, data dd/mm/aaaa, para o formato lembrado do CSV servir | Reaproveitar o que o usuário já respondeu | Perguntar de novo por tipo de arquivo: trivial | Sim | **Fica** (26/11) |
| D-42 | Carregar planilha | .xlsm, .xlsb e planilha com senha não são lidos | Segurança (macros) e simplicidade | Aceitar .xlsb: tarefa pequena | Sim | **Fica** (26/11) |
| D-43 | Carregar zip | Até 50 arquivos e 200 MB depois de aberto; acima disso nada do zip entra | Proteção contra arquivo-bomba | Mudar os números: trivial | Sim | **Fica** (26/11) |
| D-50 | Carregar PDF | PDF sempre abre a conferência, mesmo sem nenhuma célula marcada | Espec. 7: tudo de PDF/OCR passa pela conferência | Pular a conferência quando tudo parece certo: tarefa pequena | Não | **Fica** (26/11) |
| D-51 | Carregar PDF | Até 200 páginas e 20 mil linhas; acima disso corta e avisa | Proteção do aparelho | Mudar os números: trivial | Sim | **Muda** (26/11): continua cortando, mas avisa "O arquivo foi cortado em 200 páginas / 20 mil linhas." (feito na F-73) |
| D-52 | Carregar PDF | Colunas achadas pela posição do texto; tabelas desenhadas só por linhas (sem alinhamento de texto) podem não ser lidas | Simplicidade, sem IA | Melhorar a leitura: tarefa maior | Sim | **Fica** (26/11) |
| D-60 | Foto/OCR | Confusões do leitor (O por 0, I por 1…) são corrigidas sozinhas só em colunas de código e número, mas a célula fica marcada | Reduz erro sem esconder a mudança | Não corrigir sozinho: trivial | Sim | **Fica** (26/11) |
| D-61 | Foto/OCR | Modelo de idioma leve (1,4 MB) | Rápido e leve no celular | Modelo completo (6,7 MB): tarefa pequena | Sim | **Fica** (26/11) |
| D-62 | Foto/OCR | Até 20 imagens por vez e 120 s por imagem; fotos do mesmo envio com o mesmo cabeçalho viram uma conferência só | Proteção do aparelho | Mudar os números: trivial | Sim | **Fica** (26/11) |
| D-63 | Foto/OCR | Só português | Espec. 7 | Outros idiomas: tarefa pequena | Não | **V2** (26/11): ler outros idiomas |
| D-64 | Tela Relatório | O relatório é o do relatório aberto no Painel, com os mesmos filtros; o Excel continua com `Formato` e pode levar todos os relatórios, cada um com o seu relatório (editado ou padrão) | o Painel mostra um relatório por vez | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-65 | Tela Relatório | Idade contada até hoje (relógio do aparelho), não até a data mais recente dos dados (diferente de D-10) | o Galindo pediu "a idade agora". Data no futuro sai das faixas e vira achado | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-66 | Tela Relatório | Atrasado usa o prazo que já existe na Config (`prazoH`, padrão 24 h), sem campo novo; mostrado em dias quando o prazo é múltiplo de 24 e ≥ 48 h | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-67 | Tela Relatório | Período anterior: mês anterior / mesmo número de dias antes / último mês com registros contra o anterior (com `Tudo`). Setas sem cor de bom ou ruim (o app não sabe se subir é bom) | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-68 | Tela Relatório | A meta da Config vale também para `Concluídos` (% que não está em aberto), além do `Dentro de <prazo>` | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-69 | Tela Relatório | Até 3 campos Grupo em `quem concentra`; medida = soma do 1º Número (senão contagem); frase dos 3 primeiros + quantos para chegar a 80% | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-70 | Tela Relatório | Aviso de média puxada quando média > 1,2× ou < 0,8× a mediana | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-71 | Tela Relatório | Resumo executivo: ordem fixa, até 5 frases; com poucos dados pode ter menos de 3 | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-72 | Tela Relatório | Limiares dos achados (tabela 9c.7: 3× mediana, 30 dias, 3 meses, 15 pontos com ≥ 20 registros, 50% e 2×, 20% vazio, 14 dias, 1 par), a prioridade e o corte de 2 por regra e 5 no total | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-73 | Tela Relatório | Achados usam os registros filtrados (com filtro de mês, data no futuro não aparece) | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-74 | Tela Relatório | Edita-se texto, título, observação, ordem, esconder e forma; número não se edita. Texto editado não é refeito quando os dados mudam, mas ganha o aviso R-163 | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-75 | Tela Relatório | `Do seu painel` é uma parte só (a ordem interna é a do Editar layout); escondê-la tira as planilhas de painel do Excel | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-76 | Tela Relatório | Tela e PDF mostram os 100 primeiros registros; o Excel leva todos | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-77 | Tela Relatório | Formas permitidas da 9c.10; o velocímetro de `% por <andamento>` mostra `Concluídos` | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-78 | Tela Relatório | No Excel, a barra em `█` vira barra de dados (formatação condicional, não é fórmula); muda D-12 só nesse ponto (continua sem gráfico nativo, fórmula ou macro) | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-79 | Tela Relatório | Nas planilhas, A1/A2/A3 passam a ser linha pequena, faixa de título e linha em itálico (substitui R-81: A1 `Painel`, A2 `Relatório: <conjunto>`) | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-80 | Tela Relatório | Planilhas novas `Resumo` e `Análises` entre `Como ler este relatório` e as de painel; `Como ler este relatório` passa a existir sempre | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-81 | Tela Relatório | PDF pela impressão do navegador ("Salvar como PDF"), sem biblioteca nova; arquivo PDF baixado direto fica para a V2 | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-82 | Tela Relatório | Título padrão `Relatório <relatório>` (a pessoa troca em `Título do relatório`) | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-83 | Tela Relatório | `Fonte` = nome do relatório e quantidade de registros (o app não guarda o nome do arquivo de origem) | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-84 | Tela Relatório | Cores do Excel e do relatório: `#0F2A4A` (faixa), `#1F6FEB` (destaque), `#EEF3FB`, `#F4F6FB`, `#DFE4EF`, `#5B6683` | Especificação 9c.13 | Ajustar: tarefa pequena | Sim | **Aguarda o Galindo** (F-88; não trava) |
| D-85 | Editar layout / Relatório (forma do gráfico) | Rosca, radar e bolhas com algum valor negativo (ou não finito) caem em barras, com o aviso "<Forma> não mostra valores negativos: mostrando barras" | Fatia, raio ou bolha negativa não tem desenho que se leia; barras mostram o sinal | Outra saída (ex.: esconder os negativos): tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-86 | Editar layout (Tempo entre duas datas) | O bloco Tempo entre duas datas aceita Número ou Velocímetro; o velocímetro mostra o % dentro do prazo da Config e marca a meta | A especificação não dizia a forma da parte Tempo; o prazo da Config já existe | Tirar ou trocar a forma: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-87 | Exportar arquivo → Excel | Escolhas da construção do Excel visual listadas no P-g (Painel padrão sem escolha, título da Capa, hora nas datas, números nas tabelas, Tempo como tabela de faixas, o que fica fora de Análises, ordem do Como ler) | A especificação 9c.8 não fixava esses detalhes | Cada item: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-88 | Exportar arquivo → PDF | Barras do Relatório em vetor (nome cortado em 17 letras no desenho); na impressão só botões de conteúdo; mensagem "escolha Salvar como PDF" na barra do Relatório | A especificação 9c.9 pede gráficos em vetor e não fixava esses detalhes | Cada item: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-89 | Números, gráficos, Excel e PDF (F-89, pendências das revisões) | Número de 1e15 ou mais (ou não finito) deixa de ser número (códigos com mais de 15 dígitos viram texto); valor fora do comum em pizza/rosca/radar/bolhas cai em barras com o aviso "<Forma> não mostra valores fora do comum: mostrando barras" e aparece como "—" nas barras; linha e área desenham os últimos 120 pontos (a tabela traz todos); até 200 relatórios editados (o 201º não é guardado, com aviso); no Excel, mais de 15 dígitos ou 10 casas fica como texto, nome de aba perde o `!`; nome sugerido do Excel/PDF com até 60 letras; rodapé do PDF numa linha com reticências | Proteções contra arquivo estranho ou forjado apontadas pelos Revisores | Cada item: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-110 | V2: o cérebro (F-95, motor sem tela ainda) | A prova de cada conclusão são as até 3 pistas mais fortes (a frase para a tela vem na E3); o ano de referência é o relógio do aparelho; carga com qualquer parte errada é ignorada inteira e o app segue só com as regras (nunca dá erro); arquivo sem registros devolve "sem registros" | Mesmo comportamento da prova do cérebro (F-93), conferido campo a campo contra o protótipo | Cada item: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-111 | V2: memória sem valor de célula (F-104) | A memória e a carga só guardam palavra de rótulo de coluna que não aparece em nenhuma célula do arquivo (ex.: `setor` não é guardado num arquivo com "Setor 1"); raízes do livro continuam livres; sem mapa, nada do arquivo é guardado; o build recusa carga com número inválido e escapa `/`; carga com mais de 20 MB ou 50 mil pistas é ignorada | Nenhum dado de cliente vai para a memória nem para a carga que viaja no app | Revisão de segurança da F-104 (M-4: nome de pessoa como rótulo de coluna) → F-106 | Sim | **Aguarda o Galindo** (não trava) |
| D-112 | V2: lista permitida de rótulos (F-106) | A carga que viaja dentro do app só pode ter pista de rótulo de uma lista fixa de 184 palavras genéricas de negócio (`rotulos_genericos` no livro: total, mês, vendas, cliente, setor…); carga com pista fora da lista é recusada inteira (app e build); a sala de aula descarta. Provisório para a E2 (F-96): a memória do uso, que fica só no aparelho, pode aprender rótulo próprio do cliente, mas nunca palavra que aparece em célula | Nome de pessoa usado como cabeçalho (tabela cruzada) nunca vai para a carga pública | Rótulos próprios do cliente não entram na carga; só se aprendem no aparelho de quem usa (F-96) | Sim | **Aguarda o Galindo** (não trava) |
| D-118 | V2: carga do cérebro no app sozinha (F-105) | De hora em hora o GitHub traz a última carga aprovada na sala de aula; só entra se a versão for maior, sem pista fora da lista, e se os testes do cérebro (prova fixa incluída) passarem; senão o app fica com a anterior | O app aprende todo dia sem depender do Claude | Precisa da chave só leitura do gsi-oficina (segredo `OFICINA_LEITURA`) | Sim | **Aguarda o Galindo** (chave) |
| D-113 | V2: memória do uso por cliente (F-96, P-m) | A memória fica no IndexedDB (loja `memoria`), com o nome do cliente da Config como chave. Ao mudar o nome do cliente: se já existe memória para o novo nome, vale a dela; se não, a atual passa para o novo nome (renomear não perde o que aprendeu). **Apagar todos os dados** também zera a memória. Restaurar backup: **Substituir** troca a memória pela do backup (ou deixa vazia, se o backup é antigo); **Somar** só preenche se a atual estiver vazia | A especificação diz "por cliente" mas o app só tem um cliente na Config | Mesclar memórias no Somar, ou memória única do aparelho: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-114 | V2: peso da resposta da pessoa (F-96, CA-310) | Cada resposta da pessoa vale 6 vezes a pista guardada (para a correção valer já na 1ª vez, sem perguntar de novo): a conclusão certa sobe e a errada desce metade. Resposta da pessoa é firme; a do app é provisória (0,3). Força limitada a ±100 | Com peso 1 seriam precisas 6 respostas para virar uma conclusão (como no protótipo) | Mudar o 6: uma constante | Sim | **Aguarda o Galindo** (não trava) |
| D-115 | V2: regras criadas pelo app (F-96, CA-313) | Combinação = palavras do rótulo (e raízes do livro) + cara do valor (ex. datas recentes) + conclusão; só conta o que a pessoa confirmou. Nasce provisória em 3 arquivos diferentes, sem correção (correção não conta para criar). Firme com 6 acertos (3 + mais 3). 1 correção: perde metade da força e a firme volta a provisória; 2 correções: some. Arquivo repetido conta uma vez (guarda só um código curto do nome, não o nome). Regra provisória sugere mas continua perguntando; a firme deixa de perguntar. Até 200 regras | A especificação define 3 arquivos, mais 3 acertos e 2 correções; o resto não estava dito | Cada item: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-116 | V2: rótulo próprio no uso e limpeza do B-6 (F-96) | O uso aprende palavra de rótulo do cliente fora da lista permitida (D-112), nunca palavra que aparece em célula: no arquivo do momento essa pista é ignorada (sem apagar, pois em outro arquivo ela pode ser só rótulo). A função pública `guardar` continua só com a lista e descarta do uso recebido o que estiver fora dela (B-6) | Nome de pessoa que está nos dados não pode pesar nem ser guardado | Voltar a só lista no uso: uma constante | Sim | **Aguarda o Galindo** (não trava) |
| D-117 | V2: telas da Config (F-96) | **Apagar** numa regra da lista tira só aquela regra, sem pergunta; **Apagar o que aprendeu** pergunta antes. Enquanto uma janela de pergunta está aberta, o fundo fica escondido para leitor de tela | Apagar uma regra é barato (ela renasce se o padrão voltar); apagar tudo não | Pedir confirmação também na regra: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-119 | V2: apagar vale para todos os clientes (F-107, M-6) | **Apagar todos os dados**, **Apagar o que aprendeu** e **Restaurar > Substituir** esvaziam a loja `memoria` inteira (a de todos os clientes, não só a do nome da Config); no Substituir fica só a memória do backup, no nome atual. A frase de confirmação do Apagar o que aprendeu diz "de todos os clientes" | Voltar a digitar o nome de um cliente antigo trazia de volta o que ele tinha ensinado; D-113 promete que apagar zera | Apagar só o cliente atual com pergunta extra: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-120 | V2: cliente novo começa sem memória (F-107, B-8) | Ao mudar o nome do cliente na Config, vale a memória guardada para o nome novo; se não existe, começa vazia. A do nome antigo **continua guardada** e volta se ele digitar o nome antigo. Muda a regra de "renomear não perde" do D-113: o app não distingue renomear de trocar de cliente, e levar a memória de um cliente para outro vaza as palavras de rótulo dele | Aqui privacidade vale mais que comodidade; o custo (digitar o nome antigo de volta) é pequeno | Perguntar "É o mesmo cliente com outro nome?" ao mudar: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-121 | V2: limites do backup e formato da memória (F-107, M-5, B-9) | Backup com memória adulterada não trava a aba (F-108, B-10: a leitura de `tipo`/`data` também para cedo, depois de 10 mil chaves visitadas e 50 conceitos por pista; o que sobra é só percorrer as chaves, cerca de 0,4 s por milhão, junto do `JSON.parse` que já leva mais que isso): regra/candidata com mais de 8 pistas é recusada sem custo; só os últimos 200 arquivos de cada item são lidos; só os primeiros 1000 itens de `regras` e os últimos 1000 de `candidatas` são lidos (as 200 de cada continuam o limite). `cara` só aceita `ano:recente`, `ano:decadas_atras` ou `cara:` + até 20 letras; pista de rótulo só letras minúsculas, números e `_` (o que `F.tokens` gera); o resto é descartado. Gravar a memória falhou (sem espaço no aparelho): a memória em uso não muda e a tela avisa | Mesmas regras do cérebro; teste: 1 milhão de marcas, 100 mil candidatas com 200 marcas cada e milhões de chaves em `tipo` em menos de 1 s (`tests/test_f108.py`) | Aumentar os cortes: constantes | Sim | **Aguarda o Galindo** (não trava) |
| D-122 | V2: nome usado como cabeçalho na memória do aparelho (F-107, B-7) | **Risco aceito, registrado**: arquivo cujo cabeçalho tem nomes de pessoas (tabela cruzada) pode deixar essas palavras na memória do aparelho (D-112/D-116, só se a palavra não aparece em célula) e no backup que a pessoa baixa. Elas saem de todo o aparelho com **Apagar o que aprendeu** ou **Apagar todos os dados** (D-119); a carga que viaja no app nunca as leva (D-112) | O backup já leva os registros completos; endurecer (não aprender rótulo de tabela cruzada) fica para depois | Não aprender rótulo próprio em tabela cruzada: tarefa média | Sim | **Aguarda o Galindo** (não trava) |
| D-123 | V2 E3: dois jeitos de montar a planilha (F-97) | **Tabela simples** (os grupos que a fórmula acha são as colunas do cabeçalho, ou a fórmula não acha rótulo nenhum): uma coluna por coluna do arquivo, e o formato continua lembrado pela posição, como antes. **Ficha, relatório agrupado ou sem cabeçalho**: as linhas da planilha são os registros da fórmula e o formato lembra o grupo de cada coluna. Título do relatório e título de trecho (contexto) **não entram** na planilha nesta etapa. Da tela antiga ficam: Nome do relatório, cabeçalho em outra linha, sem cabeçalho, coluna que identifica a linha, coluna do andamento e o aviso de linhas em branco | Ficha (print do Galindo de 30/11) virava uma linha só; tabela simples continua igual ao que já foi homologado | Nome do trecho como coluna ("Tipo (OS relacionada)") vem na E4 | Sim | **Aguarda o Galindo** (não trava) |
| D-124 | V2 E3: nome da coluna de data (F-97) | Data **com nome** no arquivo continua com o nome do arquivo; o papel aparece em "Parece …" e em "Nome = Data (papel)". Data **sem nome** recebe o nome do papel (ex.: "Início do serviço"). Ao escolher uma data em **Não, é…**, o campo passa a ser o nome da data, se a pessoa não digitou outro | Não troca os nomes que a pessoa já conhece nos relatórios guardados | Sempre preencher com o papel: trivial | Sim | **Aguarda o Galindo** (não trava) |
| D-125 | V2 E3: Config → Formatos lembrados → Editar (F-97) | Continua com a grade antiga (Aparece?/Nome/Tipo) até a E4; arquivo novo já abre a tela nova | A tela nova precisa do arquivo original, que o app não guarda | Editar com a tela nova (guardar uma amostra do arquivo): tarefa média | Sim | **Aguarda o Galindo** (não trava) |
| D-126 | V2 E3: nome curto sugerido (F-97) | Mais de 6 palavras: o texto vira explicação e o nome curto é a 1ª palavra mais as 3 seguintes que não são "de, da, que, o…" ("Data em que o cliente fez o pedido" → "Data cliente fez pedido") | Regra simples, sem IA | Outra regra: trivial | Sim | **Aguarda o Galindo** (não trava) |
| D-127 | V2 E3: o que a tela ensina à memória (F-97) | Ao **Confirmar**: resposta da pessoa (Sim, Não é…, Manter, Usar a sugestão) entra firme; "Já identifiquei sozinho" sem Corrigir entra provisório (0,3, D-100); pergunta de "Preciso da sua ajuda" sem resposta entra na planilha com a conclusão do app, mas **não ensina nada**; coluna tirada ou vazia não ensina. A escolha da coluna que identifica e do andamento não ensina | Só aprende o que alguém conferiu | Ensinar também a ajuda não respondida: trivial | Sim | **Aguarda o Galindo** (não trava) |
| D-128 | V2 E3: os 8 tipos guardados (F-97) | Valor (R$) e Número viram campo numérico; Categoria vira grupo; Data vira data; Código, Tempo (duração) e Texto viram texto; "Código (identifica o registro)" vale para a coluna escolhida em "Qual coluna identifica cada linha?" (uma por relatório; escolher esse tipo em Não, é… troca a escolha) | Painel, filtros e Excel já trabalham com esses tipos | Duração como número de horas: tarefa média | Sim | **Aguarda o Galindo** (não trava) |
| D-129 | V2 E3: "Quer manter mesmo assim?" (F-97) | Só para **data** contra a ordem no tempo (a fórmula viu a ordem em 90% ou mais dos registros, e a resposta põe a data fora da ordem natural Abertura → Compra → Início → Fim → Encerramento em relação a outra data). O cruzamento entre relatórios (80%) entra com vários arquivos, na E4. Confirmar espera a resposta | Só incomoda quando a prova é forte | Também para tipo: tarefa pequena | Sim | **Aguarda o Galindo** (não trava) |
| D-130 | V2 E3: tamanho da planilha montada (F-97) | Mostra as 10 primeiras linhas (e o total) | Cabe na tela do celular; o resto entra igual | Outro número: trivial | Sim | **Aguarda o Galindo** (não trava) |
| D-131 | V2 E3: teto de linhas do jeito ficha (F-109, M-7 da revisão da F-97) | O jeito ficha / sem cabeçalho roda a fórmula no arquivo inteiro na thread principal; o teto é **150 mil linhas** (medido: 100 mil = 3 s, 300 mil = 15 s e 483 MB). Acima, aviso claro e nada é importado nem gravado | É a solução mais simples e robusta: aviso antes de travar, sem formato gravado que refaça o laço; Worker com o core ficou para depois | Worker com barra de progresso: tarefa grande; teto diferente: trivial | Sim | **Aguarda o Galindo** (não trava) |
| D-132 | V2 E3: campo que só aparece depois da linha 5.001 (F-109, nota da revisão da F-97) | Aviso na importação em vez de sumir calado; a tela continua olhando só a amostra | Integridade sem refazer a tela | Tela olhar o arquivo todo: tarefa média | Sim | **Aguarda o Galindo** (não trava) |
| D-133 | V2 E3: memória e arquivo inteiro (F-109, B-15 e B-16) | Ao Confirmar, a palavra que aparece em **qualquer célula do arquivo inteiro** (não só da amostra) nunca vai para a memória, também no caminho das colunas sem grupo; se o cabeçalho foi escolhido à mão ("O cabeçalho está em outra linha"), a memória **não aprende** com aquela tela. **Ajustada pela D-134 a D-136** | Cumpre a D-116 sem custo na tela | Só filtrar: não cobre o cabeçalho escolhido errado | Sim | **Aguarda o Galindo** (não trava) |
| D-134 | V2 E3: jeito ficha e a memória (F-109, 2ª rodada) | No jeito ficha o filtro de "palavra de célula" usa só as células de **valor** (o que a fórmula pôs nos registros do arquivo inteiro), não os rótulos, que também são células. Assim a ficha ensina o rótulo (ex.: Situação) e continua sem guardar nome de pessoa nem valor | Sem isso a ficha não ensinava nada (todo rótulo era "célula") | Excluir só o que a fórmula marcou como rótulo: mesmo efeito, mais código | Sim | **Aguarda o Galindo** (não trava) |
| D-135 | V2 E3: a memória só aprende depois de importar (F-109, B-17) | O que a tela ensina só vai para a memória quando a importação é aceita; arquivo recusado (ex.: ficha acima de 150 mil linhas) não ensina nada | Memória sem lição de arquivo que não entrou | Aprender ao Confirmar (como era) | Sim | **Aguarda o Galindo** (não trava) |
| D-136 | V2 E3: uma varredura só e nome com até 200 caracteres (F-109, M-8 e B-18) | O conjunto de palavras do arquivo é calculado **uma vez** por arquivo ao aprender, não uma por resposta (25 MB: de 18 s para 1 passada); o nome do relatório é cortado em 200 caracteres também no valor inicial e ao Confirmar | Evita aba parada em arquivo grande | Worker: tarefa grande | Sim | **Aguarda o Galindo** (não trava) |
| D-137 | V2 E4: Editar formato lembrado com a tela nova (F-98; resolve a D-125) | A tela nova é montada com os registros já guardados do formato (até 500), sem guardar amostra do arquivo; nomes fixos (os registros são guardados por nome), tipo e × mudam | Nada de célula a mais guardada no aparelho; mesmo jeito de olhar | Guardar amostra do arquivo: tarefa média | Sim | **Aguarda o Galindo** (não trava) |
| D-138 | V2 E4: quais 3 exemplos (F-98) | Até 2 que desempatam (a data bate com uma só data do mesmo registro no outro arquivo), 1 que falta em outro arquivo, o resto pela ordem; janela abre em até 220 px de altura | Mostra o caso que decide e o caso que falta | Outro critério: trivial | Sim | **Aguarda o Galindo** (não trava) |
| D-139 | V2 E4: cruzamento (F-98) | O mesmo registro é achado pela coluna do outro arquivo que mais contém os identificadores deste; resolve com ≥ 80% de iguais (sem diferenciar maiúscula/acento) e pelo menos 3 registros nos dois; a coluna cruzada acompanha o tipo da outra até a pessoa responder; identificador igual ao identificador vira o identificador | Regra do V2.4 com o mínimo para não decidir com 1 ou 2 registros | Outro mínimo: trivial | Sim | **Aguarda o Galindo** (não trava) |
| D-140 | V2 E4: vários arquivos numa tela só (F-98) | Arquivos de formato novo do mesmo envio vão juntos; os de formato já lembrado entram direto e não aparecem na miniatura; arquivo com a mesma assinatura de outro do envio segue o primeiro (não pergunta); cada arquivo continua com o seu formato e o seu "Nome do relatório"; "No outro relatório" compara só os arquivos do mesmo envio | Simples e sem perguntar duas vezes | Comparar também com relatórios já guardados: tarefa média | Sim | **Aguarda o Galindo** (não trava) |
| D-141 | V2 E4: "Não pertence?" (F-98) | Vale para a importação deste envio (o formato lembrado não guarda os valores marcados, para não guardar valor de célula); a coluna nova chama "Separado de <coluna>" e entra em Preciso da sua ajuda; mover para outro grupo junta com "; " | Sem valor de célula no formato | Regra pelo jeito do valor (ex.: e-mail): tarefa média | Sim | **Aguarda o Galindo** (não trava) |
| D-142 | V2 E4: olhos nas fichas (F-98) | Linha "rótulo, valor, rótulo, valor" (rótulos que repetem, valores que aparecem uma vez) não é cabeçalho; "rótulo + número inteiro" repetido 3+ vezes com números diferentes é identificador, não total (a não ser "Total"/"Soma"); rótulo que repete depois de um título interno leva o título no nome. Mudou igual no protótipo Python (paridade 0); prova fixa CA-303 igual (11 erros, 44 perguntas, 2 calados) | Corrige as fichas de 4 células por linha da prova da F-93 | — | Sim | **Aguarda o Galindo** (não trava) |
