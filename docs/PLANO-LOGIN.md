# Plano: entrar com uma conta em vez do código de acesso

Estado: **duas camadas no código.** (1) Cloudflare Access (versão 1.38.x), opcional. (2) **Contas com email e palavra-passe na própria app (versão 1.39.0)**, pedidas por quem quer um ecrã de entrada com email e palavra-passe: é o caminho B, com as contas guardadas no Cloudflare (na base de dados do Worker). Sessão de 24 horas. Os passos para ligar estão em [CLOUDFLARE.md](CLOUDFLARE.md#login-por-conta-cloudflare-access).

## Onde estamos

- Há um único código de acesso, guardado como segredo `ACCESS_CODE` no Worker. Quem o souber entra.
- Não há contas nem utilizadores. Todos os dados são de uma pessoa (um único Durable Object, `principal`).
- Só os pedidos a `/api/*` passam pelo Worker. A interface (ficheiros estáticos) é servida diretamente pelo Cloudflare (`run_worker_first: ["/api/*"]` em `wrangler.jsonc`).
- O endereço de produção é o do Cloudflare (`…workers.dev`), sem domínio próprio.

## O que queres

1. Entrar com uma conta, em vez de escrever o código.
2. Só uma conta, a tua: ninguém consegue criar conta nem entrar.
3. Mais tarde, outras pessoas, cada uma com os seus dados.

## As duas maneiras

### A) Cloudflare Access (recomendada para começar)

O Cloudflare põe um ecrã de login à frente de tudo (interface e API). Tu defines **quem pode entrar** (a tua conta). A app só confirma que o pedido veio do Cloudflare e de quem esperamos.

Como funciona:
1. Tu abres o endereço. Se não tens sessão, o Cloudflare pede o login (código enviado por email, ou Google, ou GitHub, conforme escolheres).
2. Depois do login, cada pedido chega ao Worker com um cabeçalho assinado (`Cf-Access-Jwt-Assertion`) que diz o email.
3. O Worker valida a assinatura e o destino do cabeçalho e só então responde.

Vantagens:
- Não guardamos palavras-passe e não escrevemos ecrãs de login.
- Ninguém cria conta: só entra quem estiver na lista de emails permitidos.
- Verificação em dois passos e proteção contra tentativas vêm do Cloudflare.
- Para abrir a mais pessoas, acrescentas emails à lista.
- Gratuito até 50 pessoas (plano gratuito do Cloudflare Zero Trust).

Desvantagens e cuidados:
- Dependes do Cloudflare (já dependes, a app corre lá).
- A sessão expira (24 horas por defeito, configurável). Quando expira, os pedidos da app são redirecionados para o login. **A app tem de detetar isso** e pedir para entrar de novo, em vez de mostrar um ecrã preto.
- A cópia offline e o service worker da app guardam a interface. Depois de a sessão expirar, convém forçar um recarregamento para voltar ao login. Tem de ser testado.
- A conta Zero Trust pode pedir um cartão para o plano gratuito, sem cobrança (a confirmar no momento de criar).
- Os nomes exatos dos menus do Cloudflare mudam de vez em quando: segue os nomes no painel, não estes à letra.

### B) Login próprio na app

Contas, sessões e ecrã de entrada feitos por nós.

- Palavras-passe com hash são pesadas para o limite de CPU do plano gratuito do Worker (já tivemos este problema com o `scrypt`). Por isso seria com **chaves de acesso** (impressão digital ou Face ID) ou **entrada com Google**.
- Mais código, mais superfície de ataque (recuperar conta, sessões, tentativas, registo).
- Para «só uma conta minha» teríamos de desligar o registo à mão.
- Vantagem: independente do Cloudflare Access e útil se um dia abrires inscrições públicas.

### Comparação

| | A) Cloudflare Access | B) Login próprio |
|---|---|---|
| Trabalho de código | pouco | muito |
| Risco de segurança nosso | baixo | médio |
| Só uma conta | regra no painel | desligar registo |
| Vários utilizadores | acrescentar emails | já preparado |
| Independência do Cloudflare | não | sim |
| Palavras-passe guardadas | nenhuma | nenhuma (chaves) ou Google |

**Recomendação:** A agora. Se um dia fizer falta, B pode vir por cima sem deitar fora o trabalho de separar dados por utilizador.

## Plano em fases (caminho A)

### Fase 1: só tu entras (trabalho pequeno)

