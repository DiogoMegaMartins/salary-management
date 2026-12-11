# Auditoria — resto do repositório (CI, deploy, config, testes e documentação)

2026-12-11 · âmbito: `.github/workflows/`, `wrangler.jsonc`, `.gitignore`, `package.json`, `script/`, `tests/`, `e2e/`, `docs/*.md` · lentes: segurança, manutenção

## Resumo

O arranque e a configuração estão em boa forma: não há segredos no histórico, os workflows têm permissões mínimas e não há injeção em `run`. Há dois problemas que valem a pena. O CI pode ficar verde sem testar o código quando o último push do ramo é só de documentação (F4). E a correção anterior de F8 deixou o Worker sem `trust proxy`, por isso todos os visitantes partilham o contador de tentativas do código de acesso, ao contrário do que cinco documentos afirmam (F1). Comece por F4 e F1: ambos têm arranjo pequeno.

| Gravidade | Confirmados | Plausíveis |
|---|---|---|
| Crítica | 0 | 0 |
| Alta | 0 | 0 |
| Média | 1 | 0 |
| Baixa | 5 | 3 |

Refutados na verificação: 0 de 9 (mais 2 achados deixados de fora por já estarem nas partes A e B). F1 desceu de média para baixa na verificação (já existia um limite global) mas fica em 2.º lugar por ser regressão com arranjo de uma linha. F2 e F3 dependem da configuração do GitHub, que o repositório não mostra: ficam plausíveis. Testes e build não correm neste ambiente (`node_modules` partido).

## Backlog

| # | Id | Gravidade | Título | Local | Esforço | Modo | Estado |
|---|---|---|---|---|---|---|---|
| 1 | F4 | medium | Um push só com documentação marca o CI todo como verde, mesmo que o commit anterior tenha falhado | `.github/workflows/ci.yml:23` | S | full | por fazer |
| 2 | F1 | low | No Worker, todos os visitantes partilham um contador de tentativas: 5 falhas em 15 minutos trancam o dono | `server/middleware.ts:54` | S | full | por fazer |
| 3 | F5 | low | `.dev.vars` (segredos locais do wrangler) não está no .gitignore | `.gitignore:17` | S | fast | por fazer |
| 4 | F6 | low | API.md, MODELO-DE-DADOS.md e ARQUITETURA.md deixaram de descrever contas, utilizadores, assistente e divisão de despesas | `docs/API.md:6` | S | fast | por fazer |
| 5 | F3 | low | O deploy manual aceita qualquer commit no campo `sha`, sem testes e sem o mostrar a quem aprova | `.github/workflows/deploy.yml:9` | S | full | por fazer |
| 6 | F2 | low | O token da Cloudflare fica como segredo do repositório e não do ambiente `production` | `docs/CLOUDFLARE.md:27` | S | full | por fazer |
| 7 | F9 | low | Esperas fixas e asserções que não provam nada em alguns testes | `tests/layout-editor.test.ts:19` | S | fast | por fazer |
| 8 | F7 | low | 17 ficheiros de teste montam à mão uma app Express diferente da de produção: `buildApp()` nunca é exercida | `tests/security.test.ts:11` | M | fast | por fazer |
| 9 | F8 | low | Testes e2e que criam dados só limpam no fim do corpo do teste | `e2e/escrita.spec.ts:10` | M | fast | por fazer |

### F4 — Um push só com documentação marca o CI todo como verde, mesmo que o commit anterior tenha falhado

- **Onde:** `.github/workflows/ci.yml:23–41` (também `.github/workflows/ci.yml:192`)
- **Cenário:** Num ramo, o push A muda código e o CI falha ou é cancelado pelo push seguinte. O push B muda só um `.md`: compara com A, dá docs_only=true e check, test, build e e2e ficam «skipped». O commit no topo do PR fica verde sem que o código de A tenha sido testado.
- **Impacto:** Código por testar pode ser integrado e a main volta a correr tudo só depois do merge (pode ficar partida). O auto-deploy exige «success» e não é afetado; o deploy manual (F3) não exige o CI.
- **Evidência:**
  ```
  base="$BEFORE"   # só o último push
  other=$(git diff --name-only "$base" "$AFTER" | grep -Ev '\.md$|^docs/')
  [ -z "$other" ] && docs_only=true
  ```
- **Verificação:** confirmado. Reproduzido num repositório git temporário com o mesmo bloco de shell: push 1 docs_only=false, push 2 docs_only=true.
- **Correção:** Em ramos, comparar sempre com `git merge-base origin/main $AFTER` e usar BEFORE só na main.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-resto F4] Corrigir: Um push só com documentação marca o CI todo como verde, mesmo que o commit anterior tenha falhado (.github/workflows/ci.yml:23). Primeiro um teste (ou verificação) que reproduz o problema e falha."`

