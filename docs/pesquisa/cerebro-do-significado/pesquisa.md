# Pesquisa: cérebro do significado (V2.19)

Conversa do Galindo, 01/12/2026 (~19h30–20h05), durante o 2º passo da homologação (F-69). Aprovado por ele: "aprovo tudo, por mim pode colocar tudo isso".

## O problema (visto no teste com `vendas.csv`)
O cérebro sabe **o que** cada coluna é (Categoria, Valor, Data), mas não **o que significa**. Os títulos do painel saem de frase fixa (`src/app.js:2912`, "X: quem concentra"); nenhum número diz de onde vem (H-01 a H-07 em `registro-v219-rascunho.md`).
Falta: (1) saber o que é cada linha (uma venda, um chamado, uma O.S.); (2) neurônios de papel para categorias (quem faz, quem recebe, onde), como já existe para datas; (3) relacionar colunas (Vendedor + Valor = "quem mais vendeu"); (4) comparar palavras (Comprador ≈ Cliente), com lembrança provisória; (5) a boca do painel falar pelo cérebro; (6) aulas e memória disso.

## Fontes e o que cada uma traz
1. **FrameNet / FrameNet Brasil (UFJF)**: cada acontecimento é uma cena com papéis fixos (Commerce_buy / Commerce_sell: comprador, vendedor, mercadoria, dinheiro) e um lado de olhar ("vender" põe o vendedor em primeiro plano; "comprar", o comprador). → livro de cenas e papéis.
2. **Kimball (modelagem dimensional)**: medidas aditivas (valor de venda), semiaditivas (saldo, estoque: não somam no tempo) e não aditivas (preço unitário, %, temperatura); para %: somar as partes e só depois dividir. → jeito de somar de cada número; senso crítico barra "soma de %".
3. **Power BI Q&A, esquema linguístico**: frases de relação ("clientes compram produtos"), com sujeito e objeto do verbo, geradas pelo nome das colunas, e sinônimos. Q&A sendo aposentado em 12/2026 (troca por IA paga); a ideia vale para nós por rodar sem IA. → frases de relação guardadas na memória.
4. **Sherlock / Sato (VLDB 2020)**: olhar só os valores de uma coluna engana; usar o tema da tabela inteira melhorou até 14,4% (F1 macro). → neurônio de tema.
5. **TANE (dependências funcionais)**: descobre que cidade está sempre na mesma região (hierarquia) e aponta as linhas que fogem. → neurônio de hierarquia e achado "linhas fora da regra".
6. **OpenWordNet-PT (FGV, CC BY 4.0)**: famílias de sinônimos do português. → recorte pequeno, só palavras de planilha; lembrança provisória até confirmar.
7. **QuickInsights (Microsoft) / nBIIG (AAAI 2023)**: achados automáticos com frases-modelo; texto gerado por IA pode mentir sobre o número. → frases-modelo com papel e verbo; frase só sai se o número conferir.

## Proposta V2.19 (aprovada)
1. Livro de cenas e papéis (venda, compra, atendimento/chamado, O.S., entrega, pagamento, estoque), com verbos e lado de olhar.
2. Jeito de somar de cada número + ciclo de situação (aberto, andamento, concluído, cancelado). Inclui H-07.
3. Neurônios de tema e de hierarquia.
4. Família de palavras (recorte do OpenWordNet-PT); pergunta uma vez e guarda.
5. Boca do painel fala pelo cérebro (títulos e frases-modelo conferidas). Resolve H-01 a H-06.
6. Aulas na escola com relatórios fictícios de vários ramos e gabarito de papel, título e soma (oráculo).
Regra do projeto: genérico, nada fixo de um ramo.

## Links
- https://w3id.org/framester/framenet/abox/frame/Commerce_buy
- https://frames.coerll.utexas.edu/frames/buying%20and%20selling
- https://brasileiraspln.ufscar.br/livro-pln-4ed-vol3/aplicacoes-e-dominios/cap-framenetbr/cap-framenetbr.pdf
- https://pmc.ncbi.nlm.nih.gov/articles/PMC9014903
- https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/additive-semi-additive-non-additive-fact/
- https://learn.microsoft.com/en-us/fabric/data-warehouse/dimensional-modeling-fact-tables
- https://learn.microsoft.com/en-in/power-bi/natural-language/q-and-a-tooling-advanced
- https://learn.microsoft.com/en-us/power-bi/natural-language/q-and-a-tooling-intro
- https://arxiv.org/abs/1911.06311
- https://arxiv.org/pdf/2109.05173
- https://www.cs.helsinki.fi/research/fdk/datamining/tane/
- https://repositorio.fgv.br/items/c8d99d3b-465f-4ed6-8eb4-b7cb7723efa8
- https://aclanthology.org/W14-0153/
- https://microsoft.com/en-us/research/?p=588988
- https://ar5iv.labs.arxiv.org/html/2211.04417
