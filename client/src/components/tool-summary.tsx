import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Lista branca com um valor por linha: nome à esquerda, valor à direita. */
export function SummaryRows({ stats, className }: { stats: { label: string; value: string }[]; className?: string }) {
  return (
    <dl className={cn("mt-2 divide-y divide-border rounded-xl bg-card px-3", className)}>
      {stats.map((s) => (
        <div key={s.label} className="flex items-baseline justify-between gap-3 py-2">
          <dt className="min-w-0 wrap-break-word text-[13px] text-muted-foreground">{s.label}</dt>
          <dd className="tnum min-w-0 wrap-break-word text-right text-[13px] font-bold" style={{ whiteSpace: "normal" }}>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Topo azul claro, igual em todas as ferramentas do Plano do mês: nome, ação, valor principal e três números, um por linha. */
export function ToolSummary({ icon: Icon, title, action, label, value, valueClass, valueTestId, stats, children }: {
  icon: LucideIcon;
  title: string;
  action?: React.ReactNode;
  label: string;
  value: string;
  valueClass?: string;
  valueTestId?: string;
  stats: { label: string; value: string }[];
  /** Blocos extra, por baixo dos números. */
  children?: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-primary/20 bg-accent p-3.5 sm:p-4" data-testid="tool-summary">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-bold">
          <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0 wrap-break-word">{title}</span>
        </h2>
        {action}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{label}</p>
      <p className={cn("tnum text-3xl font-bold", valueClass)} data-testid={valueTestId}>{value}</p>
      <SummaryRows stats={stats} />
      {children}
    </section>
  );
}
