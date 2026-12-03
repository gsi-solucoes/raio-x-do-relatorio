# Comparação app x modelo (F-144)
Prints gerados por `tests/test_f144.py`: `<tela>-modelo.png` (modelo rodado por `tests/f144_modelo.js`), `<tela>-app.png` (1360 px) e `<tela>-app-celular.png` (390 px); `celular-app.png` é o Painel em 390 px.
Diferenças mantidas de propósito (o comportamento do app não muda):
- Painel: o app mostra blocos que a pessoa escolhe (dados reais da planilha), não a composição fixa do modelo; os mostradores ficam no cartão "Tempo entre datas"; barras em pé só no gráfico de colunas do relatório.
- Abas: só Painel e Config (o app não tem aba Relatório); ficam numa faixa abaixo do topo, não dentro dele.
- Barras horizontais sem a "trilha" de fundo do modelo (o app usa uma barra de largura proporcional por botão).
- Config: cartões do app em 3 colunas, mas com mais cartões do que o modelo.
- Colunas: a janela do app tem mais seções (colunas tiradas, "Não pertence?").
