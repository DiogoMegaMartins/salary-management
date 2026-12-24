import { tr } from "@/i18n/core";

/** Escolha de um valor numa lista curta e ordenada com botões − e +, sem abrir lista. */
export function Stepper<T extends string | number>({ options, value, onChange, label, testId, disabled }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  testId: string;
  disabled?: boolean;
}) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  const button = (step: -1 | 1) => (
    <button
      type="button"
      className="w-9 self-stretch bg-muted text-lg leading-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-40 pointer-coarse:w-10"
      aria-label={tr(step < 0 ? "stepper.anterior" : "stepper.seguinte", { nome: label })}
      disabled={disabled || !options[i + step]}
      onClick={() => onChange(options[i + step].value)}
      data-testid={`${testId}-${step < 0 ? "menos" : "mais"}`}
    >
      {step < 0 ? "−" : "+"}
    </button>
  );
  return (
    <div role="group" aria-label={label} className="inline-flex h-9 shrink-0 items-stretch overflow-hidden rounded-[10px] border border-input bg-background pointer-coarse:h-11" data-testid={testId}>
      {button(-1)}
      <output className="grid min-w-16 place-items-center whitespace-nowrap px-1.5 text-[13px] font-semibold" data-testid={`${testId}-valor`}>{options[i]?.label}</output>
      {button(1)}
    </div>
  );
}
