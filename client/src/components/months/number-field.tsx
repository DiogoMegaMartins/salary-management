import { useEffect, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseAmount } from "@shared/assistant";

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

/**
 * Rascunho de um valor em euros. Como nas despesas, o ponto separa milhares («1.450» são mil quatrocentos e cinquenta)
 * e a vírgula separa os cêntimos. Com `allowNegative` aceita um «-» no início (saídas).
 */
export function isValidEuroDraft(raw: string, allowNegative = false): boolean {
  return (allowNegative ? /^-?[\d.,]*$/ : /^[\d.,]*$/).test(raw);
}

/** Lê um valor em euros escrito à mão: a mesma regra das despesas (parseAmount), mas aceitando 0 e, se pedido, valores negativos. */
export function parseEuroDraft(raw: string, allowNegative = false): number | null {
  let t = raw.trim().replace(/\s+/g, "");
  let sign = 1;
  if (allowNegative && t.startsWith("-")) { sign = -1; t = t.slice(1); }
  if (t === "") return null;
  if (/^0+([.,]0*)?$/.test(t)) return 0;
  // «0,925» e «0.925» são sempre decimais (não há milhares abaixo de 1)
  if (/^0[.,]\d+$/.test(t)) return sign * Math.round(Number(t.replace(",", ".")) * 100) / 100;
  const n = parseAmount(t);
  return n === null ? null : sign * n;
}

/** Texto de um número para um campo: sem notação científica nem zeros a mais. `decimals` = 2 para euros, 4 para percentagens e taxas. */
export function formatNumberForInput(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "0";
  const f = 10 ** decimals;
  return String(Math.round(value * f) / f);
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
  // valores em euros leem-se como nas despesas; percentagens e taxas guardam 4 casas (22,3333 %), para não mudarem ao sair do campo
  const euros = suffix === "€";
  const decimals = suffix === "%" ? 4 : 2;
  const valid = (raw: string) => (euros ? isValidEuroDraft(raw, allowNegative) : isValidDecimalDraft(raw));
  const read = (raw: string) => (euros ? parseEuroDraft(raw, allowNegative) : parseDecimalDraft(raw));
  const [draft, setDraft] = useState<string>(() => formatNumberForInput(value, decimals));
  const [focused, setFocused] = useState(false);

  // Sincroniza o rascunho com o valor externo quando o campo não está a ser editado
  // (ex.: ao abrir o editor com outro registo, ou após um guardar bem-sucedido).
  useEffect(() => {
    if (!focused) setDraft(formatNumberForInput(value, decimals));
  }, [value, focused, decimals]);

  const commit = (raw: string) => {
    if (raw === "") {
      onChange(0);
      return;
    }
    // sem mudanças no texto, nada se grava (um valor com mais casas do que as mostradas não pode ser arredondado só por sair do campo)
    if (raw === formatNumberForInput(value, decimals)) return;
    const parsed = read(raw);
    if (parsed === null) {
      setDraft(formatNumberForInput(value, decimals));
      return;
    }
    const final = !allowNegative && parsed < 0 ? 0 : parsed;
    onChange(final);
    setDraft(formatNumberForInput(final, decimals));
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
          if (!valid(raw)) return;
          setDraft(raw);
          // Keep the form current even when a mobile keyboard does not blur
          // before the footer's save action. The raw draft stays visible.
          const parsed = read(raw);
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
