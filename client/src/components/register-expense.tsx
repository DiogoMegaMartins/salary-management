import { useEffect, useRef, useState } from "react";
import { tr } from "@/i18n/core";
import { useLocation } from "wouter";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import { errMsg } from "@/components/catalogs";
import { useIsMobile } from "@/hooks/use-mobile";
import { defaultRegisterDate, monthOfDate, parseAmount } from "@shared/assistant";
import { fmtEur } from "@shared/calc";
import { defaultExpenseParcel } from "@shared/inicio";
import { parseUiMode } from "@shared/ui-mode";

const NONE = "__none__";
const NEW = "__new__";
const hoje = () => new Date().toLocaleDateString("sv-SE");

/**
 * Botão sempre à mão, fixo no fundo da área de conteúdo, que abre um diálogo rápido para registar uma despesa.
 * Só existe no modo Básico e só no Início, depois do arranque e com pelo menos um mês criado. No telemóvel esconde-se enquanto se escreve noutro campo.
 */
export function RegisterBar() {
  const { data } = useAppState();
  const save = useSave();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [value, setValue] = useState("");
  const [category, setCategory] = useState(NONE);
  const [newCat, setNewCat] = useState<string | null>(null); // nome da categoria a criar (null = a escolher da lista)
  const [parcel, setParcel] = useState(NONE);
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false); // protege contra duplo envio

  useEffect(() => {
    const editable = (el: EventTarget | null) => el instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !["checkbox", "radio", "button", "submit"].includes((el as HTMLInputElement).type);
    const onIn = (e: FocusEvent) => setTyping(editable(e.target));
    const onOut = () => setTyping(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => { document.removeEventListener("focusin", onIn); document.removeEventListener("focusout", onOut); };
  }, []);

  if (location !== "/" || !data || data.settings.onboardingDone === 0 || data.months.length === 0 || parseUiMode(data.settings.uiMode) !== "basico") return null;
  const categories = data.categories.filter((c) => c.active).map((c) => c.name);
  const parcels = data.parcels.filter((p) => !p.archived);

  const abrir = () => {
    const pd = defaultExpenseParcel(data.parcels);
    setValue(""); setNote(""); setCategory(NONE); setNewCat(null); setParcel(pd == null ? NONE : String(pd)); setError(null);
    setDate(defaultRegisterDate(data.months, hoje()));
    setOpen(true);
  };

  const criarCategoria = () => {
    const name = (newCat ?? "").trim().replace(/\s+/g, " ");
    if (!name) return setError(tr("register_expense.indica_o_nome_da_categoria"));
    const existing = data.categories.find((c) => c.name.trim().toLowerCase() === name.toLowerCase());
    const done = (n: string) => { setCategory(n); setNewCat(null); setError(null); };
    if (existing) {
      if (!existing.active) save.updateCategory.mutate({ id: existing.id, patch: { active: 1 } as any });
      return done(existing.name);
    }
    save.createCategory.mutate({ name } as any, { onSuccess: () => done(name), onError: (e) => setError(tr("register_expense.nao_foi_possivel_criar_a_categoria_v1", { v1: errMsg(e) })) });
  };

  const guardar = () => {
    if (busy.current) return;
    const v = parseAmount(value);
    if (v == null || v <= 0) return setError(tr("register_expense.indica_um_valor_maior_que_zero"));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError(tr("register_expense.indica_a_data_da_despesa"));
    const month = monthOfDate(data.months, date);
    if (!month) return setError(tr("register_expense.nao_ha_mes_para_esta_data_cria_o_mes_e"));
    if (month.status === "fechado") return setError(tr("register_expense.esse_mes_esta_fechado_escolhe_a_data_d"));
    busy.current = true;
    save.createTransaction.mutate({ monthId: month.id, date, type: "expense", value: v, category: category === NONE ? "" : category, parcelId: parcel === NONE ? null : Number(parcel), note: note.trim() } as any, {
      onSuccess: () => { busy.current = false; setOpen(false); toast({ title: `${fmtEur(v)} guardado`, description: tr("register_expense.a_despesa_ja_esta_em_despesas") }); },
      onError: (e) => { busy.current = false; setError(e instanceof Error ? e.message : tr("register_expense.nao_foi_possivel_guardar_tenta_de_novo")); },
    });
  };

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
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent data-testid="register-dialog">
          <DialogHeader>
            <DialogTitle>{tr("register_expense.registar_despesa")}</DialogTitle>
            <DialogDescription>{tr("register_expense.fica_ja_guardada_no_mes_da_data_escolh")}</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
            <div className="space-y-1">
              <Label htmlFor="register-value">{tr("register_expense.valor")}</Label>
              <Input id="register-value" data-testid="register-value" inputMode="decimal" autoComplete="off" autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder="12,50" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="register-category">{tr("yoy.categoria")}</Label>
                {newCat !== null ? (
                  <div className="flex gap-1.5">
                    <Input
                      id="register-category" data-testid="register-new-category" autoComplete="off" autoFocus maxLength={60}
                      value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder={tr("register_expense.nome_da_categoria")} aria-label={tr("register_expense.nome_da_nova_categoria")}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); criarCategoria(); } if (e.key === "Escape") { e.stopPropagation(); setNewCat(null); } }}
                    />
                    <Button type="button" onClick={criarCategoria} disabled={save.createCategory.isPending} data-testid="register-create-category">{tr("register_expense.criar")}</Button>
                  </div>
                ) : (
                  <Select value={category} onValueChange={(v) => (v === NEW ? setNewCat("") : setCategory(v))}>
                    <SelectTrigger id="register-category" data-testid="register-category"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{tr("register_expense.sem_categoria")}</SelectItem>
                      {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      {category !== NONE && !categories.includes(category) && <SelectItem value={category}>{category}</SelectItem>}
                      <SelectItem value={NEW}>{tr("register_expense.criar_categoria")}</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="register-date">{tr("transactions_panel.data")}</Label>
                <Input id="register-date" data-testid="register-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="register-parcel">{tr("dashboard.parcela")}</Label>
              <Select value={parcel} onValueChange={setParcel}>
                <SelectTrigger id="register-parcel" data-testid="register-parcel"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{tr("register_expense.sem_parcela")}</SelectItem>
                  {parcels.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="register-note">{tr("register_expense.nota_opcional")}</Label>
              <Input id="register-note" data-testid="register-note" autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
            </div>
            {error && <p role="alert" className="text-sm text-destructive" data-testid="register-error">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{tr("platform_distribution.cancelar")}</Button>
              <Button type="submit" data-testid="register-save">{tr("reconciliation_panel.guardar")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
