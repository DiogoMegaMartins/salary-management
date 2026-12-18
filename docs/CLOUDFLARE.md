# Cloudflare

A app pode correr na Cloudflare, em vez de num servidor Node. O código do servidor é o mesmo (Express, Drizzle, SQLite); muda só onde corre e onde ficam os dados.

## Como funciona

- **Interface:** o resultado de `npm run build` (`dist/public`) é servido pelo Workers Static Assets. Só os pedidos a `/api/*` passam pelo Worker.
- **API:** o Worker (`worker/index.ts`) entrega cada pedido a um Durable Object, `SalaryDO`, que corre a app Express (`server/app.ts`) com `cloudflare:node` (`handleAsNodeRequest`).
- **Dados:** o SQLite desse Durable Object (`ctx.storage.sql`). Há um único objeto, chamado `principal`, com todos os dados. A API do SQLite é síncrona, como a do `better-sqlite3`, e as transações usam `transactionSync`.
- **Sem alterar o servidor:** o `wrangler.jsonc` troca `better-sqlite3` por `worker/sqlite-shim.ts` e `drizzle-orm/better-sqlite3` por `worker/drizzle-shim.ts`. O servidor Node (`npm start`) continua a funcionar como antes.

## O que muda face ao servidor Node

| | Servidor Node | Cloudflare |
| --- | --- | --- |
| Base de dados | ficheiro `data.db` | SQLite do Durable Object |
| Backups automáticos em ficheiro | sim (`BACKUP_*`) | não se aplicam; usa a exportação JSON da app |
| Cópia antes de restaurar um backup | ficheiro `pre-import-backup-*.json` | não é gravada; exporta antes de restaurar |
| Código de acesso | `ACCESS_CODE` no ambiente (guardado como hash scrypt) | segredo `ACCESS_CODE` do Worker, comparado em texto (o scrypt gasta mais CPU do que o plano gratuito permite) |
| Versão do ambiente na app | "produção" | "produção" |

A Cloudflare mantém o histórico do SQLite dos Durable Objects, com recuperação ao ponto no tempo (confirma o prazo atual na documentação da Cloudflare). Mantém a rotina de exportar um backup JSON.

## Primeiro deploy

1. Na Cloudflare, cria um token de API com a permissão "Edit Cloudflare Workers" e anota o ID da conta.
2. No GitHub, em Settings > Environments > `production` > Environment secrets, cria `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` (no ambiente, e não no repositório: assim só o deploy aprovado os consegue usar). Se já os tens como segredos do repositório, move-os e apaga os antigos.
3. Em Actions, corre "Deploy (Cloudflare)" e aprova-o (ver "Deploy automático com aprovação"). Confirma que o commit está na `main` e depois corre `npm run deploy` (os testes correm no CI antes do merge).
4. Define o código de acesso (uma vez, escreve-o quando pedido):

```bash
npx wrangler secret put ACCESS_CODE
```

5. Abre o endereço `https://salary-management.private-finances.workers.dev`. A primeira parte é o nome do Worker (`name` em `wrangler.jsonc`); `private-finances` é o subdomínio da conta, que se escolhe uma vez em Workers & Pages e é único em toda a Cloudflare (se já estiver ocupado, escolhe outro e o endereço muda).

## Deploy automático com aprovação

Depois de um merge para a `main`, quando o CI dessa `main` acaba com sucesso, o CI dispara o workflow "Deploy (Cloudflare)", que fica à espera da tua aprovação. Publica exatamente o commit que o CI validou. Se alguma verificação falhar, não dispara.

Isto está desligado por omissão: só acontece se criares a variável de repositório `AUTO_DEPLOY` com o valor `true` (Settings > Secrets and variables > Actions > Variables > New repository variable). Sem a variável (ou com outro valor), o CI não dispara nada e o workflow de deploy nem aparece em Actions; no CI, o job `auto-deploy` fica "skipped". Só a atives depois de configurares os "Required reviewers" abaixo, senão o deploy corre sem pedir nada. Também podes sempre correr o deploy à mão em Actions (Run workflow), e esse arranque também espera pela aprovação.

A aprovação vem do ambiente `production` do GitHub. Configura-o uma vez:

1. No GitHub, em Settings > Environments, abre `production` (aparece depois do primeiro deploy; podes criá-lo antes com "New environment").
2. Ativa "Required reviewers" e escolhe-te a ti.
3. Em "Deployment branches and tags", escolhe "Selected branches and tags" e acrescenta `main`.

Sem "Required reviewers", o deploy corre sem pedir aprovação. Para aprovar: em Actions, abre a execução "Deploy (Cloudflare)" em espera e carrega em "Review deployments" > "Approve and deploy". O GitHub também envia uma notificação.

## Migrar os dados atuais

1. Na app atual, em Definições, exporta o backup JSON.
2. Na app da Cloudflare, entra com o código de acesso e importa o ficheiro em Definições.
3. Confirma os meses, as parcelas e o total de cada mês antes de deixares de usar a antiga.

## Desenvolvimento

