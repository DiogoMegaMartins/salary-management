import type { ParcelType, TxType } from "@shared/schema";
import { useState } from "react";
import { tr } from "@/i18n/core";
import { Archive, ArchiveRestore, Check, ChevronDown, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConfirm } from "@/components/confirm";
import { Chips } from "@/components/chips";
import { FilterChips, FiltersButton, type ActiveFilter } from "@/components/filters-button";
import { useToast } from "@/hooks/use-toast";
import { useSave, type AppState } from "@/lib/app";
import { KINDS } from "@shared/calc";
import { TX_NATURES } from "@shared/constants";

/** Extrai a mensagem útil de erros do tipo `409: {"message":"..."}`. */
export function errMsg(err: unknown): string {
  const raw = String((err as { message?: unknown } | null | undefined)?.message ?? tr("catalogs.erro_inesperado"));
  const i = raw.indexOf("{");
  if (i >= 0) {
    try {
      const j = JSON.parse(raw.slice(i));
      return j.message ?? j.error ?? raw;
    } catch {
      /* usa texto cru */
    }
  }
  return raw;
}

/* ------------------------------------------------------------------ dropdown de plataformas */

/**
 * Seleção múltipla reutilizável a partir do catálogo.
 * Plataformas arquivadas só aparecem se já estiverem selecionadas (histórico).
 */
