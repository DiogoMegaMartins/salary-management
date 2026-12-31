import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ChevronDown, Eye, EyeOff, LayoutGrid, Moon, Sun, Ellipsis } from "lucide-react";
import { useAppState } from "@/lib/app";
import { useTheme } from "@/lib/appearance";
import { usePrivacy } from "@/lib/privacy";
import { useFeatures } from "@/lib/features";
import { MAIN_NAV, MORE_NAV, visibleNav as visible, isNavActive as isActive, type NavItem } from "@/lib/nav";
import { layoutEditor, useLayoutEditor } from "@/lib/layout-editor";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { OfflineStatus } from "@/components/offline-status";
import { UpdateNotice } from "@/components/update-notice";
import { KeyboardShortcuts } from "@/components/shortcuts";
import { RegisterBar } from "@/components/register-expense";
import { LogoutButton } from "@/components/logout";
import { useT } from "@/i18n";
import { offlineInfo } from "@/lib/offline";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";

export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      aria-label="Personal Salary Management"
      role="img"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8 15.5v-2.5M12 15.5v-5M16 15.5v-7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

const MORE_KEY = "sm.nav.more";

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useT();
  const [location] = useLocation();
  const features = useFeatures();
  const link = (item: NavItem) => {
    const active = isActive(item.href, location);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        data-testid={`link-${item.testId}`}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
          active
            ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{t(item.labelKey)}</span>
      </Link>
    );
  };
  const moreItems = visible(MORE_NAV, features);
  const moreActive = moreItems.some((n) => isActive(n.href, location));
  // "Mais" mostra e esconde as outras opções. Lembra a escolha; fica aberto quando a página atual é uma delas.
  const [moreChoice, setMoreChoice] = useState<boolean>(() => {
    try { return localStorage.getItem(MORE_KEY) === "1"; } catch { return false; }
  });
  const moreOpen = moreChoice || moreActive;
  const toggleMore = () => {
    const next = !moreOpen;
    setMoreChoice(next);
    try { localStorage.setItem(MORE_KEY, next ? "1" : "0"); } catch { /* sem armazenamento: só vale nesta sessão */ }
  };
  return (
    <nav className="flex flex-col gap-1" aria-label={t("nav.principal")}>
      {visible(MAIN_NAV, features).map(link)}
      <button
        type="button"
        onClick={toggleMore}
        aria-expanded={moreOpen}
        aria-controls="nav-more-list"
        data-testid="nav-more-toggle"
        className="mt-3 flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
      >
        <Ellipsis className="h-4 w-4 shrink-0" aria-hidden />
        <span className="flex-1 text-left" data-testid="nav-more-heading">{t("nav.mais")}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none", moreOpen && "rotate-180")} aria-hidden />
      </button>
      {moreOpen && (
        <div id="nav-more-list" className="flex flex-col gap-1" data-testid="nav-more-list">
          {moreItems.map(link)}
        </div>
      )}
    </nav>
  );
}

