import { AppInfo } from "@/components/data-tools";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useParams, useLocation } from "wouter";
import { Search, Printer, Download, Link2, Check, ArrowLeft, ArrowRight, Rocket, LayoutGrid, Smartphone, BookOpen, Split, PlusCircle, Flag, Save, Lock, WifiOff } from "lucide-react";
import { AppShell } from "@/components/layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { HELP_SECTIONS, HELP_VERSION, HELP_UPDATED_AT } from "@/lib/help-content";

function highlightRanges(text: string, query: string): { text: string; match: boolean }[] {
  if (!query.trim()) return [{ text, match: false }];
  const q = query.trim().toLowerCase();
  const lower = text.toLowerCase();
  const parts: { text: string; match: boolean }[] = [];
  let i = 0;
  while (i < text.length) {
    const idx = lower.indexOf(q, i);
    if (idx === -1) {
      parts.push({ text: text.slice(i), match: false });
      break;
    }
    if (idx > i) parts.push({ text: text.slice(i, idx), match: false });
    parts.push({ text: text.slice(idx, idx + q.length), match: true });
    i = idx + q.length;
  }
  return parts;
}

function Highlight({ text, query }: { text: string; query: string }) {
  const parts = highlightRanges(text, query);
  return (
    <>
      {parts.map((p, i) =>
        p.match ? (
          <mark key={i} className="rounded-sm bg-primary/25 px-0.5 text-foreground">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/** Extrai texto simples de um ReactNode, para pesquisa full-text. */
function extractText(node: any): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join(" ");
  if (node.props?.children != null) return extractText(node.props.children);
  return "";
}

const GROUP_META: Record<string, { icon: ReactNode; text: string }> = {
  "Introdução": { icon: <Rocket className="h-4 w-4" />, text: "Para quem está a começar." },
  "Áreas da aplicação": { icon: <LayoutGrid className="h-4 w-4" />, text: "Cada página do menu, explicada." },
  "Telemóvel e offline": { icon: <Smartphone className="h-4 w-4" />, text: "Usar fora do computador e sem rede." },
  "Referência": { icon: <BookOpen className="h-4 w-4" />, text: "Para consultar quando for preciso." },
};

/** Tarefas mais comuns: passos curtos e a ligação para o artigo completo. */
const TASKS: { icon: ReactNode; title: string; text: string; steps: string[]; slug: string }[] = [
  { icon: <Split className="h-4 w-4" />, title: "Dividir o meu salário", text: "Parcelas, percentagens e o que sobra", slug: "parcelas-e-metas",
    steps: ["Abre «Plano do mês» no menu e confirma o passo «Quanto entra».", "Em «Para onde vai», define o valor (€) ou a percentagem (%) de cada parcela.", "Vê o «Por distribuir»: deve chegar a 0 €. Se sobrar, usa «Distribuir o que sobra»."] },
  { icon: <PlusCircle className="h-4 w-4" />, title: "Registar uma despesa", text: "Em poucos segundos", slug: "despesas-e-categorias",
    steps: ["No modo Básico, carrega em «Registar despesa». No Detalhado, abre «Despesas».", "Escreve o valor e escolhe a categoria.", "Confirma. Se te enganares, usa «Desfazer» logo a seguir."] },
  { icon: <Flag className="h-4 w-4" />, title: "Criar e acompanhar uma meta", text: "Férias, emergência, entrada de casa", slug: "plataformas-e-metas-avancadas",
    steps: ["Em Organizar, abre «Parcelas e metas» e define o objetivo e o prazo da meta.", "Acrescenta submetas, se quiseres dividir o objetivo.", "No Início, no cartão «Metas», escolhe a meta para ver o ritmo e as submetas."] },
  { icon: <Save className="h-4 w-4" />, title: "Fazer uma cópia de segurança", text: "Exportar, guardar e restaurar", slug: "dados-e-backups",
    steps: ["Abre Definições › Backups e importação.", "Carrega em «Exportar JSON» e guarda o ficheiro num sítio teu.", "Para repor, usa a importação e escolhe esse ficheiro (substitui os dados atuais, depois de confirmares)."] },
  { icon: <WifiOff className="h-4 w-4" />, title: "Usar sem internet", text: "Cópia cifrada neste dispositivo", slug: "modo-offline",
    steps: ["Abre a app no teu endereço HTTPS e define um código de acesso em Definições.", "Em Definições › Segurança, toca em «Preparar este dispositivo».", "Sem rede, entra com esse código. Não prepares dispositivos partilhados."] },
  { icon: <Lock className="h-4 w-4" />, title: "Entrar e recuperar o acesso", text: "Email, palavra-passe e código de emergência", slug: "privacidade-e-seguranca",
    steps: ["Entra com o email e a palavra-passe da tua conta (a sessão dura 24 horas).", "Se te esqueceste, usa «Esqueci-me» e o código de emergência guardado no Cloudflare.", "Em Definições › Segurança geres as pessoas com acesso."] },
];

function slugify(t: string) {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
}

export default function HelpPage() {
  const params = useParams<{ slug?: string }>();
  const [, navigate] = useLocation();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [taskOpen, setTaskOpen] = useState(0);
  const [toc, setToc] = useState<{ id: string; text: string }[]>([]);
  const articleRef = useRef<HTMLElement>(null);
  const sectionsWithText = useMemo(() => HELP_SECTIONS.map((s) => ({ ...s, plainText: extractText(s.body) })), []);
  const index = sectionsWithText.findIndex((s) => s.slug === params.slug);
  const active = index >= 0 ? sectionsWithText[index] : null;

  const groups = useMemo(() => {
    const order: string[] = [];
    const byGroup = new Map<string, typeof sectionsWithText>();
    for (const s of sectionsWithText) {
      if (!byGroup.has(s.group)) { byGroup.set(s.group, []); order.push(s.group); }
      byGroup.get(s.group)!.push(s);
    }
    return order.map((g) => ({ group: g, items: byGroup.get(g)! }));
  }, [sectionsWithText]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return sectionsWithText.filter((s) => s.title.toLowerCase().includes(q) || s.plainText.toLowerCase().includes(q) || s.keywords?.some((k) => k.toLowerCase().includes(q)));
  }, [query, sectionsWithText]);

  // "Nesta página": os subtítulos do artigo, com âncoras
  useEffect(() => {
    const root = articleRef.current;
    if (!root) { setToc([]); return; }
    const used = new Set<string>();
    const items = Array.from(root.querySelectorAll("h3")).map((h, i) => {
      let id = slugify(h.textContent ?? "") || `secao-${i}`;
      while (used.has(id)) id += "-x";
      used.add(id);
      h.id = id;
      h.classList.add("scroll-mt-24");
      return { id, text: h.textContent ?? "" };
    });
    setToc(items);
    window.scrollTo({ top: 0 });
  }, [params.slug]);

  const copyLink = (slug: string) => {
    const url = `${window.location.origin}${window.location.pathname}#/ajuda/${slug}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(slug);
    setTimeout(() => setCopied(null), 1500);
  };
  const exportMarkdown = () => {
    const md: string[] = ["# Ajuda e documentação — Personal Salary Management", "", `Versão ${HELP_VERSION} · atualizado em ${HELP_UPDATED_AT}`, ""];
    for (const g of groups) {
      md.push(`## ${g.group}`, "");
      for (const s of g.items) md.push(`### ${s.title}`, "", s.plainText, "");
    }
    const blob = new Blob([md.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ajuda-personal-salary-management.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const actions = (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" className="gap-1.5" onClick={exportMarkdown} data-testid="button-export-help"><Download className="h-3.5 w-3.5" />Exportar</Button>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => window.print()} data-testid="button-print-help"><Printer className="h-3.5 w-3.5" />Imprimir</Button>
    </div>
  );

  // ---------- artigo ----------
  if (active) {
    const prev = index > 0 ? sectionsWithText[index - 1] : null;
    const next = index < sectionsWithText.length - 1 ? sectionsWithText[index + 1] : null;
    return (
      <AppShell title="Ajuda e documentação" subtitle={<AppInfo updatedAt={HELP_UPDATED_AT} />} actions={actions}>
        <div className="mx-auto w-full max-w-5xl" data-testid="help-content">
          <nav aria-label="Caminho" className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground print:hidden">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate("/ajuda")} data-testid="button-help-back"><ArrowLeft className="h-3.5 w-3.5" />Ajuda</Button>
            <span aria-hidden>›</span><span>{active.group}</span><span aria-hidden>›</span><span className="text-foreground">{active.title}</span>
          </nav>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_200px]">
            <div className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 id={active.slug} className="min-w-0 wrap-break-word text-xl font-semibold tracking-tight">{active.title}</h2>
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground print:hidden" onClick={() => copyLink(active.slug)} aria-label="Copiar hiperligação para esta secção" data-testid="button-copy-section-link">
                  {copied === active.slug ? <Check className="h-4 w-4 text-primary" /> : <Link2 className="h-4 w-4" />}
                </Button>
              </div>
              <article ref={articleRef} className="min-w-0 max-w-2xl wrap-anywhere">{active.body}</article>
              <div className="mt-8 grid max-w-2xl gap-3 print:hidden sm:grid-cols-2">
                {prev ? <button type="button" onClick={() => navigate(`/ajuda/${prev.slug}`)} className="rounded-lg border border-card-border bg-card p-3 text-left hover:border-primary" data-testid="button-help-prev"><span className="block text-xs text-muted-foreground">Anterior</span><span className="text-sm font-medium">{prev.title}</span></button> : <span />}
                {next ? <button type="button" onClick={() => navigate(`/ajuda/${next.slug}`)} className="rounded-lg border border-card-border bg-card p-3 text-left hover:border-primary sm:text-right" data-testid="button-help-next"><span className="block text-xs text-muted-foreground">Seguinte</span><span className="text-sm font-medium">{next.title}</span></button> : <span />}
              </div>
            </div>
            {toc.length > 1 && (
              <nav aria-label="Nesta página" className="hidden self-start lg:sticky lg:top-2 lg:block print:hidden" data-testid="help-toc">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nesta página</p>
                <ul className="space-y-1.5 border-l border-border pl-3 text-sm">
                  {toc.map((t) => (
                    <li key={t.id}><button type="button" className="text-left text-muted-foreground hover:text-primary" onClick={() => document.getElementById(t.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}>{t.text}</button></li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        </div>
      </AppShell>
    );
  }

  // ---------- entrada da Ajuda ----------
  const task = TASKS[taskOpen];
  const taskSection = sectionsWithText.find((s) => s.slug === task.slug);
  return (
    <AppShell title="Ajuda e documentação" subtitle={<AppInfo updatedAt={HELP_UPDATED_AT} />} actions={actions}>
      <div className="mx-auto w-full max-w-5xl space-y-6" data-testid="help-home">
        <div className="rounded-2xl border border-card-border bg-card p-4 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Como podemos ajudar?</h2>
          <p className="mb-3 text-sm text-muted-foreground">Pesquisa ou escolhe o que queres fazer.</p>
          <div className="relative max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Pesquisar na ajuda…" className="h-10 pl-9" data-testid="input-help-search" aria-label="Pesquisar na documentação" />
          </div>
        </div>

        {results ? (
          <section aria-label="Resultados" data-testid="help-results">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{results.length} {results.length === 1 ? "resultado" : "resultados"}</p>
            {results.length === 0 && <p className="text-sm text-muted-foreground">Sem resultados para "{query}". Tenta «mês», «meta» ou «backup».</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {results.map((s) => (
                <button key={s.slug} type="button" onClick={() => navigate(`/ajuda/${s.slug}`)} className="rounded-xl border border-card-border bg-card p-3 text-left hover:border-primary" data-testid={`link-help-${s.slug}`}>
                  <span className="block text-sm font-semibold"><Highlight text={s.title} query={query} /></span>
                  <span className="block text-xs text-muted-foreground">{s.group}</span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
            <section aria-label="O que queres fazer?" data-testid="help-tasks">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">O que queres fazer?</h2>
              <div className="grid gap-4 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
                <div className="grid gap-2">
                  {TASKS.map((t, i) => (
                    <button key={t.title} type="button" aria-pressed={i === taskOpen} onClick={() => setTaskOpen(i)} className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${i === taskOpen ? "border-primary bg-primary/5" : "border-card-border bg-card hover:border-primary/60"}`} data-testid={`help-task-${i}`}>
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted text-primary">{t.icon}</span>
                      <span className="min-w-0"><span className="block text-sm font-semibold">{t.title}</span><span className="block text-xs text-muted-foreground">{t.text}</span></span>
                    </button>
                  ))}
                </div>
                <div className="min-w-0 rounded-xl border border-card-border bg-card p-4 sm:p-5" aria-live="polite" data-testid="help-task-steps">
                  <h3 className="text-base font-semibold">{task.title}</h3>
                  <ol className="mt-3 space-y-3">
                    {task.steps.map((st, i) => (
                      <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-start gap-3 text-sm">
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
                        <span className="pt-1">{st}</span>
                      </li>
                    ))}
                  </ol>
                  {taskSection && (
                    <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={() => navigate(`/ajuda/${task.slug}`)} data-testid="help-task-more">
                      Ler mais: {taskSection.title}<ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            </section>

            {groups.map((g) => (
              <section key={g.group} aria-label={g.group}>
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{GROUP_META[g.group]?.icon}{g.group}</h2>
                <p className="mb-2 text-xs text-muted-foreground">{GROUP_META[g.group]?.text}</p>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3">
                  {g.items.map((s) => (
                    <button key={s.slug} type="button" onClick={() => navigate(`/ajuda/${s.slug}`)} className="rounded-xl border border-card-border bg-card p-3 text-left transition-colors hover:border-primary" data-testid={`link-help-${s.slug}`}>
                      <span className="block text-sm font-semibold">{s.title}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
    </AppShell>
  );
}
