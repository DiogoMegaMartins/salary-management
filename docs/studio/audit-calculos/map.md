# Mapa — shared/ (cálculos e i18n)
Servidor/Worker: docs/studio/audit-servidor-worker/map.md. Cliente: docs/studio/audit-cliente/map.md.

## Stack e como correr
TypeScript partilhado entre `client/` e `server/`/`worker/`. Testes unitários `npm test` (tsx --test tests/*.test.ts); neste ambiente não correm (node_modules partido, Node 22). Auditoria só por leitura e reprodução de funções puras em /tmp.

## Componentes
- `shared/calc/`: `month.ts` (computeMonth, reconcileMonth, allocatedTotal, fmtEur), `distribution.ts` (toCents, distribute), `goals.ts` (goalBreakdown, convertAmount), `budget.ts` (runwayOf, suggestSurplusDistribution), `expenses.ts`, `insights.ts`, `portfolio.ts`.
- `shared/division.ts`, `dividir.ts`, `closing.ts`, `expense-split.ts`, `month-template.ts`, `month-patch.ts`: divisão do salário, fecho, divisão de despesas.
- `shared/evo08.ts`: recorrências, ocorrências pendentes, verificação do fecho, importação CSV.
- `shared/offline.ts` (projeção offline), `assistant.ts` (parseAmount), `ai-intent.ts`, `csv-safe.ts`, `pdf.ts`, `annual-report.ts`, `schema.ts`, `features.ts`, `months-filter.ts`, `pagination.ts`, `organizar.ts`, `inicio.ts`, `home.ts`.
- `shared/i18n/`: `pt.ts`, `en.ts` (2450 linhas cada, chaves iguais), `core.ts`, `stored.ts` (traduz notas guardadas em PT ao mostrar), `change-log.ts`.

## Trust boundaries
Entrada de fora: texto do CSV importado (evo08.ts), backups JSON (schema.ts), frases do assistente (assistant.ts, ai-intent.ts), operações offline (offline.ts), valores digitados. Saídas: PDF (`pdf.ts` pdfString), CSV (`csv-safe.ts`), XLSX.

## Caminhos críticos
Dinheiro e cêntimos: `toCents`, `distribute`, `roundCents`, `allocatedTotal`, `computeMonth`, `reconcileMonth`, fecho (`closing.ts`, `evo08.ts`), conversão de moeda (`goals.ts`), regras de divisão (`division.ts`).

## Produto (inferido)
App privada de finanças pessoais: dividir o salário em parcelas, metas, despesas e fechar meses. Crítico: cêntimos certos, não perder dados.

Já auditado antes em shared/: ver `audit-servidor-worker/findings.json`. Já descobertos nesta ronda (cliente), não repetir: tolerâncias de alertas (dashboard-model), parseAmount vs parseDecimalDraft, projeção offline `shared/offline.ts` (F1, F5 de audit-cliente), saldo da sugestão de excedente.
