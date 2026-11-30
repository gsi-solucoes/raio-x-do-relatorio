# Revisão de segurança: F-96 (V2 etapa E2: memória do uso, regras criadas, Config "O que o Raio X aprendeu", backup com memória, B-6)

- Data: 30/11/2026. Revisor de segurança da Fábrica GSI (Método, seção 6).
- O que foi revisado: `git diff origin/main pub-f96` (commits 16c6f5d, abdac07, 326c801, 20d555f): `src/core.js` (`usoValido`, `palavrasEmCelula`, `vocabularioGuardavel(mapa, proprios)`, `guardarUso`/`guardar`, `usoLimpo`, `itemLimpo`, `regraOk`, `aprender`, `aprendeRegra`, `regrasCriadas`, `apagarRegra`, `marcaDe`, `Core.memoria`), `src/app.js` (loja IndexedDB `memoria`, `memChave`, `renderAprendeu`, `validarBackup`, restauração, "Apagar o que aprendeu", "Apagar todos os dados", troca de cliente, `perguntar` com `aria-hidden`), `src/app.html`, `index.html` (CSP), protótipo `cerebro.py`, POP (D-112 a D-117).
- Como foi conferido: leitura do diff; provas em Node contra o `src/core.js` do `pub-f96`, numa cópia (`git archive`) fora do repositório; `build.py` rodado na cópia. Working tree e branch não foram tocados; suíte não rodada.

## Veredito

**Pode ser liberada**: nada Crítico nem Alto. 2 Médios e 3 Baixos, que a fábrica corrige sozinha.

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 2 (M-5, M-6) |
| Baixo | 3 (B-7, B-8, B-9) |

## O que foi conferido e está certo

| Item | Situação | Prova |
|---|---|---|
| Valor de célula não vai para a memória | Ok | `vocabularioGuardavel(mapa, true)` só parte de `rotulos_de_coluna` e tira toda palavra que aparece em célula de qualquer grupo (mesmo tokenizador `F.tokens` dos dois lados). Prova: `Codigo;Responsavel;Valor` com células "Joaquim"/"Maria": a memória tem só `codigo, responsavel, valor`. Coluna `Obs` com "Joaquim" numa célula e outra coluna rotulada "Joaquim": `rot:joaquim` não é guardado. Arquivo sem cabeçalho: nenhuma pista `rot:`/`viz:`. Regra criada (`aprendeRegra`) usa o mesmo vocabulário. |
| Carga pública só da lista `rotulos_genericos` | Ok | `guardar` (público) continua com `proprios=false`; `vocabulario(m)` sem 2º argumento segue só a lista. |
| B-6 (F-106) | Fechado | `guardar` com uso trazendo `rot:joaquim` devolve só `rot:total rot:codigo`. Na leitura (`usoValido` + `palavrasEmCelula`), uso com `rot:joaquim` força 99 num arquivo com "Joaquim" em célula dá as mesmas conclusões que sem uso e a palavra não aparece em `prova`. Protótipo `cerebro.py` acompanha (`vista_do_arquivo`). |
| Backup hostil: `__proto__`, tipos errados | Ok | JSON com `__proto__` na raiz, em `tipo`, como conceito e `rot:constructor`: `usoLimpo` devolve objeto com protótipo normal, `({}).x` continua `undefined`; conceito fora do livro some; força `1e308` vira 100; `respostas: 1e99` vira 0; `acertos: -5` vira 0; marca de arquivo fora de `^[0-9a-f]{1,16}$` some; `memoria` que é lista ou texto recusa o backup inteiro (`validarBackup`). O uso em vigor sempre passa por `usoLimpo` (`definir`/`salvar`). |
| Limite de crescimento | Ok | `usoLimpo` corta em 5000 pistas por parte, 200 regras, 200 candidatas, 200 marcas por item, 8 pistas por regra, `correcoes` até 2. Prova: 300 mil pistas viram 5000 (~174 KB); 100 mil candidatas viram 200 (~216 KB). `aprender` termina com `usoLimpo`, então a gravação no IndexedDB fica limitada. |
| XSS em "Regras que aprendi" | Ok | `renderAprendeu` usa só `el(..., {text})` (`textContent`). Prova: regra com `cara: "cara:<img/src=x/onerror=alert(1)>"` e pista `rot:<b>x</b>` passam no `usoLimpo`, mas viram texto na frase. Nenhum `innerHTML` novo. Nome de arquivo não é guardado (só FNV-1a de 32 bits em hexa). |
| "Apagar o que aprendeu" | Ok para o cliente atual | Pergunta antes; grava `usoVazio()` na chave do cliente atual. Ver M-6 para os outros. |
| CSP/hash | Ok | `index.html` refeito por `build.py` numa cópia fica igual byte a byte ao do branch; o SHA-256 do único `<script>` em linha (`SQ02Sg65…`) bate com o da CSP; CSP igual à anterior, só o hash mudou. |
| Rede | Ok | Nada de `fetch`/XHR/`eval`/`postMessage` novo; a memória fica no IndexedDB do aparelho e só sai no backup que a pessoa baixa. |

