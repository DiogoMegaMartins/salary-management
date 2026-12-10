import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { APP_VERSION } from "@shared/version";
import { tr } from "@/i18n/core";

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

/**
 * Passos numerados com um excerto do ecrã ao lado (por baixo no telemóvel). O excerto é um desenho feito com
 * `ScreenFrame` e companhia, não uma fotografia: não fica desatualizado com o tema nem com o idioma.
 */
export function StepsWithScreen({ steps, caption, children }: { steps: ReactNode[]; caption: string; children: ReactNode }) {
  return (
    <div className="grid gap-4 rounded-xl border border-border bg-muted/30 p-3 sm:p-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-start" data-testid="help-steps-screen">
      <ol className="space-y-3 text-sm text-foreground/90">
        {steps.map((st, i) => (
          <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-2.5">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
            <span className="pt-0.5">{st}</span>
          </li>
        ))}
      </ol>
      <figure className="min-w-0 space-y-1.5">
        <div aria-hidden="true" className="relative">{children}</div>
        <figcaption className="text-xs text-muted-foreground">{caption}</figcaption>
      </figure>
    </div>
  );
}

/**
 * Passos com um desenho por passo: o texto à esquerda e o desenho do ecrã desse passo à direita (por baixo no telemóvel),
 * ligados por uma linha. Cada passo é `{ text, screen }`.
 */
export function StepsEach({ steps, caption }: { steps: { text: ReactNode; screen: ReactNode }[]; caption?: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 px-3 pb-1 pt-3 sm:px-4" data-testid="help-steps-each">
      <ol className="text-sm text-foreground/90">
        {steps.map((st, i) => (
          <li key={i} className="relative grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2.5 pb-4">
            {i < steps.length - 1 && <span aria-hidden="true" className="absolute bottom-0.5 left-3 top-7 w-0.5 -translate-x-1/2 bg-border" />}
            <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
            <div className="grid min-w-0 gap-2 md:grid-cols-2 md:items-start">
              <span className="pt-0.5">{st.text}</span>
              <div aria-hidden="true" className="min-w-0"><ScreenFrame>{st.screen}</ScreenFrame></div>
            </div>
          </li>
        ))}
      </ol>
      {caption && <p className="pb-3 text-xs text-muted-foreground">{caption}</p>}
    </div>
  );
}

