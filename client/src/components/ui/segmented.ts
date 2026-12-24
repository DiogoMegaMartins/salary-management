import { cn } from "@/lib/utils";

/** Botões de escolha: calha cinzenta com a opção ativa em destaque. */
export const SEG_TRACK = "inline-flex rounded-[10px] bg-muted p-[3px]";
export const SEG_ITEM =
  "relative cursor-pointer rounded-lg px-3.5 py-1.5 text-sm has-checked:bg-card has-checked:font-semibold has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-ring pointer-coarse:py-2.5";
/** O mesmo visual quando cada opção é um <button>. */
export const segButton = (active: boolean, className?: string) =>
  cn(
    "min-h-8 rounded-lg px-3 py-1 text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 pointer-coarse:min-h-10",
    active ? "bg-card font-semibold text-foreground shadow-sm" : "text-foreground hover:bg-card/50",
    className,
  );
