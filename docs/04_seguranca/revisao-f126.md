# Revisão de segurança da F-126 (Raio X do Relatório: cacheSV, geração da memória, D-208 na macro, Core.linhasDoRegistro)

- Data: 02/12/2026. Revisor de segurança (Método GSI, seção 6). Só leitura.
- Escopo: `git diff origin/main(61f4f0a)..92dfe4b -- src tests docs excel` (branch `claude/jolly-euler-w37q29`).
- Como: macro rodada no LibreOffice (`/usr/bin/python3`, oficina `tests/oficina/macro_libreoffice.py`) com CSV hostil próprio no scratchpad; `Core.linhasDoRegistro` medida no Node com entradas forjadas; `build.py` refeito e hash da CSP recalculado.

## Resumo

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 0 |
| Baixo | 3 (B-1 a B-3) |

Nada bloqueia a liberação.

## Checklist 6.3 (app estático e offline)

| Item | Resultado |
|---|---|
| Segredos no repositório / histórico / HTML-JS | Nenhum no diff (app sem chave, sem API). |
| Rota de dados com sessão, limite de tentativas, RLS, bucket, porta 127.0.0.1, senha fora da URL | Não se aplica: sem servidor, sem banco, sem porta. |
| Logs sem conteúdo sensível | Diff não acrescenta `console.log` de dados. |
| CSP/hash | `build.py` refeito: `index.html` idêntico ao commitado; único `<script>` inline bate com `sha256-cPyyNJ408x04hK7q3+VKXUdXufaRPHI3dQJcrq8HjKw=`; sem `on*=` no HTML. |
| Dublês (1.8) | Projeto sem dublês nem serviço pago; dados de teste fictícios. |

## O que foi conferido

1. **Injeção de fórmula na macro (D-208).** CSV com Código `=5+5`, Data `=1+1`, Valor `-abc`, texto `=2+2`, `\t=3+3`, `@SOMA(1)` e cabeçalho `=1+9`: nenhuma célula de nenhuma aba saiu como fórmula (openpyxl `data_type == "f"`); Data/Valor hostis ficaram vazios, os demais registros mantiveram data e hora. Colunas Código/Categoria/Outro já são formatadas `@` antes da escrita (Dados e Registros). `tests/test_macro_f126.py`: 3 passaram. Null no lugar de Empty corrige a "data 0" do LibreOffice.
2. **Isolamento entre clientes.** `memoria.salvar` guarda a geração antes de gravar e só troca a memória em uso se nenhum `definir` ocorreu; a ponte calcula `memChave()` de forma síncrona antes do primeiro `await`, então a gravação vai para a chave do cliente antigo. `cacheSV.clear()` está nos três pontos de troca (apagar tudo, restaurar backup, carregar cliente).
3. **Prototype pollution em `linhasDoRegistro`.** Grupos `__proto__` e `constructor`: `Object.prototype` não foi alterado (ver B-3 para a perda de dado).
4. **Custo.** 5 mil O.S. × 30 grupos (6 com valor duplo por linha): 252 ms no Node.

## Achados

### B-1 (Baixo): cabeçalho de coluna Data/Valor na macro sem proteção
- Prova: `FormatarColunas` e a aba Registros só põem `@` em Código/Categoria/Outro; o cabeçalho (`d(1,j)`, texto livre do arquivo) de uma coluna Data/Valor vai para célula com formato de data/número. No Excel, `Range.Value = matriz` interpreta texto iniciado por `=` como fórmula. No LibreOffice não reproduziu (lá o texto fica texto), por isso o teste da oficina não pega. Anterior à F-126; risco baixo (cabeçalho vem do sistema de origem, não do campo preenchido pelo cliente final).
- Correção: na escrita, cabeçalho iniciado por `= + - @` ganha prefixo `'` (ou a linha 1 recebe `NumberFormat = "@"` antes do `.Value`); teste na oficina olhando o texto do cabeçalho.

### B-2 (Baixo): `linhasDoRegistro` sem teto para o número do registro
- Prova: `r` só precisa ser `>= 0`; `nreg` cresce para `r + 1`. Uma célula `[2e7, 1, 1, 'x']` gerou 20.000.001 registros em 7,6 s; com `1e9` a aba trava por falta de memória. Hoje o mapa é montado pelo próprio núcleo a partir do arquivo (sem tela), então só vale como defesa para quando ligar a tela/backup.
- Correção: aceitar só `Number.isInteger(r) && r < tabela.length` (ou teto fixo, ex.: 200 mil) e descartar o resto; teste com `r` gigante.

### B-3 (Baixo): nome de coluna `__proto__`/`constructor` corrompe a saída
- Prova: sem poluição global, mas `o.cabecalho['__proto__'] = v` some em silêncio e `lin['constructor']` vira `"function Object() { [native code] }; a"` (lê o herdado antes de concatenar). Mesmo efeito em `trabalhoDaLinha` (`l[n]`).
- Correção: `Object.create(null)` para `cabecalho` e cada linha (ou `Object.prototype.hasOwnProperty.call` antes de concatenar); teste com os dois nomes.

## Observação (não é segurança)
- Rodar a suíte (`test_macro_f126.py`, `test_f126.py`/`test_v2_18c.py`) regrava `tests/dados/vendas.xlsx`, `vendas_2abas.xlsx` e `vendas_mistura.zip` (arquivos versionados), deixando o worktree sujo; o revisor desfez com `git checkout`. Convém gerar esses arquivos em pasta temporária ou de forma determinística.
