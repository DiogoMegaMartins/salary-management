# Auditoria — cliente (client/src)

2026-12-11 · âmbito: `client/src` (133 ficheiros de código; servidor e Worker já auditados em `audit-servidor-worker`) · lentes: correção, segurança, manutenção

## Resumo

O cliente não tem falhas de segurança graves: não há XSS, o código de acesso não vai no URL e o service worker nunca guarda respostas da API. O maior risco está no modo offline e nos campos de valores. A fila offline pode ficar presa sem saída (F1, F2, F3, F4) e três campos leem «1.450» de forma diferente (F10), o que grava valores mil vezes abaixo. Comece por F3 e F7, que são correções pequenas, e passe a F1, que desbloqueia a fila.

| Gravidade | Confirmados | Plausíveis |
|---|---|---|
| Crítica | 0 | 0 |
| Alta | 3 | 0 |
| Média | 8 | 0 |
| Baixa | 4 | 0 |

Refutados na verificação: 0 de 23. Dos 23 achados únicos, 15 entram no backlog e 8 ficam em «Também observado».

Notas de calibração: F3 subiu para alta pela cadeia com F1 e F2 (fila presa, sem saída). F1 passou para 3.º lugar apesar do esforço M, porque é a causa de a fila ficar presa e um só arranjo resolve a família. F13 desceu para baixa (só no modo só com código, exige acesso físico). Os testes e o build não correm neste ambiente (`node_modules` partido), por isso as verificações são reproduções de funções puras e rasto de código.

## Backlog

| # | Id | Gravidade | Título | Local | Esforço | Modo | Estado |
|---|---|---|---|---|---|---|---|
| 1 | F3 | high | Em inglês, o conflito de sincronização nunca é reconhecido e a fila offline fica presa | `client/src/lib/offline.ts:123` | S | full | por fazer |
| 2 | F7 | high | Editar uma saída no Histórico da parcela troca-a por uma entrada | `client/src/components/parcels/parcel-detail.tsx:509` | S | full | por fazer |
| 3 | F1 | high | A fila offline aceita alterações que o servidor recusa e fica bloqueada para sempre | `shared/offline.ts:30` | M | full | por fazer |
| 4 | F5 | medium | Offline, tirar uma parcela do mês não tem efeito no ecrã | `shared/offline.ts:36` | S | full | por fazer |
| 5 | F10 | medium | Dois leitores de valores: «1.450» vale 1450 numa despesa e 1,45 nos movimentos | `client/src/components/months/number-field.tsx:12` | S | full | por fazer |
| 6 | F12 | medium | A sugestão de distribuir o excedente ignora saldo inicial, ajustes e movimentos | `client/src/components/months/reconciliation-panel.tsx:47` | S | full | por fazer |
| 7 | F18 | medium | A definição «Janela do runway por omissão» grava-se mas nada a lê | `client/src/pages/budget.tsx:53` | S | fast | por fazer |
| 8 | F2 | medium | Se a resposta da sincronização se perde, o lote seguinte é recusado para sempre | `client/src/lib/offline.ts:150` | M | full | por fazer |
| 9 | F4 | medium | Se o código de acesso muda noutro aparelho, a cópia offline com pendentes fica abandonada sem aviso | `client/src/components/lock-screen.tsx:144` | M | full | por fazer |
| 10 | F9 | medium | «Desfazer» de despesas ignora a recorrência: duplica ao confirmar e deixa recorrências ativas | `client/src/components/expense-dialog.tsx:137` | M | full | por fazer |
| 11 | F17 | medium | O «total alocado» do mês tem várias cópias com regras diferentes (parcelas arquivadas) | `client/src/components/months/division-panel.tsx:29` | M | full | por fazer |
| 12 | F13 | low | A sessão por código nunca expira com o separador aberto | `client/src/lib/queryClient.ts:29` | S | full | por fazer |
| 13 | F11 | low | Trocar € por % e sair de campos de percentagem muda os valores em cêntimos | `client/src/components/months/division-panel.tsx:51` | S | full | por fazer |
| 14 | F15 | low | «Terminar sessão» com conta recarrega mesmo quando o pedido falha | `client/src/components/logout.tsx:34` | S | full | por fazer |
| 15 | F6 | low | Alertas do Painel e do relatório só aparecem acima de 0,50 €; a Divisão marca a partir de 0,005 € | `client/src/lib/dashboard-model.ts:83` | S | fast | por fazer |

### F3 — Em inglês, o conflito de sincronização nunca é reconhecido e a fila offline fica presa

