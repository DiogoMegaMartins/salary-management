import { AppInfo } from "@/components/data-tools";
import { tr, currentLanguage, type TKey } from "@/i18n/core";
import { Children, Fragment, isValidElement, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useParams, useLocation } from "wouter";
import { Search, Printer, Download, Link2, Check, ArrowLeft, ArrowRight, ChevronDown } from "lucide-react";
import { AppShell } from "@/components/layout";
import { openAssistant } from "@/components/assistant/assistant-fab";
import { useFeature } from "@/lib/features";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { HELP_VERSION, HELP_UPDATED_AT, H3, type HelpSection } from "@/lib/help-parts";
import { Skeleton } from "@/components/ui/skeleton";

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
function extractText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join(" ");
  if (isValidElement<{ children?: ReactNode }>(node) && node.props.children != null) return extractText(node.props.children);
  return "";
}

/** Ícones simples e reconhecíveis, iguais no índice e nos cartões. */
const emoji = (e: string) => <span className="inline-block w-5 shrink-0 text-center leading-none" aria-hidden>{e}</span>;
const GROUP_ICON: Record<string, string> = { "Introdução": "🚀", "Áreas da aplicação": "🗂️", "Telemóvel e offline": "📱", "Referência": "📚" };
const groupMeta = (): Record<string, { icon: ReactNode }> => Object.fromEntries(Object.entries(GROUP_ICON).map(([g, e]) => [g, { icon: emoji(e) }]));

type Task = { key: string; icon: string; title: string; text: string; steps: string[]; where: string; tip: string; slug: string; related: string[] };
/** Tarefas mais comuns: passos curtos, onde carregar, uma dica e as ligações para os artigos completos. */
const tasks = (): Task[] => [
  { key: "dividir", icon: "✂️", title: tr("help.dividir_o_meu_salario"), text: tr("help.parcelas_percentagens_e_o_que_sobra"), slug: "fecho-e-planeamento", related: ["fecho-e-planeamento", "parcelas-e-metas", "formulas-e-calculos"],
    steps: [tr("help.t0"), tr("help.t0b"), tr("help.t0c")], where: tr("help.ot.dividir.onde"), tip: tr("help.ot.dividir.dica") },
  { key: "meta", icon: "🚩", title: tr("help.criar_e_acompanhar_uma_meta"), text: tr("help.ferias_emergencia_entrada_de_casa"), slug: "plataformas-e-metas-avancadas", related: ["plataformas-e-metas-avancadas", "parcelas-e-metas"],
    steps: [tr("help.t2"), tr("help.t2b"), tr("help.t2c")], where: tr("help.ot.meta.onde"), tip: tr("help.ot.meta.dica") },
  { key: "despesa", icon: "💳", title: tr("help.registar_uma_despesa"), text: tr("help.em_poucos_segundos"), slug: "despesas-e-categorias", related: ["despesas-e-categorias", "orcamento-e-alertas"],
    steps: [tr("help.t1"), tr("help.t1b"), tr("help.t1c")], where: tr("help.ot.despesa.onde"), tip: tr("help.ot.despesa.dica") },
  nova("estou", "📊", "painel", ["painel", "meses"]),
  nova("corrigir", "✏️", "meses", ["meses", "fecho-e-planeamento"]),
  nova("fechar", "🔒", "fecho-e-planeamento", ["fecho-e-planeamento", "meses"]),
  { key: "backup", icon: "💾", title: tr("help.fazer_uma_copia_de_seguranca"), text: tr("help.exportar_guardar_e_restaurar"), slug: "dados-e-backups", related: ["dados-e-backups", "perguntas-frequentes"],
    steps: [tr("help.t3"), tr("help.t3b"), tr("help.t3c")], where: tr("help.ot.backup.onde"), tip: tr("help.ot.backup.dica") },
  { key: "offline", icon: "📴", title: tr("help.usar_sem_internet"), text: tr("help.copia_cifrada_neste_dispositivo"), slug: "modo-offline", related: ["modo-offline", "sincronizacao-e-conflitos", "usar-no-telemovel"],
    steps: [tr("help.t4"), tr("help.t4b"), tr("help.t4c")], where: tr("help.ot.offline.onde"), tip: tr("help.ot.offline.dica") },
  { key: "acesso", icon: "🔑", title: tr("help.entrar_e_recuperar_o_acesso"), text: tr("help.email_palavra_passe_e_codigo_de_emerge"), slug: "privacidade-e-seguranca", related: ["privacidade-e-seguranca", "perguntas-frequentes"],
    steps: [tr("help.t5"), tr("help.t5b"), tr("help.t5c")], where: tr("help.ot.acesso.onde"), tip: tr("help.ot.acesso.dica") },
  nova("ocultar", "🙈", "fecho-e-planeamento", ["fecho-e-planeamento", "privacidade-e-seguranca"]),
  nova("idioma", "🌍", "visao-geral", ["visao-geral", "notas-de-versao"]),
];
/** Tarefa com texto em `help.nt.<chave>.*` (título, resumo, três passos, onde e dica). */
function nova(key: string, icon: string, slug: string, related: string[]): Task {
  const k = (n: string) => tr(`help.nt.${key}.${n}` as TKey);
  return { key, icon, slug, related, title: k("titulo"), text: k("texto"), steps: [k("p0"), k("p1"), k("p2")], where: k("onde"), tip: k("dica") };
}
/** Os seis cartões do início; as restantes tarefas aparecem com «Mais tarefas». */
const MAIN_TASKS = ["dividir", "fechar", "despesa", "meta", "corrigir", "backup"];
/** As três versões mais recentes, lidas das notas de versão. */
function latestNews(body: ReactNode) {
  const nodes = Children.toArray(isValidElement<{ children?: ReactNode }>(body) && body.type === Fragment ? body.props.children : body);
  const news: { version: string; text: string }[] = [];
  for (let i = 0; i < nodes.length - 1 && news.length < 3; i++) {
    const h = nodes[i];
    if (!isValidElement<{ children?: ReactNode }>(h) || h.type !== H3) continue;
    const list = nodes[i + 1];
    const first = isValidElement<{ children?: ReactNode }>(list) ? Children.toArray(list.props.children)[0] : list;
    news.push({ version: extractText(h.props.children), text: extractText(first).replace(/\s+/g, " ").trim() });
  }
  return news;
}
/** Perguntas rápidas do início da Ajuda: n é o número das chaves help.faq.q/a/w; `slug` é o artigo completo (se houver). */
const QUICK: { n: number; slug?: string }[] = [
  { n: 3, slug: "fecho-e-planeamento" },
  { n: 4, slug: "meses" },
  { n: 0, slug: "fecho-e-planeamento" },
  { n: 1, slug: "meses" },
  { n: 5, slug: "dados-e-backups" },
  { n: 6 },
  { n: 2, slug: "formulas-e-calculos" },
];

