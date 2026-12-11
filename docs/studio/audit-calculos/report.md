# Auditoria — cálculos e i18n (shared/)

2026-12-11 · âmbito: `shared/` (41 ficheiros: `shared/calc`, `shared/i18n`, fecho, importação CSV, relatórios) · lentes: correção, segurança, manutenção

## Resumo

Os cálculos de dinheiro são sólidos nos caminhos principais, mas há seis sítios em que os números mostrados divergem do real: a projeção de fim de ano (F1), o runway da reserva (F4), o ganho das parcelas (F2), as despesas da importação CSV que desaparecem (F3), as categorias que somam num ecrã e se dividem noutro (F9) e a fórmula do vencimento líquido, que não tem nenhum teste com taxas reais (F13). Comece por F1, F3 e F4, que são pequenos, e escreva primeiro o teste de F13, que protege o resto. As chaves de tradução em português e inglês estão iguais (2454 cada).

| Gravidade | Confirmados | Plausíveis |
|---|---|---|
| Crítica | 0 | 0 |
| Alta | 0 | 0 |
| Média | 6 | 0 |
| Baixa | 9 | 0 |

Refutados na verificação: 0 de 18. Dos 18 achados únicos, 15 entram no backlog e 3 ficam em «Também observado». Gravidades baixadas na verificação: F14 (o total mostrado está certo) e F12 (é layout, não segurança). A ordem segue a fórmula, com F13 subido por ser a rede de segurança dos cálculos. Testes e build não correm neste ambiente (`node_modules` partido): as confirmações são reproduções de funções puras e rasto de código.

## Backlog

| # | Id | Gravidade | Título | Local | Esforço | Modo | Estado |
|---|---|---|---|---|---|---|---|
| 1 | F1 | medium | A projeção de fim de ano deixa de contar o mês corrente | `shared/calc/budget.ts:123` | S | full | por fazer |
| 2 | F3 | medium | A importação CSV marca como duplicadas despesas diferentes com a mesma data e valor | `shared/evo08.ts:391` | S | full | por fazer |
| 3 | F4 | medium | O runway da reserva usa o mês em curso e meses futuros na média das despesas | `shared/calc/budget.ts:195` | S | full | por fazer |
| 4 | F13 | medium | A fórmula do vencimento líquido está duplicada e nenhum teste usa taxas diferentes de zero | `shared/calc/month.ts:54` | S | full | por fazer |
| 5 | F2 | medium | O ganho ou perda das parcelas muda quando há aportes ou retiradas depois da avaliação | `shared/calc/portfolio.ts:12` | M | full | por fazer |
| 6 | F9 | medium | «Mesma categoria» tem definições diferentes: a despesa soma num ecrã e divide-se noutro | `shared/calc/expenses.ts:56` | M | full | por fazer |
| 7 | F11 | low | Uma nota ou categoria «__proto__» deixa a app em branco ao listar esse movimento | `shared/i18n/stored.ts:17` | S | fast | por fazer |
| 8 | F5 | low | A verificação de dados conta parcelas «fora deste mês» na soma das percentagens | `shared/evo08.ts:86` | S | fast | por fazer |
| 9 | F6 | low | Trocar a distribuição por plataformas de € para % pode dar percentagens a somar 100,0001 | `shared/calc/distribution.ts:65` | S | fast | por fazer |
| 10 | F7 | low | «Podes gastar por dia» não conta o dia de hoje | `shared/inicio.ts:38` | S | fast | por fazer |
| 11 | F8 | low | «Quanto por mês até ao prazo» dá resultados diferentes para metas e para submetas e reservas | `shared/calc/insights.ts:79` | S | fast | por fazer |
| 12 | F15 | low | O que conta como «despesa» muda de função para função: retiradas entram no relatório anual e não nos Indicadores | `shared/annual-report.ts:92` | S | fast | por fazer |
| 13 | F17 | low | shared/home.ts é uma cópia antiga de inicio.ts que só os testes usam | `shared/home.ts:21` | S | fast | por fazer |
| 14 | F12 | low | Uma categoria com «|» ou mudança de linha desfaz as tabelas do relatório PDF | `shared/annual-report.ts:103` | S | fast | por fazer |
| 15 | F14 | low | A «Composição do acumulado» lista origens que não somam a linha que as introduz | `shared/evo08.ts:445` | M | fast | por fazer |

