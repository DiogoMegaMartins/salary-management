import { useState } from "react";
import { tr } from "@/i18n/core";
import { Archive, ArchiveRestore, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FilterChips, FiltersButton, type ActiveFilter } from "@/components/filters-button";
import { cn } from "@/lib/utils";
import { checkName, filterRows, type ManageRow } from "@shared/organizar";

/**
 * Lista de gestão com o mesmo gesto para tudo (categorias, plataformas): pesquisar, criar, renomear, arquivar e eliminar.
 * Só se elimina o que não está em uso; o resto arquiva-se (deixa de aparecer nas escolhas, mas o histórico mantém-se).
 */
export function ManageList({
  testPrefix, noun, newTitle, colors, rows, usesLabel, placeholderNew, onCreate, onRename, onArchive, onDelete,
}: {
  testPrefix: string;
  noun: string;
  newTitle: string;
  /** Com cores, a janela «Nova» pede também a cor e a meta (parcelas), e os filtros ganham «Com meta». */
  colors?: string[];
  rows: ManageRow[];
  usesLabel: (uses: number) => string;
  placeholderNew: string;
  onCreate: (name: string, extra?: { color: string; targetAmount: number | null }) => void;
  onRename: (id: number, name: string) => void;
  onArchive: (id: number, archived: boolean) => void;
  onDelete: (id: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState<"ativas" | "arquivadas" | "todas">("ativas");
  const [use, setUse] = useState<"todas" | "em_uso" | "sem_uso" | "com_meta">("todas");
  const [color, setColor] = useState(colors?.[0] ?? "");
  const [goal, setGoal] = useState("");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const shown = filterRows(rows, query, state !== "ativas").filter((r) =>
    (state !== "arquivadas" || r.archived) &&
    (use === "todas" || (use === "com_meta" ? r.goal : use === "em_uso" ? r.uses > 0 : r.uses === 0)));
  const active: ActiveFilter[] = [
    ...(state === "ativas" ? [] : [{ key: "state", label: tr(`manage_list.${state}`), clear: () => setState("ativas") }]),
    ...(use === "todas" ? [] : [{ key: "use", label: tr(`manage_list.${use}`), clear: () => setUse("todas") }]),
  ];
  const closeNew = () => { setAdding(false); setNewName(""); setGoal(""); setError(null); };

  const create = () => {
    const c = checkName(newName, rows);
    if (!c.ok) return setError(c.error);
    const target = Number(goal.replace(/\s/g, "").replace(",", "."));
    onCreate(c.name, colors ? { color, targetAmount: target > 0 ? target : null } : undefined);
    closeNew();
  };
  const rename = (id: number) => {
    const c = checkName(editName, rows, id);
    if (!c.ok) return setError(c.error);
    onRename(id, c.name);
    setEditing(null); setError(null);
  };

  return (
    <div className="space-y-4" data-testid={`${testPrefix}-manage`}>
      <div className="flex flex-wrap items-center gap-3 max-md:gap-2">
        <div className="relative min-w-0 flex-1 basis-56 max-md:basis-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("manage_list.procurar_noun", { noun: noun })} aria-label={tr("manage_list.procurar_noun_2", { noun: noun })} className="h-10 pl-9 max-md:h-11" data-testid={`${testPrefix}-search`} />
        </div>
        <FiltersButton testPrefix={testPrefix} active={active} onClear={() => { setState("ativas"); setUse("todas"); }}>
          <Choice label={tr("manage_list.estado")} value={state} onChange={setState} options={["ativas", "arquivadas", "todas"] as const} testPrefix={testPrefix} />
          <Choice label={tr("manage_list.uso")} value={use} onChange={setUse} options={colors ? (["todas", "em_uso", "sem_uso", "com_meta"] as const) : (["todas", "em_uso", "sem_uso"] as const)} testPrefix={testPrefix} />
        </FiltersButton>
        <Button onClick={() => { setAdding(true); setError(null); }} className="min-h-10 gap-1.5 max-md:w-11 max-md:px-0" data-testid={`${testPrefix}-add`}>
          <Plus className="h-4 w-4 max-md:h-5 max-md:w-5" aria-hidden /> <span className="max-md:sr-only">{tr("manage_list.nova")}</span>
        </Button>
      </div>
      <FilterChips active={active} />

      <Dialog open={adding} onOpenChange={(o) => (o ? setAdding(true) : closeNew())}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md content-start gap-4" data-testid={`${testPrefix}-new`}>
          <DialogHeader>
            <DialogTitle>{newTitle}</DialogTitle>
            <DialogDescription className="sr-only">{newTitle}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <label htmlFor={`${testPrefix}-new-name`} className="text-sm font-medium">{tr("budget.nome")}</label>
            <Input
              id={`${testPrefix}-new-name`} autoFocus value={newName} maxLength={80} placeholder={placeholderNew} className="h-10"
              onChange={(e) => { setNewName(e.target.value); setError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); create(); } }}
              data-testid={`${testPrefix}-new-input`}
            />
            {error && <p role="alert" className="text-sm text-destructive" data-testid={`${testPrefix}-error`}>{error}</p>}
          </div>
          {colors && (
            <>
              <div className="grid gap-1.5">
                <span className="text-sm font-medium" id={`${testPrefix}-color`}>{tr("parcels.cor")}</span>
                <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${testPrefix}-color`}>
                  {colors.map((c) => (
                    <button key={c} type="button" onClick={() => setColor(c)} aria-pressed={color === c} aria-label={`${tr("parcels.cor")} ${c}`} className="h-9! w-9! min-h-0! min-w-0! rounded-full ring-offset-2 ring-offset-background aria-pressed:ring-2 aria-pressed:ring-foreground" style={{ background: c }} />
                  ))}
                </div>
              </div>
              <div className="grid gap-1.5">
                <label htmlFor={`${testPrefix}-goal`} className="text-sm font-medium">{tr("manage_list.meta_opcional")}</label>
                <Input id={`${testPrefix}-goal`} inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="0,00 €" className="tnum h-10" />
              </div>
            </>
          )}
          <DialogFooter className="flex-row justify-end gap-2">
            <Button variant="ghost" onClick={closeNew}>{tr("budget.cancelar")}</Button>
            <Button onClick={create} data-testid={`${testPrefix}-new-save`}>{tr("expenses.criar")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {error && !adding && <p role="alert" className="text-sm text-destructive" data-testid={`${testPrefix}-error`}>{error}</p>}

      <div className="overflow-hidden rounded-2xl border border-card-border bg-card">
        {shown.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground" data-testid={`${testPrefix}-empty`}>
            {query ? tr("manage_list.nada_encontrado_para_esta_pesquisa") : rows.length === 0 ? tr("manage_list.ainda_nao_ha", { noun: noun.toLowerCase() }) : tr("manage_list.nao_ha_para_mostrar", { noun: noun.toLowerCase() })}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {shown.map((r) => (
              <li key={r.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5", r.archived && "bg-muted/30")} data-testid={`${testPrefix}-row-${r.id}`} data-archived={r.archived}>
                {editing === r.id ? (
                  <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                    <Input
                      autoFocus value={editName} maxLength={80} aria-label={tr("manage_list.novo_nome_de_name", { name: r.name })} className="h-10 min-w-0 flex-1 basis-48"
                      onChange={(e) => { setEditName(e.target.value); setError(null); }}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); rename(r.id); } if (e.key === "Escape") { setEditing(null); setError(null); } }}
                      data-testid={`${testPrefix}-rename-input`}
                    />
                    <Button onClick={() => rename(r.id)} className="min-h-10" data-testid={`${testPrefix}-rename-save`}>{tr("expenses.guardar")}</Button>
                    <Button variant="ghost" onClick={() => { setEditing(null); setError(null); }} className="min-h-10">{tr("budget.cancelar")}</Button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className={cn("break-words text-sm font-medium", r.archived && "text-muted-foreground")}>{r.name}</p>
                      <p className="text-xs text-muted-foreground">{r.archived ? tr("manage_list.arquivada") : ""}{usesLabel(r.uses)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 text-muted-foreground" aria-label={tr("manage_list.renomear_name", { name: r.name })} title={tr("manage_list.renomear")} onClick={() => { setEditing(r.id); setEditName(r.name); setError(null); }} data-testid={`${testPrefix}-rename-${r.id}`}>
                        <Pencil className="h-4 w-4" aria-hidden />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 text-muted-foreground" aria-label={`${r.archived ? tr("manage_list.restaurar") : tr("catalogs.arquivar")} ${r.name}`} title={r.archived ? tr("manage_list.restaurar") : tr("catalogs.arquivar")} onClick={() => onArchive(r.id, !r.archived)} data-testid={`${testPrefix}-archive-${r.id}`}>
                        {r.archived ? <ArchiveRestore className="h-4 w-4" aria-hidden /> : <Archive className="h-4 w-4" aria-hidden />}
                      </Button>
                      <Button
                        variant="ghost" size="icon" className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive" disabled={r.uses > 0}
                        aria-label={tr("manage_list.eliminar_name", { name: r.name })} title={r.uses > 0 ? tr("manage_list.esta_em_uso_arquiva_em_vez_de_eliminar") : tr("organize_movements.eliminar")}
                        onClick={() => onDelete(r.id)} data-testid={`${testPrefix}-delete-${r.id}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

    </div>
  );
}

/** Um grupo de escolha dentro dos Filtros. */
function Choice<T extends string>({ label, value, onChange, options, testPrefix }: { label: string; value: T; onChange: (v: T) => void; options: readonly T[]; testPrefix: string }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((o) => (
          <Button key={o} type="button" variant={value === o ? "default" : "outline"} className="h-9 px-3 pointer-coarse:min-h-11" aria-pressed={value === o} onClick={() => onChange(o)} data-testid={`${testPrefix}-filter-${o}`}>{tr(`manage_list.${o}` as "manage_list.todas")}</Button>
        ))}
      </div>
    </div>
  );
}
