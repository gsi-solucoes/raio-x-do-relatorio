# Revisão de segurança F-132 (Raio X do Relatório) — 02/12/2026

Escopo: diff ad91f32..990d84b (src, tests) e gsi-oficina 05cec5c (sala-de-aula/significado.py). Só leitura. Sem Crítico/Alto: **não bloqueia**.
Premissa: o livro é embutido pelo build.py (autoria da fábrica), não vem do usuário; o risco é erro de edição do livro, não ataque.

## Médio
- M1 `src/core.js` (lista(), ~2536): o filtro valida o texto cru (`length >= 1`), mas o uso compara `sa(w)`. Item só com espaço, ou só com acento combinante, vira "" após `sa()` e `indexOf("")>=0` casa com tudo: toda situação vira "cancelado" (some das somas) e todo número vira "nunca". Item de 1 letra ("a") casa quase tudo. Correção: filtrar por `sa(w).length >= 2` (ou >= 3 exceto "%") e guardar já normalizado.

## Baixo
- B1 `src/core.js` cancelado/jeitoSomar (~2719, ~2725): `sa(w)` recalculado por palavra, por chamada; `cancelado` é chamado por linha (app.js:1866-1867, 3071). Até 80 palavras x N linhas com normalize NFD. Com as 4-5 palavras atuais é irrelevante; pré-normalizar em `livroC()` resolve.
- B2 Mudança de resposta: com o livro atual as respostas são idênticas ao regex antigo (mesmas palavras, indexOf = regex sem metacaracteres; "%" é literal, sem risco de regex). Mas lista válida e não vazia substitui o vocabulário inteiro (sem união): apagar uma palavra do livro muda o comportamento sem aviso; lista toda inválida cai na reserva em silêncio. Aceitável; documentar.
- B3 `ciclo_de_situacao.cancelado` com "devolv" e "pag" na fase concluído: "pag" não entra no cancelado, ok; sem achado de colisão hoje.
- B4 `tests/test_f132.py` não cobre entrada ruim (lista vazia, "", " ", "a"). Sugestão: teste de regressão para M1.

## Script da oficina (significado.py)
Sem achado: `subprocess.run` com lista de argumentos (sem shell), JS fixo, caminho do core vindo de argv local, dados por stdin em JSON. Sem rede, sem segredo. Só roda na máquina da fábrica.