```bash
npm run build
npm run dev:worker
```

`npm run check:worker` verifica os tipos do Worker (corre também no CI). Para correr os testes e2e contra o Worker, arranca `wrangler dev --port 5057 --local --var ACCESS_CODE:codigo-de-teste-1234` e corre `E2E_PORT=5057 npx playwright test`.

## Cabeçalhos de segurança

O HTML e os ficheiros da interface não passam pelo Express: saem do Workers Static Assets. Por isso o CSP e os restantes cabeçalhos de segurança vêm de `client/public/_headers` (copiado para `dist/public`). As respostas de `/api/*` levam os cabeçalhos do Express. O teste `tests/cabecalhos.test.ts` garante que o CSP do `_headers` tem todas as diretivas do `server/middleware.ts`. Se mudares um, muda o outro.

## Cópia diária para o R2 (opcional)

O Worker tem uma tarefa agendada (03:17 UTC) que guarda o JSON completo de backup num bucket R2 e conserva as últimas 14 cópias. Está desligada até ligares um bucket:

1. Cria o bucket: no painel da Cloudflare, **R2 > Create bucket**, com o nome `salary-management-backups` (precisa de R2 ativo na conta e, no token da API, da permissão para editar o R2).
2. Em `wrangler.jsonc`, tira o comentário à linha `"r2_buckets"`.
3. Faz o deploy. A partir daí o Worker escreve `backups/AAAA-MM-DD.json` todos os dias.

Sem o bucket, a tarefa agendada não faz nada. As cópias não levam o código de acesso (a exportação já o exclui).

Cada pessoa com conta ativa tem as suas cópias em `backups/u<id>/`. As **contas** (emails, papel e estado, sem palavras-passe nem sessões) guardam-se em `backups/contas.json`, atualizado todos os dias: se o objeto principal se perdesse, os dados das pessoas ficavam nas cópias e esta lista diz quem criar de novo (cada pessoa recebe uma palavra-passe nova, dada pelo dono).

## Testes do Worker

`npm run test:e2e:worker` corre a bateria de interface contra o Worker em local (`wrangler dev --local`, com um código de teste). No CI, o job `e2e` corre a bateria contra o Worker (computador e telemóvel). O workflow de deploy confirma `/api/health` no endereço publicado e falha se não responder.

## Armazenamento e reinícios

A Cloudflare descarta o Durable Object quando está inativo e cria outro, no mesmo processo, quando chega um pedido. Os módulos ficam em cache nesse processo, por isso o servidor nunca guarda o armazenamento em variáveis de módulo: `worker/sqlite-shim.ts` lê o armazenamento do pedido em curso (`AsyncLocalStorage`) e `worker/index.ts` cria a app Express uma só vez por processo. Quem mexer nisto deve manter essa regra, ou volta o erro "Cannot perform I/O on behalf of a different Durable Object" (1101).

## Limites conhecidos

- **Plano gratuito:** a Cloudflare limita o tempo de processamento por pedido (10 ms nos Workers gratuitos; a documentação dos Durable Objects indica 30 s, mas confirma o que se aplica à tua conta). Se aparecer o erro 1102 ("Worker exceeded resource limits") ou a app mostrar "Sem ligação" ao abrir, vê em Workers & Pages > salary-management > Observability se há "Exceeded CPU Time Limits". Importações grandes são o caso mais provável. O plano pago dos Workers (a partir de 5 USD por mês) sobe o limite.
- **Código de acesso:** usa 12 ou mais caracteres (a comparação é em texto e a app só obriga a 8). Definido só pelo segredo `ACCESS_CODE`. Para o mudar, altera o segredo; a app não o altera pelas Definições.
- **IP dos visitantes:** o limite de tentativas usa o IP que a Cloudflare indica (`cf-connecting-ip`).
- Um só Durable Object: todos os pedidos passam por ele, um de cada vez. Para uma app pessoal chega.
- O `XLSX` corre dentro do Worker; confirma o descarregamento do Excel depois do primeiro deploy.
- Um domínio próprio e o Cloudflare Access (login por e-mail antes da app) ficam para uma fase seguinte; o plano está em [PLANO-LOGIN.md](PLANO-LOGIN.md).

## Login por conta (Cloudflare Access)

Em vez do código, o Cloudflare mostra o login e só deixa entrar os emails que permitires. O plano e as razões estão em [PLANO-LOGIN.md](PLANO-LOGIN.md). Sessão de 24 horas.

É seguro ligar por esta ordem: enquanto a app não tiver as três variáveis, continua a valer o código como antes, e se tiver as variáveis mas o Access não estiver ligado à frente, também.