No Cloudflare (tu, no painel; eu digo-te o que escolher):
1. Criar a conta do Zero Trust (nome da equipa, por exemplo `private-finances`).
2. Ativar o Access para o endereço `workers.dev` do Worker (Workers & Pages › o Worker › Definições › Domínios e rotas). Isto cria a «aplicação» do Access.
3. Política: **permitir** apenas o teu email. Método de login: código por email (mais simples) e, se quiseres, Google.
4. Copiar dois dados: o **domínio da equipa** (`<equipa>.cloudflareaccess.com`) e a **AUD** da aplicação (um identificador).

No código (eu):
1. Duas variáveis do Worker (não são segredos): domínio da equipa e AUD, mais o email do dono permitido.
2. Validar o cabeçalho assinado em cada pedido à API: assinatura (chaves públicas do Cloudflare, guardadas em memória), destino (AUD), emissor, validade e email igual ao do dono. Sem isto válido, 401.
3. A app deixa de pedir o código quando o Access está ligado, e mostra o email com a sessão iniciada e «Terminar sessão» (que vai ao fim de sessão do Cloudflare).
4. Tratar a sessão expirada: se um pedido receber redirecionamento ou 401 de login, mostrar «A sessão terminou» e recarregar para voltar ao login.
5. A cópia diária para o R2 continua a funcionar (usa a senha interna, não passa pelo login).
6. Em local e nos testes (sem Cloudflare) continua a valer o código, até haver uma forma de teste própria (chaves de teste e um validador testado com assinaturas inventadas).

Testes:
- Unitários do validador: assinatura certa, errada, expirada, outro destino, outro email, cabeçalho em falta.
- E2E contra o Worker em local com o modo de teste.
- Manual em produção: entrar, sessão a expirar, telemóvel, cópia offline.

Reversão: o código de acesso fica como alternativa até confirmares que tudo funciona. Se algo correr mal, desligas o Access no painel e voltas ao código.

### Fase 2: separar os dados por utilizador (só quando houver mais pessoas)

- Hoje há um Durable Object `principal`. Passa a haver um por utilizador, escolhido pelo identificador estável da conta (não pelo email).
- Os dados atuais passam a ser do dono (migração, sem perder nada).
- Por utilizador: definições, cópias de segurança, limite de tentativas e a cópia para o R2 (uma pasta por pessoa).
- Entra um nível de «quem é este pedido» em todas as rotas. É a parte maior do trabalho e merece o seu próprio plano e testes.
- Acrescentar uma pessoa = acrescentar o email à política no Cloudflare.

### Fase 3 (opcional): login próprio

Só se quiseres sair do Cloudflare Access ou abrir inscrições. Chaves de acesso e/ou Google, com a Fase 2 já feita.

## O que ficou feito na Fase 1 (código)

- `server/cf-access.ts`: valida o token do Access (assinatura RS256 com as chaves públicas do Cloudflare, guardadas 1 hora em memória; emissor; destino (AUD); validade com 60 s de tolerância; email permitido). Se o Cloudflare não responde, recusa.
- A API só aceita pedidos com token válido (ou, enquanto `CF_ACCESS_REQUIRED` não estiver ligado, com o código de acesso se **não** vier token). Um token que não vale dá 401 e **não** cai para o código.
- `GET /api/auth/status` diz à interface se já entraste (`access.signedIn`, sem o email), se tens de entrar (`needLogin`) ou se a conta não tem permissão (`denied`).
- Interface: sem ecrã do código quando entraste pela conta; «A tua sessão terminou» quando expira (descobre-se por um pedido recusado ou ao voltar ao separador); «Terminar sessão» sai do Cloudflare.
- A cópia diária para o R2 não depende do login (senha interna do processo).
- Limitação desta fase: a **cópia offline** precisa de um código para a cifrar, por isso não está disponível com o login por conta (a app explica-o). Fica para uma fase seguinte.
- Testes: `tests/cf-access.test.ts` (tokens inventados, chaves geradas na hora) e `e2e/conta.spec.ts` (o que a interface mostra em cada estado). Não há teste automático contra o Cloudflare a sério: depois de ligar, confirma à mão (lista em CLOUDFLARE.md).

## O que preciso de ti para começar a Fase 1 (histórico)

1. Confirmares o caminho A.
2. Criares a conta do Zero Trust e a aplicação do Access (eu guio-te passo a passo), e enviares-me o domínio da equipa, a AUD e o email permitido. Não são segredos; nunca me envies chaves nem tokens.
3. Dizeres se queres só código por email ou também Google.

