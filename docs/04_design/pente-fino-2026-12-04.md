# Pente fino visual — 04/12/2026 (F-150)

Pedido do Galindo: "você mesmo analisar, olhar e ver o que tá bom e o que não tá, pela visão do mercado". Autorizado a fazer e pôr no ar.
Como foi feito: prints de todas as telas (Painel padrão, Painel com indicadores escolhidos, Relatório, Config; computador 1366 px e celular 390 px)
com um arquivo de compras fictício de 300 pedidos, comparados com o que painéis de mercado (Power BI, Metabase, Looker) entregam:
alinhamento, hierarquia, KPI que diz algo, consistência de unidade, nada repetido, ajuda técnica escondida, letra legível.

## O que está bom
- Tema escuro coerente, ciano como cor única de destaque, barras listradas reconhecíveis.
- Topo com abas, Carregar dados e marca GSI bem resolvidos.
- Relatório com capa, atalhos e textos em linguagem simples ("Resumo executivo", "O que o Raio X encontrou").
- Celular: composição empilhada com 4 cartões no alto funciona.

## Corrigido nesta rodada (no ar)
| # | Problema | Correção |
|---|---|---|
| 1 | Cartões de tempo ficavam fora das abas do painel e não dava para editar | Viraram blocos do painel (automáticos), dentro das abas, com mover/tamanho/esconder |
| 2 | Tempo por comprador/fornecedor/setor só em texto corrido | Barras pela mediana, o mais lento em destaque, frase "Mais lento / mais rápido", números completos embaixo |
| 3 | Cabeçalho da tabela quebrava o nome no meio ("Fornec edor") | Nome inteiro em cima, setas e × embaixo |
| 4 | "i" fora do centro da bolinha e por baixo da alça de arrastar | "i" desenhado no centro; no Editar layout ele se afasta da alça |
| 5 | Ponteiro do mostrador cruzava o número ("15 dias") | Ponteiro virou uma bolinha na ponta do arco; número maior e no centro |
| 6 | "i" solto à esquerda quando os cartões do resumo somem | Some junto; quando aparece, fica à direita |
| 7 | Relatório: barras de "Compras por mês" espremidas num canto, sem legenda | Barras ocupam a largura; legenda Entrou/Saiu |
| 8 | Nomes cortados nas barras ("Gama Distribuid…") | Coluna do nome mais larga |
| 9 | "Já identifiquei sozinho (certeza 90%)" com o peso de um número | Linha discreta, botões menores |
| 10 | Tabelas e letras pequenas (F-147) e Excel sem a cara do app (F-148) | Feito antes, no mesmo dia |

## Para o Galindo decidir (mexe em regra, não só em aparência)
| # | O que o mercado faria | Por quê |
|---|---|---|
| A | **Prazo padrão de 24 h vira prazo pelos dados** (ex.: a mediana) enquanto ele não define um na Config | Com pedidos que levam dias, o 24 h deixa "No prazo 0%" e "Dentro de 24 h 0,0%" em todo lugar: o lugar mais nobre da tela não diz nada |
| B | **Tirar repetições do Painel**: "Pedidos por fornecedor" (alto) e "Por fornecedor" (embaixo); "Pedidos por mês" e "Por mês"; "Tempo por fornecedor" (alto, média) e "Tempo até resolver por fornecedor" (mediana) | Painel de mercado mostra cada coisa uma vez. A D-262 manteve por causa da macro |
| C | **Uma medida só para tempo**: o alto usa média ("16,9"), os cartões usam mediana ("18 dias") e formatos diferentes ("15 dias 12 h") | Mesma pergunta com dois números confunde |
| D | **Cartões "Mais antigo / Mais novo"** ocupam uma faixa inteira só com duas datas | Viram uma linha pequena "Período: 01/06 a 23/11" no topo |
| E | **Cartão "Pedidos em aberto / sem data de entrega"** (150 de 300) no alto | Hoje está escondido em "150 com as duas datas" |
| F | **Config: "Conhecimento de fábrica: versão 96 (293 aulas…)"** | É linguagem interna da GSI; para o cliente bastaria "O Raio X já sabe ler N tipos de relatório" |
| G | **2ª faixa de ferramentas** (Cliente, Tirar fotos, Apagar tudo, O que acompanhar, Editar layout, Entender este painel + 5 "i") | Mercado esconde isso num menu "⋯" ou "Ajustes"; deixa à vista só Carregar e Exportar |