Observação (não é achado): `Core.cerebro.aprender` ainda não é chamado pelo app (`src/app.js` e `index.html` só têm a definição). Hoje a memória no navegador só se enche por restauração de backup. Quando a E3 ligar o `aprender`, rever a origem de `respostas` e `arquivo`.

## Achados

### M-5 (Médio) Restaurar backup adulterado pode travar a aba (custo quadrático em `itemLimpo`)
- **Prova:** `itemLimpo` tira repetidos com `filter(... a.indexOf(f) === i)` na lista inteira **antes** de cortar (`.slice(0, 8)` / `.slice(-200)`). Medido em Node: `arquivos` com 20 mil marcas = 0,4 s; 40 mil = 2,0 s; `pistas` com 40 mil = 1,5 s; 100 mil candidatas com 200 marcas cada = 5,8 s. O limite do backup é 200 MB (`LIM.backup`), que cabe uma lista de milhões de marcas: a validação roda horas e a aba congela. Nada é alterado (a validação vem antes da pergunta Somar/Substituir), mas a checagem pedida ("não trava") falha.
- **Correção proposta:** cortar antes de tirar repetidos e usar `Set`: recusar o item se `r.pistas.length > 8` antes de qualquer filtro; em `arquivos`, olhar só os últimos 200 (ou 400) itens e tirar repetidos com `Set`; limitar quantos itens de `regras`/`candidatas` são lidos (por exemplo, os primeiros 1000). Teste de regressão: backup com `arquivos` de 1 milhão de marcas é validado em menos de 1 s.

### M-6 (Médio) "Apagar todos os dados" não apaga a memória de outros clientes nem a do nome antigo
- **Prova:** a loja `memoria` do IndexedDB tem uma linha por nome de cliente (`memChave`). "Apagar todos os dados", "Apagar o que aprendeu" e "Restaurar > Substituir" só gravam `usoVazio()` na chave do cliente **atual** (`Core.memoria.salvar` → `IDB.memPut(memChave(), …)`); não há `clear()` da loja `memoria`. Ao trocar o nome do cliente, a memória é copiada para o nome novo e a linha do nome antigo fica. Resultado: depois de "Apagar todos os dados", voltar a escrever o nome de um cliente anterior traz de volta tudo o que foi aprendido, e as palavras de rótulo desse cliente continuam no aparelho. D-113 diz "Apagar todos os dados também zera a memória".
- **Correção proposta:** `IDB.memClear()` (`s.clear()` na loja `memoria`) em "Apagar todos os dados" e em "Restaurar > Substituir" (depois grava a do backup na chave atual). Em "Apagar o que aprendeu", deixar claro na pergunta que vale só para o cliente da Config ou também limpar tudo (decisão provisória ⚖️ no POP). Teste: dois clientes com memória, "Apagar todos os dados", trocar para o outro nome → memória vazia.

### B-7 (Baixo) Nome de pessoa usado como cabeçalho de coluna entra na memória do uso
- **Prova:** arquivo com cabeçalho `Maria Souza;Pedro Lima;Ana Costa` e números embaixo: a memória guarda `rot:maria rot:souza rot:pedro …`. É o comportamento previsto em D-112/D-116 (só no aparelho, nunca se a palavra está em célula), mas esses nomes saem no backup e, por causa do M-6, sobrevivem ao "Apagar todos os dados". Risco baixo: o backup já leva os registros completos.
- **Correção proposta:** nada obrigatório; registrar o risco em D-116 para o Galindo (que já está "Aguarda o Galindo") e fechar o M-6. Se quiser endurecer: não aprender rótulo próprio de arquivo em que todas as colunas de valor são rótulos não genéricos (cara de tabela cruzada).

