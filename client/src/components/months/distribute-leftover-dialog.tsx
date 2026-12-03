import { useState } from "react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtEur } from "@shared/calc";
import { planLeftover, splitLeftover, type LeftoverChange, type LeftoverPart } from "@shared/division";

export type { LeftoverPart, LeftoverChange } from "@shared/division";

type Kind = "uma" | "proporcional";

/**
 * Reparte o que sobra do mês. Mostra o resultado antes de aplicar. Só altera valores em € fixo (uma parcela em %
 * passa a € fixo se for escolhida como destino). "Deixar por distribuir" é só fechar.
 */
export function DistributeLeftoverDialog({
  open,
  onOpenChange,
  remaining,
  parts,
  onApply,
  busy,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  remaining: number;
  parts: LeftoverPart[];
  onApply: (changes: LeftoverChange[]) => void;
  busy?: boolean;
}) {
  const [kind, setKind] = useState<Kind>("uma");
  const [target, setTarget] = useState<string>("");
  const leftoverCents = Math.round(remaining * 100);
  const chosen = parts.find((p) => String(p.id) === target) ?? parts[0];
  const prop = splitLeftover(leftoverCents, parts.filter((p) => p.fixed).map((p) => ({ id: p.id, value: p.amount })));

  const changes: LeftoverChange[] = planLeftover(kind, remaining, parts, chosen?.id);
  const nameOf = (id: number) => parts.find((p) => p.id === id)?.name ?? "";
  const gain = (c: LeftoverChange) => c.amount - (parts.find((p) => p.id === c.id)?.amount ?? 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-testid="dialog-distribute-leftover">
        <DialogHeader>
          <DialogTitle>{tr("distribute_leftover_dialog.titulo", { valor: fmtEur(remaining) })}</DialogTitle>
          <DialogDescription>{tr("distribute_leftover_dialog.escolhe_como_repartir_o_que_sobra_ves_")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3" role="radiogroup" aria-label={tr("distribute_leftover_dialog.como_distribuir")}>
          <button
            type="button" role="radio" aria-checked={kind === "uma"} onClick={() => setKind("uma")} data-testid="leftover-kind-uma"
            className={`w-full rounded-lg border p-3 text-left ${kind === "uma" ? "border-primary bg-primary/5" : "border-border"}`}
          >
            <span className="block text-sm font-medium">{tr("distribute_leftover_dialog.tudo_para_uma_parcela")}</span>
            <span className="block text-xs text-muted-foreground">{tr("distribute_leftover_dialog.junta_o_que_sobra_ao_valor_de_uma_parc")}</span>
          </button>
          {kind === "uma" && (
            <div className="space-y-1.5 pl-1">
              <Label className="text-xs text-muted-foreground">{tr("dashboard.parcela")}</Label>
              <Select value={String(chosen?.id ?? "")} onValueChange={setTarget}>
                <SelectTrigger className="h-9 text-sm" data-testid="leftover-target" aria-label={tr("distribute_leftover_dialog.parcela_de_destino")}><SelectValue /></SelectTrigger>
                <SelectContent>{parts.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <button
            type="button" role="radio" aria-checked={kind === "proporcional"} aria-disabled={!prop} disabled={!prop}
            onClick={() => setKind("proporcional")} data-testid="leftover-kind-proporcional"
            className={`w-full rounded-lg border p-3 text-left disabled:opacity-50 ${kind === "proporcional" ? "border-primary bg-primary/5" : "border-border"}`}
          >
            <span className="block text-sm font-medium">{tr("distribute_leftover_dialog.proporcional_ao_que_ja_tens")}</span>
            <span className="block text-xs text-muted-foreground">{prop ? tr("distribute_leftover_dialog.reparte_pelas_parcelas_em_fixo_conform") : tr("distribute_leftover_dialog.precisa_de_parcelas_em_fixo_com_valor")}</span>
          </button>
          <div className="rounded-lg bg-muted/40 p-3 text-sm" data-testid="leftover-preview" aria-live="polite">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{tr("distribute_leftover_dialog.resultado")}</p>
            {changes.length ? (
              <ul className="space-y-0.5">
                {changes.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3"><span>{nameOf(c.id)}</span><span className="tnum font-medium">+ {fmtEur(gain(c))}</span></li>
                ))}
              </ul>
            ) : <p className="text-muted-foreground">{tr("distribute_leftover_dialog.nada_a_alterar")}</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{tr("distribute_leftover_dialog.deixar_por_distribuir")}</Button>
          <Button disabled={!changes.length || busy} onClick={() => onApply(changes)} data-testid="button-apply-leftover">{tr("distribute_leftover_dialog.aplicar")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
