# F-93 — Prova do cérebro no protótipo (30/11/2026)

Concepção V2 aprovada em 30/11/2026 (portão 1), seções 2 e 3. Feito numa conversa do Galindo, em Opus.
Tudo com **dados fictícios**. Nada de relatório real no repositório.

## O que foi construído
| Parte da concepção | Onde está | O que faz |
|---|---|---|
| Olhos | `prototipo/formula.py` (sem mudança) | Mapa do arquivo: grupos/colunas, vizinhos, linha do tempo |
| Neurônios | `prototipo/cerebro.py` (`neuronios_tipo`, `neuronios_data`, `neuronios_tempo`) | Uma pista cada: cara do valor, repete ou não, preenche, decimais, centavos, apelido de categoria (R23), palavras do rótulo, vizinhos, linha do tempo (mais antiga, mais recente, par curto, décadas antes, ordem misturada), ano. **As 23 regras entram como o neurônio "regra"** |
| Ligações | `Memoria.peso` | Força de cada pista para cada conclusão. Quem aprende são elas, não o código |
| Lembrar | `Memoria.lembrar` | Só as ligações das pistas que acenderam (carga de fora + uso) |
| Raciocínio | `pensar` / `_decidir` | Soma sinal × força. A certeza é a fatia do primeiro colocado |
| Senso crítico | `pensar`, `_senso_critico_datas` | Um papel de data por coluna. A ordem no tempo tem que bater. Um identificador por registro. **Quando discorda das regras, pergunta**, a não ser que a pessoa já tenha confirmado aquele rótulo |
| Boca | `frase` | "Já identifiquei sozinho" (certeza ≥ 75%) ou "Preciso da sua ajuda", com a conclusão pronta e a prova curta |
| Memória longa | `prototipo/memoria_carga.json` (~115 KB) | Carga de fora: sai da sala de aula e vai dentro do app |
| Memória do uso | `Memoria.guardar` / `apagar_o_que_aprendeu` | O que a pessoa confirma ou corrige fica firme. O que ele conclui sozinho fica provisório (peso 0,3). Guarda só o vocabulário (rótulo e vizinhos) |
| Livro de conceitos | `prototipo/livro_de_conceitos.json` | Tipos de campo e de data, raízes, ordem natural das datas, palavras vazias, limiar |
| Escola | `gsi-oficina/sala-de-aula/` (`gerador.py`, `aula.py`) | Planilhas fictícias de 13 ramos de aula e 5 de prova (tabela e ficha, datas com e sem rótulo), com gabarito. Correção proporcional das ligações |

## Resultado
Prova fixa: 40 planilhas de 5 ramos que ele **nunca vê na aula** (hotel, biblioteca, transportadora, laboratório,
eventos). Um quarto dos rótulos da prova não existe na aula: é matéria que ele não teve. Aula: 26 planilhas novas por rodada.
Comando: `python3 -I gsi-oficina/sala-de-aula/aula.py <prototipo> <pasta> 8 26`.

### Primeira passada (como saiu, sem ajuste)
| Rodada | Nota | Perguntas | Erros sem perguntar |
|---|---|---|---|
| 0 (só regras) | 84,0% | 57 | 10 |
| 1 | 90,4% | 44 | 8 |
| 3 | 90,6% | 44 | 12 |
| 5 | 92,5% | 42 | 6 |
| Uso (responder um lote e testar outro) | caiu de 90,8% para 85,5% | subiu de 9 para 12 | — |

Já aprendia na aula, mas tinha dois defeitos. A lembrança do uso **piorava**, porque guardava até as pistas gerais e puxava
todas as datas para um papel só. E os erros calados oscilavam.

