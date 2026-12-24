import type { ReactNode } from "react";

/**
 * SM-011: conteúdo estático do centro de ajuda. Escrito em português de
 * Portugal, sem dados pessoais nem exemplos reais. As fórmulas aqui
 * apresentadas espelham exatamente `shared/calc.ts` — qualquer alteração ao
 * cálculo deve ser replicada aqui.
 */
export type HelpSection = {
  slug: string;
  title: string;
  group: string;
  keywords?: string[];
  body: ReactNode;
};

export const P = ({ children }: { children: ReactNode }) => <p className="leading-relaxed text-sm text-foreground/90">{children}</p>;
export const H3 = ({ children }: { children: ReactNode }) => <h3 className="mt-5 text-sm font-semibold">{children}</h3>;
export const UL = ({ children }: { children: ReactNode }) => <ul className="ml-4 list-disc space-y-1.5 text-sm text-foreground/90">{children}</ul>;
export const OL = ({ children, start }: { children: ReactNode; start?: number }) => <ol start={start} className="ml-4 list-decimal space-y-1.5 text-sm text-foreground/90">{children}</ol>;
export const CODE = ({ children }: { children: ReactNode }) => (
  <pre tabIndex={0} className="mt-2 overflow-x-auto rounded-md border border-border bg-muted/50 p-3 text-xs leading-relaxed tnum focus-visible:outline-2 focus-visible:outline-ring">
    <code>{children}</code>
  </pre>
);
export const KBD = ({ children }: { children: ReactNode }) => (
  <code className="rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium">{children}</code>
);
