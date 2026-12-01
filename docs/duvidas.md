
## F-83 (Testador, E1 da 9c): dúvidas da especificação
- Rótulo do campo de prazo na Config (`prazoH`) não está na especificação; o teste CA-207 localiza por `get_by_label(/prazo/i)`.
- Formato da coluna `Mês` (R-150/9c.3) não é dado; o teste aceita `mm/aaaa` ou `aaaa-mm`.
- `faltam X para a meta`: X (unidade e conta) não definido; testes só exigem o texto `faltam … para a meta`.
- Cartão de comparação R-157: o teste procura `↑|↓ <p>% em relação a <mm/aaaa>` no texto do cartão `Total de registros`.
- `Como ler este relatório` inclui a si mesma? Teste exige linha para toda parte visível menos ela.
- Índice (R-143): `Pendências por idade` e `Os 10 mais antigos em aberto` têm 1 ou 2 links? Teste aceita ambos (mesma frase).
- Janela de registros (CA-205): como mostra a contagem não está definido; teste só exige o número na janela.
- Hierarquia: cada parte precisa ter heading de nível >= ao seu agrupador; capa h2 e partes h2/h3 (o teste isola a parte pelo heading).
- `data-forma="pizza"` (CA-213): o teste assume fatias com `aria-label="<Região>: <n>"` dentro do elemento `data-forma="pizza"`.

## F-84 (Testador, E2 achados, 27/11/2026)
- 9c.7 A5/A6: "meses com registros" inclui os 2 registros de 2027 do `achados.csv` (P1)? Os testes supõem que NÃO (data no futuro fica fora, R-164); se entrassem, A5 deixaria de aparecer e o CA-230 seria impossível com P1+P6.
- 9c.7 A6: com 2 valores de Situação a mudança é simétrica (Aberto +16,7 e Concluido -16,7): gera 1 ou 2 achados? Os testes aceitam os dois casos.
- 9c.7 A8b: o buraco de 01/07 a 24/07 existe em Abertura e em Conclusão (2 campos de data): um achado "Dias sem registro" por campo (frases iguais) ou um só? Testes aceitam os dois.
- 9c.7 A7: `<Grupo> <valor>` = nome do campo + valor ("Grupo Grupo Teste 2")? Teste aceita com ou sem o prefixo; `<valor do andamento>` aceito em qualquer caixa.
- Formato dos números nas frases (casas decimais de % e valores): testes aceitam 1 ou 2 casas (e sem decimais quando exato), com ou sem ponto de milhar.

## F-100 (Construtor, E6 histórico, 01/12/2026)
- **Teste D-104 (`test_D104_acima_de_200_mil_saem_as_mais_antigas_com_aviso`) impossível como está:** conta as marcas `NV` no arquivo de backup inteiro, mas o backup também leva os **registros** (V2.6 + backup desde a etapa 1), que guardam os 201.000 valores novos atuais. Resultado medido: 401.000 marcas = 201.000 dos registros + 200.000 do histórico; e `NV0000001` está nos registros (valor atual do V00001), então o "a mais antiga saiu" também falha. Sugestão ao Testador: contar só dentro da chave `historico` do backup (`json.loads(b)["historico"]`). Com essa troca (cópia temporária do teste, não commitada) os 13 testes passam. O Construtor não mudou o teste.
- Dúvidas do Testador decididas provisoriamente no POP: aba Histórico desmarcada por padrão (D-164), colunas exatas (D-165), formato de data e hora (D-166).

## F-115 (Construtor, V2.16, 01/12/2026): contrato R2 de dois testes de aceite
- `test_CA380_registros_da_ficha_tem_quadro_com_as_duas_barras` e `test_CA380_registros_largo_tem_barra_horizontal_dentro_do_quadro` medem o quadro de "Registros" **sem rolar a página** e exigem que ele esteja inteiro dentro da janela (top >= 0 e bottom <= altura da janela). "Registros" fica no fim do Painel (KPIs, gráficos e Relatório vêm antes): o quadro começa em y ≈ 1280–1400 numa janela de 900, então só passaria tirando "Registros" do lugar. O quadro já cumpre o resto do CA-380 (overflow auto, altura limitada a min(70vh, 640px) — cabe inteiro na janela quando se chega a ele —, barra horizontal dentro do quadro, cabeçalho fixo; os 4 testes de "cabeçalho fixo ao rolar" e os 3 da janela/planilha passam).
- **Pedido ao Testador:** medir depois de `scroll_into_view_if_needed()` na tabela (o texto do CA-380 é "sem rolar até o fim", isto é, sem rolar até o fim do conteúdo da tabela). Decisão provisória ⚖️ D-183: "Registros" continua no fim do Painel.
