import { useEffect, useMemo, useRef, useState } from "react";
import { Ellipsis, Star } from "lucide-react";
import { tr } from "@/i18n/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToastAction } from "@/components/ui/toast";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import { usePersisted } from "@/lib/persisted";
import { apiRequest, queryClient as sharedQueryClient } from "@/lib/queryClient";
import { categoryLook } from "@/lib/category-icons";
import { NO_REPEAT, RecurrenceField, repeatError, repeatPayload, type Repeat } from "@/components/recurrence-field";
import { errMsg } from "@/components/catalogs";
import { defaultRegisterDate, monthOfDate, parseAmount } from "@shared/assistant";
import { budgetImpact, fmtEur, recentExpenses, topCategories } from "@shared/calc";
import { defaultExpenseParcel } from "@shared/inicio";
import type { Transaction } from "@shared/schema";

const NONE = "__none__";
const NEW = "__new__";
const hoje = () => new Date().toLocaleDateString("sv-SE");
const cents = (n: number) => String(n).replace(".", ",");

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** a despesa a editar; sem ela, abre uma despesa nova */
  edit?: Transaction | null;
  /** data inicial de uma despesa nova (por omissão, hoje ou o fim do último mês aberto) */
  defaultDate?: string;
  /** chamado depois de guardar uma despesa existente (`moved`: passou para outro mês) */
  onEdited?: (moved: boolean) => void;
  /** pede para dividir a despesa por categorias (só ao editar); a página abre o diálogo da divisão */
  onSplit?: (t: Transaction) => void;
  testId?: string;
};

/**
 * Formulário de despesa, para criar e para editar: o valor em grande (o teclado numérico abre ao tocar), sugestões recentes,
 * categorias à mão, data em atalhos e o efeito no orçamento da categoria. Enter guarda; Ctrl+Enter guarda e adiciona outra.
 * Ao editar mostra o que mudou e deixa eliminar ali mesmo, com confirmação na própria janela.
 */
