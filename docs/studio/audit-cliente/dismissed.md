# Descartados pelos auditores (resumo)
- Correção A1: toISOString UTC no Fecho, daysLeft, revokeObjectURL, colisão de localId, separadores com cofre desatualizado, sw.js appearance-boot.
- Correção A2: allowNegative sem uso, applyLeftover em ciclo (idempotente), allSettled na sugestão, expense-split em cêntimos, assistente sem parcela.
- Segurança A1+A2: sem XSS (nenhum dangerouslySetInnerHTML), CSV com csvTexto, pdfString escapa, assistente só com Confirmar, sw.js não guarda /api/, código não vai no URL, import sem limite no cliente (servidor limita).
- Manutenção A1+A2: NO_CATEGORY_LABEL triplicado, notas PT guardadas (traduzidas ao mostrar), help-content duplicado (só prosa), código morto trivial, 60 useMutation por useSave (desempenho).
Descartes por esta fase: nenhum achado sem file/line/scenario.
