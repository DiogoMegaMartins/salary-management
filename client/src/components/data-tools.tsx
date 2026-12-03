import { useRef, useState } from "react";
import { describeChange } from "@shared/i18n/change-log";
import { tr } from "@/i18n/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SectionCard } from "@/components/kpi";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { errMsg } from "@/components/catalogs";
import { Link } from "wouter";
import { useAppState } from "@/lib/app";
import { cn, daysSince } from "@/lib/utils";
import { parseCsv } from "@shared/evo08";

const NONE = "-1";

/** Versão e ambiente da aplicação. */
/** Versão, ambiente, formato de backup, último backup e atalhos: no topo da Ajuda. */
export function AppInfo({ updatedAt }: { updatedAt?: string }) {
  const q = useQuery<any>({ queryKey: ["/api/app-info"], staleTime: 60000 });
  const { data } = useAppState();
  // última cópia de segurança guardada (exportada) e se o lembrete já passou
  const s = data?.settings;
  const since = s ? daysSince(s.lastBackupAt) : null;
  const overdue = s ? since === null || since >= s.backupReminderDays : false;
  const sep = <span aria-hidden="true" className="mx-1.5">·</span>;
  return (
    <p className="flex flex-wrap items-center gap-y-0.5" data-testid="app-info">
      <span>{tr("data_tools.versao", { v: q.data?.version ?? "…" })}</span>
      {q.data && <>{sep}<span>{tr("data_tools.ambiente", { v: q.data.environment })}</span>{sep}<span>{tr("data_tools.formato_backup", { v: q.data.schemaVersion })}</span></>}
      {updatedAt && <>{sep}<span>{tr("data_tools.ajuda_atualizada", { v: updatedAt })}</span></>}
      {s && (
        <>
          {sep}
          <Link href="/dados" data-testid="backup-status" className={cn("underline-offset-2 hover:underline", overdue && "font-medium text-warning")}>
            {since === null ? tr("data_tools.ainda_sem_backup_guardado") : since === 0 ? tr("data_tools.backup_guardado_hoje") : tr("data_tools.ultimo_backup_ha_since_v2", { dias: tr("unit.dias", { n: since }) })}
            {overdue ? ": guarda um novo" : ""}
          </Link>
        </>
      )}
      <span className="hidden lg:inline-flex lg:items-center">{sep}{tr("data_tools.atalhos_carrega")}&nbsp;<kbd className="rounded-sm border border-border bg-muted px-1 text-[10px]">?</kbd></span>
    </p>
  );
}

