# Revisão de segurança: F-99 (V2 etapa E5: clientes separados e migração da v1)

- Data: 01/12/2026. Revisor de segurança da Fábrica GSI (Método, seção 6).
- O que foi revisado: `git diff ff61471..HEAD` no branch `pub-f99` (commits 1328862, 05ad868, 610f013, c2b8cc3, 9d2ee48): `src/app.js` (`cliK`, `cliListaLimpa`, migração para o cliente 1, `store` com cliente, `IDB.all/put/clear` com loja `regcli`, `memDel/memKeys/memSobras`, `zeraMemoria`, `aplicarBackup`, `backupAtual/backupDoCliente`, `cliCria/cliNovo/cliRenomear/cliApagar/cliLimpaDados/cliTrocar/cliCarregar`, `restaurarTodos`), `src/app.html` (seletor, abas, `dlgCli`), `index.html`, `tests/congelado/index_v1.html`, POP (D-151 a D-157).
- Como foi conferido: leitura do diff; cópia por `git archive` em `scratchpad/rev99/app` (o worktree não foi tocado); `build.py` na cópia gera `index.html` idêntico ao do commit; hash do CSP recalculado; ataques no Chrome (Playwright) contra a cópia servida na porta 8855 (`scratchpad/rev99/scripts/ataque.py` e `ataque2.py`).

## Veredito

**Pode ser liberada**: nada Crítico nem Alto. Há 1 Médio (M-10: trocar de cliente durante uma leitura demorada grava o arquivo no cliente errado) e 7 Baixos. A fábrica corrige sozinha; o M-10 deve sair antes da homologação, porque é exatamente o tipo de mistura que a E5 promete evitar.

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 1 (M-10) |
| Baixo | 7 (B-24 a B-30) |

## M-6 e D-153: apagar só o cliente aberto reabre o vazamento?

**Não; no modelo novo está correto.** O M-6 (e o B-8) existiam porque a memória era guardada **pelo nome digitado na Config**: os registros eram um só conjunto, e a memória aprendida com eles ficava espalhada por vários nomes; apagar só um nome deixava o resto. Agora:
- A memória de cada cliente tem chave própria (`CLI.mem`: `'\u0001<id>'` para os novos; o nome normalizado antigo só para o cliente 1). Renomear não move memória (D-154) e criar cliente com o nome de um antigo não herda nada (chave por id). Prova: depois de criar B, `IDB.memKeys()` = `""` (cliente 1) e `"\u0001c2"`; `Core.memoria.uso()` de B vazia.
- A memória de B só aprende com o uso de B; apagar A não precisa (nem deve) apagar B.
- As "sobras" (memórias de outros nomes digitados antes da E5, aprendidas com os dados do cliente 1) saem em qualquer `zeraMemoria` (`memSobras`). Resta só o caso do B-26 (apagar o cliente 1 pelo menu não leva as sobras).
- Ressalva: o único caminho hoje para a memória de A chegar em B é o M-10.

## Achados

### M-10 (Médio): trocar de cliente durante a leitura grava o arquivo de A no cliente B
- **Prova:** no cliente 1 (A, 500 registros de `vendas`), escolhi `chamados.csv` e, enquanto o arquivo era lido (atraso de 1,5 s injetado em `lerArquivo`, para simular PDF/OCR, que leva até 10 min), cliquei na aba de B. Resultado: B ficou com **300 registros de `chamados`**, `raiox_fmt@c2`, `raiox_conj@c2` e memória `\u0001c2` aprendida com esse arquivo; A não recebeu nada. Esses dados saem no "Baixar backup" de B e no relatório de B.
- **Causa:** `carregar → lerArquivo/lerImagens → processarVarios → concluir → importar` usa as globais (`regs`, `mapa`, `conjs`, `fmts`, `Core.memoria`, `IDB.put` com `c = CLI`) no momento em que chega lá, não no momento da escolha. Nada impede a troca enquanto lê (só os diálogos modais bloqueiam; leitura e OCR não). Também `cliCarregar` remove as janelas `.jan` no meio de um envio.
- **Correção proposta:** (1) enquanto `carregar` (e a restauração) roda, o seletor e as abas ficam desativados (`cliTrocar` recusa com aviso "Espere terminar a leitura"); e (2) como segunda barreira, `carregar` guarda `const alvo = CLI` no início e, se `CLI !== alvo` antes de gravar, descarta o resultado com aviso (nada gravado). Teste de regressão: o mesmo roteiro acima, esperando B vazio.

