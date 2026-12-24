import { cn } from "@/lib/utils";
import { SEG_TRACK, segButton } from "@/components/ui/segmented";
import { tr, currentLocale, localDecimal } from "@/i18n/core";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SectionCard } from "@/components/kpi";
import { useAppState, useDerived, useSave } from "@/lib/app";
import { fmtEur, subsidioPrevisto } from "@shared/calc";

const nomeMes = (m: number) => new Date(2024, m - 1, 1).toLocaleDateString(currentLocale(), { month: "long" });

/** Definições › Cálculo: como entram os subsídios de férias e de Natal. */
export function SubsidiosSettings() {
  const { data } = useAppState();
  const d = useDerived(data);
  const save = useSave();
  if (!data || !d) return null;
  const s = data.settings;
  // o último mês com salário serve de exemplo para «um salário líquido»
  const base = [...d.allComputed].reverse().find((x) => x.net > 0)?.month;
  const porMes = base ? Array.from({ length: 12 }, (_, i) => subsidioPrevisto({ ...base, month: i + 1 }, s)) : [];
  const maior = Math.max(...porMes, 1);
  const escolheMes = (campo: "subsidyHolidayMonth" | "subsidyXmasMonth", meses: number[], label: string) => (
    <div className="space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Select value={String(s[campo])} onValueChange={(v) => save.settings.mutate({ [campo]: Number(v) })}>
        <SelectTrigger className="h-9 text-sm" aria-label={label} data-testid={`select-${campo}`}><SelectValue /></SelectTrigger>
        <SelectContent>{meses.map((m) => <SelectItem key={m} value={String(m)}>{nomeMes(m)}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );

  return (
    <SectionCard title={tr("subsidios.titulo")} description={tr("subsidios.desc")}>
      <div className="space-y-3" data-testid="subsidios-settings">
        <div className={cn(SEG_TRACK, "flex-wrap")}>
          {(["nenhum", "inteiro", "duodecimos"] as const).map((m) => (
            <button key={m} type="button" className={segButton(s.subsidyMode === m)} aria-pressed={s.subsidyMode === m} onClick={() => save.settings.mutate({ subsidyMode: m })} data-testid={`subsidio-modo-${m}`}>{tr(`subsidios.modo_${m}`)}</button>
          ))}
        </div>
        {s.subsidyMode !== "nenhum" && (
          <>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{tr("subsidios.valor")}</span>
              <Input key={s.subsidyValue} defaultValue={localDecimal(String(s.subsidyValue))} inputMode="decimal" className="tnum h-9 w-40 text-sm" data-testid="input-subsidy-value"
                onBlur={(e) => { const v = Number(e.target.value.replace(",", ".")); if (Number.isFinite(v) && v >= 0 && v !== s.subsidyValue) save.settings.mutate({ subsidyValue: v }); }} />
            </label>
            {s.subsidyMode === "inteiro" && (
              <div className="grid gap-3 sm:grid-cols-2">
                {escolheMes("subsidyHolidayMonth", [1, 2, 3, 4, 5, 6, 7, 8], tr("subsidios.ferias"))}
                {escolheMes("subsidyXmasMonth", [10, 11, 12], tr("subsidios.natal"))}
              </div>
            )}
            {porMes.length > 0 && (
              <>
                <div className="flex h-16 items-end gap-1" aria-hidden="true">
                  {porMes.map((v, i) => (
                    <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5">
                      <span className="w-full rounded-sm bg-primary" style={{ height: Math.round((v / maior) * 44) }} />
                      <span className="text-[10px] text-muted-foreground">{nomeMes(i + 1).slice(0, 1).toUpperCase()}</span>
                    </div>
                  ))}
                </div>
                <p className="text-sm" data-testid="subsidios-total">{tr("subsidios.total_ano", { valor: fmtEur(porMes.reduce((a, v) => a + v, 0)) })}</p>
              </>
            )}
            <p className="text-xs text-muted-foreground">{tr("subsidios.sugestao")}</p>
          </>
        )}
      </div>
    </SectionCard>
  );
}