### F1 — A projeção de fim de ano deixa de contar o mês corrente

- **Onde:** `shared/calc/budget.ts:123–144` (também `client/src/pages/budget.tsx:81`, `tests/correcao-financeira.test.ts:67`)
- **Cenário:** Janeiro a junho registados com 500 € de poupança e junho como mês corrente: acumulado 2500 €, meses restantes 6, projeção 5500 € em vez de 6000 €. O teste da linha 67 espera o valor errado.
- **Impacto:** Na página Orçamento, a projeção de final de ano fica abaixo do real por uma média mensal, e a diferença para a meta anual mostra um défice que não existe.
- **Evidência:**
  ```
  const poupancaAcumulada = yearMonths.filter((m) => m.id !== currentMonthId) ...
  const mesesRestantes = 12 - lastMonthNumber;
  ```
- **Verificação:** confirmado. Reproduzido com a função real: 5500 em vez de 6000.
- **Correção:** Contar o mês corrente como mês por projetar (mesesRestantes + 1 com mês corrente) e corrigir o teste.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-calculos F1] Corrigir: A projeção de fim de ano deixa de contar o mês corrente (shared/calc/budget.ts:123). Primeiro um teste que reproduz o problema e falha."`

### F3 — A importação CSV marca como duplicadas despesas diferentes com a mesma data e valor

- **Onde:** `shared/evo08.ts:391–413` (também `server/evo08.ts:283`, `client/src/components/data-tools.tsx:189`)
- **Cenário:** Extrato com duas portagens de 1,25 € no mesmo dia, ou Farmácia e Restaurante a 12,40 € no mesmo dia, sem coluna de categoria: as segundas linhas ficam «duplicado» e o servidor salta-as. A interface mostra o aviso mas não há opção para as importar.
- **Impacto:** Ficam despesas reais por importar e o gasto do mês fica abaixo do real.
- **Evidência:**
  ```
  const k = `${date}|${cents(amt!)}|${category.toLowerCase()}`;  // a descrição não entra
  // cliente nunca envia includeDuplicates
  ```
- **Verificação:** confirmado. Reproduzido com validateCsvRows: linhas 3 e 5 ficam dup=ficheiro.
- **Correção:** Incluir a descrição normalizada na chave, ou contar ocorrências; dar no ecrã a opção includeDuplicates.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-calculos F3] Corrigir: A importação CSV marca como duplicadas despesas diferentes com a mesma data e valor (shared/evo08.ts:391). Primeiro um teste que reproduz o problema e falha."`

### F4 — O runway da reserva usa o mês em curso e meses futuros na média das despesas

- **Onde:** `shared/calc/budget.ts:195–198` (também `client/src/pages/budget.tsx:100`)
- **Cenário:** Reserva de 6000 €, outubro e novembro com 900 € e dezembro (dia 5) com 150 €: runway 9,2 meses em vez de 6,7; com janeiro já criado, 17,1.
- **Impacto:** A cobertura da reserva aparece inflacionada durante quase todo o mês, na decisão mais sensível da página.
- **Evidência:**
  ```
  const recentIds = orderedMonthIds.slice(-windowMonths);  // todos os meses criados
  ```
- **Verificação:** confirmado. Reproduzido: 9,23 e 17,14 contra 6,67.
- **Correção:** Passar só meses concluídos, como projectYearEnd faz com o mês corrente.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-calculos F4] Corrigir: O runway da reserva usa o mês em curso e meses futuros na média das despesas (shared/calc/budget.ts:195). Primeiro um teste que reproduz o problema e falha."`

### F13 — A fórmula do vencimento líquido está duplicada e nenhum teste usa taxas diferentes de zero

- **Onde:** `shared/calc/month.ts:54–75` (também `tests/correcao-financeira.test.ts:29`, `client/src/lib/help-content.tsx:597`)
- **Cenário:** Alguém muda a base do IRS só em descontosOf: computeMonth devolve net novo mas ss e irs antigos e ss + irs != descontos. Nenhum teste chama descontosOf, availableOf, reconcileMonth ou runwayOf; os testes usam taxaSs 0 e taxaIrsBase 0.
- **Impacto:** Esta fórmula decide o valor disponível, a divisão do salário, o fecho e os relatórios. Um erro aqui falseia tudo sem ninguém dar por isso.
- **Evidência:**
  ```
  descontosOf: const ss = (m.base + m.outrosIrsSs) * m.taxaSs; const irs = ...
  ssOf/irsOf: a mesma conta, escrita outra vez
  ```
