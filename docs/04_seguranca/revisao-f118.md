# Revisão de segurança — F-118 (Raio X do Relatório)

Data: 01/12/2026 · Revisor de segurança (Método GSI, seção 6) · Branch `claude/jolly-euler-w37q29`, commits `5c82451` e `b6ced54`
Escopo: `git diff origin/main -- src tests docs` (só leitura).

## Resultado

| Crítico | Alto | Médio | Baixo |
|---|---|---|---|
| 0 | 0 | 0 | 1 |

**Libera:** nada bloqueia.

## Checklist 6.3 (aplicado ao diff)

- **Segredos no repositório, no histórico e no HTML/JS:** nenhum no diff (sem chave, token, senha ou URL de serviço). `tests/test_f118.py` usa só dados fictícios.
- **Sessão no servidor, limite de tentativas, RLS, bucket, porta 127.0.0.1, senha fora da URL:** não se aplica (app estático e offline, sem servidor nem API; regra do projeto, 25/11/2026).
- **Logs sem conteúdo sensível:** o diff não cria log.
- **XSS:** os textos novos ("Contando <unidade> · coluna X", com nome do registro e nomes de campos/contas vindos da Config) entram por `el(..., { text })` (`textContent`); `src/app.js` tem 0 `innerHTML`.
- **Integridade dos dados guardados:** Esquecer/Editar de "Formatos lembrados" agora passam por `ocupado()` (recusam durante leitura ou restauração, sem gravar). `Prog.pausa()` só esconde a barra; a trava `lendo` continua ligada e `Prog.fim()` segue no `finally` de `carregar` (linha 1213), então cancelar a tela de colunas de um PDF não deixa a barra nem a trava presas.
- **Quadros de tempo por categoria com indicadores escolhidos:** só leem `doConj`/`todos` do cliente aberto; nada novo é gravado.
- **D-190 → D-197:** só documentação.

## Dublês (Método 1.8)

Não se aplica: sem dublês, serviço externo, IA paga nem Secret.

## Achados

- **B-1 (Baixa, defesa em profundidade):** `editarFormato` confere `ocupado()` só no clique; depois do `await telaColunas(...)` grava `raiox_fmt` sem conferir de novo. Hoje a tela de colunas é modal, então não achei caminho para iniciar leitura ou restauração no meio. **Correção proposta:** repetir `if (ocupado()) return;` logo depois do `await`, antes do `store.set`, com teste de regressão.
