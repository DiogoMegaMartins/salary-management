# Mapa — cliente (client/src)
Servidor e Worker: ver docs/studio/audit-servidor-worker/map.md.

## Stack
React 19 (`main.tsx`), Vite, Tailwind, Radix (`components/ui/`). wouter em modo hash (`App.tsx:2-3,69`). React Query 5 (`lib/queryClient.ts:152`). zod não é usado no cliente (validação à mão). i18n: `i18n/core.ts` (PT embutido), `i18n/index.tsx:24-29` (localStorage), `i18n/carregar.ts` (EN a pedido de `shared/i18n/en`). Cálculos de `@shared/calc` (49 ficheiros importam).

## Componentes
`layout.tsx` casca; `lock-screen.tsx` código de acesso (`/api/auth/status` :29, `/api/auth` :45,:132); `logout.tsx:38`; `months/*` divisão do salário; `parcels/*` parcelas e movimentos; `expense-dialog.tsx`, `expense-split-dialog.tsx`; `data-tools.tsx` import CSV (:172-200); `assistant/*` (flows.ts, chat, fab); `offline-status.tsx`, `update-notice.tsx`; gráficos (`charts.tsx`, `yoy.tsx`, `kpi.tsx`); `lib/offline.ts` fila offline cifrada; `lib/ai.ts`.

## Pontos de entrada
`index.html` (appearance-boot.js, manifesto); `main.tsx:14-22` (força `#/`, espera dicionário EN); rotas `App.tsx:36-52` (/, /meses, /divisao/:mes?, /despesas, /organizar/:secao?, /orcamento, /dados, /movimentos/:tipo, /ajuda/:slug?; /fecho e /parcelas redirecionam; /carteira exige `plataformas`); páginas lazy `App.tsx:12-16`; `public/sw.js` (install :4-12, fetch :21-38, nunca guarda /api/); registo `lib/offline.ts:73`.

## Offline
`enableOffline` `offline.ts:64` (código >=8, HTTPS, SW), estado cifrado AES-GCM (PBKDF2 310000, :26-35); fila máx. 500 ops, projeção local `shared/offline.ts:22`; `syncOffline` :106 -> POST /api/offline/sync :117; conflitos 409 `reviewConflict`/`applyReviewedConflict` (~:125-150); `X-State-Version` (:83,:131,:170); `navigator.locks` :43-46.

## Fronteiras de confiança
- Código de acesso: corpo de POST /api/auth; depois cabeçalho `x-codigo-acesso` (`queryClient.ts:66-68`); em memória e `sessionStorage` `sm.session` {c,t} 30 min (`queryClient.ts:11-52`).
- `lib/access-session.ts` (Cloudflare Access, `/cdn-cgi/access/logout`).
- Ficheiros: backup JSON `pages/data.tsx:335-360` (JSON.parse :343); CSV `data-tools.tsx:169-172` (5 MB), validação no servidor.
- JSON.parse de storage tolerante: `persisted.ts:6`, `yoy-selection.ts:28`, `page-layout.ts:15`, `models-manager.tsx:259`, `catalogs.tsx:24`, `queryClient.ts:33,145`.
- Sem dangerouslySetInnerHTML/innerHTML nem links externos. Resposta do assistente (`lib/ai.ts:17`) validada só por tipo TS.
- Números: `number-field.tsx:8-26` parseDecimalDraft.

## Armazenamento no cliente
localStorage: idioma, aparência (`appearance.tsx:24-28`), privacidade (`privacy.ts:6-15`), yoy, menu Mais (`layout.tsx:71-77`), posição do assistente, layouts (`persisted.ts`, `page-layout.ts`). sessionStorage: `sm.session`, `sm.settings.tab`. Cache Storage: `particao-private-v1` (`offline.ts:9`), `particao-shell-<versão>` (`sw.js:2`). Sem IndexedDB.

## Caminhos críticos
- Dinheiro: `fmtEur` (`shared/calc/month.ts:200`), `toCents` (`shared/calc/distribution.ts:18`). Cálculos locais fora de toCents: `division-panel.tsx:19,54` (round2), `distribute-leftover-dialog.tsx:35`, `parcels/movement-dialog.tsx:64`, `number-field.tsx:25`, `lib/monthly-report.ts:53`.
- Divisão e fecho: `inicio-summary.tsx:28` computeMonth, `pages/division.tsx`, `pages/closing.tsx` (fecho no servidor).
- Import/export: `pages/data.tsx`, `data-tools.tsx`. Offline: `lib/offline.ts`. Auth: `lock-screen.tsx`, `queryClient.ts:75`.

## Integrações
/api/* (`queryClient.ts:9`), Cloudflare Access, SW/Cache Storage, Recharts, Radix, react-grid-layout (`lib/layout-editor.ts`). IA só via servidor.

## Product (inferred)
App privada de pessoa ou família: dividir salário em parcelas, metas, despesas, fechar meses. Instalável, offline cifrado opcional. Crítico: cêntimos certos, não perder dados offline, não expor dados de conta expirada nem código no URL.

## Não confirmado
pages/*.tsx e components/*.tsx lidos só por pontos de entrada; exportação; `offline.ts:117-160`; `shared/offline.ts`; `precache.json`.
