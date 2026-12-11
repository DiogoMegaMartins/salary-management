# Mapa — resto do repositório
Código de aplicação já auditado: servidor/Worker (audit-servidor-worker), cliente (audit-cliente), shared (audit-calculos).
Âmbito desta parte: `.github/workflows/*` (ci, deploy, audit, auto-pr), `.github/dependabot.yml`, `script/` (build, precache), `wrangler.jsonc`, `vite.config.ts`, `playwright.config.ts`, `drizzle.config.ts`, `.env.example`, `.gitignore`, `package.json` (scripts, dependências), `tests/` (unitários), `e2e/` (Playwright), `docs/*.md` (SEGURANCA, CLOUDFLARE, API, REGRAS-DE-CALCULO, MODELO-DE-DADOS vs código).
Produto: app privada de finanças pessoais; crítico: segredos (ACCESS_CODE, ANTHROPIC_API_KEY, R2), deploy manual na main, não perder dados, documentação que corresponde ao código.
Ambiente: testes/build não correm (node_modules partido, Node 22); só leitura.
