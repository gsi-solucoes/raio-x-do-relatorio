# Revisão de segurança: F-107 (correções da revisão da F-96: M-5, M-6, B-7, B-8, B-9)

- Data: 30/11/2026. Revisor de segurança da Fábrica GSI (Método, seção 6).
- O que foi revisado: `git diff dc7a06a..57ae185` (commits 7c6ffeb, 904c955, 5ab709c, f6dd3f8, 57ae185): `src/core.js` (`PISTA_USO`, `PISTA_REGRA`, `CARA_REGRA`, `USO_LE_ITENS`, `itemLimpo`, `usoLimpo`, `Core.memoria.salvar`), `src/app.js` (`IDB.memClear`, `zeraMemoria`, ponte da memória, Restaurar > Substituir, "Apagar o que aprendeu", "Apagar todos os dados", troca de cliente), `index.html` (build e CSP), `tests/test_f107.py`, POP (D-119 a D-122), seção "Correções" da `revisao-f96.md`.
- Como foi conferido: leitura do diff; medidas em Node 22 contra o `src/core.js` antigo (`dc7a06a`) e o novo (`57ae185`), em cópias (`git archive`) no scratchpad; `build.py` rodado numa cópia; testes Node da F-107 (`-k "M5 or B9"`, 24 passaram) rodados na cópia. Os 4 testes de navegador (M-6, B-8) não foram rodados (porta 8767 ocupada pela suíte em andamento); foram lidos. Working tree e branch `f107` não foram tocados.

## Veredito

**Pode ser liberada**: nada Crítico nem Alto. M-5, M-6, B-8 e B-9 estão fechados; B-7 ficou registrado como risco aceito (D-122). Sobram 3 Baixos novos, que a fábrica corrige sozinha.

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 0 |
| Baixo | 3 (B-10, B-11, B-12) |

## Achados da F-96: estado

| Achado | Estado | Prova |
|---|---|---|
| M-5 (backup adulterado trava a aba) | **Fechado** (o custo quadrático acabou). Resta custo linear em `tipo`/`data` (B-10) e teste fraco (B-11) | Medidas abaixo. |
| M-6 (apagar não limpa outros clientes) | **Fechado** | `IDB.memClear()` (`s.clear()` na loja `memoria`) em "Apagar todos os dados", "Apagar o que aprendeu" e Restaurar > Substituir (`zeraMemoria`). No Substituir, a memória do backup é gravada depois, na chave do cliente atual (já com o `cfg` do backup aplicado). Testes `test_M6_*` cobrem os 3 caminhos com dois clientes e a volta ao nome antigo. |
| B-7 (nome de pessoa como cabeçalho) | **Risco aceito** (D-122) | Agora sai do aparelho inteiro com qualquer Apagar (D-119). Coerente com a proposta da F-96. |
| B-8 (memória passa de um cliente para outro) | **Fechado** (D-120) | Troca de nome: `memGet(memChave())`; sem linha, `definir(null)` (vazia); nada é copiado; erro do banco também dá vazia (antes ficava a atual). A do nome antigo continua guardada sob o nome dele. `test_B8_*` confere as duas metades. |
| B-9 (formato frouxo e falha de gravação silenciosa) | **Fechado** (com sobra pequena, B-12) | `PISTA_USO`/`PISTA_REGRA` só `[a-z0-9_]{1,60}` depois do prefixo, que contém tudo o que `F.tokens` gera (`[a-z0-9]{3,}`); `CARA_REGRA` só `ano:recente`, `ano:decadas_atras` ou `cara:[A-Za-z_]{1,20}` (cobre `cara:None` e os `tipo_maioria`). `cara:<img…>`, `cara:x"y`, `ano:<b>` são recusados (testes). `salvar` agora usa `usoLimpo` → `ponte` → só então `atual = novo`; erro deixa a memória em uso como estava; os dois Apagar e o Substituir têm `try/catch` com `toast`. |

### Medidas do M-5 (Node 22, `usoLimpo` só, depois de `gc()`; o `JSON.parse` está à parte)

