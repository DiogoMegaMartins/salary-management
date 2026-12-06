import { useEffect, useRef, useState, type ReactNode } from "react";
import type { TKey } from "@/i18n";
import { Logo } from "@/components/layout";
import { TOUR_STEPS, tourScale } from "@/lib/login-tour";
import { useT } from "@/i18n";
import { Moon, Sun } from "lucide-react";
import { LanguagePicker } from "@/components/language-picker";
import { useTheme } from "@/lib/appearance";
import "@/login.css";

const BARS = [46, 52, 49, 61, 55, 58, 63, 54, 66];
const Bars = ({ h = BARS }: { h?: number[] }) => <div className="lg-mini" aria-hidden="true">{h.map((v, i) => <i key={i} style={{ height: `${v}%` }} />)}</div>;
const Spk = () => <svg className="lg-spk" viewBox="0 0 160 34" aria-hidden="true"><path d="M0 24L20 20 40 22 60 12 80 16 100 14 120 8 140 18 160 4" /></svg>;
const Ok = ({ children }: { children: ReactNode }) => (
  <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></svg>{children}</>
);

/** Os três cartões e a etiqueta que acompanham cada passo (dados de exemplo). */
const cards = (t: (k: TKey) => string): ReactNode[][] => [
  [<><small>{t("login.card.despesa_registada")}</small><b className="neg">−42,30 €</b><span>{t("login.card.supermercado")}</span></>, <><small>{t("login.card.meta_f_rias")}</small><b>65 %</b><span>{t("login.card.faltam_420")}</span></>, <><small>{t("login.card.taxa_de_poupan_a")}</small><b className="pos">52 %</b><Spk /></>, <Ok>{t("login.card.or_amento_em_dia")}</Ok>],
  [<><small>{t("login.card.gastos")}</small><b>800 €</b><span>{t("login.card.49_do_l_quido")}</span></>, <><small>{t("login.card.investir")}</small><b>194,70 €</b><span>{t("login.card.12_do_l_quido")}</span></>, <><small>{t("login.card.sal_rio_l_quido")}</small><b>1 644,70 €</b><Bars h={BARS.slice(0, 8)} /></>, <Ok>{t("login.card.4_parcelas_definidas")}</Ok>],
  [<><small>{t("login.card.setembro")}</small><b className="pos">66 %</b><span>{t("login.card.poupan_a_do_m_s")}</span></>, <><small>{t("login.card.m_dia_de_9_meses")}</small><b>55 %</b><span>{t("login.card.acima_da_meta_de_50")}</span></>, <><small>{t("login.card.poupan_a_por_m_s")}</small><b>{t("login.card.9_meses")}</b><Bars /></>, <Ok>{t("login.card.melhor_m_s_do_ano")}</Ok>],
  [<><small>{t("login.card.modelo_guardado")}</small><b>{t("login.card.recibo")}</b><span>{t("login.card.meses_novos_preenchidos")}</span></>, <><small>{t("login.card.parcelas")}</small><b>7</b><span>{t("login.card.com_valor_ou")}</span></>, <><small>{t("login.card.categorias")}</small><b>12</b><span>{t("login.card.ativas_com_or_amento")}</span></>, <Ok>{t("login.card.tudo_em_ordem")}</Ok>],
  [<><small>{t("login.card.valor_total")}</small><b>8 420 €</b><span>{t("login.card.exemplo")}</span></>, <><small>{t("login.card.plataformas")}</small><b>3</b><span>{t("login.card.ligadas___carteira")}</span></>, <><small>{t("login.card.evolu__o")}</small><b className="pos">+3,2 %</b><Spk /></>, <Ok>{t("login.card.atualizado_hoje")}</Ok>],
];

