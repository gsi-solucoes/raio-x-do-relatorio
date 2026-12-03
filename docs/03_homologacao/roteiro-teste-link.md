# Roteiro do teste no link — homologação da V2 (F-69)

*Feito em 03/12/2026 na conversa com o Galindo. Arquivos 100% fictícios. Antes de passar a você, a fábrica carregou cada arquivo no app pelo navegador da oficina (Chromium, versão do `main` de 02/12/2026 20h39).*

**Link do app:** https://gsi-solucoes.github.io/raio-x-do-relatorio/
**Como usar:** faça os passos em ordem, no computador (melhor para o Excel e o PDF) ou no celular. Em cada passo, diga **"ok"** ou o que achou estranho (pode mandar print). As decisões ⚖️ de cada passo ficam para o fim: você marca Fica ou Muda só depois de ver funcionando.
**Para baixar um arquivo de teste:** toque no link, depois em "Baixar" ou "Salvar como". No app, use **Carregar dados** e escolha o arquivo.

## Passo 0. Começar limpo e conferir a versão
1. Abra o link. No canto de cima deve aparecer **"✓ Versão mais recente: 02/12/2026 20h39"** (ou mais nova).
2. Se você já tinha dados do teste anterior: **Config → Dados deste aparelho → Apagar todos os dados**.
3. **Config → Empresa e logo:** escreva um cliente e uma área de teste (ex.: "Cliente Teste", "Compras").

Deve acontecer: o topo mostra "Raio X do Relatório · Compras · Cliente Teste". ⚖️ D-243