| Caso (backup de ~200 MB, dentro de `LIM.backup`) | Antigo | Novo |
|---|---|---|
| 1 regra com ~19 milhões de `arquivos` distintos | > 120 s **já com 20 MB** (interrompido) | 1 ms |
| 1 regra com ~16 milhões de `pistas` | > 120 s já com 20 MB (interrompido) | 1 ms (recusa por `length > 8`) |
| ~100 mil `candidatas`, 200 marcas distintas cada | 3,9 s | 38 ms |
| Idem, com 8 pistas de 64 caracteres cada | 4,0 s | 26 ms |
| `regras` e `candidatas` cheias (8 pistas longas, 200 marcas de 16 hexas) | 3,3 s | 71 ms |
| 200 marcas de 100 KB cada e pistas longas (regex ancorada) | 2 ms | 2 ms |
| `tipo` com milhões de pistas de uso e chaves internas inválidas (160 MB) | 5,2 s | 4,9 s (**B-10**) |
| `tipo` com 200 chaves internas curtas por pista (200 MB) | — | 1,7 s (**B-10**) |

Conclusão: tudo o que a F-107 mexeu (`regras`, `candidatas`, `pistas`, `arquivos`) fica **muito abaixo de 1 s** no pior caso que consegui montar. O único caminho acima de 1 s é o de `tipo`/`data`, que a F-107 não tocou e que já era linear (não "horas", mas alguns segundos). Para comparação, só o `JSON.parse` desses 200 MB leva de 0,8 s a 10 s no mesmo Node; isso é do tamanho do limite, não do achado.

## Achados novos

### B-10 (Baixo) `usoLimpo` percorre todas as pistas de uso de `tipo`/`data`, mesmo depois do limite de 5000
- **Prova:** o laço `Object.keys(W).forEach` só para de **aceitar** depois de `USO_MAX_PISTAS`, mas continua visitando cada chave e cada chave interna (`Object.keys(W[f])` com `conhecidos.indexOf(k)`). Backup de 160 MB com `tipo` de ~8 milhões de chaves `rot:xxx` cujo valor é `{"Número":0}`: `usoLimpo` leva 4,9 s (antigo 5,2 s); 200 MB com 200 chaves internas curtas por pista: 1,7 s. É linear (não trava por horas), mas a frase de D-121 "backup com memória adulterada não trava mais a aba" vale só para regras/candidatas. A validação vem antes da pergunta Somar/Substituir, então nada é alterado.
- **Correção proposta:** parar de ler cedo: `for (var f in W)` com `break` depois de, por exemplo, `2 * USO_MAX_PISTAS` chaves **visitadas** (não só aceitas), e no máximo ~50 chaves internas por pista (`for…in` com contador); `conhecidos` como `Set`. Teste: o caso acima (ou 2 milhões de chaves em `tipo`, que cabe em argumento de arquivo) valida em menos de 1 s.

### B-11 (Baixo) Um dos testes do M-5 já passava no código antigo
- **Prova:** `test_M5_100_mil_candidatas_com_marcas_valida_em_menos_de_1s` usa 4 marcas por candidata; no core antigo leva 243 ms (novo 4 ms): passa nos dois, não protege contra a volta do `indexOf`. Os outros dois de desempenho falham no antigo (40 mil marcas: 1,9 s; 60 mil pistas: 3,9 s), mas com margem pequena numa máquina rápida.
- **Caso que deveria estar no teste** (falha no antigo com folga, passa no novo em ~40 ms):
  ```js
  const m = []; for (let j = 0; j < 200; j++) m.push((0xa00000 + j).toString(16));
  const c = []; for (let i = 0; i < 100000; i++) c.push({ parte: 'tipo', pistas: ['rot:p' + i], cara: 'cara:numero', conceito: 'Número', arquivos: m });
  // usoLimpo({versao:1,tipo:{},data:{},regras:[],candidatas:c,respostas:0}) < 1000 ms (antigo: 3,9 s)
  ```
  E, para o item único, 1 milhão de marcas em vez de 40 mil (antigo: horas; novo: ~1 ms), montadas dentro do Node (não por `json.dumps`) para não estourar o arquivo do teste. Junto, o caso do B-10.

### B-12 (Baixo) Sobras da falha de gravação (B-9)
- **Prova:**
  1. Restaurar > **Somar**: `await Core.memoria.salvar(b.memoria)` continua sem `try/catch`; se o IndexedDB recusar, o handler para ali, antes de somar conjuntos, registros e relatórios, sem aviso (rejeição não tratada).
  2. Botão **Apagar** de uma regra na lista (`renderAprendeu`): mesmo caso, sem `toast` de erro (a memória em uso agora não muda, então a tela não mente; só fica sem aviso).
  3. Restaurar > **Substituir**: `zeraMemoria` faz `memClear()` e depois `salvar(b.memoria)`; se só o segundo falhar, a loja fica vazia mas a memória **em uso** continua a de antes do Substituir (dos dados que foram trocados). Na próxima gravação normal (aprender), ela vai para o banco sob o nome atual: a memória antiga volta. O `toast` avisa, mas o estado fica misturado.