- **Verificação:** confirmado. Confirmado por grep em tests/ e e2e/: só tests/evo07 chama computeMonth e sem valores. A fórmula tem 2 cópias no código (mais 2 no texto da Ajuda).
- **Correção:** Teste de caracterização com taxas reais (base 1500, SS 11 %, IRS 20 %, extras) e depois uma única cópia da fórmula.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-calculos F13] Corrigir: A fórmula do vencimento líquido está duplicada e nenhum teste usa taxas diferentes de zero (shared/calc/month.ts:54). Primeiro um teste que reproduz o problema e falha."`

### F2 — O ganho ou perda das parcelas muda quando há aportes ou retiradas depois da avaliação

- **Onde:** `shared/calc/portfolio.ts:12–22` (também `shared/annual-report.ts:112`, `client/src/lib/monthly-report.ts:169`, `client/src/pages/portfolio.tsx:37`)
- **Cenário:** Saldo inicial de 5000 € em 2025, 200 €/mês e avaliação de 7800 € a 2025-12-31: ganho +400 €. Uma retirada de 1000 € em fevereiro de 2026 faz o ganho de 2025 passar a +1400 €.
- **Impacto:** O ganho ou perda de investimentos e poupanças fica errado sempre que há movimentos depois da avaliação, e o relatório anual de um ano passado muda depois de exportado.
- **Evidência:**
  ```
  let total = base;  // base = goalTotalOf(...) - hist (acumulado de HOJE)
  for (const c of computed) if (... <= limit) total += c.byParcel[parcelId] ?? 0;
  ```
- **Verificação:** confirmado. Reproduzido: contributed 7400 -> 6400 e gain +400 -> +1400.
- **Correção:** Calcular a base só com movimentos e ajustes até à data da avaliação (parâmetro asOf em goalBreakdown).
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-calculos F2] Corrigir: O ganho ou perda das parcelas muda quando há aportes ou retiradas depois da avaliação (shared/calc/portfolio.ts:12). Primeiro um teste que reproduz o problema e falha."`

### F9 — «Mesma categoria» tem definições diferentes: a despesa soma num ecrã e divide-se noutro

- **Onde:** `shared/calc/expenses.ts:56–69` (também `shared/annual-report.ts:93`, `shared/calc/budget.ts:28`, `shared/calc/insights.ts:231`)
- **Cenário:** «Supermercado» (40 €) e «supermercado» (60 €): o Orçamento e os Indicadores mostram uma linha de 100 €; a página Despesas e o relatório anual mostram duas.
- **Impacto:** Os totais por categoria não batem entre Despesas, Orçamento, Indicadores e relatório anual, e a importação CSV grava o texto tal como vem.
- **Evidência:**
  ```
  budget.ts:    const catKey = (s) => s.trim().toLowerCase()
  expenses.ts:  const key = name === "" ? UNCLASSIFIED : name;   // sensível a maiúsculas
  ```
- **Verificação:** confirmado. Reproduzido: categoryTotals dá duas linhas, budgetVsRealByCategory uma de 100. Há 4 definições, não 5.
- **Correção:** Uma função categoryKey em shared/ (trim, espaços, minúsculas) usada em todas; juntar as constantes UNCLASSIFIED e NO_CATEGORY.
- **Pedido para o build:** `/studio:build --skip-idea --full "[audit-calculos F9] Corrigir: «Mesma categoria» tem definições diferentes: a despesa soma num ecrã e divide-se noutro (shared/calc/expenses.ts:56). Primeiro um teste que reproduz o problema e falha."`

### F11 — Uma nota ou categoria «__proto__» deixa a app em branco ao listar esse movimento

