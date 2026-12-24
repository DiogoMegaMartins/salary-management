import { Link } from "wouter";
import { ArrowRight, Pencil } from "lucide-react";
import { monthLabelOf } from "@shared/calc";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { fmtEur } from "@shared/calc";
import type { Month } from "@shared/schema";

/** Botão pequeno, com área de toque maior à volta. */
const MINI = "relative h-8 min-h-0! gap-1.5 text-[13px]! after:absolute after:inset-x-0 after:-inset-y-1.5 pointer-coarse:h-9";

const nomeMes = (m: { label: string; month: number; year: number }) => `${monthLabelOf(m)} ${m.year}`;

/**
 * "Rendimento": o total do mês em grande (com a diferença para o mês anterior) e, ao lado, de onde vem: bruto,
 * descontos, salário líquido e o que foi transportado do fecho anterior. `income` é o rendimento do mês (base
 * das parcelas em %), `carryIn` o que veio do mês anterior, `previousTotal` o total do mês anterior (se existir).
 */
export function SalaryInfo({ month, income, carryIn, previous, gross, descontos, previousTotal, onDistribute }: {
  month: Month; income: number; carryIn: number; previous: Month | null; gross: number; descontos: number; previousTotal: number | null; onDistribute: () => void;
}) {
  const total = income + carryIn;
  const veio = carryIn > 0.005;
  const delta = previous && previousTotal != null ? total - previousTotal : null;
  const showDelta = delta != null && Math.abs(delta) >= 0.005;
  return (
    <section className="space-y-4" data-testid="dividir-salario" aria-label={tr("salary_info.quanto_entra_este_mes")}>
      <div className="space-y-4 rounded-2xl border border-card-border bg-card p-5">
        <div className="grid gap-5 md:grid-cols-2 md:items-center">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tr("salary_info.quanto_entra_em", { mes: nomeMes(month) })}</p>
            <p className="tnum text-4xl font-semibold tracking-tight" data-testid="salary-total">{fmtEur(total)}</p>
            <p className="text-sm text-muted-foreground">{tr("salary_info.total_para_repartir")}</p>
            {showDelta && previous && (
              <span
                className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", delta! > 0 ? "bg-success/15 text-success" : "bg-warning/15 text-warning")}
                style={{ whiteSpace: "normal" }} data-testid="salary-delta"
              >
                {tr("salary_info.face_a", { v: `${delta! > 0 ? "+" : "−"} ${fmtEur(Math.abs(delta!))}`, mes: monthLabelOf(previous) })}
              </span>
            )}
          </div>
          <dl className="divide-y divide-border/60 text-sm">
            <div className="flex justify-between gap-3 py-1.5"><dt className="text-muted-foreground">{tr("salary_info.bruto")}</dt><dd className="tnum font-medium" data-testid="salary-gross">{fmtEur(gross)}</dd></div>
            <div className="flex justify-between gap-3 py-1.5"><dt className="text-muted-foreground">{tr("salary_info.descontos")}</dt><dd className="tnum font-medium">− {fmtEur(descontos)}</dd></div>
            {month.subsidy > 0 && (
              <div className="flex justify-between gap-3 py-1.5" data-testid="salary-subsidy"><dt className="text-muted-foreground">{tr("subsidios.no_mes")}</dt><dd className="tnum font-medium">+ {fmtEur(month.subsidy)}</dd></div>
            )}
            <div className="flex justify-between gap-3 py-1.5"><dt className="text-muted-foreground">{tr("salary_info.salario_liquido_do_mes")}</dt><dd className="tnum font-medium" data-testid="salary-income">{fmtEur(income)}</dd></div>
            <div className="flex justify-between gap-3 py-1.5" data-testid="salary-carry" data-carry={carryIn}>
              <dt className="text-muted-foreground">{veio ? tr("salary_info.transportado_do_mes_anterior_v1", { v1: previous ? ` (${previous.label})` : "" }) : tr("salary_info.nada_transportado_do_mes_anterior")}</dt>
              <dd className="tnum font-medium">{veio ? "+ " : ""}{fmtEur(carryIn)}</dd>
            </div>
          </dl>
        </div>
        <p className="text-xs text-muted-foreground">
          {veio ? tr("salary_info.sobrou_no_fecho_do_mes_anterior_e_foi_") : tr("salary_info.se_sobrar_dinheiro_no_fecho_do_mes_ant")}
        </p>
        <div className="flex flex-wrap justify-end gap-2 border-t border-border/50 pt-4">
          <Button variant="outline" size="sm" className={MINI} asChild data-testid="button-edit-salary">
            <Link href="/meses"><Pencil className="h-3.5 w-3.5" aria-hidden="true" />{tr("salary_info.alterar_salario")}</Link>
          </Button>
          <Button size="sm" className={MINI} onClick={onDistribute} data-testid="button-go-distribute">
            {tr("salary_info.distribuir")}<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
