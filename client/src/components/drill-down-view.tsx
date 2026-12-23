import { NumberInput } from "@/components/number-input";
import { csvTexto } from "@shared/csv-safe";
import { useMemo, useState } from "react";
import { storedText } from "@shared/i18n/stored";
import { tr } from "@/i18n/core";
import { Download, Pencil, Trash2, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSave } from "@/lib/app";
import { fmtEur, monthLabelOf } from "@shared/calc";
import { TRANSACTION_TYPES } from "@shared/constants";
import type { Transaction } from "@shared/schema";

/**
 * SM-009: lista de drill-down (agora numa página própria, ver pages/movimentos-periodo.tsx). Recebe um subconjunto de transações
 * já filtrado pelo chamador (ex.: gastos do período filtrado, ou de uma
 * parcela específica) e permite investigar, editar, apagar e exportar esse
 * subconjunto a partir do cartão que foi clicado.
 */
export function DrillDownView({
  title,
  description,
  transactions,
  parcels,
  months,
}: {
  title: string;
  description?: string;
  transactions: Transaction[];
  parcels: { id: number; name: string }[];
  months: { id: number; label: string; month: number }[];
}) {
  const save = useSave();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Partial<Transaction>>({});

  const sorted = useMemo(
    () => [...transactions].sort((a, b) => (a.date < b.date ? 1 : -1)),
    [transactions],
  );
  const total = sorted.reduce((a, t) => a + t.value, 0);

  const monthLabel = (monthId: number) => (() => { const m = months.find((x) => x.id === monthId); return m ? monthLabelOf(m) : `#${monthId}`; })();
  const parcelName = (id: number | null | undefined) => (id != null ? parcels.find((p) => p.id === id)?.name : undefined);

  const startEdit = (t: Transaction) => {
    setEditingId(t.id);
    setDraft({ ...t });
  };

  const saveEdit = () => {
    if (editingId == null) return;
    save.updateTransaction.mutate(
      { id: editingId, patch: draft },
      { onSuccess: () => setEditingId(null) },
    );
  };

  const doDelete = (id: number) => {
    save.deleteTransaction.mutate(id, { onSuccess: () => setConfirmDeleteId(null) });
  };

  const exportCsv = () => {
    const header = [tr("csv.h.data"), tr("csv.h.mes"), tr("csv.h.tipo"), tr("csv.h.categoria"), tr("csv.h.parcela"), tr("csv.h.destino"), tr("csv.h.valor"), tr("csv.h.nota")];
    const rows = sorted.map((t) => [
      t.date,
      monthLabel(t.monthId),
      TRANSACTION_TYPES.find((x) => x.value === t.type)?.label ?? t.type,
      csvTexto(storedText(t.category)),
      csvTexto(parcelName(t.parcelId) ?? ""),
      csvTexto(parcelName(t.targetParcelId) ?? ""),
      t.value.toFixed(2).replace(".", ","),
      csvTexto(storedText(t.note)),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-3xl" data-testid="page-drilldown">
        {description && <p className="text-sm text-muted-foreground">{description}</p>}

        <div className="mt-4 flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-2">
          <span className="text-xs text-muted-foreground">
            {sorted.length} {sorted.length === 1 ? "movimento" : "movimentos"}
          </span>
          <span className="tnum text-sm font-semibold">{fmtEur(total)}</span>
        </div>

        <div className="mt-3">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={exportCsv}
            disabled={sorted.length === 0}
            data-testid="button-export-drilldown"
          >
            <Download className="h-3.5 w-3.5" />
            {tr("drill_down_view.exportar_csv_deste_subconjunto")}
          </Button>
        </div>

        <div className="mt-4 space-y-2">
          {sorted.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {tr("drill_down_view.sem_lancamentos_individuais_para_este_")}
            </p>
          )}

          {sorted.map((t) => {
            const label = TRANSACTION_TYPES.find((x) => x.value === t.type)?.label ?? t.type;
            const isEditing = editingId === t.id;
            return (
              <div
                key={t.id}
                className="rounded-md border border-border/60 bg-card p-3 text-sm"
                data-testid={`row-drilldown-${t.id}`}
              >
                {!isEditing ? (
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-[1_1_10rem]">
                      <p className="truncate font-medium">
                        {label}
                        {t.category && <span className="ml-1.5 text-xs text-muted-foreground">· {storedText(t.category)}</span>}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {t.date} · {monthLabel(t.monthId)}
                        {parcelName(t.parcelId) && ` · ${parcelName(t.parcelId)}`}
                        {parcelName(t.targetParcelId) && ` → ${parcelName(t.targetParcelId)}`}
                        {t.note && ` · ${storedText(t.note)}`}
                      </p>
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-1">
                      <span className="tnum mr-1 text-sm font-medium">{fmtEur(t.value)}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground"
                        aria-label={tr("drill_down_view.editar_movimento")}
                        onClick={() => startEdit(t)}
                        data-testid={`button-edit-drilldown-${t.id}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        aria-label={tr("drill_down_view.eliminar_movimento")}
                        onClick={() => setConfirmDeleteId(t.id)}
                        data-testid={`button-delete-drilldown-${t.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="responsive-form">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">{tr("transactions_panel.data")}</Label>
                        <Input
                          type="date"
                          value={draft.date ?? ""}
                          onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">{tr("transactions_panel.valor")}</Label>
                        <NumberInput
                          value={draft.value ?? 0}
                          onCommit={(value) => setDraft((d) => ({ ...d, value }))}
                          label={tr("transactions_panel.valor")}
                          className="h-8 text-sm"
                          testId="input-edit-drilldown-value"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{tr("dashboard.parcela")}</Label>
                      <Select
                        value={draft.parcelId != null ? String(draft.parcelId) : ""}
                        onValueChange={(v) => setDraft((d) => ({ ...d, parcelId: Number(v) }))}
                      >
                        <SelectTrigger className="h-8 text-xs" aria-label={tr("dashboard.parcela")}>
                          <SelectValue placeholder={tr("transactions_panel.seleciona")} />
                        </SelectTrigger>
                        <SelectContent>
                          {parcels.map((p) => (
                            <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{tr("yoy.categoria")}</Label>
                      <Input
                        value={draft.category ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{tr("reconciliation_panel.nota")}</Label>
                      <Input
                        value={draft.note ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                        <X className="mr-1 h-3.5 w-3.5" />
                        {tr("platform_distribution.cancelar")}
                      </Button>
                      <Button size="sm" onClick={saveEdit} data-testid="button-save-edit-drilldown">
                        {tr("reconciliation_panel.guardar")}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

      <AlertDialog open={confirmDeleteId != null} onOpenChange={(v) => !v && setConfirmDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("drill_down_view.apagar_movimento")}</AlertDialogTitle>
            <AlertDialogDescription>
              {tr("drill_down_view.esta_acao_remove_o_lancamento_permanen")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("platform_distribution.cancelar")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => confirmDeleteId != null && doDelete(confirmDeleteId)}
              data-testid="button-confirm-delete-drilldown"
            >
              {tr("drill_down_view.apagar")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