- **Correção proposta:** `try/catch` com `toast` no Somar (seguir a restauração sem a memória) e no Apagar da regra; em `zeraMemoria`, `Core.memoria.definir(null)` logo depois do `memClear()` (antes de tentar gravar a do backup), para que a falha deixe a memória vazia, nunca a antiga.

## D-119 a D-122 no POP

- **D-119** (apagar vale para todos os clientes): certo do ponto de vista de segurança; a frase da pergunta diz "de todos os clientes" e o `toast` também.
- **D-120** (cliente novo começa vazio): concordo. Fecha o vazamento entre clientes do B-8; o custo (redigitar o nome antigo) é só comodidade. Atenção para a homologação: com D-120, as linhas de nomes antigos se acumulam no aparelho até um Apagar (cada uma limitada pelo `usoLimpo`, ~200 KB); isso é esperado e o D-119 resolve. A alternativa "perguntar se é o mesmo cliente" reabriria o B-8 se a pessoa responder errado.
- **D-121**: os números conferem para regras/candidatas; a frase "não trava mais a aba" precisa da ressalva do B-10 (ou da correção dele).
- **D-122** (B-7 risco aceito): coerente com a F-96.

## Checklist 6.3 (o que se aplica a app estático)

| Item | Situação |
|---|---|
| Segredos no repositório, histórico e HTML/JS | Diff sem senha, token, chave ou URL nova. |
| Rota de dados confere sessão / limite de tentativas / RLS / bucket / porta | Não se aplica (sem servidor, sem conta, sem porta). |
| Logs sem conteúdo sensível | Nenhum `console.log` novo. |
| Senha fora da URL | Não há senha. |
| Dublês (5.5) | Não se aplica (projeto sem dublês; dados de teste fictícios). Nenhuma IA paga ou serviço externo. |
| CSP e build | `build.py` na cópia gera `index.html` igual byte a byte ao do `57ae185`; o SHA-256 do único `<script>` em linha bate com a CSP; a CSP só mudou o hash. Nada novo de `innerHTML`, `fetch`, `eval` ou protótipo (`usoLimpo` continua montando objetos próprios). |
| Visão do atacante | Quem tem o link não vê dado de ninguém (tudo no navegador). A entrada hostil é o backup: o custo quadrático acabou; sobra custo linear de alguns segundos em `tipo`/`data` (B-10). Entre "clientes" no mesmo aparelho: separação por nome, agora sem cópia (B-8) e com apagar total (M-6). |

## Correções (F-108)

- Data: 30/11/2026. Os três Baixos foram corrigidos pela Fábrica, cada um com o teste escrito antes (`tests/test_f108.py`).
- **B-10** (`usoLimpo` em `tipo`/`data`): `for…in` com teto de 10 mil chaves visitadas (`USO_LE_PISTAS`) e 50 chaves internas por pista (`USO_LE_CONCEITOS`); `conhecidos` virou `Set`. Medido: 3 milhões de chaves inválidas, 2,3 s antes; 2 milhões, 1,4 s antes e 0,75 s agora; 300 mil pistas com 200 chaves internas, 2,9 s antes e abaixo de 1 s agora. O que sobra é só enumerar as chaves do objeto (linear, ~0,4 s por milhão), menor que o `JSON.parse` do mesmo backup; por isso o teste usa 2 milhões. Frase da D-121 ajustada no POP.
- **B-11**: testes novos: 100 mil candidatas com as mesmas 200 marcas distintas (`(0xa00000+j).toString(16)`); 1 milhão de marcas num item montadas dentro do Node; teste que roda o caso das 200 marcas no core de `dc7a06a` e exige 1 s ou mais (prova de que protege).
- **B-12**: Restaurar > Somar e o botão Apagar da regra têm `try/catch` com aviso na tela; `zeraMemoria` faz `definir(null)` logo depois do `memClear`, então falha ao gravar a do backup deixa a memória vazia, nunca a antiga. Três testes de navegador (falha injetada em `IDB.memPut`) falhavam antes e passam agora.
