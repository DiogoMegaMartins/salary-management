import { useEffect, useState } from "react";
import { tr } from "@/i18n/core";
import { useLocation } from "wouter";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppState } from "@/lib/app";
import { useIsMobile } from "@/hooks/use-mobile";
import { defaultRegisterDate } from "@shared/assistant";
import { ExpenseDialog } from "@/components/expense-dialog";
import { parseUiMode } from "@shared/ui-mode";

const hoje = () => new Date().toLocaleDateString("sv-SE");

/**
 * Botão sempre à mão, fixo no fundo da área de conteúdo, que abre um diálogo rápido para registar uma despesa.
 * Só existe no modo Básico e só no Início, depois do arranque e com pelo menos um mês criado. No telemóvel esconde-se enquanto se escreve noutro campo.
 */
export function RegisterBar() {
  const { data } = useAppState();
  const isMobile = useIsMobile();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const editable = (el: EventTarget | null) => el instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !["checkbox", "radio", "button", "submit", "range"].includes((el as HTMLInputElement).type);
    const onIn = (e: FocusEvent) => setTyping(editable(e.target));
    const onOut = () => setTyping(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => { document.removeEventListener("focusin", onIn); document.removeEventListener("focusout", onOut); };
  }, []);

  if (location !== "/" || !data || data.settings.onboardingDone === 0 || data.months.length === 0 || parseUiMode(data.settings.uiMode) !== "basico") return null;
  const abrir = () => setOpen(true);

  return (
    <>
      {!(typing && isMobile && !open) && (
        <div className="pointer-events-none sticky bottom-0 z-10 -mx-4 -mb-5 mt-4 flex justify-center bg-linear-to-t from-background via-background/85 to-transparent px-4 pb-4 pt-8 md:-mx-6 md:-mb-6" data-testid="register-bar">
          <Button onClick={abrir} size="lg" className="pointer-events-auto w-full gap-2 rounded-2xl shadow-lg md:w-auto md:rounded-full md:px-8" data-testid="register-button">
            <Plus className="h-5 w-5" aria-hidden />
            {tr("register_expense.registar_despesa")}
          </Button>
        </div>
      )}
      <ExpenseDialog open={open} onOpenChange={setOpen} defaultDate={defaultRegisterDate(data.months, hoje())} />
    </>
  );
}
