# Raio X do Relatório — instruções para o Claude

Projeto da Fábrica GSI (dono: Galindo). Falar sempre em português do Brasil.
Repositório: `gsi-solucoes/raio-x-do-relatorio` (antes O.S.H.E.V). Link do app: https://gsi-solucoes.github.io/raio-x-do-relatorio/

## O que é
App web **estático e offline** (GitHub Pages + PWA) que lê os dados extraídos de qualquer sistema (CSV, Excel, JSON/XML, PDF e imagem), guarda no navegador e monta dashboards, KPIs e relatórios em Excel. Mais a versão Excel para baixar (`excel/RaioX_Relatorio.bas`), com a mesma estrutura.

## Regras deste projeto (Galindo, 25/11/2026)
- **Sem parte falsa:** não há serviço externo. Os dados de teste são só fictícios, gerados por `tests/gerar_dados.py` em `tests/dados/`; nenhum relatório real no repositório.
- **Sem servidor, sem VM, sem porta, sem IA paga, sem API:** tudo roda no navegador; o pedido escrito é entendido por regras.
- **Nada do caso de origem (protótipo) no produto:** só a estrutura. Sem nomes, regras, frases ou indicadores fixos de um ramo; cliente, área e logo vêm da Config.
- **Todo gráfico diz o que o número mede (Galindo, 04/12/2026: "isso aí é importantíssimo ter no cérebro"):** no canto de cada gráfico ou cartão vai um rótulo curto da medida e da unidade ("média em dias", "nº de pedidos", "mediana do tempo", "soma de Valor", "% do total"). Gráfico novo sem esse rótulo não sobe; vale também para o Relatório, o Excel e a macro.
- Tudo que for aprovado na versão web vale também para a macro Excel (quando couber no Excel 2016).
- Documentos: `docs/00_concepcao/` (concepção, diário, como-funciona), `docs/caminho-das-estrelas.md`, especificação em `docs/01_especificacao/`, estado em `docs/03_homologacao/estado.md`.
- Build: `app.html` + `core.js` → `index.html` (core injetado em `/*CORE*/`). Testes com Playwright antes de publicar; falhou não sobe.

<!-- Bloco geral da GSI: sincronizado do gsi-infra/modelos/CLAUDE-base.md (Método 5.8). Não editar no projeto; editar a fonte. -->
<!-- Bloco geral da GSI: sincronizado do gsi-infra/modelos/CLAUDE-base.md (Método 5.7). Não editar no projeto; editar a fonte. -->
## Leia primeiro (GSI)
- **Coordenador:** leia o resumo `docs/METODO-RESUMO.md` do `gsi-solucoes/gsi-infra` (uma página), a linha do projeto no `diretoria/painel.md`, as tarefas dele na `diretoria/fila.md` e a Bíblia. Diga em que passo está e qual é o próximo; ao terminar, atualize a Diretoria.
- **A Bíblia (`docs/01_especificacao/especificacao.md`) é a única fonte da verdade do aplicativo;** as telas seguem bem idêntico o modelo aprovado em `docs/04_design/`. O que ninguém combinou, ninguém inventa: pergunte.

## Trabalho com a IA (Método GSI, seção 5)
- **Os 4 itens antes de qualquer tarefa:** o que quero, o que NÃO quero, como conferir antes de executar (simulação) e como conferir o resultado (oráculo: teste, contagem, acesso real).
- **Conferência uma vez, por quem não fez.** Segurança antes de ir ao ar e quando mexer em login, dinheiro ou dado de cliente.
- **Bug corrigido = teste de regressão** em `tests/` (primeiro o teste que falha, depois a correção). Regra de negócio nova = teste novo.
- **Testes rodam antes do deploy**; se falhar, não sobe.
- **IA paga só com liberação do Galindo.** Sem parte falsa no aplicativo.
- **Senhas e chaves só pelo Galindo**, nos Secrets ou no `segredos.env` da VM; nunca pelo chat.
- Em situação crítica (dado de cliente, produção fora, algo sem volta): seguir o plano, inventário antes e conferência depois; desvio só com o Galindo.
<!-- Fim do bloco geral da GSI -->
<!-- Fim do bloco geral da GSI -->