- **Onde:** `client/src/lib/offline.ts:123–123` (também `server/offline.ts:33`, `shared/i18n/en.ts:1870`, `client/src/components/offline-status.tsx:25`)
- **Cenário:** Idioma EN, despesas em fila, outro aparelho altera os dados. O servidor responde 409 «Conflict: …», o cliente compara com «Conflito:», o botão de rever conflito não aparece, as escritas online são recusadas e «Remover cópia» fica desativado.
- **Impacto:** Quem usa a app em inglês fica com alterações presas no aparelho e sem forma de as libertar na interface. Liga-se a F1 e F2, que também prendem a fila.
- **Evidência:**
  ```
  conflict = e.status === 409 && e.message.startsWith("Conflito:");
  ```
- **Verificação:** confirmado. Reproduzido com o código real do cliente e réplica do servidor: em pt conflict=true, em en conflict=false e reviewConflict falha.
- **Correção:** O servidor devolve um código estável no corpo do 409 (por exemplo offline_conflict); o cliente testa o código e não o texto. Teste com a mensagem em pt e em en.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F3] Corrigir: Em inglês, o conflito de sincronização nunca é reconhecido e a fila offline fica presa (client/src/lib/offline.ts:123). Primeiro um teste que reproduz o problema e falha."`

### F7 — Editar uma saída no Histórico da parcela troca-a por uma entrada

- **Onde:** `client/src/components/parcels/parcel-detail.tsx:509–537` (também `client/src/components/months/number-field.tsx:6`)
- **Cenário:** Saída de -50 €. A pessoa abre o lápis: o campo mostra «-50», mas não se escreve o sinal e guardar dá «Valor inválido». Ao apagar e escrever «60», o servidor grava +60.
- **Impacto:** O acumulado da meta fica errado em duas vezes o valor; as saídas não se podem corrigir sem as apagar.
- **Evidência:**
  ```
  setEe({ amount: String(e.amount).replace(".", ",") ... })  // "-50"
  const n = parseDecimalDraft(ee.amount);  // "-50" -> null
  ```
- **Verificação:** confirmado. Reproduzido: isValidDecimalDraft('-50')=false, parseDecimalDraft('-50')=null, '60' dá 60 e o servidor aceita.
- **Correção:** Mostrar o valor absoluto com um seletor Entrada/Saída (como no MovementDialog) e gravar o sinal. Teste que reproduz primeiro.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F7] Corrigir: Editar uma saída no Histórico da parcela troca-a por uma entrada (client/src/components/parcels/parcel-detail.tsx:509). Primeiro um teste que reproduz o problema e falha."`

### F1 — A fila offline aceita alterações que o servidor recusa e fica bloqueada para sempre

- **Onde:** `shared/offline.ts:30–36` (também `server/storage.ts:416`, `server/offline.ts:39`, `client/src/lib/offline.ts:161`)
- **Cenário:** Com a cópia offline ativa (todas as escritas suportadas passam pela fila, mesmo com internet), a pessoa escreve 150 % numa parcela ou 220 dias no mês. O servidor recusa o lote com 400 em todas as sincronizações. A mensagem não é «Conflito:», as escritas online ficam recusadas e «Remover cópia» desativado.
- **Impacto:** Um valor mal escrito impede todas as alterações seguintes de chegarem ao servidor. A única saída é exportar o JSON.
- **Evidência:**
  ```
  if (op.method === "PATCH") {... Object.assign(month, d); return month; }
  if ((d.mode !== "fixo" && d.mode !== "percentagem") || !num(d.value) || d.value < 0) throw ...
  // servidor: percentagem > 100 -> 400
  ```
- **Verificação:** confirmado. Reproduzido: PUT percentagem 150 entra na fila, a sincronização dá 400 duas vezes, POST /api/parcels e forgetOffline são recusados.
- **Correção:** Pôr na projeção as mesmas regras do servidor (partilhar monthFields e o limite de 100 % em shared/) e dar saída a um lote recusado com 4xx (exportar e descartar).
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F1] Corrigir: A fila offline aceita alterações que o servidor recusa e fica bloqueada para sempre (shared/offline.ts:30). Primeiro um teste que reproduz o problema e falha."`

### F5 — Offline, tirar uma parcela do mês não tem efeito no ecrã

