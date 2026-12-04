# Plano: abrir a app a mais pessoas (contas, recuperação por email, registo)

Estado: **plano, nada feito no código.** Escrito para decidir com calma e só avançar quando for preciso abrir a app a pessoas que não conheces bem.

## Onde estamos

- Contas com email e palavra-passe na própria app (`server/accounts.ts`, `server/account-routes.ts`). A palavra-passe guarda-se como impressão digital (PBKDF2-SHA256). As sessões duram 24 horas.
- Ninguém cria conta sozinho: o dono cria as outras. Cada pessoa tem os seus dados numa base separada (versão 1.40.0).
- Recuperar o acesso é com o **código de emergência** (`ACCOUNT_RESET_CODE`, segredo do Worker). Não há emails.
- Cloudflare Access existe como camada opcional (`server/cf-access.ts`).
- Plano **Cloudflare Free**, sem domínio próprio (endereço `…workers.dev`).

Para poucas pessoas conhecidas, isto chega. Este plano é para quando houver desconhecidos.

## O que queremos no fim

1. Registo livre (ou por convite), com confirmação do email.
2. Recuperar a palavra-passe por email, sem o código de emergência.
3. Opcional: entrar com Google (ou GitHub).
4. Cada pessoa continua só com os seus dados.
5. A pessoa pode apagar a conta e os dados (RGPD).

## Escolhas

| Tema | Escolha | Porquê |
|---|---|---|
| Autenticação | **Better Auth** (biblioteca na própria app) | Os dados das contas ficam contigo, sem fatura por utilizador. Traz registo, recuperação, sessões, 2FA e login social. |
| Envio de emails | **Resend**, plano gratuito | O Email Service do Cloudflare (beta) no plano Free só envia para endereços verificados por ti, o que não serve para desconhecidos. |
| Domínio | Comprar um no **Cloudflare Registrar** (cerca de 10 € por ano) | Sem domínio não se envia email com SPF e DKIM. O DNS fica na mesma conta. |
| Alternativa a evitar já | Clerk, Auth0 | Dados das contas fora de casa e custo por utilizador. |

**A confirmar antes de começar:** o plano gratuito do Resend (limites por dia e por mês) e se o Better Auth corre bem no Worker e no servidor Node de testes. Não foram verificados.

## Custos

- Domínio: cerca de 10 € por ano.
- Resend: 0 € no plano gratuito (confirmar limites).
- Cloudflare: continua o plano Free. Se o tráfego crescer muito, rever.

## Fases

### Fase 0: preparar (sem código)
- [ ] Comprar o domínio no Cloudflare Registrar.
- [ ] Ligar o backup para o R2 (`docs/BACKUP-E-RESTAURO.md`): as contas estão todas na base do dono.
- [ ] Criar a conta no Resend e adicionar o domínio; o Cloudflare cria o SPF e o DKIM.
- [ ] Guardar a chave do Resend como segredo do Worker (`wrangler secret put RESEND_API_KEY`). Nunca no código.
- [ ] Dar à app o endereço novo (rota ou domínio personalizado no Worker).

### Fase 1: teste pequeno (um PR só para isto, sem mexer nas contas)
- [ ] Correr o Better Auth no Worker e no servidor Node, com a base SQLite do dono (Drizzle).
- [ ] Confirmar: registo, login, sessão por cookie, recuperação por email (com o Resend) e apagar conta.
- [ ] Confirmar que o Worker aguenta o hash de palavras-passe (o Worker limita o PBKDF2 a 100 000 voltas; ver `ITERATIONS` em `server/accounts.ts`).
- Critério para continuar: tudo funciona nos dois ambientes. Se não, parar e rever a escolha.

### Fase 2: migrar as contas (um PR só para isto)
- Tabelas do Better Auth (utilizador, conta, sessão, verificação) na base principal, ao lado de `accounts` e `account_sessions`.
- Ligar cada conta atual a uma nova, mantendo o identificador usado para escolher a base de cada pessoa (a separação de dados da 1.40.0 não muda).
- **Palavras-passe:** o formato é diferente, por isso cada pessoa define uma nova através de um email de recuperação. Em alternativa, manter por algum tempo a verificação antiga só para a primeira entrada, e gravar logo no formato novo.
- Servidor: `server/middleware.ts` passa a ler a sessão do Better Auth; as rotas de `server/account-routes.ts` ficam para o que não é coberto (reposição do dono, gestão de pessoas).
- Interface: só o ecrã de entrada (`login-shell.tsx`) e Definições › Segurança. O resto não muda.
- O código de emergência fica como último recurso do dono.

### Fase 3: abrir
- [ ] Registo com confirmação do email, e limite de tentativas por IP (já existe um limitador; manter).
- [ ] Decidir: registo livre ou por convite. Recomendo **por convite** no início.
- [ ] Login com Google (opcional): criar as credenciais no Google Cloud e guardar o segredo no Worker.
- [ ] Texto de privacidade e termos, no ecrã de registo.

## Privacidade (RGPD)

Vais guardar dados financeiros de outras pessoas. Antes de abrir:

- [ ] Política de privacidade simples: que dados, para quê, onde ficam (Cloudflare), quanto tempo.
- [ ] Apagar conta: remove a conta, a sessão e a base de dados dessa pessoa.
- [ ] Exportar os dados da pessoa a pedido (já existe exportar JSON).
- [ ] Cópias de segurança: dizer que existem e quanto tempo ficam.
- [ ] Quem trata os dados e como contactar (um email de contacto).
- [ ] Sem chaves, palavras-passe ou dados pessoais em registos (logs).

## Testes a escrever

- Unitários: registo, palavra-passe fraca, email repetido, recuperação com código a expirar, limite de tentativas.
- Interface: registo, confirmar o email (com o envio simulado), entrar, recuperar a palavra-passe, apagar a conta, e uma pessoa nunca ver dados de outra.
- Os dois ambientes: servidor Node e Worker (`E2E_TARGET=worker`).

## Riscos e como voltar atrás

- **Perder o acesso à conta do dono:** manter o `ACCOUNT_RESET_CODE` e testar a reposição antes de migrar.
- **Emails no spam:** SPF, DKIM e DMARC bem feitos; enviar sempre de um endereço do domínio; texto simples e curto.
- **Abuso do registo:** convite no início, limitador por IP, confirmação do email.
- **Voltar atrás:** a migração é um PR só. Antes de a ligar, fazer cópia de segurança. Manter as tabelas antigas até se confirmar que está tudo bem.

## Decisões em aberto

1. Registo livre ou por convite?
2. Entrar com Google: sim ou não?
3. Nome do domínio.
4. Limites do plano gratuito do Resend aceitáveis? (confirmar)