### B-24 (Baixo): nome de reserva no "backup de todos" cai em cliente que já existe
- **Prova:** com um cliente local "Cliente 2", restaurei um backup de todos cujo 2º cliente tem nome inválido (`"\u0007"`). O nome de reserva vira "Cliente 2" e `cliPorNome` **soma os dados no cliente local "Cliente 2"** (registro `Z1` foi parar lá), que não tem nada a ver.
- **Correção:** nome de reserva sempre livre (`Cliente N` com N subindo até não existir) ou recusar o backup com nome inválido. Teste de regressão.

### B-25 (Baixo): a mensagem da última leitura de A continua na tela de B
- **Prova:** depois de trocar para B, `#status` ainda mostra "vendas: 500 lidos, 500 novos" (nome do conjunto e contagem de A). Foi o único texto de A encontrado na tela de B.
- **Correção:** `cliCarregar` limpa `#status` (e qualquer outra saída de importação).

### B-26 (Baixo): apagar o cliente 1 pelo menu deixa as memórias antigas de outros nomes
- **Prova (leitura):** `cliLimpaDados` faz `IDB.memDel(c.mem)` mas não `memSobras()`. As sobras (memórias pré-E5 de outros nomes, aprendidas com os registros do cliente 1) só saem em `zeraMemoria`. Não aparecem para nenhum cliente, mas ficam no aparelho depois de "Apagar cliente".
- **Correção:** chamar `IDB.memSobras()` depois de tirar o cliente da lista (antes não: a função usa `CLIS.lista`).

### B-27 (Baixo): `IDB.put` deixa um campo `cli` do registro vencer o do cliente
- **Prova (leitura + teste):** `Object.assign({ cli: c.id }, x)`: se `x.cli` existir, ele manda. Hoje nenhum caminho traz `cli` (o `validarBackup` reconstrói `{conjunto, codigo, v}`; um registro forjado com `cli: 'c1'` foi gravado no cliente certo), mas a ordem está invertida.
- **Correção:** `Object.assign({}, x, { cli: c.id })`.

### B-28 (Baixo): "Apagar todos os dados" agora apaga só o cliente aberto e não há como limpar o aparelho de uma vez
- **Prova:** rótulo do botão igual ao da v1; a pergunta avisa "os outros clientes não mudam", mas quem vai entregar o aparelho precisa apagar cliente por cliente pelo menu.
- **Correção:** renomear para "Apagar os dados deste cliente" e oferecer "Apagar todos os clientes" (com digitação de confirmação), ou registrar como decisão (⚖️) no POP.

### B-29 (Baixo): lista de clientes inválida esconde os clientes 2+ e o próximo "Novo cliente" apaga os dados deles
- **Prova (leitura):** se `raiox_clientes` não passar em `cliListaLimpa` (só por adulteração do localStorage ou JSON quebrado), a migração recria só o cliente 1; `seq` volta a 1, e o próximo `cliCria` usa `c2` e chama `cliLimpaDados(c2)`, apagando os dados órfãos do antigo c2. `cliListaLimpa` também não confere se dois clientes têm a mesma `mem`.
- **Correção:** na reconstrução, achar ids já usados (chaves `@cN` no localStorage e faixa da `regcli`) e subir `seq` acima deles (ou reapresentá-los como clientes "Recuperado N"); recusar `mem` repetida.

### B-30 (Baixo): a cópia congelada da v1 é publicada na mesma origem do app
- **Prova:** o Pages publica o repositório inteiro (`.nojekyll`); `tests/congelado/index_v1.html` (v1 sem as correções das revisões seguintes) fica acessível no mesmo endereço, com o mesmo localStorage. Ela não abre o IndexedDB (versão 2 contra 4: `VersionError`), mas lê e grava `gos_cfg`, `raiox_fmt` etc. do cliente 1.
- **Correção:** tirar a cópia do que é publicado (por exemplo, servir só `index.html`, `sw.js`, `vendor/`, `icons/` e o manifesto num workflow de Pages, ou guardar o congelado fora da raiz publicada) ou aceitar como risco (⚖️).

## Checklist 6.3