## Perguntas em aberto

- ~~A sessão deve durar 24 horas ou mais?~~ Decidido: 24 horas para já (é o valor por defeito do Access; muda-se na aplicação do Access).
- Manter o código de acesso como alternativa de emergência? Por defeito sim (`CF_ACCESS_REQUIRED` desligado). Quando confirmares que o login por conta funciona, liga `CF_ACCESS_REQUIRED=1` para o código deixar de entrar.

## Contas com email e palavra-passe (versão 1.39.0)

O Cloudflare Access não guarda palavras-passe nem as confere, por isso a conferência fica na app; o que fica no Cloudflare é a lista de contas (na base de dados do Worker), que é quem diz «esta conta tem acesso».

- **Palavras-passe:** só se guarda uma impressão digital (PBKDF2-SHA256 com 100 000 voltas e sal próprio; as voltas ficam dentro da impressão, para se poder subir). Mínimo 12 caracteres.
- **Sessões:** cookie `sm_session` (HttpOnly, SameSite=Strict, Secure), 24 horas. Na base de dados guarda-se só a impressão digital do cookie.
- **Ninguém cria conta de fora:** a conta do dono cria-se em Definições › Segurança › Conta de acesso, já dentro com o código. Depois de existir uma conta, o código de acesso **deixa de servir** e só a conta entra.
- **Não ficar sem acesso:** a conta só se deixa criar depois de definires o segredo `ACCOUNT_RESET_CODE` (16 ou mais caracteres) no Cloudflare. Com ele, o ecrã de entrada tem «Esqueci-me da palavra-passe» e repõe a conta do dono (fecha todas as sessões).
- **Tentativas:** o mesmo limite por IP e global do código, mais 8 falhas por email em 15 minutos. Um IP bloqueado leva 429 mesmo com a palavra-passe certa. A resposta de erro é igual exista ou não o email.
- **Mudar a palavra-passe:** Definições › Segurança, pede a atual e fecha as outras sessões.
- **Fica para depois:** verificação em dois passos; a cópia offline continua a precisar do código e não está disponível com contas. (Outras pessoas e dados separados: ver a secção seguinte.)
- **Plano gratuito do Cloudflare:** conferir uma palavra-passe custa uns 20 ms de CPU. A app corre dentro de um Durable Object (limite bem acima de 10 ms), mas confirma no primeiro login. Se der erro 1102 em Workers & Pages › Observability, diz-mo: há a variável `PASSWORD_ITERATIONS` (valor mais baixo) e repõe-se a palavra-passe com o código de emergência.


## Dados separados por pessoa (versão 1.40.0)

Cada conta tem a sua própria base de dados, em vez de uma coluna «dono» em cada tabela: assim não há consulta que se possa esquecer de filtrar, e uma pessoa não alcança a base de outra.

- **O dono** continua com a base de sempre (no Worker, o objeto `principal`). Não há migração. As contas e as sessões ficam sempre aí.
- **Cada outra pessoa** tem uma base só dela: no Worker, um Durable Object `u<id>` (o `<id>` é o identificador da conta, nunca o email); no servidor Node, o ficheiro `users/u<id>/data.db`. Começa vazia, sem os dados de exemplo.
- **Encaminhamento no Worker:** o Worker lê o cookie `sm_session`, pergunta ao objeto `principal` de quem é, e envia o pedido para o objeto dessa pessoa com o cabeçalho interno `x-sm-conta`. Esse cabeçalho é apagado em todos os pedidos que chegam de fora e só vale dentro do Worker (`SM_WORKER=1`); no servidor Node é ignorado. As rotas das contas (`/api/auth/*`, `/api/account*`, `/api/users*`) vão sempre ao principal.
- **Quem gere:** só o dono (papel `owner`). Cria a conta de uma pessoa com uma palavra-passe inicial; desativa/ativa (fecha as sessões, guarda os dados); define-lhe uma palavra-passe nova. A pessoa muda a sua em Conta de acesso.
- **Cópias de segurança:** o R2 guarda `backups/AAAA-MM-DD.json` (dono) e `backups/u<id>/AAAA-MM-DD.json` (cada pessoa), com as últimas 14 de cada.
- **Fica para depois:** apagar uma conta (e os dados dela), partilhar dados entre pessoas, verificação em dois passos, importar os dados do dono para uma pessoa.