### F1 — No Worker, todos os visitantes partilham um contador de tentativas: 5 falhas em 15 minutos trancam o dono

- **Onde:** `server/middleware.ts:54–55` (também `worker/index.ts:119`, `server/account-routes.ts:49`, `docs/SEGURANCA.md:11`)
- **Cenário:** A correção de F8 (audit-servidor-worker) desligou o TRUST_PROXY por omissão. O Worker copia o IP para x-forwarded-for mas nada liga `trust proxy` (wrangler.jsonc sem vars). O Express vê o mesmo endereço para todos: 5 pedidos de login errados de qualquer pessoa devolvem 429 ao dono em login, reposição e código por cabeçalho durante 15 minutos, e repetir a cada 15 minutos mantém o bloqueio.
- **Impacto:** É uma regressão: antes de F8 o Worker tinha trust proxy a 1 por causa de NODE_ENV=production. Um desconhecido tranca todas as pessoas com 5 pedidos por 15 minutos (já era possível com ~1 pedido por segundo pelo limite global). A documentação diz o contrário em cinco sítios e o README contradiz-se (linhas 39 e 43). Quem já tem sessão não é afetado.
- **Evidência:**
  ```
  const tp = (process.env.TRUST_PROXY ?? "").trim();
  if (tp && tp !== "false") app.set("trust proxy", ...);
  // worker/index.ts: headers.set("x-forwarded-for", ip)  // o Express só o lê com trust proxy
  ```
- **Verificação:** confirmado. Rasto de código completo; gravidade baixada de média para baixa pelo limite global já existente. Fica por confirmar se existe um segredo TRUST_PROXY no painel da Cloudflare, que anularia o problema em produção. Subido a 2.º lugar por ser regressão com arranjo de uma linha.
- **Correção:** Definir TRUST_PROXY=1 no SalaryDO ou em `vars` do wrangler.jsonc; corrigir SEGURANCA.md, CLOUDFLARE.md, CHANGELOG e README; teste com SM_WORKER=1.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-resto F1] Corrigir: No Worker, todos os visitantes partilham um contador de tentativas: 5 falhas em 15 minutos trancam o dono (server/middleware.ts:54). Primeiro um teste (ou verificação) que reproduz o problema e falha."`

### F5 — `.dev.vars` (segredos locais do wrangler) não está no .gitignore

- **Onde:** `.gitignore:17–19` (também `docs/CLOUDFLARE.md:57`)
- **Cenário:** O `wrangler dev` lê os segredos locais de `.dev.vars`. Quem o cria e faz `git add -A` envia a chave da Anthropic ou o código de reposição para o GitHub. Hoje não existe nenhum.
- **Impacto:** Fuga hipotética de segredos para o histórico do repositório.
- **Evidência:**
  ```
  .env
  .env.*
  !.env.example
  ```
- **Verificação:** confirmado. `git check-ignore -v .dev.vars` não devolve nada; nenhum documento manda criar o ficheiro.
- **Correção:** Acrescentar `.dev.vars` e `.dev.vars.*` ao .gitignore.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-resto F5] Corrigir: `.dev.vars` (segredos locais do wrangler) não está no .gitignore (.gitignore:17). Primeiro um teste (ou verificação) que reproduz o problema e falha."`

### F6 — API.md, MODELO-DE-DADOS.md e ARQUITETURA.md deixaram de descrever contas, utilizadores, assistente e divisão de despesas

- **Onde:** `docs/API.md:6–40` (também `docs/MODELO-DE-DADOS.md:7`, `docs/ARQUITETURA.md:157`, `docs/ARQUITETURA.md:4`)
- **Cenário:** Quem escreve um script a partir da API.md envia só `x-codigo-acesso` e, com contas ativas, recebe 401 sem saber que existe sessão por cookie e /api/auth/login. Quem lê a ARQUITETURA acredita que nada sai da máquina, mas server/ai.ts chama a Anthropic e o Worker usa R2. Faltam 5 tabelas no MODELO (accounts, account_sessions, ai_usage, rule_platforms, rule_assets).
- **Impacto:** Os documentos de referência dão uma imagem errada da superfície da API e dos dados que saem do servidor.
- **Evidência:**
  ```
  API.md: «exceto /api/auth*»  (sem /account, /users, /assistant/*, /transactions/:id/split|unsplit|bulk, /parcel-models)
  ARQUITETURA.md:157: «Sem serviços externos»
  ```
