import { useCallback, useState, type ReactNode } from "react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { categoryKey } from "@shared/calc";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";

export type PickOption = { value: string; label: string; Icon: LucideIcon };

/**
 * Campo que abre, ali mesmo, uma lista com pesquisa: primeiro as três usadas mais recentemente,
 * depois todas. Se o nome escrito não existir, `create` mostra como o criar.
 */
export function SearchPicker({ label, value, options, recent, onChange, placeholder, create, testId }: {
  label: string;
  value: string;
  options: PickOption[];
  recent: string[];
  onChange: (value: string) => void;
  placeholder: string;
  create: (name: string, close: () => void) => ReactNode;
  testId: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const close = () => { setOpen(false); setQuery(""); };
  const selected = options.find((o) => o.value === value);
  const name = query.trim();
  const found = name ? options.filter((o) => categoryKey(o.label).includes(categoryKey(name))) : [...options].sort((a, b) => a.label.localeCompare(b.label));
  const exists = options.some((o) => categoryKey(o.label) === categoryKey(name));
  const recentOptions = recent.flatMap((v) => options.find((o) => o.value === v) ?? []).slice(0, 3);
  const pick = (v: string) => { onChange(v); close(); };
  const row = (o: PickOption, group: string) => (
    <button key={`${group}-${o.value}`} type="button" aria-pressed={o.value === value} onClick={() => pick(o.value)} data-testid={group === "all" ? `${testId}-${o.value}` : undefined}
      className="flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-sm hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">
      <o.Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="min-w-0 flex-1 wrap-break-word">{o.label}</span>
      {o.value === value && <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />}
    </button>
  );
  const heading = (text: string) => <p className="px-2.5 pt-2 text-xs text-muted-foreground">{text}</p>;
  const Icon = selected?.Icon;
  const reveal = useCallback((el: HTMLDivElement | null) => el?.scrollIntoView({ block: "nearest" }), []);

  return (
    <div className="grid gap-1.5">
      <span className="text-xs text-muted-foreground" aria-hidden="true">{label}</span>
      <button type="button" aria-expanded={open} aria-label={`${label}: ${selected?.label ?? (value || tr("picker.escolher"))}`} onClick={() => (open ? close() : setOpen(true))} data-testid={testId}
        className="flex h-10 w-full items-center gap-2 rounded-md border border-input bg-background px-3 text-left text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
        <span className={cn("min-w-0 flex-1 truncate", !selected && !value && "text-muted-foreground")}>{selected?.label ?? (value || tr("picker.escolher"))}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        // numa janela que desliza, a lista aberta fica logo à vista
        <div ref={reveal} className="rounded-lg border border-border p-1.5">
          <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-10" data-testid={`${testId}-search`}
            // Enter escolhe a primeira que aparece; nunca grava o formulário
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (name && found[0]) pick(found[0].value); } }} />
          <div className="mt-1 max-h-52 overflow-y-auto">
            {!name && recentOptions.length > 0 && options.length > 3 && (
              <>
                {heading(tr("picker.recentes"))}
                {recentOptions.map((o) => row(o, "recent"))}
                {heading(tr("picker.todas"))}
              </>
            )}
            {found.map((o) => row(o, "all"))}
            {name && !exists && create(name, close)}
          </div>
        </div>
      )}
    </div>
  );
}

/** Os valores usados há menos tempo primeiro, sem repetidos. */
export function recentFirst<T extends { id: number; date: string }>(rows: readonly T[], valueOf: (row: T) => string): string[] {
  return Array.from(new Set([...rows].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).map(valueOf).filter(Boolean)));
}