/** Verificar dados: erros bloqueantes e avisos informativos; nunca corrige valores sozinho. */
export function VerifyData() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const q = useQuery<any>({ queryKey: ["/api/verify"], staleTime: 0, enabled: false });
  const [ran, setRan] = useState(false);
  const run = async () => { try { await q.refetch(); setRan(true); } catch (e) { toast({ title: tr("data_tools.nao_foi_possivel_verificar"), description: errMsg(e), variant: "destructive" }); } };
  const issues: any[] = q.data?.issues ?? [];
  const errs = issues.filter((i) => i.severity === "erro");
  const warns = issues.filter((i) => i.severity === "aviso");
  void qc;
  return (
    <SectionCard title={tr("data_tools.verificar_dados")} description={tr("data_tools.procura_inconsistencias_sem_alterar_na")}>
      <div className="space-y-3" data-testid="verify-data">
        <Button size="sm" onClick={run} disabled={q.isFetching} data-testid="button-verify">{q.isFetching ? tr("lock.verificando") : tr("data_tools.verificar_dados")}</Button>
        {ran && issues.length === 0 && <p className="text-sm text-success" data-testid="verify-ok">{tr("data_tools.sem_problemas_encontrados")}</p>}
        {ran && issues.length > 0 && (
          <div className="space-y-2 text-sm" data-testid="verify-result">
            <p><span className="font-medium text-destructive">{tr("data_tools.erros_avisos_erro", { n: errs.length })}</span> · <span className="font-medium text-warning">{tr("data_tools.avisos_n", { n: warns.length })}</span></p>
            <ul className="space-y-1.5">
              {[...errs, ...warns].slice(0, 100).map((i, k) => (
                <li key={k} className={`rounded-md border p-2 ${i.severity === "erro" ? "border-destructive/40" : "border-amber-500/40"}`} data-testid={`issue-${i.code}`}>
                  <p><span className="font-medium">{i.severity === "erro" ? tr("data_tools.erro") : tr("data_tools.aviso")}</span> · {i.where}: {i.message}</p>
                  <p className="text-xs text-muted-foreground">{tr("data_tools.sugestao", { fix: i.fix })}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SectionCard>
  );
}

/** Histórico de alterações financeiras relevantes. */
export function ChangeHistory() {
  const q = useQuery<any[]>({ queryKey: ["/api/change-log"], staleTime: 0, enabled: false });
  const [shown, setShown] = useState(false);
  const rows = q.data ?? [];
  return (
    <SectionCard
      className="h-auto min-h-0 lg:max-w-3xl"
      title={tr("data_tools.historico_de_alteracoes")}
      description={tr("data_tools.registo_das_alteracoes_financeiras_rel")}
      actions={
        <Button size="sm" variant="outline" aria-expanded={shown} aria-controls="history-panel" data-testid="button-history" onClick={() => { if (shown) setShown(false); else { setShown(true); q.refetch(); } }}>
          {shown ? tr("data_tools.esconder_historico") : tr("data_tools.mostrar_historico")}
        </Button>
      }
    >
      <div id="history-panel" className="space-y-2" hidden={!shown}>
        {shown && q.isFetching && rows.length === 0 && <p className="text-sm text-muted-foreground">{tr("data_tools.a_carregar")}</p>}
        {shown && !q.isFetching && rows.length === 0 && <p className="text-sm text-muted-foreground">{tr("data_tools.sem_registos")}</p>}
        {shown && rows.length > 0 && (
          <ul className="max-h-72 space-y-1 overflow-y-auto text-xs" data-testid="history-list">
            {rows.slice(0, 200).map((l) => {
              const d = describeChange(l);
              return <li key={l.id} className="border-b border-border/50 pb-1"><span className="text-muted-foreground">{l.at.slice(0, 16).replace("T", " ")}</span> · {d.entity} · {d.action}{d.summary ? ` · ${d.summary}` : ""}</li>;
            })}
          </ul>
        )}
      </div>
      {!shown && <p className="text-sm text-muted-foreground">{tr("data_tools.o_historico_esta_escondido")}</p>}
    </SectionCard>
  );
}

/** Importação CSV: ficheiro, mapeamento, pré-visualização, erros por linha e confirmação. */
export function CsvImport() {
  const { data } = useAppState();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [header, setHeader] = useState<string[]>([]);
  const [map, setMap] = useState({ date: "0", amount: "1", category: NONE, note: NONE });
  const [parcel, setParcel] = useState("");
  const [allowPos, setAllowPos] = useState(false);
  const [pv, setPv] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const parcels = (data?.parcels ?? []).filter((p) => !p.archived);
  const mapping = () => ({ date: Number(map.date), amount: Number(map.amount), ...(map.category !== NONE ? { category: Number(map.category) } : {}), ...(map.note !== NONE ? { note: Number(map.note) } : {}) });
  const fail = (title: string) => (e: unknown) => toast({ title, description: errMsg(e), variant: "destructive" });

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return toast({ title: tr("data_tools.ficheiro_demasiado_grande_max_5_mb"), variant: "destructive" });
    const t = await f.text();
    const rows = parseCsv(t).rows;
    setText(t); setName(f.name); setHeader(rows[0] ?? []); setPv(null); setDone(null);
    const find = (re: RegExp, d: string) => { const i = (rows[0] ?? []).findIndex((c) => re.test(c)); return i >= 0 ? String(i) : d; };
    setMap({ date: find(/data|date/i, "0"), amount: find(/montante|valor|amount/i, "1"), category: find(/categ/i, NONE), note: find(/descri|nota|note|memo/i, NONE) });
  };
  const preview = async () => {
    setBusy(true);
    try { setPv(await (await apiRequest("POST", "/api/import/csv/preview", { text, mapping: mapping(), hasHeader: true, allowPositive: allowPos })).json()); }
    catch (e) { fail("Não foi possível pré-visualizar")(e); } finally { setBusy(false); }
  };
  const doImport = async (force = false) => {
    if (busy) return;
    if (!(await ask(tr("data_tools.importar_validas_movimento_s_como_desp", { validas: pv.summary.validas, v2: force ? " (ficheiro já importado antes)" : "" })))) return;
    setBusy(true);
    try {
      const r = await (await apiRequest("POST", "/api/import/csv", { text, mapping: mapping(), hasHeader: true, allowPositive: allowPos, parcelId: Number(parcel), force, fileName: name })).json();
      setDone(`${r.imported} movimento(s) importado(s).`); setPv(null); setText("");
      qc.invalidateQueries({ queryKey: ["/api/state"] });
      toast({ title: tr("data_tools.importacao_concluida") });
    } catch (e) { fail("Não foi possível importar")(e); } finally { setBusy(false); }
  };
  const colOpts = header.map((h, i) => <SelectItem key={i} value={String(i)}>{h || `Coluna ${i + 1}`}</SelectItem>);
  const sel = (k: keyof typeof map, label: string, optional = false) => (
    <div className="space-y-1"><Label className="text-xs text-muted-foreground">{label}</Label>
      <Select value={map[k]} onValueChange={(v) => { setMap({ ...map, [k]: v }); setPv(null); }}>
        <SelectTrigger aria-label={tr("data_tools.coluna_k", { k: k })} className="h-9 text-xs" data-testid={`csv-map-${k}`}><SelectValue /></SelectTrigger>
        <SelectContent>{optional && <SelectItem value={NONE}>{tr("data_tools.nao_usar")}</SelectItem>}{colOpts}</SelectContent>
      </Select></div>
  );
  return (
    <SectionCard title={tr("data_tools.importar_csv")} description={tr("data_tools.importa_despesas_de_um_extrato_csv_dat")}>
      {dialog}
      <div className="space-y-3 text-sm" data-testid="csv-import">
        <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} data-testid="input-csv-file" />
        <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} data-testid="button-csv-choose">{name || "Escolher ficheiro CSV"}</Button>
        {text && (
          <>
            <div className="grid gap-2 sm:grid-cols-4">{sel("date", "Coluna da data")}{sel("amount", "Coluna do montante")}{sel("category", "Categoria", true)}{sel("note", "Descrição", true)}</div>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
              <div className="space-y-1"><Label className="text-xs text-muted-foreground">{tr("data_tools.parcela_de_destino")}</Label>
                <Select value={parcel} onValueChange={setParcel}><SelectTrigger aria-label={tr("data_tools.parcela_das_linhas_importadas")} className="h-9 text-xs" data-testid="csv-parcel"><SelectValue placeholder={tr("data_tools.escolher_parcela")} /></SelectTrigger><SelectContent>{parcels.map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent></Select></div>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={allowPos} onChange={(e) => { setAllowPos(e.target.checked); setPv(null); }} />{tr("data_tools.aceitar_montantes_positivos_como_despe")}</label>
            </div>
            <Button size="sm" onClick={preview} disabled={busy} data-testid="button-csv-preview">{tr("data_tools.pre_visualizar")}</Button>
          </>
        )}
        {pv && (
          <div className="space-y-2" data-testid="csv-preview">
            <p data-testid="csv-summary">{pv.summary.total} linha(s): <b>{pv.summary.validas}</b> a importar · <b className="text-destructive">{pv.summary.erros}</b> com erro · <b className="text-warning">{pv.summary.duplicadas}</b> duplicada(s).</p>
            {pv.alreadyImported && <p className="text-warning" data-testid="csv-already">{tr("data_tools.este_ficheiro_ja_foi_importado_antes")}</p>}
            <ul className="max-h-60 space-y-0.5 overflow-y-auto text-xs">
              {pv.results.filter((r: any) => !r.ok || r.duplicate).slice(0, 100).map((r: any) => (
                <li key={r.line} className={r.ok ? "text-warning" : "text-destructive"}>Linha {r.line}: {r.ok ? `possível duplicado (${r.duplicate === "ficheiro" ? "no ficheiro" : tr("data_tools.ja_existe")})` : r.errors.join("; ")}</li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Button size="sm" disabled={busy || !parcel || pv.summary.erros > 0 || pv.summary.validas === 0 || pv.alreadyImported} onClick={() => doImport(false)} data-testid="button-csv-import">Importar {pv.summary.validas}</Button>
              {pv.alreadyImported && <Button size="sm" variant="outline" disabled={busy || !parcel || pv.summary.erros > 0} onClick={() => doImport(true)}>{tr("data_tools.importar_mesmo_assim")}</Button>}
            </div>
            {!parcel && <p className="text-xs text-muted-foreground">{tr("data_tools.escolhe_a_parcela_de_destino_para_impo")}</p>}
          </div>
        )}
        {done && <p className="text-success" role="status" data-testid="csv-done">{done}</p>}
      </div>
    </SectionCard>
  );
}