- **Onde:** `shared/i18n/stored.ts:17–18` (também `client/src/pages/expenses.tsx:215`, `client/src/components/months/transactions-panel.tsx:284`, `client/src/pages/organize-movements.tsx:138`)
- **Cenário:** Uma linha do CSV importado, um backup restaurado ou uma escrita à mão com a categoria «__proto__»: storedText devolve um objeto, o React lança «Objects are not valid as a React child» e, sem error boundary, o ecrã fica em branco sempre que se abre Despesas ou esse mês.
- **Impacto:** A pessoa deixa de abrir Despesas e o mês afetado, sem perda de dados nem acesso de terceiros.
- **Evidência:**
  ```
  const k = FIXED[text];
  if (k) return tr(k);   // FIXED['__proto__'] devolve Object.prototype
  ```
- **Verificação:** confirmado. Reproduzido: __proto__ devolve object, constructor devolve function. Não existe error boundary no cliente.
- **Correção:** Object.hasOwn(FIXED, text) (e o mesmo em change-log.ts) com teste de «__proto__» e «constructor».
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-calculos F11] Corrigir: Uma nota ou categoria «__proto__» deixa a app em branco ao listar esse movimento (shared/i18n/stored.ts:17). Primeiro um teste que reproduz o problema e falha."`

### F5 — A verificação de dados conta parcelas «fora deste mês» na soma das percentagens

- **Onde:** `shared/evo08.ts:86–89` (também `shared/calc/month.ts:90`, `client/src/pages/closing.tsx:71`)
- **Cenário:** Disponível 1000 €: A 60 %, B 40 % e Férias 20 % com included = 0. Sai o erro «As percentagens somam 120.00» num mês correto.
- **Impacto:** O Fecho mostra um erro de verificação que não existe.
- **Evidência:**
  ```
  const total = allocatedTotal(al, avail);   // ignora included === 0
  const pct = al.filter((a) => a.mode === "percentagem").reduce(...)   // não ignora
  ```
- **Verificação:** confirmado. Reproduzido: checkConsistency devolve pct_excede 120.00.
- **Correção:** Filtrar a.included !== 0 antes de somar pct.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-calculos F5] Corrigir: A verificação de dados conta parcelas «fora deste mês» na soma das percentagens (shared/evo08.ts:86). Primeiro um teste que reproduz o problema e falha."`

### F6 — Trocar a distribuição por plataformas de € para % pode dar percentagens a somar 100,0001

- **Onde:** `shared/calc/distribution.ts:65–73` (também `client/src/components/months/platform-distribution.tsx:62`, `shared/calc/distribution.ts:39`)
- **Cenário:** Parcela de 120 € com 20, 50 e 50 €: 16,6667 + 41,6667 + 41,6667 = 100,0001 e a distribuição falha com «somam 100.00% (máximo 100)».
- **Impacto:** Depois de trocar de modo a pessoa não consegue guardar e vê uma mensagem que se contradiz (13 % das combinações testadas de 3 linhas).
- **Evidência:**
  ```
  Math.round((r.amountsCents[i] / total) * 1000000) / 10000
  // distribute: if (percentSum > 100 + 1e-9) return fail(...)
  ```
- **Verificação:** confirmado. Reproduzido: 479 falhas em 3600 combinações.
- **Correção:** Arredondar a soma acumulada, como assetPercentsFromValues, e dar a cada linha a diferença para a anterior.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-calculos F6] Corrigir: Trocar a distribuição por plataformas de € para % pode dar percentagens a somar 100,0001 (shared/calc/distribution.ts:65). Primeiro um teste que reproduz o problema e falha."`

### F7 — «Podes gastar por dia» não conta o dia de hoje

- **Onde:** `shared/inicio.ts:38–71` (também `tests/inicio-resumo.test.ts:63`)
- **Cenário:** Mês de 30 dias com 100 € livres: no dia 29 restam dois dias mas a app mostra 100 €/dia (devia ser 50).
- **Impacto:** No Início básico, o valor diário fica acima do que se pode gastar, sobretudo nos últimos dias do mês.
- **Evidência:**
  ```
  const daysLeft = sameMonth ? lastDay - Number(today.slice(8, 10)) : null;   // dias depois de hoje
  /** ... (hoje conta). */ return r2(left / Math.max(daysLeft, 1));
  ```
