import { Link } from "wouter";
import { monthLabelOf } from "@shared/calc";
import { tr } from "@/i18n/core";
import { fmtEur } from "@shared/calc";
import type { Month } from "@shared/schema";

const nomeMes = (m: { label: string; month: number; year: number }) => `${monthLabelOf(m)} ${m.year}`;

/**
 * "Quanto entra": o salário do mês e se parte do dinheiro veio do mês anterior (transporte do fecho).
 * `income` é o rendimento do mês (base das parcelas em %), `carryIn` o que veio do mês anterior.
 */
export function SalaryInfo({ month, income, carryIn, previous }: { month: Month; income: number; carryIn: number; previous: Month | null }) {
  const total = income + carryIn;
  const veio = carryIn > 0.005;
  return (
    <section className="space-y-4" data-testid="dividir-salario" aria-label={tr("salary_info.quanto_entra_este_mes")}>
      <div className="rounded-2xl border border-card-border bg-card p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tr("salary_info.quanto_entra_em", { mes: nomeMes(month) })}</p>
        <p className="tnum mt-1 text-4xl font-semibold tracking-tight" data-testid="salary-total">{fmtEur(total)}</p>
        <p className="mt-1 text-sm text-muted-foreground">{tr("salary_info.total_para_repartir")}</p>
      </div>
      <div className="rounded-2xl border border-card-border bg-card p-5">
        <h2 className="text-sm font-semibold">{tr("salary_info.de_onde_veio")}</h2>
        <div className="mt-2 divide-y divide-border text-sm">
          <div className="flex justify-between gap-3 py-2"><span>{tr("salary_info.salario_liquido_do_mes")}</span><span className="tnum font-medium" data-testid="salary-income">{fmtEur(income)}</span></div>
          <div className="flex justify-between gap-3 py-2" data-testid="salary-carry" data-carry={carryIn}>
            <span>{veio ? tr("salary_info.transportado_do_mes_anterior_v1", { v1: previous ? ` (${previous.label})` : "" }) : tr("salary_info.nada_transportado_do_mes_anterior")}</span>
            <span className="tnum font-medium">{fmtEur(carryIn)}</span>
          </div>
          <div className="flex justify-between gap-3 py-2 font-semibold"><span>{tr("salary_info.total_para_repartir_2")}</span><span className="tnum">{fmtEur(total)}</span></div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {veio ? tr("salary_info.sobrou_no_fecho_do_mes_anterior_e_foi_") : tr("salary_info.se_sobrar_dinheiro_no_fecho_do_mes_ant")}
        </p>
        <Link href="/meses" className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline">{tr("salary_info.ver_ou_alterar_o_salario_em_meses")}</Link>
      </div>
    </section>
  );
}