- **Onde:** `shared/offline.ts:36–38` (também `client/src/components/months/division-panel.tsx:39`, `shared/calc/month.ts:90`, `server/offline.ts:47`)
- **Cenário:** Cópia offline ativa, parcela de 200 €. Desligar «entra neste mês» grava included=false. O painel volta a mostrar ligado e o cálculo conta os 200 €. «Distribuir o que sobra» usa um valor errado e grava alocações erradas.
- **Impacto:** Enquanto há pendentes, os valores da Divisão estão errados e a pessoa pode decidir com base neles.
- **Evidência:**
  ```
  else Object.assign(a, d);  // included: false
  // painel: (a?.included ?? 1) !== 0   // false !== 0 -> true
  // calc:  if (a.included === 0) return 0;
  ```
- **Verificação:** confirmado. Reproduzido: a alocação projetada fica com included:false e a expressão do painel dá true; o servidor guarda 0.
- **Correção:** Na projeção, guardar included como 1 ou 0, como faz o servidor.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F5] Corrigir: Offline, tirar uma parcela do mês não tem efeito no ecrã (shared/offline.ts:36). Primeiro um teste que reproduz o problema e falha."`

### F10 — Dois leitores de valores: «1.450» vale 1450 numa despesa e 1,45 nos movimentos

- **Onde:** `client/src/components/months/number-field.tsx:12–20` (também `shared/assistant.ts:4`, `client/src/components/parcels/movement-dialog.tsx:62`, `client/src/components/parcels/parcel-detail.tsx:427`)
- **Cenário:** Saldo inicial «12.500» numa parcela grava 12,50 €. A mesma escrita numa despesa grava 12 500 €. «1.450,50» é recusado na escrita dos movimentos mas aceite na despesa.
- **Impacto:** Valores gravados mil vezes abaixo, sem aviso, em metas, saldos iniciais, movimentos e valores de mercado.
- **Evidência:**
  ```
  parseDecimalDraft: Number(trimmed.replace(",", "."))  // "1.450" -> 1.45
  parseAmount: /^\d{1,3}(\.\d{3})+$/ -> milhares  // "1.450" -> 1450
  ```
- **Verificação:** confirmado. Reproduzido com dados falsos: '1.450' -> 1450 e 1.45; '1.450,50' -> 1450.5 e null.
- **Correção:** Uma só regra de leitura (parseDecimalDraft a usar parseAmount) com teste de «1.450», «1.450,5», «40.5», «0».
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F10] Corrigir: Dois leitores de valores: «1.450» vale 1450 numa despesa e 1,45 nos movimentos (client/src/components/months/number-field.tsx:12). Primeiro um teste que reproduz o problema e falha."`

### F12 — A sugestão de distribuir o excedente ignora saldo inicial, ajustes e movimentos

- **Onde:** `client/src/components/months/reconciliation-panel.tsx:47–70` (também `client/src/components/parcels/parcel-detail.tsx:30`, `shared/calc/budget.ts:221`, `shared/calc/goals.ts:70`)
- **Cenário:** Reserva com meta de 3000 € e ajuste de +3000 €, sem alocações. A página da parcela mostra meta cumprida; a sugestão propõe 800 € para ela e «Aplicar» cria o aporte.
- **Impacto:** Dinheiro sugerido para a parcela errada, em contradição com o progresso que a app mostra.
- **Evidência:**
  ```
  balanceByParcel[p.id] = data.allocations.filter((a) => a.parcelId === p.id).reduce((acc, a) => ... allocationAmount(a, avail), 0);
  ```
- **Verificação:** confirmado. Reproduzido com dados falsos: sugere 800 € para a reserva cheia; com o saldo real sugere o saldo livre.
- **Correção:** Calcular o saldo com goalBreakdown (a fonte da página da parcela), numa função pura em shared/ com teste.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F12] Corrigir: A sugestão de distribuir o excedente ignora saldo inicial, ajustes e movimentos (client/src/components/months/reconciliation-panel.tsx:47). Primeiro um teste que reproduz o problema e falha."`

### F18 — A definição «Janela do runway por omissão» grava-se mas nada a lê

- **Onde:** `client/src/pages/budget.tsx:53–53` (também `client/src/pages/data.tsx:221`, `server/validation.ts:42`)
- **Cenário:** A pessoa escolhe «Média 12 meses» nas Definições. O valor grava-se, mas o Orçamento arranca sempre em 3 meses.
- **Impacto:** Uma definição visível, descrita na Ajuda, não faz nada.
- **Evidência:**
  ```
  const [runwayWindow, setRunwayWindow] = useState<3 | 6 | 12>(3);
  ```