/** Barra de separadores no fundo do ecrã (telemóvel). Esconde-se com o teclado aberto. */
function BottomNav() {
  const { t: tr } = useT();
  const [location] = useLocation();
  const features = useFeatures();
  const [moreOpen, setMoreOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [alert, setAlert] = useState(() => offlineInfo().count > 0 || offlineInfo().conflict);
  useEffect(() => {
    const editable = (el: EventTarget | null) => el instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !["checkbox", "radio", "button", "submit", "range"].includes((el as HTMLInputElement).type);
    const onIn = (e: FocusEvent) => setTyping(editable(e.target));
    const onOut = () => setTyping(false);
    const update = () => { const i = offlineInfo(); setAlert(i.count > 0 || !!i.conflict); };
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    window.addEventListener("sm:offline", update);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
      window.removeEventListener("sm:offline", update);
    };
  }, []);
  useEffect(() => setMoreOpen(false), [location]);
  const moreActive = visible(MORE_NAV, features).some((n) => isActive(n.href, location));
  const item = "relative flex min-h-13 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition-colors active:scale-95";
  return (
    <>
      {!typing && (
        <nav aria-label={tr("nav.principal")} data-testid="bottom-nav" className="lg:hidden col-start-1 z-30 flex border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm">
          {visible(MAIN_NAV, features).map((t) => {
            const active = isActive(t.href, location);
            return (
              <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} data-testid={`tab-${t.tabId ?? t.label.toLowerCase()}`} className={cn(item, active ? "text-primary" : "text-muted-foreground")}>
                <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-primary/12")}>
                  <t.icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
                </span>
                {tr(t.labelKey)}
              </Link>
            );
          })}
          <button type="button" onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen} data-testid="tab-mais" className={cn(item, moreActive ? "text-primary" : "text-muted-foreground")}>
            <span className={cn("relative flex h-7 w-12 items-center justify-center rounded-full transition-colors", moreActive && "bg-primary/12")}>
              <Ellipsis className="h-5 w-5" strokeWidth={moreActive ? 2.4 : 1.8} />
              {alert && <span className="absolute right-2.5 top-0.5 h-2 w-2 rounded-full bg-destructive" data-testid="tab-mais-alert" aria-label={tr("layout.porSincronizar")} />}
            </span>
            {tr("nav.mais")}
          </button>
        </nav>
      )}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-[max(1.5rem,env(safe-area-inset-bottom))]" data-testid="sheet-mais">
          <SheetHeader className="text-left">
            <SheetTitle>{tr("nav.maisAreas")}</SheetTitle>
            <SheetDescription>{alert ? tr("nav.mais_alerta") : tr("nav.mais_descricao")}</SheetDescription>
          </SheetHeader>
          <div className="mt-3 grid grid-cols-1 gap-1">
            {visible(MORE_NAV, features).map((n) => (
              <Link key={n.href} href={n.href} data-testid={`more-${n.href.slice(1)}`} className={cn("flex min-h-12 items-center gap-3 rounded-lg px-3 text-base", isActive(n.href, location) ? "bg-primary/10 font-medium text-primary" : "hover:bg-muted")}>
                <n.icon className="h-5 w-5 shrink-0" />
                {tr(n.labelKey)}
              </Link>
            ))}
            <LogoutButton className="min-h-12 px-3 text-base text-foreground hover:bg-muted [&>svg]:h-5 [&>svg]:w-5" onDone={() => setMoreOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function AppShell({
  title,
  subtitle,
  actions,
  titleAction,
  filters,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  /** Fica na linha do título, à direita (o sino dos avisos). */
  titleAction?: React.ReactNode;
  filters?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useT();
  const { theme, toggle } = useTheme();
  const layoutState = useLayoutEditor();
  const { hidden, toggle: togglePrivacy } = usePrivacy();
  const state = useAppState();
  const failed = state.isError && !state.data;
  const mainRef = useRef<HTMLElement>(null);
  return (
    <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] bg-background lg:grid-cols-[236px_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)]">
      {/* botão e não ligação: a navegação usa #, e uma ligação para #conteudo mudava de página */}
      <button
        type="button"
        onClick={() => mainRef.current?.focus()}
        className="sr-only focus:not-sr-only focus:fixed! focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        {t("layout.saltar")}
      </button>
      <aside aria-label={t("layout.menu")} className="hidden lg:flex lg:row-span-2 flex-col gap-6 border-r border-sidebar-border bg-sidebar p-4 overflow-y-auto overscroll-contain">
        <div className="flex items-center gap-2.5 px-1 pt-1">
          <Logo className="h-6 w-6 text-primary" />
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">Personal Salary Management</div>
          </div>
        </div>
        <NavLinks />
        <div className="mt-auto px-1 text-xs text-muted-foreground">
          <LogoutButton className="-mx-1 w-[calc(100%+0.5rem)] px-2 py-2 text-sm" />
        </div>
      </aside>

      <header className="app-header col-start-1 lg:col-start-2 [@media(min-height:760px)]:sticky top-0 z-20 flex min-w-0 flex-col gap-3 border-b border-card-border bg-accent px-4 py-4 md:px-6">
        {/* Mesma altura em todas as páginas: título e, ao lado, o filtro junto aos ícones. No telemóvel ficam na linha de baixo. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:flex">
          <div className="min-w-0 md:flex-1">
            <h1 className="wrap-break-word text-xl font-semibold tracking-tight md:text-2xl" data-testid="text-page-title">
              {title}
            </h1>
            {subtitle && <div className="truncate text-xs text-muted-foreground md:text-sm" title={typeof subtitle === "string" ? subtitle : undefined}>{subtitle}</div>}
          </div>
          {titleAction && <div className="col-start-2 row-start-1 self-start md:order-last md:self-center">{titleAction}</div>}
          <div className={cn("col-span-2 flex min-h-11 min-w-0 items-center md:min-h-0 md:justify-end md:gap-2", filters ? "justify-between gap-1 md:justify-end" : "gap-2")}>
            {filters && <div className="flex min-w-0 items-center" data-testid="header-filters">{filters}</div>}
            <div className="flex min-w-0 items-center gap-2">{actions}</div>
            <div className={cn("flex items-center justify-end gap-2", !filters ? "ml-auto md:ml-0" : "max-md:ml-auto")} data-testid="header-icons">
            <Button variant="ghost" size="icon" onClick={togglePrivacy} data-testid="button-privacy" aria-pressed={hidden} aria-label={hidden ? t("layout.mostrarMontantes") : t("layout.ocultarMontantes")} title={t("layout.ocultarTitle")}>
              {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
            {layoutState.available && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => layoutEditor.requestEdit()}
                disabled={layoutState.editing}
                aria-pressed={layoutState.editing}
                aria-label={t("layout.editarLayout")}
                title={t("layout.editarLayoutTitle")}
                data-testid="button-edit-layout"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={toggle} data-testid="button-theme" aria-label={t("layout.alternarTema")}>
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            </div>
          </div>
        </div>
        <OfflineStatus />
        <UpdateNotice />
      </header>
      <KeyboardShortcuts />

      {/* «relative»: os textos escondidos (sr-only, interruptores) ficam presos aqui; sem isso o documento fica mais alto que o ecrã e o iPhone, ao abrir o teclado, puxa a página e deixa o menu de baixo a meio */}
      <main ref={mainRef} tabIndex={-1} className="relative min-h-0 min-w-0 col-start-1 lg:col-start-2 outline-hidden overflow-y-auto overscroll-contain [scrollbar-gutter:stable] px-4 py-5 md:px-6 md:py-6">
        {failed ? (
          <div role="alert" className="mx-auto mt-10 max-w-md space-y-3 rounded-lg border border-border bg-card p-5 text-center" data-testid="state-error">
            <p className="font-medium">{t("layout.erroDados")}</p>
            <p className="text-sm text-muted-foreground">{t("layout.erroDadosAjuda")}</p>
            <Button onClick={() => state.refetch()} disabled={state.isFetching} data-testid="button-retry-state">
              {state.isFetching ? t("layout.tentar") : t("layout.tentarDeNovo")}
            </Button>
          </div>
        ) : (
          <>
            {children}
            <RegisterBar />
          </>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