### B-8 (Baixo) Troca de cliente leva a memória de um cliente para outro
- **Prova:** ao digitar um nome de cliente que ainda não tem memória, a atual é copiada para ele (D-113, "renomear não perde"). Quem atende o cliente A e passa a usar o app para o cliente B começa com as palavras de rótulo e regras de A, e o backup de B leva essas palavras. Não há como distinguir "renomear" de "outro cliente".
- **Correção proposta:** ao mudar para nome sem memória, perguntar "É o mesmo cliente com outro nome? Levar o que aprendi?" (Sim/Não); ou começar vazio e oferecer "Trazer o que aprendi de …". Registrar como ⚖️ no POP.

### B-9 (Baixo) Validação frouxa de `cara`/pista e falha de gravação silenciosa
- **Prova:** `CARA_REGRA` aceita qualquer texto sem espaço de até 40 caracteres e `PISTA_USO` aceita qualquer caractere; regra adulterada com `cara:<img…>` entra e aparece (como texto) em "Regras que aprendi". Sem XSS, mas é conteúdo arbitrário vindo de backup. Também: `Core.memoria.salvar` troca a memória em uso antes de gravar; se o `memPut` falhar (cota do IndexedDB), a tela mostra "Apaguei o que aprendi"/memória vazia sem gravar, e o handler termina sem aviso; ao recarregar volta a antiga.
- **Correção proposta:** aceitar só `cara` das chaves conhecidas (`CARAS` mais as `ano:`/`cara:` que o cérebro gera) e pista só com letras/números/`_` depois do prefixo; em `salvar`, gravar primeiro e trocar `atual` depois, com `try/catch` e `toast` de erro nos botões de apagar.

## Checklist 6.3 (o que se aplica a app estático)

| Item | Situação |
|---|---|
| Segredos no repositório, histórico e HTML/JS | Diff sem senha, token, chave ou URL nova. |
| Rota de dados confere sessão no servidor / limite de tentativas / RLS / bucket / porta | Não se aplica (sem servidor, sem conta, sem porta). Quem tem o link não vê dado de ninguém: tudo fica no navegador de cada um. |
| Logs sem conteúdo sensível | Nenhum `console.log` novo com dado; memória não sai do aparelho. |
| Senha fora da URL | Não há senha. |
| Dublês (5.5) | Não se aplica (projeto sem dublês; dados de teste fictícios em `tests/`). Nenhuma IA paga ou serviço externo. |
| Visão do atacante | A entrada hostil é o arquivo do cliente (ok: palavra de célula não entra) e o backup adulterado (ok contra poluição; M-5 trava a aba). Entre "usuários": o app não tem contas; a separação por cliente é só por nome (M-6, B-8). |

## Correções (F-107)

Feitas em 30/11/2026, testes primeiro (`tests/test_f107.py`, 28 casos; falhavam 17 antes, passam todos depois). Decisões no POP: D-119 a D-122.

| Achado | Correção | Teste |
|---|---|---|
| M-5 | `itemLimpo`: mais de 8 pistas recusa antes de filtrar; `Set` no lugar de `indexOf`; só os últimos 200 `arquivos` são olhados; `usoLimpo` lê no máximo 1000 itens de `regras`/`candidatas`. 40 mil marcas e 100 mil candidatas validam em bem menos de 1 s | `test_M5_*` |
| M-6 | `IDB.memClear()` (loja `memoria` inteira) em Apagar todos os dados, Apagar o que aprendeu e Restaurar > Substituir | `test_M6_*` |
| B-8 | Nome de cliente sem memória começa vazio; a do anterior continua guardada sob o nome dele (⚖️ D-120, muda D-113) | `test_B8_*` |
| B-9 | `CARA_REGRA` e `PISTA_*` só no formato que o cérebro gera; `Core.memoria.salvar` grava antes de trocar a memória em uso; os botões de apagar e o Substituir avisam na tela se a gravação falha | `test_B9_*` |
| B-7 | Só registro: D-122 (risco aceito; sai com Apagar, que agora vale para todos) | n/a |
