import { useEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/layout";
import { TOUR_STEPS, tourScale } from "@/lib/login-tour";
import "@/login.css";

const BARS = [46, 52, 49, 61, 55, 58, 63, 54, 66];
const Bars = ({ h = BARS }: { h?: number[] }) => <div className="lg-mini" aria-hidden="true">{h.map((v, i) => <i key={i} style={{ height: `${v}%` }} />)}</div>;
const Spk = () => <svg className="lg-spk" viewBox="0 0 160 34" aria-hidden="true"><path d="M0 24L20 20 40 22 60 12 80 16 100 14 120 8 140 18 160 4" /></svg>;
const Ok = ({ children }: { children: ReactNode }) => (
  <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></svg>{children}</>
);

/** Os três cartões e a etiqueta que acompanham cada passo (dados de exemplo). */
const CARDS: ReactNode[][] = [
  [<><small>Despesa registada</small><b className="neg">−42,30 €</b><span>Supermercado</span></>, <><small>Meta: férias</small><b>65 %</b><span>faltam 420 €</span></>, <><small>Taxa de poupança</small><b className="pos">52 %</b><Spk /></>, <Ok>Orçamento em dia</Ok>],
  [<><small>Gastos</small><b>800 €</b><span>49 % do líquido</span></>, <><small>Investir</small><b>194,70 €</b><span>12 % do líquido</span></>, <><small>Salário líquido</small><b>1 644,70 €</b><Bars h={BARS.slice(0, 8)} /></>, <Ok>4 parcelas definidas</Ok>],
  [<><small>Setembro</small><b className="pos">66 %</b><span>poupança do mês</span></>, <><small>Média de 9 meses</small><b>55 %</b><span>acima da meta de 50 %</span></>, <><small>Poupança por mês</small><b>9 meses</b><Bars /></>, <Ok>Melhor mês do ano</Ok>],
  [<><small>Modelo guardado</small><b>Recibo</b><span>meses novos preenchidos</span></>, <><small>Parcelas</small><b>7</b><span>com valor ou %</span></>, <><small>Categorias</small><b>12</b><span>ativas, com orçamento</span></>, <Ok>Tudo em ordem</Ok>],
  [<><small>Valor total</small><b>8 420 €</b><span>exemplo</span></>, <><small>Plataformas</small><b>3</b><span>ligadas à carteira</span></>, <><small>Evolução</small><b className="pos">+3,2 %</b><Spk /></>, <Ok>Atualizado hoje</Ok>],
];

function Screen({ i }: { i: number }) {
  if (i === 0) return (
    <><div className="lg-h">Início</div>
      <div className="lg-k"><div><small>Disponível</small><b>1 240 €</b></div><div><small>Poupança</small><b className="g">52 %</b></div><div><small>Gastos</small><b>800 €</b></div></div>
      <div className="lg-c"><small>Poupança por mês</small><div className="lg-bars">{BARS.map((v, k) => <i key={k} style={{ height: `${v}%` }} />)}</div></div></>
  );
  if (i === 1) return (
    <><div className="lg-h">Plano do mês</div>
      <div className="lg-c"><small>Salário líquido 1 644,70 €</small>
        {([["Gastos", 100, "213 65% 42%"], ["Emergência", 50, "168 62% 32%"], ["Férias", 31, "38 78% 42%"], ["Investir", 24, "268 46% 50%"]] as const).map(([n, w, c]) => (
          <div className="lg-r" key={n}><span>{n}</span><i style={{ ["--w" as string]: `${w}%`, ["--c" as string]: `hsl(${c})` }} /></div>
        ))}
      </div></>
  );
  if (i === 2) return (
    <><div className="lg-h">Meses</div>
      <table className="lg-t"><thead><tr><th>Mês</th><th>Líquido</th><th>Poupança</th></tr></thead><tbody>
        <tr><td>Setembro</td><td>1 644,70 €</td><td className="lg-pos">66 %</td></tr><tr><td>Agosto</td><td>1 644,70 €</td><td>54 %</td></tr>
        <tr><td>Julho</td><td>1 598,20 €</td><td>63 %</td></tr><tr><td>Junho</td><td>1 598,20 €</td><td>58 %</td></tr></tbody></table></>
  );
  if (i === 3) return (
    <><div className="lg-h">Organizar</div>
      <div className="lg-g"><div><b>Parcelas e metas</b><small>7 parcelas</small></div><div><b>Categorias</b><small>12 categorias</small></div><div><b>Plataformas</b><small>3 plataformas</small></div><div><b>Modelos</b><small>4 tipos</small></div></div></>
  );
  return (
    <><div className="lg-h">Carteira</div>
      <div className="lg-c"><small>Valor total · exemplo</small><div className="lg-big">8 420 €</div>
        <div className="lg-r"><span>Banco</span><i style={{ ["--w" as string]: "70%", ["--c" as string]: "hsl(213 65% 42%)" }} /></div>
        <div className="lg-r"><span>Corretora</span><i style={{ ["--w" as string]: "45%", ["--c" as string]: "hsl(168 62% 32%)" }} /></div></div></>
  );
}

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Painel esquerdo: título, frase do passo e janela de exemplo com cartões por cima. Ajusta-se ao espaço disponível. */
function Tour() {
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

  const step = TOUR_STEPS[i];
  return (
    <>
      <div className="lg-txt" data-testid="login-tour-text">
        <h2>Cada euro no sítio certo.</h2>
        <p key={i} className="lg-swap" data-testid="login-tour-sub">{step.sub}</p>
      </div>
      <div className="lg-stk" ref={stk} onMouseMove={onMove}>
        <div className="lg-ab" style={{ ["--s" as string]: scale.toFixed(3) }}>
          <div className={`lg-win${paused ? " lg-paused" : ""}`} ref={win} role="group" aria-label="Visita guiada à aplicação"
            onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
            <div className="lg-bar"><i /><i /><i /></div>
            <div className="lg-body">
              <div className="lg-side" role="tablist" aria-label="Menu de exemplo">
                {TOUR_STEPS.map((s, k) => (
                  <button key={s.tab} type="button" role="tab" aria-selected={k === i} data-testid={`login-tour-tab-${k}`}
                    onClick={() => setI(k)}
                    onAnimationEnd={() => { if (k === i && !noMotion.current) setI((i + 1) % TOUR_STEPS.length); }}>{s.tab}</button>
                ))}
              </div>
              <div className="lg-scrs"><div className="lg-scr on" key={i}><Screen i={i} /></div></div>
            </div>
          </div>
          <div key={`a${i}`} className="lg-fc lg-fa" ref={(e) => { parts.current[0] = e; }} style={{ animationDelay: "0s" }}>{CARDS[i][0]}</div>
          <div key={`b${i}`} className="lg-fc lg-fb" ref={(e) => { parts.current[1] = e; }} style={{ animationDelay: ".09s" }}>{CARDS[i][1]}</div>
          <div key={`c${i}`} className="lg-fc lg-fcc" ref={(e) => { parts.current[2] = e; }} style={{ animationDelay: ".18s" }}>{CARDS[i][2]}</div>
          <div key={`d${i}`} className="lg-chip" ref={(e) => { parts.current[3] = e; }}>{CARDS[i][3]}</div>
        </div>
      </div>
      <small className="lg-exn">Dados de exemplo.</small>
    </>
  );
}

/** Estrutura do ecrã de entrada: painel da visita à esquerda e, à direita, o cartão com o formulário. */
export function LoginShell({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <main className="lg" data-testid="login-shell">
      <section className="lg-left" aria-label="Apresentação da aplicação">
        <div className="lg-brand"><Logo className="" /><span>Personal Salary Management</span></div>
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
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const own = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? own;
  const label2 = show ? "Esconder a palavra-passe" : "Mostrar a palavra-passe";
  const hint = error ?? (caps && capsHint ? "Caps Lock está ligado." : "");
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