export function PlatformPicker({
  state,
  value,
  onChange,
  testId,
}: {
  state: AppState;
  value: number[];
  onChange: (ids: number[]) => void;
  testId?: string;
}) {
  const save = useSave();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const all = state.platforms ?? [];
  const options = all.filter((p) => !p.archived || value.includes(p.id));
  const selected = all.filter((p) => value.includes(p.id));
  const toggle = (id: number) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  const create = () => {
    save.createPlatform.mutate(
      { name },
      {
        onSuccess: (p: { id: number }) => {
          setName("");
          onChange([...value, p.id]);
        },
        onError: (e) => toast({ title: tr("catalogs.nao_foi_possivel_criar"), description: errMsg(e), variant: "destructive" }),
      },
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-auto min-h-9 w-full justify-between whitespace-normal px-2 py-2 text-left text-xs font-normal" data-testid={testId} aria-label={tr("organize.plataformas")}>
          <span className="flex min-w-0 max-w-full flex-1 flex-wrap gap-1">
            {selected.length === 0 ? (
              <span className="text-muted-foreground">{tr("catalogs.sem_plataformas")}</span>
            ) : (
              selected.map((p) => (
                <Badge key={p.id} variant="secondary" className="min-w-0 max-w-full whitespace-normal text-[11px]">
                  <span className="min-w-0 wrap-anywhere">{p.name}{p.archived ? " (arquivada)" : ""}</span>
                </Badge>
              ))
            )}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-2 p-2" align="start">
        {options.length === 0 && (
          <p className="px-1 py-2 text-xs text-muted-foreground">{tr("catalogs.ainda_nao_ha_plataformas_cria_a_primei")}</p>
        )}
        <div className="max-h-48 space-y-0.5 overflow-auto">
          {options.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => toggle(p.id)}
              className="flex w-full items-center gap-2 whitespace-normal rounded-sm px-2 py-1.5 text-left text-xs hover:bg-muted"
              aria-pressed={value.includes(p.id)}
              data-testid={`option-platform-${p.id}`}
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border" aria-hidden="true">
                {value.includes(p.id) && <Check className="h-3 w-3" />}
              </span>
              <span className="min-w-0 wrap-anywhere">{p.name}</span>
              {p.archived ? <span className="text-muted-foreground">{tr("catalogs.arquivada")}</span> : null}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 border-t pt-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tr("catalogs.criar_plataforma")}
            className="h-8 text-xs"
            aria-label={tr("catalogs.nome_da_nova_plataforma")}
            onKeyDown={(e) => e.key === "Enter" && name.trim() && create()}
          />
          <Button size="sm" className="h-8" disabled={!name.trim() || save.createPlatform.isPending} onClick={create} aria-label={tr("catalogs.criar_plataforma_2")}>
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ------------------------------------------------------------------ criar tipo (dialog) */

export function CreateTypeDialog({
  kind: fixed,
  open,
  onOpenChange,
  onCreated,
}: {
  /** Sem `kind`, escolhe-se na própria janela. */
  kind?: "parcel" | "tx";
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated?: (type: ParcelType & TxType) => void;
}) {
  const save = useSave();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const baseFor = (k: "parcel" | "tx") => (k === "parcel" ? "investimento" : "despesa");
  const [kind, setKind] = useState(fixed ?? "parcel");
  const [base, setBase] = useState(baseFor(kind));
  const submit = () => {
    const opts = {
      onSuccess: (t: ParcelType | TxType) => {
        toast({ title: tr("catalogs.tipo_criado") });
        setName("");
        onOpenChange(false);
        onCreated?.(t as ParcelType & TxType); // quem pede sabe qual dos dois tipos criou (`kind`)
      },
      onError: (e: unknown) => toast({ title: tr("catalogs.nao_foi_possivel_criar"), description: errMsg(e), variant: "destructive" }),
    };
    if (kind === "parcel") save.createParcelType.mutate({ name, baseKind: base }, opts);
    else save.createTxType.mutate({ name, nature: base }, opts);
  };
  const options = kind === "parcel" ? KINDS.map((k) => ({ value: k.value as string, label: k.label })) : TX_NATURES.map((n) => ({ value: n.value as string, label: n.label }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{!fixed ? tr("catalogs.novo_tipo") : kind === "parcel" ? tr("catalogs.novo_tipo_de_parcela_meta") : tr("catalogs.novo_tipo_de_movimento")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {!fixed && (
            <Chips label={tr("catalogs.tipo_de")} value={kind} testId="new-type-kind" onChange={(k) => { setKind(k); setBase(baseFor(k)); }}
              options={[{ value: "parcel", label: tr("catalogs.parcela_meta") }, { value: "tx", label: tr("catalogs.movimento") }]} />
          )}
          <div className="space-y-1.5">
            <Label htmlFor="new-type-name">{tr("budget.nome")}</Label>
            <Input id="new-type-name" value={name} onChange={(e) => setName(e.target.value)} data-testid="input-new-type-name" />
          </div>
          <div className="space-y-1.5">
            <Label>{kind === "parcel" ? tr("catalogs.comportamento_base") : tr("catalogs.natureza")}</Label>
            <Chips label={tr("catalogs.tipo_base")} value={base} onChange={setBase} options={options} testId="new-type-base" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>{tr("budget.cancelar")}</Button>
          <Button onClick={submit} disabled={!name.trim()} data-testid="button-create-type">{tr("expenses.criar")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ gestão central (Definições) */

type Row = { id: number; name: string; archived: number; sub: string };
type TypeState = "ativos" | "arquivados" | "todos";
type TypeKind = "todos" | "parcel" | "tx";

function TypeGroup({
  title,
  rows,
  onRename,
  onArchive,
  onDelete,
  testPrefix,
}: {
  title: string;
  rows: Row[];
  onRename: (id: number, name: string) => void;
  onArchive: (id: number, archived: boolean) => void;
  onDelete: (id: number) => void;
  testPrefix: string;
}) {
  return (
    <section className="min-w-0 space-y-2" data-testid={`group-${testPrefix}`}>
      <h2 className="text-sm font-semibold">{title}</h2>
      <div className="overflow-hidden rounded-2xl border border-card-border bg-card">
        {rows.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted-foreground">{tr("catalogs.nao_ha_tipos_para_mostrar")}</p>}
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2" data-testid={`row-${testPrefix}-${r.id}`}>
              <Input
                key={r.name}
                defaultValue={r.name}
                aria-label={tr("catalogs.nome_name", { name: r.name })}
                className={`h-9 min-w-0 flex-1 basis-32 text-sm ${r.archived ? "text-muted-foreground" : ""}`}
                onBlur={(e) => e.target.value.trim() !== r.name && onRename(r.id, e.target.value)}
              />
              <div className="ml-auto flex items-center gap-1">
                <Badge variant="outline" className="shrink-0 text-[11px]">{r.sub}</Badge>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9 shrink-0 text-muted-foreground"
                  title={r.archived ? tr("parcels.reativar") : tr("catalogs.arquivar")}
                  aria-label={`${r.archived ? tr("parcels.reativar") : tr("catalogs.arquivar")} ${r.name}`}
                  onClick={() => onArchive(r.id, !r.archived)}
                >
                  {r.archived ? <ArchiveRestore className="h-4 w-4" aria-hidden /> : <Archive className="h-4 w-4" aria-hidden />}
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9 text-muted-foreground hover:text-destructive"
                  title={tr("organize_movements.eliminar")}
                  aria-label={tr("manage_list.eliminar_name", { name: r.name })}
                  onClick={() => onDelete(r.id)}
                  data-testid={`button-delete-${testPrefix}-${r.id}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Tipos personalizados de parcela/meta e de movimento (as plataformas gerem-se em Organizar › Plataformas). */
export function TypesSection({ state }: { state: AppState }) {
  const save = useSave();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<TypeState>("ativos");
  const [kind, setKind] = useState<TypeKind>("todos");
  const fail = (title: string) => (e: unknown) => toast({ title, description: errMsg(e), variant: "destructive" });
  const { ask, dialog: confirmDialog } = useConfirm();
  const confirmDelete = (what: string, run: () => void) =>
    ask(tr("catalogs.eliminar_what", { what: what }), tr("catalogs.so_e_possivel_se_nao_estiver_em_uso"), tr("organize_movements.eliminar")).then((ok) => ok && run());
  const natureLabel = (n: string) => TX_NATURES.find((x) => x.value === n)?.label ?? n;
  const kindLabel = (k: string) => KINDS.find((x) => x.value === k)?.label ?? k;
  const q = query.trim().toLocaleLowerCase();
  const visible = (r: Row) => (status === "todos" || (status === "arquivados") === !!r.archived) && r.name.toLocaleLowerCase().includes(q);
  const statusLabel = (v: TypeState) => tr(`catalogs.${v}`);
  const kindName = (v: TypeKind) => (v === "parcel" ? tr("catalogs.parcela_meta") : v === "tx" ? tr("catalogs.movimento") : tr("catalogs.todos"));
  const active: ActiveFilter[] = [
    ...(kind === "todos" ? [] : [{ key: "kind", label: kindName(kind), clear: () => setKind("todos") }]),
    ...(status === "ativos" ? [] : [{ key: "status", label: statusLabel(status), clear: () => setStatus("ativos") }]),
  ];
  const noun = tr("catalogs.tipo");

  return (
    <div className="space-y-4" data-testid="section-types">
      {confirmDialog}
      <div className="flex flex-wrap items-center gap-3 max-md:gap-2">
        <div className="relative min-w-0 flex-1 basis-56 max-md:basis-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("manage_list.procurar_noun", { noun })} aria-label={tr("manage_list.procurar_noun_2", { noun })} className="h-10 pl-9 max-md:h-11" data-testid="types-search" />
        </div>
        <FiltersButton testPrefix="types" active={active} onClear={() => { setKind("todos"); setStatus("ativos"); }}>
          <div className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">{tr("catalogs.tipo_de")}</span>
            <Chips label={tr("catalogs.tipo_de")} value={kind} onChange={setKind} testId="types-filter-kind" options={(["todos", "parcel", "tx"] as const).map((v) => ({ value: v, label: kindName(v) }))} />
          </div>
          <div className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">{tr("manage_list.estado")}</span>
            <Chips label={tr("manage_list.estado")} value={status} onChange={setStatus} testId="types-filter-status" options={(["ativos", "arquivados", "todos"] as const).map((v) => ({ value: v, label: statusLabel(v) }))} />
          </div>
        </FiltersButton>
        <Button onClick={() => setAdding(true)} className="min-h-10 gap-1.5 max-md:w-11 max-md:px-0" data-testid="types-add">
          <Plus className="h-4 w-4 max-md:h-5 max-md:w-5" aria-hidden /> <span className="max-md:sr-only">{tr("catalogs.novo")}</span>
        </Button>
      </div>
      <FilterChips active={active} />

      <div className={`grid gap-4 ${kind === "todos" ? "lg:grid-cols-2" : ""}`}>
        {kind !== "tx" && (
          <TypeGroup
            title={tr("catalogs.tipos_de_parcela_meta")}
            testPrefix="parcel-type"
            rows={(state.parcelTypes ?? []).map((t) => ({ id: t.id, name: t.name, archived: t.archived, sub: kindLabel(t.baseKind) })).filter(visible)}
            onRename={(id, name) => save.updateParcelType.mutate({ id, patch: { name } }, { onError: fail(tr("fail.renomear")) })}
            onArchive={(id, archived) => save.updateParcelType.mutate({ id, patch: { archived: archived ? 1 : 0 } })}
            onDelete={(id) => confirmDelete(tr("ui.este_tipo"), () => save.deleteParcelType.mutate(id, { onError: fail(tr("fail.eliminar")) }))}
          />
        )}
        {kind !== "parcel" && (
          <TypeGroup
            title={tr("catalogs.tipos_de_movimento")}
            testPrefix="tx-type"
            rows={(state.txTypes ?? []).map((t) => ({ id: t.id, name: t.name, archived: t.archived, sub: natureLabel(t.nature) })).filter(visible)}
            onRename={(id, name) => save.updateTxType.mutate({ id, patch: { name } }, { onError: fail(tr("fail.renomear")) })}
            onArchive={(id, archived) => save.updateTxType.mutate({ id, patch: { archived: archived ? 1 : 0 } })}
            onDelete={(id) => confirmDelete(tr("ui.este_tipo"), () => save.deleteTxType.mutate(id, { onError: fail(tr("fail.eliminar")) }))}
          />
        )}
      </div>

      {adding && <CreateTypeDialog open onOpenChange={setAdding} />}
    </div>
  );
}