const GROUP_KEYS: Record<string, TKey> = { "Introdução": "help.grupo.introducao", "Áreas da aplicação": "help.grupo.areas", "Telemóvel e offline": "help.grupo.telemovel", "Referência": "help.grupo.referencia" };
/** Os grupos dos artigos vêm escritos em português; no ecrã seguem o idioma. */
const groupLabel = (g: string) => (GROUP_KEYS[g] ? tr(GROUP_KEYS[g]) : g);

function slugify(t: string) {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
}

/** Corpo de um artigo em tópicos que se abrem e fecham: cada subtítulo (H3) abre um tópico, o primeiro vem aberto. */
function ArticleBody({ body }: { body: ReactNode }) {
  const nodes = Children.toArray(isValidElement<{ children?: ReactNode }>(body) && body.type === Fragment ? body.props.children : body);
  const intro: ReactNode[] = [];
  const parts: { title: ReactNode; nodes: ReactNode[] }[] = [];
  for (const n of nodes) {
    if (isValidElement<{ children?: ReactNode }>(n) && n.type === H3) parts.push({ title: n.props.children, nodes: [] });
    else if (parts.length) parts[parts.length - 1].nodes.push(n);
    else intro.push(n);
  }
  const [openAll, setOpenAll] = useState<boolean | null>(null);
  if (parts.length < 2) return <>{body}</>;
  return (
    <div className="space-y-2">
      {intro.length > 0 && <div className="space-y-3 pb-1">{intro}</div>}
      <div className="flex justify-end gap-1 print:hidden">
        <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setOpenAll(true)} data-testid="help-open-all">{tr("help.abrir_todos")}</Button>
        <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setOpenAll(false)} data-testid="help-close-all">{tr("help.fechar_todos")}</Button>
      </div>
      {parts.map((p, i) => (
        <details key={`${i}-${openAll}`} open={openAll ?? i === 0} className="group rounded-xl border border-card-border bg-card" data-testid="help-topic">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
            <h3 className="text-sm font-semibold">{p.title}</h3>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none print:hidden" aria-hidden />
          </summary>
          <div className="space-y-3 px-4 pb-4 pt-1">{p.nodes}</div>
        </details>
      ))}
    </div>
  );
}

