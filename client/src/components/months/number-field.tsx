import { useEffect, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Aceita dígitos, "," e "." enquanto o utilizador escreve; rejeita mais de um separador decimal. */
export function isValidDecimalDraft(raw: string): boolean {
  if (raw === "") return true;
  return /^\d*[.,]?\d*$/.test(raw);
}

/** Converte um rascunho de texto (com "," ou ".") num número válido, ou null se inválido/vazio. */
export function parseDecimalDraft(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const normalized = trimmed.replace(",", ".");
  if (!/^\d*\.?\d*$/.test(normalized)) return null;
  if (normalized === "." || normalized === "") return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export function formatNumberForInput(value: number): string {
  if (!Number.isFinite(value)) return "0";
  // evita notação científica e zeros redundantes, mantendo precisão razoável
  return String(Math.round(value * 100) / 100);
}

export function NumberField({
  label,
  value,
  onChange,
  suffix = "€",
  step = 0.01,
  testId,
  hint,
  allowNegative = false,
  row = false,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  suffix?: string;
  step?: number;
  testId?: string;
  hint?: string;
  allowNegative?: boolean;
  /** nome à esquerda e valor à direita, como numa linha de recibo */
  row?: boolean;
  disabled?: boolean;
}) {
  // Mantém o valor como string enquanto o utilizador digita, para permitir vazio,
  // apagar o "0" inicial e usar "," ou "." como separador decimal sem conversão a cada tecla.
  const [draft, setDraft] = useState<string>(() => formatNumberForInput(value));
  const [focused, setFocused] = useState(false);

  // Sincroniza o rascunho com o valor externo quando o campo não está a ser editado
  // (ex.: ao abrir o editor com outro registo, ou após um guardar bem-sucedido).
  useEffect(() => {
    if (!focused) setDraft(formatNumberForInput(value));
  }, [value, focused]);

  const commit = (raw: string) => {
    if (raw === "") {
      onChange(0);
      return;
    }
    const parsed = parseDecimalDraft(raw);
    if (parsed === null) {
      setDraft(formatNumberForInput(value));
      return;
    }
    const final = !allowNegative && parsed < 0 ? 0 : parsed;
    onChange(final);
    setDraft(formatNumberForInput(final));
  };

  const id = useId();
  const input = (
    <div className={row ? "relative w-40 shrink-0" : "relative"}>
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        value={draft}
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onChange={(e) => {
          const raw = e.target.value;
          if (!isValidDecimalDraft(raw)) return;
          setDraft(raw);
          // Keep the form current even when a mobile keyboard does not blur
          // before the footer's save action. The raw draft stays visible.
          const parsed = parseDecimalDraft(raw);
          if (parsed !== null) onChange(!allowNegative && parsed < 0 ? 0 : parsed);
        }}
        onBlur={(e) => {
          setFocused(false);
          commit(e.target.value);
        }}
        className={row ? "tnum h-9 pr-10 text-right text-sm" : "tnum h-9 pr-8 text-sm"}
        data-testid={testId}
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
        {suffix}
      </span>
    </div>
  );
  if (row) {
    return (
      <div className="flex items-center justify-between gap-3 py-2">
        <div className="min-w-0">
          <Label htmlFor={id} className="text-sm">{label}</Label>
          {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
        </div>
        {input}
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      {input}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