| Item | Resultado |
|---|---|
| Segredos no repositório e no histórico | Nenhum no diff (busca por `key`, `secret`, `token`, `password`, `senha =`; só a função `tokens` da cópia v1). |
| Segredos no HTML/JS | Nenhum. |
| Rota de dados confere sessão no servidor | Não se aplica: sem servidor (regra do projeto). |
| Limite de tentativas | Não se aplica (sem login). |
| RLS e permissões mínimas | Não se aplica (sem banco remoto). |
| Bucket privado | Não se aplica. |
| Porta em 127.0.0.1 | Não se aplica (estático). |
| Logs sem conteúdo sensível | Sem `console.log` novo; nenhum erro de console no ataque. |
| Senha fora da URL | Não se aplica. |
| Nada de rede | Confirmado: nenhuma chamada nova (`fetch`/XHR/WebSocket/beacon = 0); nos ataques, 0 pedidos fora de `localhost:8855`. |
| CSP/hash | `script-src 'self' 'sha256-ZVZW…gVg='` confere com o único script em linha; `build.py` reproduz o `index.html` do commit byte a byte. |

## Isolamento e restauração (o que passou)

- **Registros, formatos, conjuntos, sinônimos, Config, memória:** B novo começa vazio (0 registros, 0 formatos, memória vazia); chaves de B são `…@c2`, loja `regcli` na faixa `[c2]` (faixa conferida: `c2` não pega `c20`).
- **Backup de um cliente:** o backup de B não tem `V00001`, nem o sinônimo nem o texto da Config de A. `backupDoCliente` de cliente não ativo lê só as chaves `@<id>`, a faixa dele e a memória dele.
- **Ids forjados:** o backup não carrega id; os ids são criados no aparelho; `cliK` só acrescenta `@<id>` às 9 chaves da lista.
- **1000 clientes:** recusado ("vazio ou tem clientes demais. Nada foi alterado"); lista igual.
- **Nomes:** 5000 letras → cortado em 60; `__proto__` e `constructor` viram nomes comuns (vivem em array, não como chave); controle/bidi (`‮`, `\u0007`) recusados (vira o nome de reserva, ver B-24); `null` → reserva.
- **Teto:** 50 clientes (`CLI_MAX`) na criação, na lista lida e no backup de todos; excedentes contados como "ficaram de fora".
- **XSS no nome** `<img src=x onerror=alert(1)>"'&`: abas, menu, título da janela, perguntas e avisos usam `textContent`; 0 `img` injetada, 0 alerta. Excel: `ORG()` vai como texto em célula (`cortaCelula`) e no rodapé com `&` escapado; impressão usa `esc`.
- **Apagar cliente:** some tudo dele (chaves `@c2` do localStorage, faixa `c2` da `regcli`, memória `\u0001c2`); confirmação exige digitar o nome exato; o último cliente não pode ser apagado (D-156).
- **Migração:** não copia; o que existe vira o cliente 1 nas chaves e loja de sempre; o histórico antigo (`os`) só migra quando o cliente 1 está aberto; reabrir não refaz.

## Dublês (Método 1.8)

Não se aplica: o projeto não tem dublês, serviço externo, IA paga nem Secret (regra do projeto, 25/11/2026). Dados de teste só fictícios.

## Correções (F-113)

Todas com teste que falhava antes (`tests/test_f113.py`, 10 testes).
- **M-10:** `carregar` liga a trava `lendo` (seletor e abas desativados; `cliTrocar` recusa com aviso) e guarda o cliente do início; se `CLI` mudar antes de gravar, descarta com aviso e nada é gravado (D-158).
- **B-24:** nome de reserva calculado depois, evitando clientes do aparelho e nomes do próprio backup (D-159).
- **B-25:** `cliCarregar` limpa `#status` (D-159).
- **B-26:** `cliApagar` chama `IDB.memSobras()` depois de tirar o cliente da lista (D-159).
- **B-27:** `Object.assign({}, x, { cli: c.id })` (D-159).
- **B-28:** botão "Apagar tudo do aparelho" com confirmação digitada (D-160).
- **B-29:** `cliCria` pula números ocupados (`cliOcupado`) e `cliListaLimpa` recusa `mem` repetida (D-161).
- **B-30:** cópia da v1 compactada (`index_v1.html.gz`); `test_v2_e5` descompacta e continua provando a migração (D-162).