- **Verificação:** confirmado. Rasto de código e aritmética; o teste fixa a regra «sem hoje», por isso há inconsistência de meia-regra.
- **Correção:** left / (daysLeft + 1) e atualizar o teste da linha 63.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-calculos F7] Corrigir: «Podes gastar por dia» não conta o dia de hoje (shared/inicio.ts:38). Primeiro um teste que reproduz o problema e falha."`

### F8 — «Quanto por mês até ao prazo» dá resultados diferentes para metas e para submetas e reservas

- **Onde:** `shared/calc/insights.ts:79–80` (também `shared/evo08.ts:267`, `client/src/components/parcels/subgoal-dialog.tsx:82`)
- **Cenário:** Faltam 1200 € até dezembro de 2027, hoje é dezembro de 2026: a meta pede 100 €/mês e a submeta 92,31 €/mês. Com prazo em janeiro, 1200 contra 600.
- **Impacto:** A mesma pergunta tem duas respostas conforme o ecrã.
- **Evidência:**
  ```
  monthsToDeadline = deadline.year * 12 + deadline.month - (now.year * 12 + now.month);  // sem o mês atual
  // evo08 monthsLeft: ... + 1   // com o mês atual
  ```
- **Verificação:** confirmado. Reproduzido com as funções reais: 100 contra 92,31.
- **Correção:** Escolher uma regra e usar uma só função monthsLeft.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-calculos F8] Corrigir: «Quanto por mês até ao prazo» dá resultados diferentes para metas e para submetas e reservas (shared/calc/insights.ts:79). Primeiro um teste que reproduz o problema e falha."`

### F15 — O que conta como «despesa» muda de função para função: retiradas entram no relatório anual e não nos Indicadores

- **Onde:** `shared/annual-report.ts:92–94` (também `shared/calc/insights.ts:233`, `shared/calc/budget.ts:36`, `shared/calc/expenses.ts:10`)
- **Cenário:** Uma retirada de 200 € com a categoria «Seguro»: o relatório anual mostra «Seguro 200 €», categoryYearOverYear dá 0 e o Orçamento não a conta.
- **Impacto:** Dois relatórios do mesmo ano dão totais por categoria diferentes, e a regra está documentada de forma contraditória (REGRAS-DE-CALCULO.md:15 e :72).
- **Evidência:**
  ```
  annual-report.ts: (tx.type !== "expense" && tx.type !== "withdrawal") continue;
  insights.ts:      if (t.type !== "expense" ...) continue;
  ```
- **Verificação:** confirmado. Reproduzido com dados falsos; a diferença é documentada em parte, mas sem explicação no código.
- **Correção:** Exportar dois predicados nomeados (isSpendingTx e isBudgetExpense) de month.ts e decidir a regra com um teste.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-calculos F15] Corrigir: O que conta como «despesa» muda de função para função: retiradas entram no relatório anual e não nos Indicadores (shared/annual-report.ts:92). Primeiro um teste que reproduz o problema e falha."`

### F17 — shared/home.ts é uma cópia antiga de inicio.ts que só os testes usam

- **Onde:** `shared/home.ts:21–59` (também `shared/inicio.ts:42`, `tests/inicio.test.ts:4`, `shared/goals-view.ts:13`)
- **Cenário:** Quem quiser mudar o limite de «atenção» pode editar home.ts, que tem testes verdes, e o Início não muda. Também sem uso fora de testes: featuredGoalId, occurrenceFor e isFeatureOn.
- **Impacto:** Perde-se tempo a mexer no ficheiro errado e os testes dão uma ideia falsa de cobertura do Início.
- **Evidência:**
  ```
  home.ts:   ratio >= 0.9 ? "atencao"
  inicio.ts: ratio >= 0.85 && (daysLeft === null || daysLeft > 5) ? "atencao"
  ```
- **Verificação:** confirmado. grep: nenhum uso fora de tests/.
- **Correção:** Apagar home.ts e tests/inicio.test.ts (depois de confirmar inicio-resumo.test.ts) e as três funções mortas.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-calculos F17] Corrigir: shared/home.ts é uma cópia antiga de inicio.ts que só os testes usam (shared/home.ts:21). Primeiro um teste que reproduz o problema e falha."`

### F12 — Uma categoria com «|» ou mudança de linha desfaz as tabelas do relatório PDF