## Passo 1. Vendas: o relatório "que fala" (tabela comum)
Arquivo: [vendas.csv](https://gsi-solucoes.github.io/raio-x-do-relatorio/tests/dados/vendas.csv) (500 vendas)
1. **Carregar dados** → vendas.csv. Na tela **Esta coluna é o quê?**, confira a **Planilha montada** e o que está em **Já identifiquei sozinho**. Toque em **Confirmar**.
2. Escolha o que acompanhar e veja o painel.
3. Toque em **Gerar relatório**.

Deve acontecer:
- Os títulos falam a língua do relatório: **"Vendedor que mais vendeu"**, **"Cliente que mais comprou"**, **"Vendas por mês"**.
- Os cancelados ficam fora da soma, com o aviso de quantos são.
- Cada quadro abre no gráfico, e o botão **"Ver como tabela"** troca a vista.
- Em "como os valores se distribuem", o seletor **"De quem"** tem a opção "por Vendedor".

⚖️ D-213, D-218 a D-224

## Passo 2. Chamados: atraso e prazo
Arquivo: [chamados.csv](https://gsi-solucoes.github.io/raio-x-do-relatorio/tests/dados/chamados.csv)
1. Carregue o arquivo, confirme e gere o relatório.

Deve acontecer:
- Os títulos usam "chamados" ("Responsável que mais atendeu chamados").
- O cartão **Atrasados** diz de onde vem o prazo (24 h da Config).
- Se todos os chamados em aberto estiverem atrasados, aparece o aviso com a **sugestão de prazo pelos dados**.

⚖️ D-65, D-66, D-225

## Passo 3. O que o Raio X encontrou
Arquivo: [achados.csv](https://gsi-solucoes.github.io/raio-x-do-relatorio/tests/dados/achados.csv)
1. Carregue o arquivo, confirme, gere o relatório e vá até **"O que o Raio X encontrou"**.

Deve acontecer:
- Aparecem até 5 achados: valor fora da curva, mudança brusca, concentração, buracos, possíveis repetidos.
- Cada achado tem o botão **ver os registros**.

⚖️ D-70 a D-73

## Passo 4. Editar o relatório e exportar
No relatório do passo 1 (vendas):
1. **Editar relatório**: troque o título, esconda uma parte e mude a forma de um gráfico. Toque em **Concluir edição**.
2. **Exportar arquivo → Excel → Exportar**. Abra o .xlsx e passe pelas planilhas Capa, Como ler, Resumo, Análises…
3. **Exportar arquivo → PDF → Exportar** e salve como PDF.

Deve acontecer:
- O texto que você editou fica marcado com um aviso.
- O Excel sai com capa azul-marinho e só valores.
- O PDF sai em A4, sem botões.

⚖️ D-74 a D-88

## Passo 5. Pedidos em ficha (um registro em várias linhas)
Arquivo: [pedidos_ficha.csv](https://gsi-solucoes.github.io/raio-x-do-relatorio/homologacao/pedidos_ficha.csv)

Deve acontecer:
- A planilha montada mostra **40 linhas, uma por pedido**, com as colunas Nº do pedido, Data Abertura, Data Compra Material, Data Encerramento e Cliente.
- O "FICHA DO PEDIDO" não vira coluna.
- **Compra de material** aparece separada de **Abertura**.

⚖️ D-123 a D-132, D-144 a D-147

## Passo 6. Rótulo dentro da célula e arquivo sem cabeçalho
Arquivos: [chamados_rotulo.csv](https://gsi-solucoes.github.io/raio-x-do-relatorio/homologacao/chamados_rotulo.csv) e [notas_sem_cabecalho.csv](https://gsi-solucoes.github.io/raio-x-do-relatorio/homologacao/notas_sem_cabecalho.csv)

Deve acontecer:
- chamados_rotulo: **30 linhas**, uma por chamado ("CHAMADO: 500" vira a coluna CHAMADO com o valor 500), e nenhuma pergunta.
- notas_sem_cabecalho: **40 linhas**. As colunas sem nome vêm como "Grupo 1 (sem nome)" e "Grupo 2 (sem nome)", e o app pede ajuda só na data. Dê um nome a cada coluna em **"Entra na planilha como:"**.

## Passo 7. Frota: um registro com várias linhas dentro
Arquivo: [frota.csv](https://gsi-solucoes.github.io/raio-x-do-relatorio/homologacao/frota.csv) (placa com os abastecimentos embaixo)

Deve acontecer:
- **12 linhas, uma por placa**.
- Os abastecimentos vão para o conjunto **"frota · linhas"**.
- A Placa vem como código, e o app pede ajuda em 1 coluna (Data).

⚖️ D-209 a D-212, D-232 a D-238

## Passo 8. Uma categoria dentro da outra
Arquivo: [regioes.csv](https://gsi-solucoes.github.io/raio-x-do-relatorio/homologacao/regioes.csv) (200 linhas)

Deve acontecer:
- No painel aparece o quadro **"Uma categoria dentro da outra"** com a frase **"Cidade fica dentro de Região"** (98,0%).
- O botão **"Abrir Região por Cidade"** abre a tabela.
- O achado **"4 registros com Cidade na Região diferente da maioria"** tem o botão **"Ver os 4 registros"**.
- Em **Sobre** (rodapé) aparece o crédito do OpenWordNet-PT.

⚖️ D-216, D-227 a D-230

## Passo 9. Colunas da tabela Registros e barra de progresso
Em qualquer relatório carregado:
1. Na tabela **Registros**, tire uma coluna no **×**, arraste outra para mudar de lugar e renomeie uma.
2. Toque em **Mostrar colunas tiradas**.

Deve acontecer:
- A coluna-código não tem ×.
- A coluna tirada volta.
- A ordem que você arrumou à mão não muda mais.

⚖️ D-180 a D-189, D-191 a D-195

## Passo 10. PDF e foto (o mesmo do teste anterior)
Arquivos: [vendas.pdf](https://gsi-solucoes.github.io/raio-x-do-relatorio/tests/dados/vendas.pdf) e [vendas_foto_1.jpg](https://gsi-solucoes.github.io/raio-x-do-relatorio/tests/dados/vendas_foto_1.jpg)

Deve acontecer:
- Aparece a tela **Conferir leitura**.
- A foto pede internet só na primeira vez.

## Passo 11. O que o Raio X aprendeu, backup e clientes
1. **Config → O que o Raio X aprendeu:** veja a lista e apague uma regra.
2. **Config → Backup**: faça o backup e restaure.
3. **Cliente ▾ → + Novo cliente:** o cliente novo começa vazio, sem a memória do outro.

⚖️ D-113 a D-122, D-154, D-190, D-242

## Achado da fábrica antes do teste (não precisa testar)
**O.S. em ficha com o serviço feito em linhas** (`homologacao/os_ficha.csv`). Cada O.S. tem "O.S.: 3000 / Situação: / Solicitante: / Abertura: / Encerramento:" e, no meio, a tabelinha "Técnico; Início; Fim; Serviço". O app montou a planilha pela tabelinha:
- perdeu O.S., Situação, Solicitante e Abertura;
- colou "ORDEM DE SERVIÇO" no nome do técnico.

Virou a tarefa **F-139** para o robô, com esse arquivo como teste de regressão.
