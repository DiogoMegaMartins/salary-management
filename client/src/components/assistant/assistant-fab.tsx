import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useLocation } from "wouter";
import { tr } from "@/i18n/core";
import { ChevronLeft, ChevronRight, MessageCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAppState } from "@/lib/app";
import { useFeature } from "@/lib/features";
import { AssistantChat } from "@/components/assistant/assistant-chat";

type Place = { side: "left" | "right"; bottom: number; hidden: boolean };
const KEY = "sm-assistant-fab";
const OPEN = "sm-open-assistant";
/** Abre o assistente a partir de um botão da própria página. */
export const openAssistant = () => window.dispatchEvent(new Event(OPEN));
const SIZE = 56;
const TAB = 24;
const defaultBottom = () => (typeof window !== "undefined" && window.innerWidth < 1024 ? 136 : 24);
const clampBottom = (b: number) => Math.max(16, Math.min((typeof window !== "undefined" ? window.innerHeight : 800) - SIZE - 72, b));
function loadPlace(): Place {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (p && (p.side === "left" || p.side === "right") && typeof p.bottom === "number") return { side: p.side, bottom: clampBottom(p.bottom), hidden: !!p.hidden };
  } catch { /* sem armazenamento: usa a posição por defeito */ }
  return { side: "right", bottom: defaultBottom(), hidden: false };
}
const savePlace = (p: Place) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignora */ } };

/**
 * Botão flutuante que abre o assistente por cima do ecrã atual. Só existe com a funcionalidade "Assistente" ligada,
 * depois do arranque, e esconde-se no telemóvel enquanto se escreve (para não tapar o teclado). Arrasta-se e encosta ao lado
 * mais perto; deslizado para fora do ecrã vira uma aba fina na borda (toque para voltar); fica mais transparente quando parado.
 * A posição e o estado ficam guardados neste aparelho.
 */
export function AssistantFab() {
  const { data } = useAppState();
  const on = useFeature("assistente");
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [place, setPlace] = useState<Place>(loadPlace);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [dim, setDim] = useState(false);
  const gesture = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [location] = useLocation();
  useEffect(() => {
    const abrir = () => setOpen(true);
    window.addEventListener(OPEN, abrir);
    return () => window.removeEventListener(OPEN, abrir);
  }, []);
  const update = (p: Place) => { setPlace(p); savePlace(p); };
  useEffect(() => {
    if (drag || open || place.hidden) { setDim(false); return; }
    const t = setTimeout(() => setDim(true), 3000);
    return () => clearTimeout(t);
  }, [drag, open, place]);
  useEffect(() => {
    const onResize = () => setPlace((p) => ({ ...p, bottom: clampBottom(p.bottom) }));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const onDown = (e: RPointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    gesture.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDim(false);
  };
  const onMove = (e: RPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (!g.moved && Math.abs(dx) + Math.abs(dy) < 8) return;
    g.moved = true;
    setDrag({ x: g.ox + dx, y: g.oy + dy });
  };
  const onUp = (e: RPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (!g.moved) return;
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
    const x = g.ox + (e.clientX - g.sx), y = g.oy + (e.clientY - g.sy);
    const w = place.hidden ? TAB : SIZE;
    const side = x + w / 2 < window.innerWidth / 2 ? "left" : "right";
    const out = x < -SIZE * 0.25 || x + SIZE > window.innerWidth + SIZE * 0.25;
    setDrag(null);
    update({ side, bottom: clampBottom(window.innerHeight - y - SIZE), hidden: out });
  };
  const onClick = () => {
    if (suppressClick.current) return;
    if (place.hidden) update({ ...place, hidden: false });
    else setOpen(true);
  };
  useEffect(() => {
    const editable = (el: EventTarget | null) => el instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !["checkbox", "radio", "button", "submit"].includes((el as HTMLInputElement).type);
    const onIn = (e: FocusEvent) => setTyping(editable(e.target));
    const onOut = () => setTyping(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => { document.removeEventListener("focusin", onIn); document.removeEventListener("focusout", onOut); };
  }, []);
  if (!data || !on || data.settings.onboardingDone === 0) return null;
  return (
    <>
      {!open && !(typing && isMobile) && location !== "/ajuda" && (
        <Button
          size="icon"
          className={`fixed! z-40! touch-none select-none rounded-full shadow-lg transition-[opacity,width] duration-200 motion-reduce:transition-none ${place.hidden ? `w-6! ${place.side === "left" ? "rounded-l-none!" : "rounded-r-none!"} h-14` : "h-14 w-14"} ${dim && !drag ? "opacity-50" : ""} ${drag ? "cursor-grabbing transition-none" : ""}`}
          style={
            drag
              ? { left: drag.x, top: drag.y, right: "auto", bottom: "auto" }
              : { [place.side]: place.hidden ? 0 : 16, bottom: `calc(${place.bottom}px + env(safe-area-inset-bottom, 0px))` }
          }
          aria-label={place.hidden ? tr("assistant_fab.mostrar_o_assistente") : tr("assistant_fab.abrir_o_assistente")}
          data-testid="assistant-fab"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => { gesture.current = null; setDrag(null); }}
          onClick={onClick}
        >
          {place.hidden ? (place.side === "left" ? <ChevronRight className="h-4 w-4" aria-hidden /> : <ChevronLeft className="h-4 w-4" aria-hidden />) : <MessageCircle className="h-6 w-6" aria-hidden />}
        </Button>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          className={`flex flex-col gap-0 overflow-hidden p-0 [&>button.absolute]:hidden ${isMobile ? "h-dvh! max-h-dvh! w-dvw! max-w-dvw! rounded-none border-0" : "w-[420px] max-w-[420px]"}`}
          data-testid="assistant-sheet"
        >
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <div>
              <SheetTitle className="text-base">{tr("assistant_fab.assistente")}</SheetTitle>
              <SheetDescription className="text-xs">{tr("assistant_fab.ajuda_passo_a_passo_so_grava_quando_co")}</SheetDescription>
            </div>
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={tr("assistant_fab.fechar_o_assistente")} data-testid="assistant-close" onClick={() => setOpen(false)}>
              <X className="h-5 w-5" aria-hidden />
            </Button>
          </div>
          {open && <AssistantChat onClose={() => setOpen(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}
