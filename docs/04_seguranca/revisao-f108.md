# Revisão de segurança da F-108 (Raio X do Relatório)

- Data: 30/11/2026. Revisor de segurança (Método GSI, seção 6). Só leitura.
- Escopo: `git diff a96de76..HEAD` no branch `f108` (921f0be): `src/core.js`, `src/app.js`, `index.html`, `tests/test_f108.py`, `docs/04_seguranca/revisao-f107.md`, `docs/03_homologacao/POP.md`.
- Como: clone local do branch no scratchpad (`rev108/`), sem tocar no worktree da suíte. Medidas em Node, na mesma máquina (4 núcleos, carga ~1,6 durante a medição).

## Resumo

| Nível | Quantidade |
|---|---|
| Crítico | 0 |
| Alto | 0 |
| Médio | 0 |
| Baixo | 2 (B-13, B-14) |

Nada bloqueia a liberação.

## B-10, B-11, B-12: estado

| Achado | Estado | Prova |
|---|---|---|
| B-10 | **Fechado, com sobra documentada** | `for…in` com teto de 10 mil chaves visitadas e 50 chaves internas por pista; `Set` para os conhecidos. Os conceitos de verdade são no máximo 9 por parte (`tipos_de_campo` 8, `tipos_de_data` 9), então o teto de 50 não corta memória legítima; 10 mil visitadas é o dobro do teto de 5000 aceitas. Medido: 300 mil pistas com 200 chaves internas: 117 ms (F-107: 3,0 s). 2 milhões de chaves inválidas: 760 a 830 ms (F-107: 1,5 s). A sobra existe porque o V8 monta a lista de todas as chaves no começo do `for…in`, mesmo com `break` (o `for…in` que para em 10 mil leva o mesmo tempo que `Object.keys`: 827 ms contra 840 ms com 2 milhões). Isso é linear e menor que o `JSON.parse` do mesmo conteúdo (1,3 s para 54 MB). O texto da seção Correções e a D-121 no POP falam dessa sobra com honestidade. |
| B-11 | **Fechado** | Caso das 200 marcas: novo 42 ms, F-107 28 ms, core `dc7a06a` 6,8 s, ou seja, falha no antigo com folga. 1 milhão de marcas montadas no Node: corte em 200. O teste que roda o core antigo prova de verdade (exige 1 s ou mais; o antigo leva 6,8 s). |
| B-12 | **Fechado** | Somar: `try/catch` com `falhaMem`, o resto do backup segue e o aviso vai no toast final. Apagar da regra: `try/catch` com toast. `zeraMemoria`: `definir(null)` logo depois do `memClear()`, então se a gravação falhar a memória fica vazia, nunca a antiga. Os 3 testes de navegador injetam a falha em `IDB.memPut`. O `liga` chama `IDB.memPut` no momento da gravação, então a troca pega. Cada teste confere algo que o código antigo não fazia: o resto somado e o aviso; o texto "Não consegui apagar a regra"; zero regras depois do Substituir. Então os três falhariam no antigo. |

## Achados novos

### B-13 (Baixo) O teste de tempo do B-10 com 2 milhões de chaves tem margem pequena e prova pouco
- **Prova:** `test_B10_tipo_com_milhoes_de_chaves_invalidas_valida_em_menos_de_1s` mede 760 a 830 ms aqui (3 rodadas) e precisa ficar abaixo de 1000 ms. A folga é de cerca de 20%. Numa máquina mais lenta, ou com a suíte de navegador e o Chromium disputando CPU, ele pode falhar sem nenhuma regressão (teste instável). E ele quase não separa o código novo do antigo: no core da F-107 o mesmo caso leva 1,5 s. Quase todo o tempo é a enumeração das chaves que o V8 faz e que o `break` não evita. O outro teste (`chaves_internas_demais_por_pista`) é bom: 117 ms contra 3,0 s.
- **Correção proposta:** trocar o relógio por uma contagem que não depende da máquina. Embrulhar `W` num `Proxy` com armadilha `get` que conta os acessos `W[f]` e exigir no máximo cerca de 10 mil (no antigo, são milhões). Se preferir manter o tempo, usar 500 mil chaves e uma referência na mesma rodada: por exemplo, `ms(usoLimpo) <= 2 * ms(Object.keys(W)) + 150`.

### B-14 (Baixo) A cópia do core antigo em `src/` pode sobrar se o processo morrer, e o teste vira `skip` em clone raso
- **Prova:** `test_B11_o_caso_200_marcas_falha_no_core_antigo` grava `src/_core_antigo_*.js` com `delete=False`.
  - O `try/finally` apaga a cópia em falha comum de asserção, em erro do Node e em `TimeoutExpired`, porque o `finally` roda nos três casos.
  - Ela sobra em três casos: (a) a gravação falha dentro do `with`, que fica antes do `try`; (b) o pytest é morto (SIGKILL, tempo esgotado do job, Ctrl-C duplo); (c) o tempo esgota, caso em que a cópia apaga mas o programa `g` sobra em `/tmp`.
  - `.gitignore` não cobre `src/_core_antigo_*`. Um `git add -A` levaria ao repositório um core antigo, já vulnerável ao M-5. O `build.py` lê só nomes fixos, então o `index.html` não é afetado.
  - Em clone raso (CI com `fetch-depth: 1`), `git show dc7a06a:` falha e o teste vira `skip` sem aviso: a prova some sem ninguém ver.
- **Correção proposta:** gravar o core antigo numa pasta temporária (`tempfile.TemporaryDirectory()`) com uma cópia de `livro_de_conceitos.json` (e de `memoria_carga.json`, se o core ler esse arquivo) ao lado. Pôr o `write` dentro do `try` e o `os.unlink(g.name)` num `finally`. Acrescentar `src/_core_antigo_*` ao `.gitignore` como rede de segurança. No CI, `fetch-depth: 0` ou `pytest -rs` para o `skip` aparecer.

## Nada novo em
- **XSS:** os textos novos vão por `toast()`, que usa `textContent`, e são frases fixas. Não entra nenhum dado do backup.
- **CSP/hash:** refiz o build na cópia e ficou igual byte a byte ao `index.html` do commit. O `sha256-7NU9…` da meta CSP confere com o script embutido.
- **Protótipo:** `for…in` com `hasOwnProperty` nos dois laços. A saída é montada em `o[parte][f]` só com `f` que passa em `PISTA_USO` (`__proto__` não passa, por causa dos dois-pontos obrigatórios). As chaves internas só entram se estiverem no `Set` de conceitos.
- **Sobra (só limpeza, sem nível):** `_tempo` e o `import test_f104 CORE` em `test_f108.py` não são usados.

## Checklist 6.3
Igual ao da revisão da F-107: app estático, sem servidor, sem segredo, sem porta, sem rota e sem log. Nenhum segredo novo no diff.

## Correções (F-108, coordenador)
- **B-13:** o teste do B-10 agora conta as leituras com um `Proxy` (300 mil chaves: core da F-107 lê 900 mil vezes, core novo 20 mil; limite 20 mil), sem relógio. O teste de 2 milhões de chaves ficou só como "não trava" (limite 3 s).
- **B-14:** o core antigo do teste do B-11 vai para uma pasta temporária com o livro de conceitos ao lado, nunca em `src/`. Imports sem uso tirados.
