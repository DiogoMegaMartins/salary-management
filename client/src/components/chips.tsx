import { cn } from "@/lib/utils";

/** Escolha rápida numa linha de etiquetas (quebra para a linha de baixo, nunca desliza). */
export function Chips<T extends string>({ label, value, options, onChange, testId }: { label: string; value: T | ""; options: readonly { value: T; label: string }[]; onChange: (v: T) => void; testId?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label} data-testid={testId}>
      {options.map((o) => (
        <button
          key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value} data-testid={testId ? `${testId}-${o.value}` : undefined}
          className={cn("min-h-9 rounded-full border px-3 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11", value === o.value ? "border-primary bg-primary/10 font-semibold text-primary" : "border-border bg-card hover:bg-muted/60")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** O valor em grande, ao centro, no topo de uma janela de registo. */
export function BigValue({ label, value, onChange, testId, autoFocus }: { label: string; value: string; onChange: (v: string) => void; testId?: string; autoFocus?: boolean }) {
  return (
    <div className="flex items-baseline justify-center gap-1.5 border-b-2 border-primary pb-1">
      <input
        inputMode="decimal" autoFocus={autoFocus} aria-label={label} placeholder="0,00" value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId}
        // a largura acompanha o que se escreve, para o número ficar mesmo ao centro
        style={{ width: `${Math.max(3.5, [...(value || "0,00")].reduce((w, c) => w + (/\d/.test(c) ? 1 : 0.45), 0.3))}ch` }}
        className="tnum min-w-0 max-w-full border-0 bg-transparent text-center text-4xl! font-bold outline-hidden placeholder:text-muted-foreground/60"
      />
      <span className="text-2xl text-muted-foreground" aria-hidden="true">€</span>
    </div>
  );
}

/** «1 234,5» → 1234.5; vazio ou inválido → null. */
export const parseValue = (s: string) => {
  const t = s.replace(/\s/g, "").replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
};