function Screen({ i }: { i: number }) {
  const { t, locale } = useT();
  const month = (m: number) => { const n = new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(2026, m, 1)); return n.charAt(0).toUpperCase() + n.slice(1); };
  if (i === 0) return (
    <><div className="lg-h">{t("login.win.inicio")}</div>
      <div className="lg-k"><div><small>{t("login.win.disponivel")}</small><b>1 240 €</b></div><div><small>{t("login.win.poupanca")}</small><b className="g">52 %</b></div><div><small>{t("login.win.gastos_")}</small><b>800 €</b></div></div>
      <div className="lg-c"><small>{t("login.win.poupanca_por_mes_")}</small><div className="lg-bars">{BARS.map((v, k) => <i key={k} style={{ height: `${v}%` }} />)}</div></div></>
  );
  if (i === 1) return (
    <><div className="lg-h">{t("login.tour.1.tab")}</div>
      <div className="lg-c"><small>{t("login.win.salario_liquido_valor", { valor: "1 644,70 €" })}</small>
        {([["login.win.gastos_", 100, "213 65% 42%"], ["login.win.emergencia", 50, "168 62% 32%"], ["login.win.ferias", 31, "38 78% 42%"], ["login.win.investir_", 24, "268 46% 50%"]] as const).map(([n, w, c]) => (
          <div className="lg-r" key={n}><span>{t(n)}</span><i style={{ ["--w" as string]: `${w}%`, ["--c" as string]: `hsl(${c})` }} /></div>
        ))}
      </div></>
  );
  if (i === 2) return (
    <><div className="lg-h">{t("login.tour.2.tab")}</div>
      <table className="lg-t"><thead><tr><th>{t("login.win.mes")}</th><th>{t("login.win.liquido")}</th><th>{t("login.win.poupanca")}</th></tr></thead><tbody>
        <tr><td>{month(8)}</td><td>1 644,70 €</td><td className="lg-pos">66 %</td></tr><tr><td>{month(7)}</td><td>1 644,70 €</td><td>54 %</td></tr>
        <tr><td>{month(6)}</td><td>1 598,20 €</td><td>63 %</td></tr><tr><td>{month(5)}</td><td>1 598,20 €</td><td>58 %</td></tr></tbody></table></>
  );
  if (i === 3) return (
    <><div className="lg-h">{t("login.tour.3.tab")}</div>
      <div className="lg-g"><div><b>{t("login.win.parcelas_e_metas")}</b><small>{t("login.win.n_parcelas", { n: 7 })}</small></div><div><b>{t("login.win.categorias_")}</b><small>{t("login.win.n_categorias", { n: 12 })}</small></div><div><b>{t("login.win.plataformas_")}</b><small>{t("login.win.n_plataformas", { n: 3 })}</small></div><div><b>{t("login.win.modelos")}</b><small>{t("login.win.n_tipos", { n: 4 })}</small></div></div></>
  );
  return (
    <><div className="lg-h">{t("login.tour.4.tab")}</div>
      <div className="lg-c"><small>{t("login.win.carteira_valor")}</small><div className="lg-big">8 420 €</div>
        <div className="lg-r"><span>{t("login.win.banco")}</span><i style={{ ["--w" as string]: "70%", ["--c" as string]: "hsl(213 65% 42%)" }} /></div>
        <div className="lg-r"><span>{t("login.win.corretora")}</span><i style={{ ["--w" as string]: "45%", ["--c" as string]: "hsl(168 62% 32%)" }} /></div></div></>
  );
}

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Painel esquerdo: título, frase do passo e janela de exemplo com cartões por cima. Ajusta-se ao espaço disponível. */
function Tour() {
  const { t } = useT();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [scale, setScale] = useState(1);
  const stk = useRef<HTMLDivElement>(null);
  const win = useRef<HTMLDivElement>(null);
  const parts = useRef<(HTMLElement | null)[]>([]);
  const noMotion = useRef(reduced());

  useEffect(() => {
    const el = stk.current;
    if (!el) return;
    const fit = () => { const r = el.getBoundingClientRect(); setScale(tourScale(r.width, r.height)); };
    fit();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    window.addEventListener("resize", fit);
    return () => { ro?.disconnect(); window.removeEventListener("resize", fit); };
  }, []);

  // as camadas deslocam-se ligeiramente com o rato (profundidade)
  const onMove = (e: React.MouseEvent<HTMLElement>) => {
    if (noMotion.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    if (win.current) win.current.style.transform = `translate(${x * -8}px,${y * -6}px)`;
    parts.current.forEach((c, k) => { if (c) c.style.transform = `translate(${x * -(16 + k * 9)}px,${y * -(12 + k * 7)}px)`; });
  };

  const cs = cards(t);
  const step = TOUR_STEPS[i];
  return (
    <>
      <div className="lg-txt" data-testid="login-tour-text">
        <h2>{t("login.tour.title")}</h2>
        <p key={i} className="lg-swap" data-testid="login-tour-sub">{t(step.sub)}</p>
      </div>
      <div className="lg-stk" ref={stk} onMouseMove={onMove}>
        <div className="lg-ab" style={{ ["--s" as string]: scale.toFixed(3) }}>
          <div className={`lg-win${paused ? " lg-paused" : ""}`} ref={win} role="group" aria-label={t("login.tour.aria")}
            onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
            <div className="lg-bar"><i /><i /><i /></div>
            <div className="lg-body">
              <div className="lg-side" role="tablist" aria-label={t("login.tour.menuAria")}>
                {TOUR_STEPS.map((s, k) => (
                  <button key={s.tab} type="button" role="tab" aria-selected={k === i} data-testid={`login-tour-tab-${k}`}
                    onClick={() => setI(k)}
                    onAnimationEnd={() => { if (k === i && !noMotion.current) setI((i + 1) % TOUR_STEPS.length); }}>{t(s.tab)}</button>
                ))}
              </div>
              <div className="lg-scrs"><div className="lg-scr on" key={i}><Screen i={i} /></div></div>
            </div>
          </div>
          <div key={`a${i}`} className="lg-fc lg-fa" ref={(e) => { parts.current[0] = e; }} style={{ animationDelay: "0s" }}>{cs[i][0]}</div>
          <div key={`b${i}`} className="lg-fc lg-fb" ref={(e) => { parts.current[1] = e; }} style={{ animationDelay: ".09s" }}>{cs[i][1]}</div>
          <div key={`c${i}`} className="lg-fc lg-fcc" ref={(e) => { parts.current[2] = e; }} style={{ animationDelay: ".18s" }}>{cs[i][2]}</div>
          <div key={`d${i}`} className="lg-chip" ref={(e) => { parts.current[3] = e; }}>{cs[i][3]}</div>
        </div>
      </div>
    </>
  );
}

/** Estrutura do ecrã de entrada: painel da visita à esquerda e, à direita, o cartão com o formulário. */
export function LoginShell({ children, note }: { children: ReactNode; note?: ReactNode }) {
  const { t } = useT();
  const { theme, toggle } = useTheme();
  return (
    <main className="lg" data-testid="login-shell">
      <section className="lg-left" aria-label={t("login.tour.panelAria")}>
        <div className="lg-brand">
          <Logo className="" /><span className="lg-name">Personal Salary Management</span>
          <div className="lg-ctl">
            <LanguagePicker />
            <button type="button" className="lg-theme" onClick={toggle} aria-label={t("layout.alternarTema")} title={t("layout.alternarTema")} data-testid="button-theme-login">
              {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </button>
          </div>
        </div>
        <Tour />
      </section>
      <section className="lg-right">
        <div className="lg-card">{children}</div>
        {note ? <p className="lg-note">{note}</p> : null}
      </section>
    </main>
  );
}

const EYE_ON = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
const EYE_OFF = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17.9 17.9A10.9 10.9 0 0 1 12 19c-6.4 0-10-7-10-7a18.7 18.7 0 0 1 4.1-5M9.9 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a18.8 18.8 0 0 1-2.2 3.2M1 1l22 22" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>;

/** Campo de palavra-passe com o botão do olho (mostrar/esconder) e aviso de Caps Lock. */
export function PasswordField({ id, label, value, onChange, autoComplete, placeholder, error, testId, eyeTestId, aside, capsHint = true, inputRef }: {
  id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string; error?: string; testId: string; eyeTestId?: string; aside?: ReactNode; capsHint?: boolean; inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const { t } = useT();
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const own = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? own;
  const label2 = show ? t("login.esconderSenha") : t("login.mostrarSenha");
  const hint = error ?? (caps && capsHint ? t("login.caps") : "");
  return (
    <div className="lg-fld">
      <div className="lg-lab"><label htmlFor={id}>{label}</label>{aside}</div>
      <div className={`lg-box${error ? " bad" : ""}`}>
        <input ref={ref} id={id} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-m`} aria-invalid={!!error}
          onKeyDown={(e) => setCaps(!!e.getModifierState?.("CapsLock"))} onKeyUp={(e) => setCaps(!!e.getModifierState?.("CapsLock"))}
          data-testid={testId} />
        <button type="button" className="lg-eye" aria-pressed={show} aria-label={label2} title={label2} data-testid={eyeTestId ?? `${testId}-eye`}
          onClick={() => { setShow((s) => !s); ref.current?.focus(); }}>{show ? EYE_OFF : EYE_ON}</button>
      </div>
      <div id={`${id}-m`} className={`lg-msg${error ? " err" : hint ? " warn" : ""}`} aria-live="polite">{hint}</div>
    </div>
  );
}

export function LoginAlert({ children, info, testId }: { children: ReactNode; info?: boolean; testId?: string }) {
  return (
    <div className={`lg-alert${info ? " info" : ""}`} role={info ? "status" : "alert"} data-testid={testId}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {info ? <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></> : <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" /></>}
      </svg>
      <span>{children}</span>
    </div>
  );
}
