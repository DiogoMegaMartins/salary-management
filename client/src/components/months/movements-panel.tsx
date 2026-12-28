import { useMemo, useState } from "react";
import { Plus, Wallet } from "lucide-react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { ToolSummary } from "@/components/tool-summary";
import { useSave, useAppState } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import type { Month } from "@shared/schema";
import { allocationAmount, availableOf, fmtEur, reconcileMonth } from "@shared/calc";
import { ReconciliationPanel } from "@/components/months/reconciliation-panel";
import { TransactionsPanel } from "@/components/months/transactions-panel";

/** Movimentos de um mês e, se estiver ligada, a reconciliação com a divisão. */
export function MovementsPanel({ month }: { month: Month }) {
  const { data } = useAppState();
  const features = useFeatures();
  const save = useSave();
  const [adding, setAdding] = useState(false);
  const parcels = useMemo(
    () => (data?.parcels ?? []).filter((p) => !p.archived).sort((a, b) => a.sortOrder - b.sortOrder),
    [data?.parcels],
  );
  const allocations = (data?.allocations ?? []).filter((a) => a.monthId === month.id);
  const transactions = (data?.transactions ?? []).filter((t) => t.monthId === month.id);
  const available = availableOf(month, data!.settings);
  const allocated = allocations.reduce((acc, a) => acc + allocationAmount(a, available), 0);
  const carryIn = month.carryIn ?? 0;
  // o transporte recebido do mês anterior soma ao valor a distribuir, mas NÃO é rendimento
  const rec0 = reconcileMonth(available, allocated, transactions);
  const porAlocar = rec0.porAlocar + carryIn;
  const rec = { ...rec0, porAlocar, estado: Math.abs(porAlocar) < 0.005 ? ("zero" as const) : porAlocar > 0 ? ("excedente" as const) : ("defice" as const) };
  const form = month;
  return (
    <div className="space-y-4" data-testid="movements-panel">
      <ToolSummary
        icon={Wallet}
        title={tr("division.gastos_do_mes")}
        action={<Button size="sm" className="h-9 gap-1.5" onClick={() => setAdding(true)} data-testid="button-add-transaction"><Plus className="h-3.5 w-3.5" aria-hidden="true" />{tr("transactions_panel.novo_lancamento")}</Button>}
        {...(features.reconciliacao
          ? {
              label: tr("tool.por_alocar"), value: fmtEur(rec.porAlocar), valueTestId: "badge-por-alocar", valueClass: rec.estado === "defice" ? "text-destructive" : undefined,
              stats: [{ label: tr("reconciliation_panel.disponivel"), value: fmtEur(rec.available) }, { label: tr("reconciliation_panel.despesas"), value: fmtEur(rec.despesas) }, { label: tr("reconciliation_panel.alocacoes"), value: fmtEur(rec.alocacoes) }],
            }
          : {
              label: tr("reconciliation_panel.despesas"), value: fmtEur(rec.despesas),
              stats: [{ label: tr("tool.lancamentos"), value: String(transactions.length) }, { label: tr("reconciliation_panel.disponivel"), value: fmtEur(rec.available) }, { label: tr("reconciliation_panel.alocacoes"), value: fmtEur(rec.alocacoes) }],
            })}
      />
            {features.reconciliacao && (
            <ReconciliationPanel
              rec={rec}
              month={form}
              monthId={month.id}
              onSaveReason={(deficitReason, deficitNote) =>
                save.reconciliation.mutate({ id: month.id, deficitReason, deficitNote })
              }
            />
            )}
            <TransactionsPanel monthId={month.id} parcels={parcels} transactions={transactions} adding={adding} onAdding={setAdding} />
              </div>
  );
}
