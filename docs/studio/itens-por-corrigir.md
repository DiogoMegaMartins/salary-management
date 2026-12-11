# Itens por corrigir (auditorias de 2026-12-11)

Ids e pedidos para o build estão em `docs/studio/<auditoria>/findings.json`. «Id» refere-se à auditoria da secção.


## Cliente (`audit-cliente`)

| # | Id | Gravidade | Esforço | Título | Local |
|---|---|---|---|---|---|
| 1 | F3 | high | S | Em inglês, o conflito de sincronização nunca é reconhecido e a fila offline fica presa | `client/src/lib/offline.ts:123` |
| 2 | F7 | high | S | Editar uma saída no Histórico da parcela troca-a por uma entrada | `client/src/components/parcels/parcel-detail.tsx:509` |
| 3 | F1 | high | M | A fila offline aceita alterações que o servidor recusa e fica bloqueada para sempre | `shared/offline.ts:30` |
| 4 | F5 | medium | S | Offline, tirar uma parcela do mês não tem efeito no ecrã | `shared/offline.ts:36` |
| 5 | F10 | medium | S | Dois leitores de valores: «1.450» vale 1450 numa despesa e 1,45 nos movimentos | `client/src/components/months/number-field.tsx:12` |
| 6 | F12 | medium | S | A sugestão de distribuir o excedente ignora saldo inicial, ajustes e movimentos | `client/src/components/months/reconciliation-panel.tsx:47` |
| 7 | F18 | medium | S | A definição «Janela do runway por omissão» grava-se mas nada a lê | `client/src/pages/budget.tsx:53` |
| 8 | F2 | medium | M | Se a resposta da sincronização se perde, o lote seguinte é recusado para sempre | `client/src/lib/offline.ts:150` |
| 9 | F4 | medium | M | Se o código de acesso muda noutro aparelho, a cópia offline com pendentes fica abandonada sem aviso | `client/src/components/lock-screen.tsx:144` |
| 10 | F9 | medium | M | «Desfazer» de despesas ignora a recorrência: duplica ao confirmar e deixa recorrências ativas | `client/src/components/expense-dialog.tsx:137` |
| 11 | F17 | medium | M | O «total alocado» do mês tem várias cópias com regras diferentes (parcelas arquivadas) | `client/src/components/months/division-panel.tsx:29` |
| 12 | F13 | low | S | A sessão por código nunca expira com o separador aberto | `client/src/lib/queryClient.ts:29` |
| 13 | F11 | low | S | Trocar € por % e sair de campos de percentagem muda os valores em cêntimos | `client/src/components/months/division-panel.tsx:51` |
| 14 | F15 | low | S | «Terminar sessão» com conta recarrega mesmo quando o pedido falha | `client/src/components/logout.tsx:34` |
| 15 | F6 | low | S | Alertas do Painel e do relatório só aparecem acima de 0,50 €; a Divisão marca a partir de 0,005 € | `client/src/lib/dashboard-model.ts:83` |

## Cálculos e i18n (`audit-calculos`)

| # | Id | Gravidade | Esforço | Título | Local |
|---|---|---|---|---|---|
| 1 | F1 | medium | S | A projeção de fim de ano deixa de contar o mês corrente | `shared/calc/budget.ts:123` |
| 2 | F3 | medium | S | A importação CSV marca como duplicadas despesas diferentes com a mesma data e valor | `shared/evo08.ts:391` |
| 3 | F4 | medium | S | O runway da reserva usa o mês em curso e meses futuros na média das despesas | `shared/calc/budget.ts:195` |
| 4 | F13 | medium | S | A fórmula do vencimento líquido está duplicada e nenhum teste usa taxas diferentes de zero | `shared/calc/month.ts:54` |
| 5 | F2 | medium | M | O ganho ou perda das parcelas muda quando há aportes ou retiradas depois da avaliação | `shared/calc/portfolio.ts:12` |
| 6 | F9 | medium | M | «Mesma categoria» tem definições diferentes: a despesa soma num ecrã e divide-se noutro | `shared/calc/expenses.ts:56` |
| 7 | F11 | low | S | Uma nota ou categoria «__proto__» deixa a app em branco ao listar esse movimento | `shared/i18n/stored.ts:17` |
| 8 | F5 | low | S | A verificação de dados conta parcelas «fora deste mês» na soma das percentagens | `shared/evo08.ts:86` |
| 9 | F6 | low | S | Trocar a distribuição por plataformas de € para % pode dar percentagens a somar 100,0001 | `shared/calc/distribution.ts:65` |
| 10 | F7 | low | S | «Podes gastar por dia» não conta o dia de hoje | `shared/inicio.ts:38` |
| 11 | F8 | low | S | «Quanto por mês até ao prazo» dá resultados diferentes para metas e para submetas e reservas | `shared/calc/insights.ts:79` |
| 12 | F15 | low | S | O que conta como «despesa» muda de função para função: retiradas entram no relatório anual e não nos Indicadores | `shared/annual-report.ts:92` |
| 13 | F17 | low | S | shared/home.ts é uma cópia antiga de inicio.ts que só os testes usam | `shared/home.ts:21` |
| 14 | F12 | low | S | Uma categoria com «|» ou mudança de linha desfaz as tabelas do relatório PDF | `shared/annual-report.ts:103` |
| 15 | F14 | low | M | A «Composição do acumulado» lista origens que não somam a linha que as introduz | `shared/evo08.ts:445` |

## CI, testes e docs (`audit-resto`)

| # | Id | Gravidade | Esforço | Título | Local |
|---|---|---|---|---|---|
| 1 | F4 | medium | S | Um push só com documentação marca o CI todo como verde, mesmo que o commit anterior tenha falhado | `.github/workflows/ci.yml:23` |
| 2 | F1 | low | S | No Worker, todos os visitantes partilham um contador de tentativas: 5 falhas em 15 minutos trancam o dono | `server/middleware.ts:54` |
| 3 | F5 | low | S | `.dev.vars` (segredos locais do wrangler) não está no .gitignore | `.gitignore:17` |
| 4 | F6 | low | S | API.md, MODELO-DE-DADOS.md e ARQUITETURA.md deixaram de descrever contas, utilizadores, assistente e divisão de despesas | `docs/API.md:6` |
| 5 | F3 | low | S | O deploy manual aceita qualquer commit no campo `sha`, sem testes e sem o mostrar a quem aprova | `.github/workflows/deploy.yml:9` |
| 6 | F2 | low | S | O token da Cloudflare fica como segredo do repositório e não do ambiente `production` | `docs/CLOUDFLARE.md:27` |
| 7 | F9 | low | S | Esperas fixas e asserções que não provam nada em alguns testes | `tests/layout-editor.test.ts:19` |
| 8 | F7 | low | M | 17 ficheiros de teste montam à mão uma app Express diferente da de produção: `buildApp()` nunca é exercida | `tests/security.test.ts:11` |
| 9 | F8 | low | M | Testes e2e que criam dados só limpam no fim do corpo do teste | `e2e/escrita.spec.ts:10` |

Total: 39 itens novos.

## Auditoria do servidor (`audit-servidor-worker`, 2026-11-26)

F1, F3, F6 e F7 já estão corrigidos no código. F8 e F11 também parecem corrigidos (verificado pela leitura do código, que mostra a correção do F8 a causar o item F1 do resto). Os restantes (F2, F4, F5, F9, F10, F12, F13, F14) não foram revistos agora: ver `docs/studio/audit-servidor-worker/report.md`.