### O que foi consertado (cada conserto saiu de um erro visto)
1. A memória do uso guarda só o vocabulário (rótulo e vizinhos).
2. Neurônios novos: "décadas antes de outra" (nascimento), "ordem misturada" (previsão) e o ano.
3. Correção proporcional das ligações no lugar de "só quando erra". A certeza parou de pular.
4. Palavras vazias ("data", "dia", "hora"): ele não aprende com elas.
5. **O oráculo pegou a sala de aula ensinando errado.** Data sozinha só aparecia como compra, e o papel "Outra" nunca
   aparecia. Entraram 5 ramos de aula (cadastro, agenda, ocorrências, vistorias, vendas). A prova não mudou.
6. Senso crítico: discordou das regras, pergunta. E um identificador por registro.

### Passada final
| Rodada | Nota | Perguntas | Erros sem perguntar |
|---|---|---|---|
| 0 (só regras + senso crítico) | 86,1% | 57 | 2 |
| 1 | 92,2% | 39 | 3 |
| 2 | 93,0% | 42 | 3 |
| 4 | 94,6% | 37 | 5 |
| 5 | 96,0% | 44 | 3 |
| 8 | **96,0%** | **43** | **3** |

- **Uso:** num lote novo dos ramos da prova, as perguntas caíram de **14 para 10** depois que a pessoa respondeu outro lote
  (96,2% → 96,9%). "Apagar o que aprendeu" volta exatamente a 14.
- **Leitura honesta.** A nota sobe e as perguntas caem **no geral**, mas não em toda rodada: oscilam ±1 a 2 pontos e ±5
  perguntas. As perguntas param em ~40 porque a regra "discordou das regras, pergunta" segura de propósito. É o preço de
  errar calado só 3 vezes em 373.
- O que ele ainda erra é quase tudo matéria que só existe na prova (Check-out, Retorno Combinado, Data do Pedido de
  Material). Nesses casos ele **pergunta**.
- 30 colunas do gabarito não foram achadas na prova. São defeitos dos olhos (fórmula) em fichas com 4 células por linha,
  não do cérebro: ficam para a especificação.

### Oráculo de regressão (`prototipo/teste_cerebro.py`: TUDO OK)
- A. **Dia zero:** o cérebro concorda com as 23 regras em todos os 14 arquivos fictícios.
- B. **Com a aula:** nenhuma data que as regras acertam vira erro calado (11 de 12 iguais). Na que muda,
  `2_ficha_alunos/Data`, ele **pergunta**.
- C. **Olhos iguais:** a fórmula não mudou e os registros do lote1 batem.
- D. **Memória:** a correção da pessoa vale, e "Apagar o que aprendeu" desfaz.
- **Falta conferir:** os gabaritos com os relatórios reais (11/11 e 19/19), que ficam fora do repositório. A fórmula não
  mudou, então os grupos e registros são os mesmos. Os papéis de data ainda precisam ser conferidos rodando
  `teste_cerebro.py` com a pasta deles quando estiverem disponíveis.

## Decisões tomadas sem o Galindo ⚖️
- ⚖️ Limiar de certeza **75%** para "Já identifiquei sozinho".
- ⚖️ **Discordou das regras, pergunta** (a não ser que a pessoa já tenha confirmado o rótulo). Troca algumas perguntas a
  mais por quase nenhum erro calado.
- ⚖️ A lembrança do que ele conclui sozinho vale **0,3** até ser conferida.
- ⚖️ A memória do uso guarda só o vocabulário. As pistas gerais só a escola ajusta.
- ⚖️ Um identificador por registro: o primeiro código que não se repete é o identificador e os outros são "Código".

## Para a especificação (F-94)
- O cérebro em `core.js` com o mesmo desenho: neurônios, ligações, senso crítico, boca. A memória do uso fica no navegador
  com "Apagar o que aprendeu", e a carga de fora (~115 KB) vai junto no app.
- A sala de aula continua na oficina. Cada matéria nova (ramo, rótulo, formato) entra no `gerador.py`, e a carga é
  gerada de novo.
- Melhorar os olhos nas fichas (as 30 colunas não achadas).
- Cruzar relatórios (R22) como pista para os neurônios (hoje fica só na fórmula).