**1. No painel do Cloudflare** (os nomes dos menus mudam; segue os do painel):
1. Abre o Zero Trust (`one.dash.cloudflare.com`), escolhe o nome da equipa (por exemplo `private-finances`) e o plano gratuito. Anota o **domínio da equipa**: `<nome>.cloudflareaccess.com`.
2. Em Settings › Authentication, deixa ligado o **código por email** (One-time PIN). Se quiseres, acrescenta Google.
3. Em Access › Applications, cria uma aplicação **Self-hosted** para o endereço da app (`salary-management.<subdomínio>.workers.dev`, sem caminho, para proteger a interface e a API).
4. **Session duration: 24 hours.**
5. Política com a ação **Allow** e a regra **Emails** = só o teu email. Nenhuma outra regra (nada de «Everyone»).
6. Guarda e copia a **Application Audience (AUD) tag** da aplicação.
7. **Segunda aplicação, só para a verificação de saúde do deploy.** O workflow de deploy confirma `/api/health` sem fazer login, e o Access bloquearia esse pedido (o deploy falharia no fim). Cria outra aplicação Self-hosted para o mesmo endereço com o caminho `/api/health` e uma política com a ação **Bypass** para toda a gente. A mais específica ganha à geral. `/api/health` não devolve dados, só `{"ok":true}`.

**2. No computador, na pasta do projeto** (cada comando pede o valor; nenhum é guardado no código):

```bash
npx wrangler secret put CF_ACCESS_TEAM_DOMAIN
npx wrangler secret put CF_ACCESS_AUD
npx wrangler secret put CF_ACCESS_EMAILS
```

Valores: `<nome>.cloudflareaccess.com`; a AUD; o teu email (vários separados por vírgulas). Usa segredos (e não variáveis em `wrangler.jsonc`) para o email não ir para o repositório e para os valores sobreviverem aos deploys. Não é preciso voltar a fazer deploy: os segredos aplicam-se ao Worker.

**3. Confirmar à mão:**
1. Abre o endereço numa janela privada: aparece o login do Cloudflare. Entra com o teu email.
2. A app abre **sem pedir o código**. Em Mais ou no menu há «Terminar sessão» (a app não mostra o teu email em lado nenhum).
3. Abre `/api/auth/status` no mesmo endereço: tem de mostrar `"access":{"signedIn":true,…}` (o email não é enviado para o navegador).
4. Tenta com outro email: o Cloudflare recusa antes de chegar à app.
5. Fecha o separador, espera pela expiração (24 horas) ou usa «Terminar sessão» e volta a entrar.

**4. Quando estiver tudo bem**, para o código deixar de entrar:

```bash
npx wrangler secret put CF_ACCESS_REQUIRED
```

com o valor `1`. Para voltar atrás: apaga esse segredo (`npx wrangler secret delete CF_ACCESS_REQUIRED`) ou desliga a aplicação no Access.

**Limitações desta fase:** a cópia offline precisa do código para a cifrar e não está disponível com o login por conta. Não há teste automático contra o Cloudflare a sério (só com chaves inventadas): faz a lista acima depois de ligar.

## Contas com email e palavra-passe

Um ecrã de entrada da própria app, sem o Cloudflare Access. As contas ficam na base de dados do Worker. O plano e as razões estão em [PLANO-LOGIN.md](PLANO-LOGIN.md).

**1. Define o código de emergência (obrigatório antes de criar a conta).** No painel: Workers & Pages › `salary-management` › Settings › Variables and Secrets › Add › tipo **Secret**, nome `ACCOUNT_RESET_CODE`, valor com **16 ou mais caracteres** (uma frase longa serve). Guarda-o num sítio seguro, fora do computador (gestor de palavras-passe ou papel). Ou no terminal: `npx wrangler secret put ACCOUNT_RESET_CODE`.

**2. Faz o deploy** da versão com as contas (Actions › Deploy (Cloudflare) › Run workflow).

**3. Cria a conta do dono:** abre a app (entras com o código, como antes), vai a **Definições › Segurança › Conta de acesso**, escreve o teu email e uma palavra-passe de 12 ou mais caracteres, repete-a e carrega em **Criar a conta**. Ficas com a sessão iniciada. **A partir daqui o código de acesso deixa de entrar.**

**4. Confirma:** abre a app numa janela privada. Aparece o ecrã **Entrar** com email e palavra-passe. «Terminar sessão» fecha-a.

**Se te esqueceres da palavra-passe:** no ecrã Entrar carrega em **Esqueci-me da palavra-passe**, escreve o email, uma palavra-passe nova e o código de emergência (`ACCOUNT_RESET_CODE`).

**Dar acesso a outra pessoa (versão 1.40):** entra como dono, vai a **Definições › Segurança › Pessoas**, escreve o email e uma palavra-passe inicial de 12 ou mais caracteres e carrega em **Criar a conta da pessoa**. Dá-lhe o email e a palavra-passe por um canal à parte (não por aqui); ela muda-a em Conta de acesso. Cada pessoa tem os seus dados, numa base própria (um Durable Object `u<id>`, criado sozinho no primeiro pedido, sem passos no Cloudflare). Com o bucket R2 das cópias ligado, cada pessoa tem a sua pasta `backups/u<id>/`.

**Se o Cloudflare Access estiver ligado à frente** (ver secção anterior), o login do Cloudflare vem primeiro e depois o da app. Podes deixar só um dos dois.

