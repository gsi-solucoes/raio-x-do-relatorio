# Bibliotecas de terceiros (cópias locais, o app não usa rede)

| Arquivo | Origem | Versão | Licença | SHA-256 |
|---|---|---|---|---|
| `xlsx.full.min.js` | npm `@e965/xlsx` (espelho mantido do SheetJS CE; `dist/xlsx.full.min.js`) | 0.20.3 | Apache-2.0 (`xlsx.LICENSE`) | `cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41` |
| `exceljs.min.js` | npm `exceljs` | ver cabeçalho do arquivo | MIT | — |
| `jszip.min.js` | npm `jszip` | ver cabeçalho do arquivo | MIT ou GPL-3.0 | — |
| `pdf.min.mjs` + `pdf.worker.min.mjs` | npm `pdfjs-dist` (`legacy/build/`; módulo ESM, carregado só quando um PDF é escolhido) | 5.7.284 | Apache-2.0 (`pdfjs.LICENSE`) | `93a1c3b8106822070313c9a001623d086be33bc1f7743081eef27353f7266959` (pdf.min.mjs) · `cd10f3bdfa9bb5eb7632776675385f5948f4b09afe6b8b563b6199aa99d5da52` (pdf.worker.min.mjs) |

O tarball do npm `@e965/xlsx@0.20.3` tem SHA-256 `f93cd23533d5356f34d4b24ea48431f8cf8945d1ae1bd2045ab5d92163c82bb2` (conferido em 26/11/2026; `npm audit` sem alertas). O `cdn.sheetjs.com` (origem oficial) não é alcançável do ambiente da fábrica, por isso o espelho do npm; compare com o oficial quando possível. Para atualizar: `npm pack @e965/xlsx@<versão>`, copie o arquivo, atualize esta tabela e rode a suíte da etapa 7a.

O tarball do npm `pdfjs-dist@5.7.284` tem SHA-256 `f14db72530dec74fe666910e246242b9bb698df30f0e06622c4471b340a0413d`. O build não usa `eval` e a CSP do app não permite `unsafe-eval` (a opção `isEvalSupported` não existe nesta versão). O app lê no máximo 200 páginas, 200 colunas e 60 segundos por PDF.

## OCR (`vendor/ocr/`)

| Arquivo | Origem (npm) | Versão | Licença |
|---|---|---|---|
| `tesseract.min.js`, `worker.min.js` | `tesseract.js` (`dist/`) | 7.0.0 | Apache-2.0 (`tesseract.LICENSE.md`) |
| `core/tesseract-core-lstm.wasm.js`, `core/tesseract-core-simd-lstm.wasm.js` | `tesseract.js-core` | 6.1.2 | Apache-2.0 (`core/LICENSE`) |
| `lang/por.traineddata.gz` | `@tesseract.js-data/por` (`4.0.0_best_int`) | 1.0.0 | MIT no pacote npm (dados do projeto tessdata, Apache-2.0) |
| `lang/eng.traineddata.gz` | `@tesseract.js-data/eng` (`4.0.0_best_int`) | 1.0.0 | MIT no pacote npm (dados do projeto tessdata, Apache-2.0) — F-102 |
| `lang/spa.traineddata.gz` | `@tesseract.js-data/spa` (`4.0.0_best_int`) | 1.0.0 | MIT no pacote npm (dados do projeto tessdata, Apache-2.0) — F-102 |

SHA-256 dos tarballs do npm (conferidos em 26/11/2026): ver `vendor/ocr/SHA256.txt`.

Observação: o `tesseract.js` 7.0.0 declara `tesseract.js-core ^7.0.0`; o app usa o núcleo **6.1.2** (variantes `lstm` e `simd-lstm`, testado com a suíte da etapa 7c). Ao atualizar um, atualize o outro e rode a suíte.