- **Onde:** `shared/annual-report.ts:103–103` (também `shared/pdf.ts:146`, `client/src/lib/monthly-report.ts:105`, `client/src/lib/monthly-report.ts:121`)
- **Cenário:** Categoria «Água|Luz» (importada ou escrita à mão): a linha passa a ter 4 células em vez de 3 e os valores ficam na coluna errada. Uma mudança de linha parte a tabela. Também afeta nomes de parcelas.
- **Impacto:** O PDF entregue (por exemplo ao contabilista) mostra valores ao lado da categoria errada. Só layout: a sintaxe do PDF está protegida por pdfString.
- **Evidência:**
  ```
  for (const [name, value] of rows) md.push(`| ${name} | ${eur(round2(value))} | ... |`);
  // pdf.ts:146: .split("|")
  ```
- **Verificação:** confirmado. Reproduzido: 3 e 4 células; a lente «segurança» está exagerada, é um defeito de layout.
- **Correção:** Helper de célula que troca «|» e quebras de linha, aplicado nos relatórios anual e mensal.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-calculos F12] Corrigir: Uma categoria com «|» ou mudança de linha desfaz as tabelas do relatório PDF (shared/annual-report.ts:103). Primeiro um teste que reproduz o problema e falha."`

### F14 — A «Composição do acumulado» lista origens que não somam a linha que as introduz

- **Onde:** `shared/evo08.ts:445–448` (também `shared/calc/goals.ts:78`, `client/src/pages/closing.tsx:394`, `tests/evo08-core.test.ts:208`)
- **Cenário:** Saldo inicial de 5000 € em 2026-03-01: o total e as linhas estão certos, mas a linha «movimentos» vale 100 € e as origens listam 600 € (200, 300 ligado a submeta, 100); a linha «histórico» vale 50 € e lista 150 €.
- **Impacto:** Quem abre o detalhe para perceber o acumulado vê uma lista que não soma. O total mostrado está certo.
- **Evidência:**
  ```
  composeTotal: txs.filter((t) => contribution|withdrawal).map(... date: t.date)   // sem data de corte nem ligações a submetas
  ```
- **Verificação:** confirmado. Reproduzido com dados falsos; gravidade baixada porque o total está certo.
- **Correção:** Fazer goalBreakdown devolver os movimentos usados e listar só esses; teste com aporte anterior ao saldo inicial e outro ligado a submeta.
- **Pedido para o build:** `/studio:build --skip-idea --fast "[audit-calculos F14] Corrigir: A «Composição do acumulado» lista origens que não somam a linha que as introduz (shared/evo08.ts:445). Primeiro um teste que reproduz o problema e falha."`

## Também observado

- B10 · baixa · Em inglês aparecem textos em português: a nota «Reforço do restante no fecho mensal» (`server/evo08.ts:140`) não está em `FIXED` (`shared/i18n/stored.ts:8`), e há etiquetas fixas em `shared/evo08.ts:446-448`, `inicio.ts:91`, `goals-view.ts:30` e `annual-report.ts:93`. As notas gravadas estão copiadas à mão no cliente e no servidor.
- B16 · baixa · Há duas regras de arredondamento ao cêntimo (com e sem `+1e-9`) em cerca de 10 cópias (`shared/calc/goals.ts:35`, `distribution.ts:18`, `inicio.ts:22`, `division.ts:45`, …). `convertAmount(3.01, …, 1.5)` dá 4,51 € e `round2` daria 4,52 €. Só diverge com valores de mais de 2 casas (câmbio, percentagens).
- B18 · baixa, plausível · As colunas `mode`, `status`, `type`, `kind` são `string` no esquema (`shared/schema.ts:9`). O servidor valida os valores na entrada, por isso o cenário «Percentagem tratado como fixo» não é alcançável; fica só o risco de manutenção.

## Baseline

Testes, tipos e build não correm (`node_modules` partido, Node 22 em vez de 24). `npm audit`: 0 vulnerabilidades. Ver `baseline.md`.

## Recomendações fora do backlog

- Repor o ambiente (`npm ci` com Node 24) antes de corrigir.
- F1 e F4 tocam na mesma página (Orçamento): podem ir num só PR.
- Para a sessão com contas e dados importados, uma auditoria de segurança profunda com `/claude-security`.