export function ExpenseDialog({ open, onOpenChange, edit = null, defaultDate, onEdited, onSplit, testId = "register-dialog" }: Props) {
  const { data } = useAppState();
  const save = useSave();
  const { toast } = useToast();
  const busy = useRef(false);
  const [value, setValue] = useState("");
  const [category, setCategory] = useState(NONE);
  const [newCat, setNewCat] = useState<string | null>(null);
  const [parcel, setParcel] = useState(NONE);
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [favs, setFavs] = usePersisted<string[]>("sm.exp.favs", []);
  const [repeat, setRepeat] = useState<Repeat>(NO_REPEAT); // «Repetir» (só nas despesas novas)

  // cada vez que abre: valores iniciais (os da despesa, ao editar)
  useEffect(() => {
    if (!open || !data) return;
    setError(null); setSaved(null); setConfirmDelete(false); setNewCat(null); setRepeat(NO_REPEAT); busy.current = false;
    if (edit) {
      setValue(cents(edit.value)); setCategory(edit.category?.trim() ? edit.category : NONE); setParcel(edit.parcelId != null ? String(edit.parcelId) : NONE);
      setDate(edit.date.slice(0, 10)); setNote(edit.note ?? "");
    } else {
      const pd = defaultExpenseParcel(data.parcels);
      setValue(""); setCategory(NONE); setParcel(pd == null ? NONE : String(pd)); setNote("");
      setDate(defaultDate ?? defaultRegisterDate(data.months, hoje()));
    }
    // só reage à abertura (e à despesa escolhida): não queremos perder o que se escreve quando os dados mudam
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, edit?.id]);

  const parcels = (data?.parcels ?? []).filter((p) => !p.archived);
  const categories = (data?.categories ?? []).filter((c) => c.active).map((c) => c.name);
  const recents = useMemo(() => (edit || !data ? [] : recentExpenses(data.transactions, 5)), [edit, data]);
  const tops = useMemo(() => (data ? topCategories(data.transactions, favs, 7) : []), [data, favs]);
  // os mosaicos: a categoria escolhida (se não for das mais usadas) e as mais usadas; as outras ficam em «Mais»
  const tiles = useMemo(() => { const base = tops.filter((c) => c !== category); return (category !== NONE ? [category, ...base] : base).slice(0, 7); }, [tops, category]);
  const amount = parseAmount(value);
  const month = data && /^\d{4}-\d{2}-\d{2}$/.test(date) ? monthOfDate(data.months, date) : null;
  const impact = data && month && category !== NONE && amount != null && amount > 0 ? budgetImpact(data.transactions, data.categories, month.id, category, amount, edit?.id) : null;

  if (!data) return null;
  const parcelName = (id: number | null) => data.parcels.find((p) => p.id === id)?.name ?? tr("register_expense.sem_parcela");
  const origCategory = edit?.category?.trim() ? edit.category : NONE;
  const origParcel = edit?.parcelId != null ? String(edit.parcelId) : NONE;
  const changes: string[] = [];
  if (edit) {
    if (amount != null && Math.abs(amount - edit.value) > 0.004) changes.push(tr("expense_dialog.mudou_valor", { de: fmtEur(edit.value), para: fmtEur(amount) }));
    if (category !== origCategory) changes.push(tr("expense_dialog.mudou_categoria", { de: origCategory === NONE ? tr("register_expense.sem_categoria") : origCategory, para: category === NONE ? tr("register_expense.sem_categoria") : category }));
    if (parcel !== origParcel) changes.push(tr("expense_dialog.mudou_parcela", { de: parcelName(origParcel === NONE ? null : Number(origParcel)), para: parcelName(parcel === NONE ? null : Number(parcel)) }));
    if (date !== edit.date.slice(0, 10)) changes.push(tr("expense_dialog.mudou_data", { de: edit.date.slice(0, 10), para: date }));
    if (note.trim() !== (edit.note ?? "").trim()) changes.push(tr("expense_dialog.mudou_nota"));
  }

  const criarCategoria = () => {
    const name = (newCat ?? "").trim().replace(/\s+/g, " ");
    if (!name) return setError(tr("register_expense.indica_o_nome_da_categoria"));
    const existing = data.categories.find((c) => c.name.trim().toLowerCase() === name.toLowerCase());
    const done = (n: string) => { setCategory(n); setNewCat(null); setError(null); };
    if (existing) {
      if (!existing.active) save.updateCategory.mutate({ id: existing.id, patch: { active: 1 } });
      return done(existing.name);
    }
    save.createCategory.mutate({ name }, { onSuccess: () => done(name), onError: (e) => setError(tr("register_expense.nao_foi_possivel_criar_a_categoria_v1", { v1: errMsg(e) })) });
  };

  const body = (v: number) => ({ date, value: v, category: category === NONE ? "" : category, parcelId: parcel === NONE ? null : Number(parcel), note: note.trim() });

  const guardar = (outra: boolean) => {
    if (busy.current) return;
    const v = parseAmount(value);
    if (v == null || v <= 0) return setError(tr("register_expense.indica_um_valor_maior_que_zero"));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError(tr("register_expense.indica_a_data_da_despesa"));
    const m = monthOfDate(data.months, date);
    if (!m) return setError(tr("register_expense.nao_ha_mes_para_esta_data_cria_o_mes_e"));
    if (m.status === "fechado") return setError(tr("register_expense.esse_mes_esta_fechado_escolhe_a_data_d"));
    const repErr = !edit ? repeatError(repeat, date) : null;
    if (repErr) return setError(repErr);
    busy.current = true;
    if (edit) {
      save.updateTransaction.mutate({ id: edit.id, patch: body(v) }, {
        onSuccess: (t: Transaction) => { busy.current = false; onOpenChange(false); const moved = t.monthId !== edit.monthId; toast({ title: moved ? tr("expenses.despesa_movida_para_outro_mes") : tr("expenses.despesa_atualizada"), description: moved ? tr("expenses.a_data_pertence_a_outro_mes") : undefined }); onEdited?.(moved); },
        onError: (e) => { busy.current = false; setError(errMsg(e)); },
      });
      return;
    }
    save.createTransaction.mutate({ ...body(v), monthId: m.id, type: "expense" }, {
      onSuccess: (t: Transaction) => {
        busy.current = false;
        // «Guardar e repetir»: o pedido da recorrência acaba depois do aviso aparecer, por isso o «Desfazer» espera por ele
        let recorrencia: Promise<number | null> = Promise.resolve(null);
        const undo = (
          <ToastAction altText={tr("expenses.desfazer")} data-testid="button-undo-create" onClick={async () => {
            // sem callbacks do mutate: não correm se o diálogo já fechou (o aviso continua visível)
            try {
              await save.deleteTransaction.mutateAsync(t.id);
              // desfazer também apaga a repetição criada, senão a despesa voltava a aparecer como pendente
              const rid = await recorrencia;
              if (rid != null) {
                await apiRequest("DELETE", `/api/recurring/${rid}`);
                void sharedQueryClient.invalidateQueries({ queryKey: ["/api/recurring"] }); void sharedQueryClient.invalidateQueries({ queryKey: ["/api/recurring/pending"] }); void sharedQueryClient.invalidateQueries({ queryKey: ["/api/state"] });
              }
            } catch (e) { toast({ title: tr("expense_dialog.nao_foi_possivel_desfazer"), description: errMsg(e), variant: "destructive" }); }
          }}>{tr("expenses.desfazer")}</ToastAction>
        );
        if (repeat.on) {
          const payload = repeatPayload(repeat, { date, name: note.trim() || (category === NONE ? tr("register_expense.registar_despesa") : category), value: v, category: category === NONE ? "" : category, parcelId: parcel === NONE ? null : Number(parcel), transactionId: t.id });
          recorrencia = apiRequest("POST", "/api/recurring", payload)
            .then(async (res) => { const r = await res.json().catch(() => null); return typeof r?.id === "number" ? r.id as number : null; })
            .then((rid) => { void sharedQueryClient.invalidateQueries({ queryKey: ["/api/recurring"] }); void sharedQueryClient.invalidateQueries({ queryKey: ["/api/recurring/pending"] }); void sharedQueryClient.invalidateQueries({ queryKey: ["/api/state"] }); return rid; })
            .catch((e) => { toast({ title: tr("recurrence.guardada_sem_repeticao", { erro: errMsg(e) }), variant: "destructive" }); return null; });
        }
        toast({ title: repeat.on ? tr("recurrence.guardada_e_repetida", { valor: fmtEur(v) }) : `${fmtEur(v)} guardado`, description: tr("register_expense.a_despesa_ja_esta_em_despesas"), action: undo });
        if (outra) { setValue(""); setNote(""); setRepeat(NO_REPEAT); setError(null); setSaved(`${fmtEur(v)} guardado`); }
        else onOpenChange(false);
      },
      onError: (e) => { busy.current = false; setError(e instanceof Error ? e.message : tr("register_expense.nao_foi_possivel_guardar_tenta_de_novo")); },
    });
  };

  const eliminar = () => {
    if (!edit || busy.current) return;
    busy.current = true;
    const t = edit;
    save.deleteTransaction.mutate(t.id, {
      onSuccess: () => {
        busy.current = false; onOpenChange(false);
        toast({
          title: tr("expense_dialog.despesa_removida"), description: `${fmtEur(t.value)}${t.note ? ` · ${t.note}` : ""}`,
          action: <ToastAction altText={tr("expense_dialog.desfazer_remocao")} data-testid="button-undo-delete" onClick={() => save.createTransaction.mutate({ monthId: t.monthId, date: t.date.slice(0, 10), type: t.type, value: t.value, parcelId: t.parcelId, targetParcelId: t.targetParcelId, category: t.category, note: t.note, typeId: t.typeId, recurrenceId: t.recurrenceId, occurrenceKey: t.occurrenceKey })}>{tr("expenses.desfazer")}</ToastAction>,
        });
      },
      onError: (e) => { busy.current = false; setError(errMsg(e)); },
    });
  };

  const isFav = category !== NONE && favs.includes(category);
  const pct = impact ? Math.min(100, (impact.before / Math.max(impact.budget, impact.after)) * 100) : 0;
  const pctAdd = impact ? Math.min(100 - pct, ((impact.after - impact.before) / Math.max(impact.budget, impact.after)) * 100) : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md" data-testid={testId}>
        <DialogHeader>
          <DialogTitle>{edit ? tr("expense_dialog.editar_despesa") : tr("register_expense.registar_despesa")}</DialogTitle>
          <DialogDescription>{edit ? tr("expense_dialog.altera_e_guarda") : tr("register_expense.fica_ja_guardada_no_mes_da_data_escolh")}</DialogDescription>
          {!edit && <p className="hidden text-xs text-muted-foreground sm:block" data-testid="register-shortcuts">{tr("expense_dialog.atalhos")}</p>}
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => { e.preventDefault(); guardar(false); }}
          onKeyDown={(e) => { if (!edit && e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); guardar(true); } }}
        >
          <div className="space-y-1 rounded-xl border border-dashed border-border bg-muted/40 p-3 text-center">
            <Label htmlFor="register-value" className="text-xs text-muted-foreground">{tr("register_expense.valor")}</Label>
            <Input id="register-value" data-testid="register-value" inputMode="decimal" autoComplete="off" autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder="12,50" style={{ fontSize: "1.875rem", lineHeight: "2.25rem" }} className="h-14 border-0 bg-transparent text-center font-semibold tnum shadow-none focus-visible:ring-0" />
            {edit && amount != null && Math.abs(amount - edit.value) > 0.004 && <p className="tnum text-xs text-muted-foreground" data-testid="register-previous">{tr("expense_dialog.antes_era", { v: fmtEur(edit.value) })}</p>}
          </div>

          {recents.length > 0 && (
            <div className="space-y-1" data-testid="register-recents">
              <p className="text-xs text-muted-foreground">{tr("expense_dialog.recentes")}</p>
              <div className="flex flex-wrap gap-1.5">
                {recents.map((r, i) => (
                  <button
                    key={i} type="button" onClick={() => { setNote(r.note); setCategory(r.category || NONE); if (r.parcelId != null) setParcel(String(r.parcelId)); }}
                    className={cn("rounded-full border px-3 py-1 text-xs font-medium pointer-coarse:min-h-9", note === r.note && category === (r.category || NONE) ? "border-primary bg-primary/10 text-primary" : "border-border")}
                  >
                    {r.note}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="register-category">{tr("yoy.categoria")}</Label>
              {category !== NONE && newCat === null && (
                <button type="button" aria-pressed={isFav} aria-label={isFav ? tr("expenses.remover_favorita") : tr("expenses.marcar_favorita")} title={isFav ? tr("expenses.remover_favorita") : tr("expenses.marcar_favorita")} onClick={() => setFavs(isFav ? favs.filter((x) => x !== category) : [...favs, category])} className="-my-1 rounded-md p-1.5 text-muted-foreground hover:text-foreground pointer-coarse:p-2.5" data-testid="register-fav">
                  <Star className={cn("h-4 w-4", isFav && "fill-warning text-warning")} aria-hidden="true" />
                </button>
              )}
            </div>
            {newCat !== null ? (
              <div className="flex gap-1.5">
                <Input id="register-category" data-testid="register-new-category" autoComplete="off" autoFocus maxLength={60} value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder={tr("register_expense.nome_da_categoria")} aria-label={tr("register_expense.nome_da_nova_categoria")}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); criarCategoria(); } if (e.key === "Escape") { e.stopPropagation(); setNewCat(null); } }} />
                <Button type="button" onClick={criarCategoria} disabled={save.createCategory.isPending} data-testid="register-create-category">{tr("register_expense.criar")}</Button>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={tr("recurrence.categoria_favorita_aria")} data-testid="register-top-categories">
                {tiles.map((c) => {
                  const { Icon, hue } = categoryLook(c);
                  const on = category === c;
                  return (
                    <button key={c} type="button" aria-pressed={on} onClick={() => setCategory(on ? NONE : c)} data-testid="register-category-tile"
                      className={cn("flex min-w-0 flex-col items-center gap-1 rounded-lg border px-1 py-1.5 text-[11px] font-medium leading-tight pointer-coarse:min-h-14", on ? "border-primary bg-primary/10 text-primary" : "border-border bg-card")}>
                      <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: `hsl(${hue} 60% 45% / 0.15)`, color: `hsl(${hue} 60% 38%)` }}><Icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
                      <span className="w-full truncate text-center">{c}</span>
                    </button>
                  );
                })}
                <Select value={category} onValueChange={(v) => (v === NEW ? setNewCat("") : setCategory(v))}>
                  <SelectTrigger id="register-category" aria-label={tr("recurrence.mais_categorias_aria")} data-testid="register-category" className="h-auto min-w-0 flex-col gap-1 rounded-lg border-border bg-card px-1 py-1.5 text-[11px] font-medium leading-tight shadow-none pointer-coarse:min-h-14 [&>svg]:hidden">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-muted text-muted-foreground"><Ellipsis className="h-3.5 w-3.5" aria-hidden="true" /></span>
                    <span>{tr("recurrence.mais_categorias")}</span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{tr("register_expense.sem_categoria")}</SelectItem>
                    {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    <SelectItem value={NEW}>{tr("register_expense.criar_categoria")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-date">{tr("transactions_panel.data")}</Label>
            <Input id="register-date" data-testid="register-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 w-full text-sm" />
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

          {!edit && <RecurrenceField value={repeat} onChange={setRepeat} date={date} />}

          {impact && (
            <div className="space-y-1.5 rounded-xl bg-muted/50 p-3 text-xs" data-testid="register-impact">
              <p className="text-sm font-semibold">{tr("expense_dialog.orcamento_de", { c: category, v: fmtEur(impact.budget) })}</p>
              <div className="flex h-2 overflow-hidden rounded-full bg-border" role="img" aria-label={tr("expense_dialog.antes_depois_aria", { a: fmtEur(impact.before), d: fmtEur(impact.after) })}>
                <span className="bg-primary" style={{ width: `${pct}%` }} />
                <span className={impact.over ? "bg-destructive" : "bg-warning"} style={{ width: `${pctAdd}%` }} />
              </div>
              <div className="flex justify-between gap-2 text-muted-foreground"><span>{tr("expense_dialog.antes")}</span><b className="tnum text-foreground">{fmtEur(impact.before)}</b></div>
              <div className="flex justify-between gap-2 text-muted-foreground"><span>{tr("expense_dialog.depois")}</span><b className={cn("tnum", impact.over ? "text-destructive" : "text-success")}>{fmtEur(impact.after)} · {impact.over ? tr("expense_dialog.excede", { v: fmtEur(-impact.left) }) : tr("expense_dialog.sobram", { v: fmtEur(impact.left) })}</b></div>
            </div>
          )}

          {edit && changes.length > 0 && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs" data-testid="register-changes">
              <p className="mb-1 font-semibold">{tr("expense_dialog.o_que_mudou")}</p>
              <ul className="list-disc space-y-0.5 pl-4">{changes.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          )}
          {saved && <p role="status" className="text-xs text-success" data-testid="register-saved">{saved}</p>}
          {error && <p role="alert" className="text-sm text-destructive" data-testid="register-error">{error}</p>}

          <DialogFooter className="gap-2 sm:items-center">
            {edit && !confirmDelete && (
              <span className="mr-auto flex gap-1">
                <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)} data-testid="register-delete">{tr("organize_movements.eliminar")}</Button>
                {onSplit && edit.type === "expense" && <Button type="button" variant="ghost" onClick={() => { onOpenChange(false); onSplit(edit); }} data-testid="register-split">{tr("expense_split.dividir")}</Button>}
              </span>
            )}
            {edit && confirmDelete ? (
              <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2" role="alert" data-testid="register-confirm-delete">
                <span className="text-sm">{tr("expense_dialog.eliminar_esta_despesa")}</span>
                <span className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>{tr("platform_distribution.cancelar")}</Button>
                  <Button type="button" variant="destructive" size="sm" onClick={eliminar} data-testid="register-delete-confirm">{tr("organize_movements.eliminar")}</Button>
                </span>
              </div>
            ) : (
              <>
                <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{tr("platform_distribution.cancelar")}</Button>
                {!edit && <Button type="button" variant="outline" onClick={() => guardar(true)} data-testid="register-save-more">{tr("expense_dialog.guardar_e_adicionar_outra")}</Button>}
                <Button type="submit" data-testid="register-save">{tr("reconciliation_panel.guardar")}</Button>
              </>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
