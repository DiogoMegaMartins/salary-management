runs: tests env, build env

# Baseline — shared/ (reutiliza a medição da parte A: mesmo ambiente)

## Ambiente
- Node v22.23.5 (o projeto pede >=24). Versão do pacote: 1.88.0.
- `node_modules` é um link simbólico que aponta para si próprio, sem pacotes nem `.bin`. Nada foi instalado.

## Testes
- `npm test`: saída 216, `tsx --test tests/*.test.ts` não arrancou. 0 testes executados, 0 falhas por código do projeto. Classificação: env.
- Cobertura: sem script. Playwright e2e não corridos.

## Build, tipos e lint
- `npm run check`, `npm run check:worker`, `npm run build`: saída 216, não arrancaram, sem mensagem. Classificação: env.
- Tamanho dos bundles: não medido. Lint: sem script.

## Dependências
`npm audit --json` correu: 0 vulnerabilidades (info, baixa, moderada, alta, crítica = 0).

## Hotspots (12 meses, client/src)
| Alterações | Linhas | Ficheiro |
|---|---|---|
| 45 | 1266 | client/src/lib/help-content.tsx |
| 37 | 1269 | client/src/lib/help-content-en.tsx |
| 11 | 414 | client/src/pages/help.tsx |
| 11 | 261 | client/src/pages/expenses.tsx |
| 10 | 641 | client/src/pages/data.tsx |
| 9 | 588 | client/src/pages/dashboard.tsx |
| 9 | 425 | client/src/pages/closing.tsx |
| 9 | 298 | client/src/components/months/month-editor.tsx |
| 9 | 240 | client/src/components/data-tools.tsx |
| 7 | 320 | client/src/components/models-manager.tsx |

## Maiores ficheiros (linhas)
help-content-en.tsx 1269, help-content.tsx 1266, pages/data.tsx 641, parcels/parcel-detail.tsx 596, pages/dashboard.tsx 588, yoy.tsx 471, pages/budget.tsx 436, pages/closing.tsx 425, pages/help.tsx 414, pages/parcels.tsx 383, lib/app.tsx 378, assistant/flows.ts 373.
Maiores funções: não medidas.