- **Verificação:** confirmado. grep: 4 ocorrências no repositório, nenhuma consome o valor.
- **Correção:** Inicializar o estado com settings.runwayMonthsWindow (restringido a 3, 6 ou 12).
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-cliente F18] Corrigir: A definição «Janela do runway por omissão» grava-se mas nada a lê (client/src/pages/budget.tsx:53). Primeiro um teste que reproduz o problema e falha."`

### F2 — Se a resposta da sincronização se perde, o lote seguinte é recusado para sempre

- **Onde:** `client/src/lib/offline.ts:150–157` (também `client/src/lib/offline.ts:117`, `server/offline.ts:27`)
- **Cenário:** 2 despesas em fila; o servidor grava-as mas a resposta perde-se. Uma 3.ª despesa é acrescentada ao mesmo batchId e o hash muda: 409 em todas as tentativas, sem «Conflito:».
- **Impacto:** Com rede instável o aparelho deixa de sincronizar e de escrever; a 3.ª despesa só existe na cópia local.
- **Evidência:**
  ```
  local.operations.push(op);
  await write(local); // batchId fica igual
  // servidor: payload_hash diferente -> 409 "Identificador de sincronização reutilizado"
  ```
- **Verificação:** confirmado. Reproduzido: count 3, 409 'reutilizado com conteúdo diferente' e conflict=false, repetido em cada tentativa.
- **Correção:** Guardar o lote enviado antes do POST e reenviá-lo tal como foi; as operações novas vão para um lote seguinte.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F2] Corrigir: Se a resposta da sincronização se perde, o lote seguinte é recusado para sempre (client/src/lib/offline.ts:150). Primeiro um teste que reproduz o problema e falha."`

### F4 — Se o código de acesso muda noutro aparelho, a cópia offline com pendentes fica abandonada sem aviso

- **Onde:** `client/src/components/lock-screen.tsx:144–144` (também `client/src/lib/offline.ts:52`, `client/src/components/lock-screen.tsx:51`, `client/src/components/lock-screen.tsx:40`)
- **Cenário:** O telemóvel tem 3 despesas em fila. Noutro aparelho muda-se o código. Ao entrar com o código novo a cópia não abre, o estado offline desaparece e as despesas nunca são enviadas.
- **Impacto:** Despesas registadas offline perdem-se sem aviso; a pessoa julga que foram sincronizadas.
- **Evidência:**
  ```
  setAccessCode(code.trim());
  if (await hasOffline()) await unlockOffline(code.trim()); // resultado ignorado
  ```
- **Verificação:** confirmado. Reproduzido: unlockOffline('codigo-novo') dá false e count 0; com o código antigo dá true e count 1.
- **Correção:** Avisar que a cópia pede o código antigo e deixar exportá-la; guardar a chave da cópia à parte do código de autenticação.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F4] Corrigir: Se o código de acesso muda noutro aparelho, a cópia offline com pendentes fica abandonada sem aviso (client/src/components/lock-screen.tsx:144). Primeiro um teste que reproduz o problema e falha."`

### F9 — «Desfazer» de despesas ignora a recorrência: duplica ao confirmar e deixa recorrências ativas

- **Onde:** `client/src/components/expense-dialog.tsx:137–164` (também `client/src/pages/expenses.tsx:233`, `server/evo08.ts:205`, `server/evo08.ts:217`)
- **Cenário:** Renda de 700 € confirmada a partir de uma recorrência é apagada e reposta com «Desfazer»: perde a chave e o Fecho volta a mostrá-la por confirmar; ao confirmar, a renda fica a 1400 €. Desfazer «Guardar e repetir» apaga só a despesa e deixa a recorrência ativa.
- **Impacto:** Despesas em duplicado ou recorrências que a pessoa julgava anuladas, com efeito no fecho e no orçamento.
- **Evidência:**
  ```
  onClick={() => save.createTransaction.mutate({ monthId, date, type, value, parcelId, targetParcelId, category, note })} // sem recurrenceId/occurrenceKey
  ```
- **Verificação:** confirmado. Rasto de código completo (pendingOccurrences e confirmOccurrence); não executado.
- **Correção:** Repor com recurrenceId, occurrenceKey e typeId; no desfazer de «Guardar e repetir» apagar também a recorrência criada.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F9] Corrigir: «Desfazer» de despesas ignora a recorrência: duplica ao confirmar e deixa recorrências ativas (client/src/components/expense-dialog.tsx:137). Primeiro um teste que reproduz o problema e falha."`

