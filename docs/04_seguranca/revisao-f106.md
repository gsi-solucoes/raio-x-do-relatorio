# Revisão de segurança: F-106 (correção do M-4 e do B-5 da revisão F-104)

**Data:** 30/11/2026 · **Revisor:** Revisor de segurança da Fábrica GSI (Método, seção 6) · **Escopo:** `git diff a0d3ddf..f6fdcb7`
(3 commits): `src/core.js`, `build.py`, `index.html` gerado, `src/livro_de_conceitos.json`, `src/memoria_carga.json`,
`docs/pesquisa/descoberta-de-padroes/prototipo/{cerebro.py,teste_cerebro.py,livro_de_conceitos.json,memoria_carga.json}`,
`tests/test_f104.py`, `tests/test_f106.py`. Revisão anterior: `revisao-f104.md`.

## Veredito

**Liberada.** Nenhum achado Crítico ou Alto. O M-4 e o B-5 estão fechados, com prova abaixo. Apareceu **1 Baixo novo
(B-6, preventivo para a E2)**, que a fábrica corrige sozinha antes de a memória do uso ser gravada no aparelho.

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 0 |
| Baixo | 1 (B-6) |

## Conferência dos achados anteriores

| Item | Situação | Prova (Node com `src/core.js` e Python, nesta revisão) |
|---|---|---|
| M-4 | Fechado | Mapa com rótulos `Mês;Fulano Beltrano;Total;Vendedor`: `Core.cerebro.vocabulario(mapa)` dá só `mes, total, vendedor` (nome de pessoa fora). `guardavel` exige vocabulário **e** lista. `cargaValida({tipo:{'rot:fulano':…}})` dá `false` (a carga inteira é recusada). `build.py` recusa a carga com `rot:`/`viz:` fora da lista (`pista_ok`). O protótipo descarta essas pistas em `Memoria.carregar` (`pista_permitida`) e filtra o vocabulário por `GENERICOS`. |
| B-5 | Fechado | `vocabCache` removido. Mesmo objeto de mapa: depois de pôr `Vendedor X` numa célula, `vocabulario(mapa)` passa de `mes, total, vendedor` para `mes, total` (o vocabulário acompanha o mapa). |

## Lista permitida (`rotulos_genericos`, 184 palavras)

- Igual em `src/` e no protótipo (`cmp` sem diferença); 184 itens, sem repetição, todos texto.
- Lida inteira: só rótulos genéricos de negócio (cliente, data, valor, status, vendedor, placa, matricula, cidade, bairro,
  cep…). **Nenhum** nome de pessoa, lugar, empresa nem valor de célula. As palavras de duplo uso (`alta`, `baixa`, `cor`,
  `sem`) são termos comuns, não identificam ninguém, e saem do vocabulário quando aparecem em célula do arquivo.
- Observação (não é achado): `nome`, `cliente`, `empresa` estão na lista; são o **rótulo** da coluna, não o dado.

## Carga embutida (src, protótipo e `index.html`)

- `src/memoria_carga.json` e o do protótipo são idênticos. Pistas: 183 `rot:` e 210 `viz:`, **todas** na lista; `raiz:`/`vizraiz:`
  todas raízes do livro; demais prefixos (`regra:` com nomes de conceito do livro, `cara:`, `tempo:`, `repete:`, `ano:` etc.)
  são sinais internos, sem palavra do arquivo.
- Saíram da carga 35 palavras fora da lista: os nomes fictícios da sala de aula (ana, bruno, alves, gisele, lima, rocha…,
  vindos de `tests/gerar_dados_v2.py`) e topônimos fictícios (rio, serra, vila…). Por serem fictícios, o que ficou no
  histórico do git não é dado pessoal real: não pede reescrever o histórico.
- `index.html`: `CARGA_TXT` e `LIVRO_TXT` decodificados no Node são iguais aos de `src/`. 1 script, hash
  `sha256-mC0Dr99…` igual ao da CSP, nenhum marcador (`/*CORE*/`, `/*CARGA*/`, `/*LIVRO*/`, `/*CSPHASH*/`) sobrando.

## Nada novo em protótipo, CSP e DoS

- **Protótipo:** só filtra (conjunto `GENERICOS`, `pista_permitida`); nenhuma leitura/escrita nova de arquivo.
- **Teste de injeção no build:** passou de `rot:/*LIVRO*/null` para `regra:/*LIVRO*/null` (o `rot:` agora é recusado
  antes); a defesa do B-2 continua testada pelo prefixo `regra:`.
- **DoS do vocabulário sem cache:** 500 mil células distintas com letra levam ~345 ms no Node; o conjunto `vistos` tem teto
  de 200 mil textos e a varredura para assim que não sobra palavra candidata; célula sem letra é pulada (não pode conter
  palavra da lista). Sem risco novo.

## Achado novo

### B-6 (Baixo) Memória do uso já existente não é limpa da pista fora da lista
- **Onde:** `usoValido` e `guardar` (`src/core.js:1700` e `:1870`). `guardar` clona o uso recebido inteiro e só filtra as
  pistas **novas**; `usoValido` aceita qualquer pista.
- **Prova:** `guardar({tipo:{'rot:fulano':{Texto:[1,true]}}}, {parte:'tipo', conceito:'Texto', sinais:{}}, 'Texto', true, mapa)`
  devolve o `rot:fulano` intacto. Hoje não há caminho: a E2 ainda não grava o uso no aparelho (`app.html` não usa
  `Core.cerebro`), então não existe uso antigo com nome. Vira problema se um uso gravado antes da regra (ou importado/editado
  à mão) chegar ao `guardar` e for salvo de novo ou exportado.
- **Correção:** em `usoValido` e no início de `guardar`, descartar `rot:`/`viz:` cuja palavra não está em `GENERICOS` (mesma
  regra de `cargaValida`; no protótipo, o mesmo em `Memoria.guardar`/carregamento do uso). Teste: uso com `rot:fulano` some
  depois de `guardar` e não pesa em `pensar`.

## Checklist 6.3 (o que se aplica a app estático)

Segredos no repositório/histórico, HTML/JS: nada novo no diff. Rotas de dados, sessão, RLS, bucket, porta, senha na URL:
não se aplicam (sem servidor). Logs: nenhum log novo. Dublês: o projeto não tem dublê nem IA paga.
