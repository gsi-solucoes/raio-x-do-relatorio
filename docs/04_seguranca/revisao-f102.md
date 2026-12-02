# Revisão de segurança F-102 (2026-12-02)

Resultado: 0 Crítico, 0 Alto, 2 Médios, 3 Baixos. Não bloqueia a liberação.

Conferido sem achado: idioma guardado passa por lista branca (src/app.js:931-932 e :3715), valor inválido volta a `por`; langPath é fixo (`ocrUrl('lang')`), nenhum caminho é montado com o valor guardado fora da lista. SHA-256 de eng e spa bate com vendor/ocr/SHA256.txt. Miniaturas: `src` vem de `toDataURL` e `alt` é número, sem HTML do usuário (XSS não encontrado). Câmera: tracks paradas em Fechar, Esc (`oncancel`) e Ler. D-106: sw.js:8 ignora outra origem; CSP `connect-src 'self'`.

## Médio
1. src/app.js:3706 (`tira`): cada foto vira canvas do tamanho cheio da câmera (12 MP = ~48 MB de RGBA); 20 fotos podem passar de 900 MB e derrubar a aba no celular. Correção: reduzir ao tirar (lado maior 2000-3000 px, `OCR.max`) ou guardar Blob JPEG.
2. src/app.js:3705 (`mostra`): refaz `toDataURL` de todas as fotos a cada foto tirada ou removida (custo quadrático, trava a interface). Correção: guardar a miniatura junto da foto.

## Baixo
3. src/app.js:3699-3703: a câmera fica ligada se `el()` ou `showModal()` lançar erro depois do `getUserMedia`. Correção: `try/catch` que chame `st.getTracks().forEach(t => t.stop())`. Também sem parada ao `pagehide`.
4. src/app.js:3708 e :1024-1027: `carregar` volta cedo (`lendo`/`restaurando`, linha ~1000) com o diálogo e a câmera já fechados, e as fotos tiradas se perdem sem aviso além do toast. `it.fotos.length = 0` só roda no caminho de sucesso; em erro ou cancelamento os canvases ficam na memória até o fim da fila. Correção: limpar em `finally` e só fechar o diálogo se `carregar` aceitar.
5. sw.js:10-11: o cache `raiox-ocr-v1` guarda qualquer 200 de `/vendor/ocr/` sem versão; trocar um .traineddata sem mudar o nome serve o antigo. eng/spa não ficam no precache (1ª leitura nesse idioma precisa de rede). Correção: subir `OCR` para v2 quando o vendor mudar e avisar na tela.