### F17 — O «total alocado» do mês tem várias cópias com regras diferentes (parcelas arquivadas)

- **Onde:** `client/src/components/months/division-panel.tsx:29–46` (também `client/src/components/assistant/flows.ts:313`, `shared/calc/month.ts:99`, `client/src/pages/closing.tsx:87`)
- **Cenário:** Uma parcela arquivada mantém a alocação de 300 €. A Divisão não a conta e mostra «por distribuir 300 €»; o servidor e o assistente contam-na e o restante do fecho fica 300 € menor.
- **Impacto:** «Por distribuir» e «Restante» diferem entre Divisão, assistente, Fecho e servidor, e isso decide o que passa para o mês seguinte.
- **Evidência:**
  ```
  parcels = data.parcels.filter((p) => !p.archived)  // Divisão e Fecho
  allocatedTotal(...)  // servidor e assistente: todas as alocações
  ```
- **Verificação:** confirmado. Rasto de código sem lacunas (não executado: runtime partido).
- **Correção:** Uma função única em shared/ com a regra das arquivadas escrita e testada.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F17] Corrigir: O «total alocado» do mês tem várias cópias com regras diferentes (parcelas arquivadas) (client/src/components/months/division-panel.tsx:29). Primeiro um teste que reproduz o problema e falha."`

### F13 — A sessão por código nunca expira com o separador aberto

- **Onde:** `client/src/lib/queryClient.ts:29–68` (também `client/src/components/lock-screen.tsx:42`, `docs/SEGURANCA.md:42`)
- **Cenário:** No modo só com código, o dono deixa o separador aberto num computador partilhado. Horas depois, voltar ao separador renova o prazo em vez de bloquear; só um recarregamento verifica os 30 minutos.
- **Impacto:** A promessa de docs/SEGURANCA.md de expirar após 30 minutos sem atividade só vale ao recarregar. Exige acesso físico e o modo só com código (com contas o código não serve).
- **Evidência:**
  ```
  const touch = () => { ... persist(accessCode); };
  ["pointerdown","keydown","touchstart","scroll","hashchange","visibilitychange"].forEach(...)
  function authHeaders() { if (accessCode) persist(accessCode); ...
  ```
- **Verificação:** confirmado. Reproduzido com relógio falso: 5 h parado e authHeaders() ainda envia o código; restoreAccessCode aceita.
- **Correção:** Verificar o tempo parado em touch e authHeaders, bloquear com sm:locked, juntar um temporizador e tirar visibilitychange das atividades.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F13] Corrigir: A sessão por código nunca expira com o separador aberto (client/src/lib/queryClient.ts:29). Primeiro um teste que reproduz o problema e falha."`

### F11 — Trocar € por % e sair de campos de percentagem muda os valores em cêntimos

- **Onde:** `client/src/components/months/division-panel.tsx:51–56` (também `client/src/components/months/number-field.tsx:22`, `client/src/components/number-input.tsx:13`, `client/src/components/months/month-editor.tsx:250`)
- **Cenário:** Disponível 1850 €, parcela de 500 €: em % fica 27,03 % = 500,055 €. Taxa de IRS 12,345 % mostra 12,35 e ao sair do campo grava 0,1235.
- **Impacto:** Restos de alguns cêntimos «por distribuir» e descontos ligeiramente alterados, contra o que a interface promete.
- **Evidência:**
  ```
  const value = ... round2((r.amount / available) * 100) ...  // comentário: «para a parcela não mudar»
  formatNumberForInput: String(Math.round(value * 100) / 100)
  ```
- **Verificação:** confirmado. Reproduzido: 1850 -> 500,055; 2350 -> 500,08; formatNumberForInput(12.345)='12.35'.
- **Correção:** Formatar percentagens e taxas com 4 casas e só gravar quando o texto mudou.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F11] Corrigir: Trocar € por % e sair de campos de percentagem muda os valores em cêntimos (client/src/components/months/division-panel.tsx:51). Primeiro um teste que reproduz o problema e falha."`

### F15 — «Terminar sessão» com conta recarrega mesmo quando o pedido falha

- **Onde:** `client/src/components/logout.tsx:34–40` (também `server/account-routes.ts:67`, `server/accounts.ts:35`)
- **Cenário:** Em computador partilhado, sem rede ou com erro 5xx, a pessoa sai mas o cookie HttpOnly de 24 h continua válido; com a rede de volta, quem abrir a app entra na conta.
- **Impacto:** A pessoa julga que saiu e a conta fica aberta até 24 horas.
- **Evidência:**
  ```
  try { await fetch("/api/auth/logout", ...) } catch { /* sem rede: o cookie expira sozinho */ }
  window.location.reload();
  ```