/** Moldura do desenho do ecrã. */
export const ScreenFrame = ({ children }: { children: ReactNode }) => <div className="relative space-y-1.5 rounded-xl border border-border bg-background p-2.5 text-xs">{children}</div>;
/** Uma linha do desenho (um mês, uma categoria…). */
export const ScreenRow = ({ children, soft }: { children: ReactNode; soft?: boolean }) => <div className={cn("flex items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-border px-2.5 py-1.5", soft ? "bg-muted/60 opacity-70" : "bg-card")}>{children}</div>;
/** Um botão desenhado; `hot` é o que o passo manda carregar. */
export const ScreenBtn = ({ children, hot }: { children: ReactNode; hot?: boolean }) => <span className={cn("inline-flex shrink-0 items-center rounded-md border px-2 py-1 font-medium", hot ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>{children}</span>;
/** Etiqueta pequena do desenho. */
export const ScreenChip = ({ children, ok }: { children: ReactNode; ok?: boolean }) => <span className={cn("inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", ok ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}>{children}</span>;
/** Número do passo posto sobre o desenho. */
export const ScreenPin = ({ n, className }: { n: number; className?: string }) => <span className={cn("absolute grid h-5 w-5 place-items-center rounded-full bg-warning text-[11px] font-bold text-background ring-2 ring-warning/30", className)}>{n}</span>;

/** Separadores desenhados; `on` é o índice do ativo. */
export const ScreenTabs = ({ tabs, on }: { tabs: string[]; on: number }) => (
  <div className="flex flex-wrap gap-0.5 rounded-lg bg-muted p-0.5">
    {tabs.map((t, i) => <span key={t} className={cn("flex-auto rounded-md px-1.5 py-1 text-center text-[11px] font-semibold", i === on ? "bg-card text-primary shadow-sm" : "text-muted-foreground")}>{t}</span>)}
  </div>
);
/** Campo desenhado: nome à esquerda, valor à direita. */
export const ScreenField = ({ label, value }: { label: string; value: string }) => <div className="flex items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-2.5 py-1.5 text-muted-foreground"><span>{label}</span><span className="truncate">{value}</span></div>;
/** Interruptor desenhado. */
export const ScreenSwitch = ({ on }: { on?: boolean }) => <span className={cn("relative inline-block h-[18px] w-[30px] shrink-0 rounded-full", on ? "bg-primary" : "bg-border")}><span className={cn("absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white", on ? "left-4" : "left-0.5")} /></span>;
/** Barra de progresso desenhada (percentagem). */
export const ScreenBar = ({ pct }: { pct: number }) => <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>;

/** Diagrama simples da arquitetura; usa as cores do tema para funcionar em claro e escuro. */
export function ArchitectureDiagram() {
  const box = { fill: "hsl(var(--card))", stroke: "hsl(var(--border))", strokeWidth: 1.5 } as const;
  const pill = { fill: "hsl(var(--muted))", stroke: "none" } as const;
  const accent = { stroke: "hsl(var(--primary))", strokeWidth: 2, fill: "none" } as const;
  const label = { fill: "currentColor", fontSize: 13 } as const;
  const title = { fill: "currentColor", fontSize: 14, fontWeight: 600 } as const;
  const small = { fill: "hsl(var(--muted-foreground))", fontSize: 12 } as const;
  return (
    <figure className="mt-3 text-foreground">
      <svg viewBox="0 0 720 350" role="img" aria-labelledby="arq-titulo arq-desc" className="h-auto w-full">
        <title id="arq-titulo">{tr("help.diag.titulo")}</title>
        <desc id="arq-desc">{tr("help.diag.desc")}</desc>
        <defs>
          <marker id="arq-seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="hsl(var(--primary))" />
          </marker>
        </defs>

        <rect x="10" y="10" width="290" height="250" rx="10" {...box} />
        <text x="26" y="34" {...title}>{tr("help.diag.navegador")}</text>
        <rect x="26" y="48" width="258" height="34" rx="6" {...pill} />
        <text x="38" y="70" {...label}>{tr("help.diag.interface")}</text>
        <rect x="26" y="90" width="258" height="34" rx="6" {...pill} />
        <text x="38" y="112" {...label}>{tr("help.diag.calculos")}</text>
        <rect x="26" y="132" width="258" height="34" rx="6" {...pill} />
        <text x="38" y="154" {...label}>{tr("help.diag.offline")}</text>
        <rect x="26" y="174" width="258" height="34" rx="6" {...pill} />
        <text x="38" y="196" {...label}>{tr("help.diag.ficheiros")}</text>
        <text x="26" y="236" {...small}>{tr("help.diag.semdados")}</text>

        <rect x="420" y="10" width="290" height="160" rx="10" {...box} />
        <text x="436" y="34" {...title}>{tr("help.diag.servidor")}</text>
        <rect x="436" y="48" width="258" height="34" rx="6" {...pill} />
        <text x="448" y="70" {...label}>{tr("help.diag.codigo")}</text>
        <rect x="436" y="90" width="258" height="34" rx="6" {...pill} />
        <text x="448" y="112" {...label}>{tr("help.diag.validacao")}</text>
        <rect x="436" y="132" width="258" height="26" rx="6" {...pill} />
        <text x="448" y="150" {...label}>{tr("help.diag.regras")}</text>

        <rect x="420" y="210" width="290" height="100" rx="10" {...box} />
        <text x="436" y="234" {...title}>{tr("help.diag.bd")}</text>
        <text x="436" y="262" {...label}>{tr("help.diag.dados")}</text>
        <text x="436" y="286" {...label}>{tr("help.diag.copias")}</text>

        <path d="M300 70 H416" {...accent} markerEnd="url(#arq-seta)" />
        <text x="308" y="62" {...small}>{tr("help.diag.pedidos")}</text>
        <path d="M416 120 H300" {...accent} markerEnd="url(#arq-seta)" />
        <text x="318" y="138" {...small}>{tr("help.diag.respostas")}</text>
        <path d="M300 158 H416" {...accent} strokeDasharray="5 4" markerEnd="url(#arq-seta)" />
        <text x="308" y="180" {...small}>{tr("help.diag.lote")}</text>
        <path d="M565 170 V206" {...accent} markerEnd="url(#arq-seta)" />

        <rect x="10" y="280" width="290" height="60" rx="10" {...box} />
        <text x="26" y="304" {...title}>{tr("help.diag.formulas")}</text>
        <text x="26" y="324" {...small}>{tr("help.diag.mesmocodigo")}</text>
      </svg>
      <figcaption className="mt-2 text-xs text-muted-foreground">{tr("help.diag.legenda")}</figcaption>
    </figure>
  );
}


export const HELP_VERSION = APP_VERSION;
export const HELP_UPDATED_AT = "2026-12-10";