/** Só se descarregam os artigos do idioma em uso: o outro não vai para o navegador. */
export default function HelpPage() {
  const [sections, setSections] = useState<HelpSection[] | null>(null);
  useEffect(() => {
    let cancelado = false;
    const carregar = currentLanguage() === "en"
      ? import("@/lib/help-content-en").then((m) => m.HELP_SECTIONS_EN)
      : import("@/lib/help-content").then((m) => m.HELP_SECTIONS);
    carregar.then((s) => { if (!cancelado) setSections(s); }).catch(() => { if (!cancelado) setSections([]); });
    return () => { cancelado = true; };
  }, []);
  if (!sections) {
    return (
      <AppShell title={tr("help.ajuda_e_documentacao")} subtitle={tr("help.subtitulo")}>
        <div className="mx-auto w-full max-w-5xl space-y-3" data-testid="help-loading" aria-busy="true">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </AppShell>
    );
  }
  return <HelpView sections={sections} />;
}

type SideSection = { slug: string; title: string; group: string };
type SideProps = {
  groups: { group: string; items: SideSection[] }[];
  tasks: Task[];
  activeSlug: string | null;
  activeTask: string | null;
  toc: { id: string; text: string }[];
  navigate: (to: string) => void;
  onTask: (key: string) => void;
};
/** Índice fixo à esquerda (só em ecrãs largos): tarefas em cima, artigos por baixo; o artigo aberto mostra os seus tópicos. */
function HelpSide({ groups, tasks: taskList, activeSlug, activeTask, toc, navigate, onTask }: SideProps) {
  const [filter, setFilter] = useState("");
  const f = filter.trim().toLowerCase();
  const item = "flex min-h-9 w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted";
  const on = "bg-primary/10 font-semibold text-primary";
  return (
    <nav aria-label={tr("help.indice")} tabIndex={0} className="hidden max-h-[calc(100vh-1rem)] self-start overflow-y-auto rounded-xl border border-card-border bg-card p-3 lg:sticky lg:top-2 lg:block print:hidden" data-testid="help-side">
      <button type="button" onClick={() => navigate("/ajuda")} className={`${item} font-semibold ${!activeSlug && !activeTask ? on : ""}`} data-testid="side-help-home">{emoji("🏠")}{tr("help.inicio_da_ajuda")}</button>
      <details key={activeSlug ?? "inicio"} open={!activeSlug} className="group mt-3" data-testid="side-tasks">
        <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 px-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground [&::-webkit-details-marker]:hidden">{tr("help.o_que_queres_fazer")}<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden /></summary>
      {taskList.map((t) => (
        <button key={t.key} type="button" onClick={() => onTask(t.key)} className={`${item} ${!activeSlug && activeTask === t.key ? on : ""}`} aria-current={!activeSlug && activeTask === t.key ? "true" : undefined} data-testid={`side-task-${t.key}`}>
          {emoji(t.icon)}<span className="min-w-0">{t.title}</span>
        </button>
      ))}
      </details>
      <p className="mb-1 mt-4 px-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr("help.artigos")}</p>
      <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={tr("help.filtrar_artigos")} aria-label={tr("help.filtrar_artigos")} className="mb-1 h-9 text-sm" data-testid="input-help-side-filter" />
      {groups.map((g) => {
        const items = g.items.filter((s) => !f || s.title.toLowerCase().includes(f));
        if (!items.length) return null;
        return (
          <div key={g.group} className="mt-2">
            <p className="flex items-center gap-2 px-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{groupMeta()[g.group]?.icon}{groupLabel(g.group)}</p>
            {items.map((s) => (
              <div key={s.slug}>
                <button type="button" onClick={() => navigate(`/ajuda/${s.slug}`)} aria-current={activeSlug === s.slug ? "page" : undefined} className={`${item} ${activeSlug === s.slug ? on : ""}`} data-testid={`side-help-${s.slug}`}>{s.title}</button>
                {activeSlug === s.slug && toc.length > 1 && (
                  <ul className="mb-1 ml-4 space-y-0.5 border-l border-border pl-2 text-sm" data-testid="help-toc">
                    {toc.map((t) => (
                      <li key={t.id}><button type="button" className="min-h-8 w-full rounded px-2 py-1 text-left text-muted-foreground hover:text-primary" onClick={() => { const el = document.getElementById(t.id); el?.closest("details")?.setAttribute("open", ""); el?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{t.text}</button></li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

function HelpView({ sections }: { sections: HelpSection[] }) {
  const params = useParams<{ slug?: string }>();
  const [, navigate] = useLocation();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [taskKey, setTaskKey] = useState("");
  const [allTasks, setAllTasks] = useState(false);
  const assistant = useFeature("assistente");
  const [openQ, setOpenQ] = useState<number | null>(null); // pergunta rápida aberta (só uma de cada vez)
  const [toc, setToc] = useState<{ id: string; text: string }[]>([]);
  const articleRef = useRef<HTMLElement>(null);
  const sectionsWithText = useMemo(() => sections.map((s) => ({ ...s, plainText: extractText(s.body) })), [sections]);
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
    const md: string[] = [`# ${tr("help.export_titulo")}`, "", tr("help.export_versao", { v: HELP_VERSION, data: HELP_UPDATED_AT }), ""];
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
      <Button variant="outline" size="sm" className="gap-1.5" onClick={exportMarkdown} data-testid="button-export-help"><Download className="h-3.5 w-3.5" />{tr("help.exportar")}</Button>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => window.print()} data-testid="button-print-help"><Printer className="h-3.5 w-3.5" />{tr("help.imprimir")}</Button>
    </div>
  );

  const goTask = (key: string) => {
    setTaskKey(key);
    if (!MAIN_TASKS.includes(key)) setAllTasks(true);
    navigate("/ajuda");
  };
  const side = <HelpSide groups={groups} tasks={tasks()} activeSlug={active?.slug ?? null} activeTask={taskKey} toc={toc} navigate={navigate} onTask={goTask} />;
  const layout = "w-full max-w-6xl lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-6";

  // ---------- artigo ----------
  if (active) {
    const prev = index > 0 ? sectionsWithText[index - 1] : null;
    const next = index < sectionsWithText.length - 1 ? sectionsWithText[index + 1] : null;
    return (
      <AppShell title={tr("help.ajuda_e_documentacao")} subtitle={tr("help.subtitulo")} actions={actions}>
        <div className={layout}>
        {side}
        <div className="min-w-0" data-testid="help-content">
          <div className="mb-3 text-xs text-muted-foreground"><AppInfo updatedAt={HELP_UPDATED_AT} /></div>
          <nav aria-label={tr("help.caminho")} className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground print:hidden">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate("/ajuda")} data-testid="button-help-back"><ArrowLeft className="h-3.5 w-3.5" />{tr("help.ajuda")}</Button>
            <span aria-hidden>›</span><span>{groupLabel(active.group)}</span><span aria-hidden>›</span><span className="text-foreground">{active.title}</span>
          </nav>
          <div>
            <div className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 id={active.slug} className="min-w-0 wrap-break-word text-xl font-semibold tracking-tight">{active.title}</h2>
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground print:hidden" onClick={() => copyLink(active.slug)} aria-label={tr("help.copiar_hiperligacao_para_esta_seccao")} data-testid="button-copy-section-link">
                  {copied === active.slug ? <Check className="h-4 w-4 text-primary" /> : <Link2 className="h-4 w-4" />}
                </Button>
              </div>
              <article ref={articleRef} className="min-w-0 max-w-3xl wrap-anywhere"><ArticleBody body={active.body} /></article>
              <div className="mt-8 grid max-w-2xl gap-3 print:hidden sm:grid-cols-2">
                {prev ? <button type="button" onClick={() => navigate(`/ajuda/${prev.slug}`)} className="rounded-lg border border-card-border bg-card p-3 text-left hover:border-primary" data-testid="button-help-prev"><span className="block text-xs text-muted-foreground">{tr("help.anterior")}</span><span className="text-sm font-medium">{prev.title}</span></button> : <span />}
                {next ? <button type="button" onClick={() => navigate(`/ajuda/${next.slug}`)} className="rounded-lg border border-card-border bg-card p-3 text-left hover:border-primary sm:text-right" data-testid="button-help-next"><span className="block text-xs text-muted-foreground">{tr("help.seguinte")}</span><span className="text-sm font-medium">{next.title}</span></button> : <span />}
              </div>
            </div>
          </div>
        </div>
        </div>
      </AppShell>
    );
  }

  // ---------- entrada da Ajuda ----------
  const taskList = tasks();
  const visible = allTasks ? taskList : MAIN_TASKS.map((k) => taskList.find((t) => t.key === k)!);
  const task = taskList.find((t) => t.key === taskKey);
  const relatedSections = (task?.related ?? []).map((sl) => sectionsWithText.find((x) => x.slug === sl)).filter((x): x is NonNullable<typeof x> => !!x);
  const news = latestNews(sectionsWithText.find((s) => s.slug === "notas-de-versao")?.body);
  const heading = "mb-2 text-sm font-semibold";
  return (
    <AppShell title={tr("help.ajuda_e_documentacao")} subtitle={tr("help.subtitulo")} actions={actions}>
      <div className={layout}>
        {side}
        <div className="min-w-0 space-y-6" data-testid="help-home">
        <div className="text-xs text-muted-foreground"><AppInfo updatedAt={HELP_UPDATED_AT} /></div>
        <div className="rounded-2xl border border-card-border bg-card p-4 sm:p-6">
          <h2 className="mb-3 text-lg font-semibold tracking-tight">{tr("help.como_podemos_ajudar")}</h2>
          <div className="relative max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("help.pesquisar_na_ajuda")} className="h-10 pl-9" data-testid="input-help-search" aria-label={tr("help.pesquisar_na_documentacao")} />
          </div>
        </div>

        {results ? (
          <section aria-label={tr("help.resultados")} data-testid="help-results">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{results.length} {results.length === 1 ? "resultado" : "resultados"}</p>
            {results.length === 0 && <p className="text-sm text-muted-foreground">{tr("help.sem_resultados", { q: query })}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {results.map((s) => (
                <button key={s.slug} type="button" onClick={() => navigate(`/ajuda/${s.slug}`)} className="rounded-xl border border-card-border bg-card p-3 text-left hover:border-primary" data-testid={`link-help-${s.slug}`}>
                  <span className="block text-sm font-semibold"><Highlight text={s.title} query={query} /></span>
                  <span className="block text-xs text-muted-foreground">{groupLabel(s.group)}</span>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
            <details className="rounded-xl border border-card-border bg-card px-4 py-2 lg:hidden" data-testid="help-all">
              <summary className="min-h-8 cursor-pointer text-sm font-semibold text-primary">{tr("help.todos", { n: sectionsWithText.length })}</summary>
              <div className="space-y-4 pb-2 pt-3">
                {groups.map((g) => (
                  <section key={g.group} aria-label={groupLabel(g.group)}>
                    <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{groupMeta()[g.group]?.icon}{groupLabel(g.group)}</h2>
                    <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-2">
                      {g.items.map((s) => (
                        <button key={s.slug} type="button" onClick={() => navigate(`/ajuda/${s.slug}`)} className="rounded-lg border border-card-border bg-background p-2.5 text-left text-sm font-medium transition-colors hover:border-primary" data-testid={`link-help-${s.slug}`}>{s.title}</button>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </details>

            <section aria-label={tr("help.o_que_queres_fazer")} data-testid="help-tasks">
              <h2 className={heading}>{tr("help.o_que_queres_fazer")}</h2>
              <div className="grid auto-rows-fr grid-cols-2 gap-2.5 sm:grid-cols-3">
                {visible.map((t) => (
                  <button key={t.key} type="button" aria-pressed={t.key === taskKey} onClick={() => setTaskKey(t.key === taskKey ? "" : t.key)} className={`flex h-full flex-col items-start justify-start gap-2 rounded-xl border p-3 text-left transition-colors ${t.key === taskKey ? "border-primary bg-primary/5" : "border-card-border bg-card hover:border-primary/60"}`} data-testid={`help-task-${t.key}`}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-xl" aria-hidden>{t.icon}</span>
                    <span className="min-w-0"><span className="block text-sm font-semibold">{t.title}</span><span className="block text-xs text-muted-foreground">{t.text}</span></span>
                  </button>
                ))}
              </div>
              <Button variant="ghost" size="sm" className="mt-1" aria-expanded={allTasks} onClick={() => setAllTasks(!allTasks)} data-testid="help-more-tasks">{tr(allTasks ? "help.menos_tarefas" : "help.mais_tarefas")}</Button>
              {task && (
                <div className="mt-2">
                <div className="min-w-0 rounded-xl border border-card-border bg-card p-4 sm:p-5" aria-live="polite" data-testid="help-task-steps">
                  <h3 className="text-base font-semibold">{task.title}</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">{tr("help.tempo_passos", { n: task.steps.length })}</p>
                  <ol className="mt-3 space-y-3">
                    {task.steps.map((st, i) => (
                      <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-start gap-3 text-sm">
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
                        <span className="pt-1">{st}</span>
                      </li>
                    ))}
                  </ol>
                  <div className="mt-4 rounded-lg border border-dashed border-card-border bg-muted/40 p-3 text-xs" data-testid="help-task-where">
                    <span className="font-semibold uppercase tracking-wide text-muted-foreground">{tr("help.onde")}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
                      {task.where.split(" › ").map((p, i, all) => (<span key={i} className="flex items-center gap-1.5"><span className="rounded-md border border-card-border bg-card px-2 py-0.5">{p}</span>{i < all.length - 1 && <span aria-hidden className="text-muted-foreground">›</span>}</span>))}
                    </span>
                  </div>
                  <p className="mt-3 rounded-lg bg-amber-500/10 p-3 text-sm" data-testid="help-task-tip"><b className="text-amber-700 dark:text-amber-400">{tr("help.dica")}:</b> {task.tip}</p>
                  {relatedSections.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr("help.relacionados")}</p>
                      <div className="flex flex-wrap gap-2">
                        {relatedSections.map((r, i) => (
                          <Button key={r.slug} variant="outline" size="sm" className="gap-1.5" onClick={() => navigate(`/ajuda/${r.slug}`)} data-testid={i === 0 ? "help-task-more" : undefined}>{r.title}<ArrowRight className="h-3.5 w-3.5" /></Button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                </div>
              )}
            </section>

            <div className="grid gap-6 xl:grid-cols-2 xl:gap-4">
              <section className="flex min-w-0 flex-col" aria-label={tr("help.faq.titulo")} data-testid="help-faq">
                <h2 className={heading}>{tr("help.faq.titulo")}</h2>
                <div className="flex-1 overflow-hidden rounded-xl border border-card-border bg-card">
                {QUICK.map(({ n, slug }) => {
                  const open = openQ === n;
                  const where = tr(`help.faq.w${n}` as TKey);
                  return (
                    <div key={n} className="border-b border-card-border last:border-0">
                      <button
                        type="button" aria-expanded={open} aria-controls={`faq-a-${n}`} onClick={() => setOpenQ(open ? null : n)} data-testid={`faq-q-${n}`}
                        className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm font-medium"
                      >
                        {tr(`help.faq.q${n}` as TKey)}
                        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
                      </button>
                      {open && (
                        <div id={`faq-a-${n}`} role="region" className="space-y-2 px-4 pb-3" data-testid={`faq-a-${n}`}>
                          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            {where.split(" › ").map((w, i, all) => (<span key={i} className="flex items-center gap-1.5"><span className="rounded-md border border-card-border bg-background px-1.5 py-0.5">{w}</span>{i < all.length - 1 && <span aria-hidden>›</span>}</span>))}
                          </p>
                          <p className="text-sm text-muted-foreground">{tr(`help.faq.a${n}` as TKey)}</p>
                          {slug && <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate(`/ajuda/${slug}`)}>{tr("help.faq.abrir_artigo")}<ArrowRight className="h-3.5 w-3.5" /></Button>}
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
                <button type="button" className="min-h-10 self-start py-2 text-sm text-primary underline" onClick={() => navigate("/ajuda/perguntas-frequentes")}>{tr("help.faq.mais")}</button>
              </section>
              <section className="flex min-w-0 flex-col" aria-label={tr("help.novidades")} data-testid="help-news">
                <h2 className={heading}>{tr("help.novidades")}</h2>
                <div className="flex-1 overflow-hidden rounded-xl border border-card-border bg-card">
                  {news.map((n) => (
                    <button key={n.version} type="button" onClick={() => navigate("/ajuda/notas-de-versao")} className="block w-full border-b border-card-border px-4 py-2.5 text-left last:border-0 hover:bg-muted">
                      <span className="line-clamp-2 text-sm">{n.text}</span>
                      <span className="block text-xs text-muted-foreground">{n.version}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            {assistant && (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary/10 p-4" aria-label={tr("help.nao_encontraste")} data-testid="help-assistant">
                <div>
                  <p className="text-sm font-semibold">{tr("help.nao_encontraste")}</p>
                  <p className="text-xs text-muted-foreground">{tr("help.assistente_passo_a_passo")}</p>
                </div>
                <Button onClick={openAssistant} data-testid="help-ask-assistant">{tr("help.perguntar_assistente")}</Button>
              </section>
            )}
          </>
        )}
        </div>
      </div>
    </AppShell>
  );
}