- **Verificação:** confirmado. Rasto de código completo; não executado no browser.
- **Correção:** Recarregar só se a resposta for ok; senão avisar «não foi possível terminar a sessão».
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-cliente F15] Corrigir: «Terminar sessão» com conta recarrega mesmo quando o pedido falha (client/src/components/logout.tsx:34). Primeiro um teste que reproduz o problema e falha."`

### F6 — Alertas do Painel e do relatório só aparecem acima de 0,50 €; a Divisão marca a partir de 0,005 €

- **Onde:** `client/src/lib/dashboard-model.ts:83–84` (também `client/src/lib/monthly-report.ts:57`, `client/src/components/months/division-glance.tsx:21`, `client/src/pages/months.tsx:267`)
- **Cenário:** 1500,00 € disponíveis e 1500,30 € alocados: a Divisão diz «excede em 0,30 €», o Painel e o PDF dizem «sem alertas». O comentário diz 1 cêntimo e o código 50.
- **Impacto:** O mesmo mês parece «ok» ou «com problema» consoante o ecrã.
- **Evidência:**
  ```
  // tolerância de arredondamento: só alerta acima de 1 cêntimo por parcela
  const alerts = c.filter((x) => x.remaining < -0.5);
  ```
- **Verificação:** confirmado. Rasto de código: grep às tolerâncias 0.005, 0.01 e -0.5 nos ficheiros citados.
- **Correção:** Uma constante partilhada para a tolerância (ou divisionStatus) nos sítios; teste de buildDashboardModel com -0,3 e -0,6.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-cliente F6] Corrigir: Alertas do Painel e do relatório só aparecem acima de 0,50 €; a Divisão marca a partir de 0,005 € (client/src/lib/dashboard-model.ts:83). Primeiro um teste que reproduz o problema e falha."`

## Também observado

- G8 · baixa · Transferir entre metas são dois POST seguidos; se o 2.º falha o dinheiro sai da origem e repetir debita duas vezes (`client/src/components/parcels/movement-dialog.tsx:72`). Rebaixado a baixa: o erro é visível no Histórico.
- G14 · baixa, plausível · O cofre offline usa o próprio código de acesso (mínimo 8 caracteres) como chave; pode ser atacado fora de linha (`client/src/lib/offline.ts:24`). Risco já descrito em `docs/SEGURANCA.md:37`.
- G16 · baixa · Favoritas e pesquisa de despesas ficam no `localStorage` e aparecem à conta seguinte no mesmo navegador (`client/src/components/expense-dialog.tsx:61`, chaves `sm.exp.*`).
- G19 · baixa · O Painel e o Orçamento calculam «meses de reserva» de formas diferentes (`client/src/lib/dashboard-model.ts:135`).
- G20 · baixa · Exportação e pré-visualização de backup fazem `fetch` à mão e mostram só «401» (`client/src/pages/data.tsx:82`).
- G21 · baixa · Pelo menos 16 textos em português fora de `tr()` (`data.tsx:362,414`, `monthly-report.ts:105`, `parcel-detail.tsx:125-248`, `movement-dialog.tsx:70-145`); `closing.tsx:258-321` está limpo. O teste de idiomas só compara chaves.
- G22 · baixa · A cópia offline (`client/src/lib/offline.ts`) não tem testes no cliente; explica por que F1 a F5 passaram sem ser vistos. Um teste de caracterização ajudaria a corrigir F1 a F4.
- G23 · baixa · Componentes definidos dentro de outros em `client/src/pages/months.tsx:70` e `months-filters.tsx:42`, que remontam a cada render e perdem o foco.

## Baseline

Testes, tipos e build não correram (saída 216): `node_modules` é um link simbólico quebrado e o Node é o 22 (o projeto pede 24). `npm audit`: 0 vulnerabilidades. Hotspots: `help-content.tsx` (45 alterações), `help-content-en.tsx` (37), `pages/data.tsx`, `pages/dashboard.tsx`. Detalhe em `baseline.md`.

## Recomendações fora do backlog

- Repor o ambiente (`npm ci` com Node 24) antes de corrigir, para que cada correção comece por um teste que falha.
- Para F13, F14 e F15, uma auditoria de segurança profunda com `/claude-security`.
- Escrever testes de caracterização para `client/src/lib/offline.ts` antes de F1 a F4.