- **Verificação:** confirmado. Rotas e tabelas em falta confirmadas por grep em server/*.ts e db.ts. O ponto «shared/calc.ts» já está documentado em ARQUITETURA.md:84 e saiu.
- **Correção:** PR só de documentação: secções «Contas e utilizadores», «Assistente» e «Divisão de despesas e modelos»; acrescentar as 5 tabelas; corrigir «Sem serviços externos».
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-resto F6] Corrigir: API.md, MODELO-DE-DADOS.md e ARQUITETURA.md deixaram de descrever contas, utilizadores, assistente e divisão de despesas (docs/API.md:6). Primeiro um teste (ou verificação) que reproduz o problema e falha."`

### F3 — O deploy manual aceita qualquer commit no campo `sha`, sem testes e sem o mostrar a quem aprova

- **Onde:** `.github/workflows/deploy.yml:9–31` (também `.github/workflows/ci.yml:251`, `docs/CLOUDFLARE.md:28`)
- **Cenário:** A regra «Deployment branches = main» verifica a ref e não o commit. Quem dispara «Deploy» na main com sha de uma branch não integrada ou com CI vermelho publica esse commit. A página de aprovação não mostra o sha (sem run-name). CLOUDFLARE.md:28 diz que o deploy «corre os testes», mas deploy.yml só faz `npm ci` e `npm run deploy`.
- **Impacto:** Com o dono como único revisor e único com escrita o risco é sobretudo de engano: publicar código por rever ou por testar.
- **Evidência:**
  ```
  workflow_dispatch:
    inputs:
      sha:
  ...
  ref: ${{ inputs.sha || github.sha }}
  ```
- **Verificação:** plausível. Confirmado pelo que o repositório mostra; fica por confirmar no GitHub como a regra de ramos do ambiente avalia o commit.
- **Correção:** Antes do deploy, `git merge-base --is-ancestor "$SHA" origin/main` (sha em `env`), `run-name` com o sha e corrigir CLOUDFLARE.md:28.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-resto F3] Corrigir: O deploy manual aceita qualquer commit no campo `sha`, sem testes e sem o mostrar a quem aprova (.github/workflows/deploy.yml:9). Primeiro um teste (ou verificação) que reproduz o problema e falha."`

### F2 — O token da Cloudflare fica como segredo do repositório e não do ambiente `production`

- **Onde:** `docs/CLOUDFLARE.md:27–28` (também `.github/workflows/deploy.yml:24`, `.github/workflows/deploy.yml:41`, `docs/CLOUDFLARE.md:43`)
- **Cenário:** Os segredos do repositório ficam disponíveis a qualquer workflow que os peça, em qualquer branch. Quem faz push de uma branch com `ci.yml` alterado pode publicar o Worker sem passar pela aprovação do ambiente `production`.
- **Impacto:** A aprovação manual só protege deploy.yml e não o token, que é de toda a conta. Exige acesso de escrita e, para workflows, a permissão `workflow`; PRs de forks não recebem segredos.
- **Evidência:**
  ```
  2. No GitHub, em Settings > Secrets and variables > Actions, cria `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.
  # deploy.yml: environment: production
  ```
- **Verificação:** plausível. Plausível: depende de onde os segredos estão de facto no GitHub, que não se vê no repositório.
- **Correção:** Mover os dois segredos para Settings > Environments > production > Environment secrets, apagar os do repositório e corrigir o passo 2 de CLOUDFLARE.md.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-resto F2] Corrigir: O token da Cloudflare fica como segredo do repositório e não do ambiente `production` (docs/CLOUDFLARE.md:27). Primeiro um teste (ou verificação) que reproduz o problema e falha."`

### F9 — Esperas fixas e asserções que não provam nada em alguns testes

- **Onde:** `tests/layout-editor.test.ts:19–22` (também `e2e/navegacao.spec.ts:22`, `e2e/acessibilidade.spec.ts:18`, `tests/limitador.test.ts:28`)
- **Cenário:** Em layout-editor.test.ts, a última asserção já era verdadeira antes de `off()`, por isso o teste passa mesmo que cancelar a subscrição não funcione. As esperas fixas (400 a 1500 ms) são conscientes e comentadas; a janela de 30 ms do limitador pode falhar num CI lento, sem prova.
- **Impacto:** Um teste que passa sempre e dois possíveis flakes desvalorizam o sinal do CI.
- **Evidência:**
  ```
  off(); layoutEditor.requestEdit(); assert.equal(calls >= 4, true);  // já era verdadeiro antes de off()
  ```
- **Verificação:** plausível. Só o item do layout-editor está provado; as esperas e a janela de 30 ms ficam plausíveis.
- **Correção:** No layout-editor comparar `calls` antes e depois de `off()`; no limitador, usar janela maior ou relógio injetado.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-resto F9] Corrigir: Esperas fixas e asserções que não provam nada em alguns testes (tests/layout-editor.test.ts:19). Primeiro um teste (ou verificação) que reproduz o problema e falha."`

### F7 — 17 ficheiros de teste montam à mão uma app Express diferente da de produção: `buildApp()` nunca é exercida

- **Onde:** `tests/security.test.ts:11–18` (também `server/app.ts:29`, `tests/correcao-financeira.test.ts:15`, `tests/evo08-api.test.ts:14`)
- **Cenário:** Nenhum teste importa `server/app.ts`; `x-sm-lang` tem 0 ocorrências em tests/ e o handler de erros 500 não tem teste. Alguém altera esse handler para devolver `err.message` do SQLite e `npm test` continua verde. O limitador (`setLimiterStore`) tem testes, ao contrário do que se alegava.
- **Impacto:** O código que o Node e o Worker executam em produção só é apanhado pelo e2e, que demora minutos. Gravidade baixada: o e2e passa por `buildApp`.
- **Evidência:**
  ```
  const app = express();
  installBase(app);
  await registerRoutes(server, app);
  // produção: + languageMiddleware + log + handler de erros {message}
  ```
- **Verificação:** confirmado. grep: 0 importações de server/app.ts; 17 ficheiros montam o servidor à mão.
- **Correção:** Criar tests/helpers/app.ts com startApp() baseado em buildApp() e migrar um ficheiro de cada vez; 2 testes novos (500 genérico e erro em inglês).
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-resto F7] Corrigir: 17 ficheiros de teste montam à mão uma app Express diferente da de produção: `buildApp()` nunca é exercida (tests/security.test.ts:11). Primeiro um teste (ou verificação) que reproduz o problema e falha."`

### F8 — Testes e2e que criam dados só limpam no fim do corpo do teste

- **Onde:** `e2e/escrita.spec.ts:10–66` (também `e2e/dados.spec.ts:71`, `playwright.config.ts:10`, `docs/DESENVOLVIMENTO-E-TESTES.md:22`)
- **Cenário:** Se o teste de despesa falhar depois de gravar, a repetição (retries 1 no CI) cria outra linha com a mesma nota e falha por strict mode; no teste do mês um «Setembro» que sobra faz o mês seguinte por omissão ser outro. Outros ficheiros (navegacao, modelos, funcionalidades) já usam try/finally ou afterEach.
- **Impacto:** Falhas com mensagens que escondem a primeira causa e minutos de CI repetidos. A base é nova por corrida, por isso não contamina outras corridas.
- **Evidência:**
  ```
  // limpeza só no fim do corpo do teste, sem try/finally nem afterEach
  // playwright.config.ts: retries: process.env.CI ? 1 : 0
  ```
- **Verificação:** confirmado. Sem afterEach nem finally nos ficheiros em causa; cenário plausível por rasto de código.
- **Correção:** Seguir o padrão de try/finally ou afterEach já usado, ou criar os dados pela API; não assumir o nome «Setembro».
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-resto F8] Corrigir: Testes e2e que criam dados só limpam no fim do corpo do teste (e2e/escrita.spec.ts:10). Primeiro um teste (ou verificação) que reproduz o problema e falha."`

## Também observado

- Painel «Reserva ≈ N meses» com fórmula diferente da do Orçamento: já em `audit-cliente` (F19 nos candidatos, nas observações).
- Contas do Painel e do PDF sem teste e «Sim» por traduzir: já em `audit-cliente` e `audit-calculos`.
- `docs/NOTA-DEPENDABOT.md:5` diz «sem segredos», mas `deploy.yml` usa o token no mesmo job que `checkout` e `setup-node`.
- As ações do GitHub estão fixadas por etiqueta (`@v7`), todas oficiais (`actions/*`): só boa prática.

## Baseline

Testes, tipos e build não correm (`node_modules` partido, Node 22 em vez de 24). `npm audit`: 0 vulnerabilidades.

## Recomendações fora do backlog

- Confirmar no GitHub (Settings) onde estão os segredos da Cloudflare e a regra de ramos do ambiente `production`, para fechar F2 e F3.
- Confirmar no painel da Cloudflare se existe um segredo `TRUST_PROXY` (anularia o problema de F1 em produção).
- Para uma auditoria de segurança profunda de todo o repositório, `/claude-security`.
