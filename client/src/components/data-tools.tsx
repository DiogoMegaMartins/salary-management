import { fmtEur } from "@shared/calc";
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
import { paginate, pageWindow } from "@shared/pagination";
import type { AppInfo, ChangeLogRow, CsvPreview, VerifyResult } from "@/lib/api-types";

const NONE = "-1";

/** Versão e ambiente da aplicação. */
/** Versão, ambiente, formato de backup, último backup e atalhos: no topo da Ajuda. */
export function AppInfo({ updatedAt }: { updatedAt?: string }) {
  const q = useQuery<AppInfo>({ queryKey: ["/api/app-info"], staleTime: 60000 });
  const { data } = useAppState();
  // última cópia de segurança guardada (exportada) e se o lembrete já passou
  const s = data?.settings;
  const since = s ? daysSince(s.lastBackupAt) : null;
  const overdue = s ? since === null || since >= s.backupReminderDays : false;
  const sep = <span aria-hidden="true" className="mx-1.5">·</span>;
  return (
    <p className="flex flex-wrap items-center gap-y-0.5" data-testid="app-info">
      <span>{tr("data_tools.versao", { v: q.data?.version ?? "…" })}</span>
      {q.data && <>{sep}<span>{tr("data_tools.ambiente", { v: q.data.environment === "produção" ? tr("data_tools.env_producao") : q.data.environment === "desenvolvimento" ? tr("data_tools.env_desenvolvimento") : q.data.environment })}</span>{sep}<span>{tr("data_tools.formato_backup", { v: q.data.schemaVersion })}</span></>}
      {updatedAt && <>{sep}<span>{tr("data_tools.ajuda_atualizada", { v: updatedAt })}</span></>}
      {s && (
        <>
          {sep}
          <Link href="/dados" data-testid="backup-status" className={cn("underline-offset-2 hover:underline", overdue && "font-medium text-warning")}>
            {since === null ? tr("data_tools.ainda_sem_backup_guardado") : since === 0 ? tr("data_tools.backup_guardado_hoje") : tr("data_tools.ultimo_backup_ha_since_v2", { dias: tr("unit.dias", { n: since }) })}
            {overdue ? tr("data_tools.guarda_um_novo") : ""}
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
  const q = useQuery<VerifyResult>({ queryKey: ["/api/verify"], staleTime: 0, enabled: false });
  const [ran, setRan] = useState(false);
  const run = async () => { try { await q.refetch(); setRan(true); } catch (e) { toast({ title: tr("data_tools.nao_foi_possivel_verificar"), description: errMsg(e), variant: "destructive" }); } };
  const issues = q.data?.issues ?? [];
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

/** Alterações por página no Histórico. */
const HISTORY_PAGE = 10;

/** Histórico de alterações financeiras relevantes: filtro por tipo e paginação (números no computador, Anterior/Seguinte no telemóvel). */
export function ChangeHistory() {
  const q = useQuery<ChangeLogRow[]>({ queryKey: ["/api/change-log"], staleTime: 0, enabled: false });
  const [shown, setShown] = useState(false);
  const [kind, setKind] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const all = (q.data ?? []).map((l) => ({ l, d: describeChange(l) }));
  const kinds = Array.from(all.reduce((m, r) => m.set(r.d.entity, (m.get(r.d.entity) ?? 0) + 1), new Map<string, number>()).entries());
  const rows = kind ? all.filter((r) => r.d.entity === kind) : all;
  const pg = paginate(rows, page, HISTORY_PAGE);
  const go = (n: number) => setPage(Math.min(Math.max(0, n), pg.pages - 1));
  return (
    <SectionCard
      className="h-auto min-h-0"
      title={tr("data_tools.historico_de_alteracoes")}
      description={tr("data_tools.registo_das_alteracoes_financeiras_rel")}
      collapse={{ open: shown, onToggle: () => { if (shown) setShown(false); else { setShown(true); q.refetch(); } }, panelId: "history-panel", testId: "button-history" }}
    >
      <div className="space-y-3">
        {shown && q.isFetching && rows.length === 0 && <p className="text-sm text-muted-foreground">{tr("data_tools.a_carregar")}</p>}
        {shown && !q.isFetching && all.length === 0 && <p className="text-sm text-muted-foreground">{tr("data_tools.sem_registos")}</p>}
        {shown && all.length > 0 && (
          <>
            <div role="group" aria-label={tr("data_tools.historico_filtrar_por_tipo")} className="flex flex-wrap gap-1.5" data-testid="history-filters">
              {([[null, tr("data_tools.historico_tudo"), all.length], ...kinds.map(([k, n]) => [k, k, n] as const)] as const).map(([k, label, n]) => (
                <button
                  key={k ?? "todos"} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setPage(0); }} data-testid={`history-filter-${k ?? "todos"}`}
                  className={cn("rounded-full border px-3 py-1 text-xs font-medium pointer-coarse:min-h-9", kind === k ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}
                >
                  {label} <span className="tnum opacity-70">{n}</span>
                </button>
              ))}
            </div>
            <ul className="divide-y divide-border/60" data-testid="history-list">
              {pg.items.map(({ l, d }) => (
                <li key={l.id} className="grid gap-x-3 gap-y-0.5 py-2 text-sm sm:grid-cols-[8.5rem_7rem_minmax(0,1fr)] sm:items-baseline">
                  <span className="tnum text-xs text-muted-foreground">{l.at.slice(0, 16).replace("T", " ")}</span>
                  <span className="text-xs font-medium">{d.entity}</span>
                  <span className="min-w-0">{d.action}{d.summary ? <span className="text-muted-foreground"> · {d.summary}</span> : null}</span>
                </li>
              ))}
            </ul>
            <nav className="flex flex-wrap items-center justify-between gap-2" aria-label={tr("data_tools.historico_paginas")} data-testid="history-pager">
              <span className="tnum text-xs text-muted-foreground" aria-live="polite" data-testid="history-range">{tr("data_tools.historico_intervalo", { de: pg.from, a: pg.to, total: rows.length })}</span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" className="pointer-coarse:min-h-11" disabled={pg.page === 0} onClick={() => go(pg.page - 1)} data-testid="history-prev">{tr("data_tools.historico_anterior")}</Button>
                <span className="hidden items-center gap-1 sm:flex">
                  {pageWindow(pg.page, pg.pages).map((n, i) => n == null
                    ? <span key={`e${i}`} className="px-1 text-xs text-muted-foreground" aria-hidden="true">…</span>
                    : <Button key={n} variant={n === pg.page ? "default" : "ghost"} size="sm" className="h-8 min-w-8 px-2 tnum" aria-current={n === pg.page ? "page" : undefined} aria-label={tr("data_tools.historico_pagina_n", { n: n + 1 })} onClick={() => go(n)} data-testid={`history-page-${n + 1}`}>{n + 1}</Button>)}
                </span>
                <Button variant="outline" size="sm" className="pointer-coarse:min-h-11" disabled={pg.page >= pg.pages - 1} onClick={() => go(pg.page + 1)} data-testid="history-next">{tr("data_tools.historico_seguinte")}</Button>
              </div>
            </nav>
          </>
        )}
      </div>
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
  const [pv, setPv] = useState<CsvPreview | null>(null);
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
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
    try {
      const p: CsvPreview = await (await apiRequest("POST", "/api/import/csv/preview", { text, mapping: mapping(), hasHeader: true, allowPositive: allowPos })).json();
      setEscolhas({ ...p.suggestions }); setPv(p);
    }
    catch (e) { fail(tr("fail.previsualizar"))(e); } finally { setBusy(false); }
  };
  const doImport = async (force = false) => {
    if (busy) return;
    if (!pv) return;
    if (!(await ask(tr("data_tools.importar_validas_movimento_s_como_desp", { validas: pv.summary.validas, v2: force ? " (ficheiro já importado antes)" : "" })))) return;
    setBusy(true);
    try {
      const r = await (await apiRequest("POST", "/api/import/csv", { text, mapping: mapping(), hasHeader: true, allowPositive: allowPos, parcelId: Number(parcel), force, fileName: name, categories: escolhas })).json();
      setDone(`${r.imported} movimento(s) importado(s).`); setPv(null); setText("");
      qc.invalidateQueries({ queryKey: ["/api/state"] });
      toast({ title: tr("data_tools.importacao_concluida") });
    } catch (e) { fail(tr("fail.importar"))(e); } finally { setBusy(false); }
  };
  const linhas = (pv?.results ?? []).filter((r) => r.ok && !r.duplicate);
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
        <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} data-testid="button-csv-choose">{name || tr("csv.escolher")}</Button>
        {text && (
          <>
            <div className="grid gap-2 sm:grid-cols-4">{sel("date", tr("csv.col_data"))}{sel("amount", tr("csv.col_montante"))}{sel("category", tr("yoy.categoria"), true)}{sel("note", tr("expenses.descricao_2"), true)}</div>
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
              {pv.results.filter((r) => !r.ok || r.duplicate).slice(0, 100).map((r) => (
                <li key={r.line} className={r.ok ? "text-warning" : "text-destructive"}>Linha {r.line}: {r.ok ? `possível duplicado (${r.duplicate === "ficheiro" ? "no ficheiro" : tr("data_tools.ja_existe")})` : r.errors.join("; ")}</li>
              ))}
            </ul>
            {linhas.length > 0 && (
              <div className="space-y-1" data-testid="csv-rows">
                <p className="text-xs text-muted-foreground">{tr("data_tools.categorias_sugeridas", { n: Object.keys(pv.suggestions).length })}</p>
                <ul className="max-h-72 overflow-y-auto rounded-lg border border-border" tabIndex={0} aria-label={tr("data_tools.linhas_a_importar")}>
                  {linhas.slice(0, 100).map((r) => (
                    <li key={r.line} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-2.5 py-1.5 text-xs last:border-0">
                      <span className="min-w-0 flex-1 basis-40 wrap-break-word"><span className="tnum text-muted-foreground">{r.date}</span> {r.note} <span className="tnum font-semibold">{fmtEur(r.value ?? 0)}</span></span>
                      <span className="flex items-center gap-1.5">
                        {pv.suggestions[r.line] && escolhas[r.line] === pv.suggestions[r.line] && <span className="text-primary">{tr("data_tools.sugerida")}</span>}
                        <select
                          className="h-9 max-w-44 rounded-md border border-input bg-background px-2 text-xs pointer-coarse:h-11" data-testid={`csv-category-${r.line}`}
                          aria-label={tr("data_tools.categoria_da_linha", { line: r.line })}
                          value={escolhas[r.line] ?? r.category ?? ""} onChange={(e) => setEscolhas({ ...escolhas, [r.line]: e.target.value })}
                        >
                          <option value="">{tr("data_tools.sem_categoria")}</option>
                          {r.category && !pv.categories.includes(r.category) && <option value={r.category}>{r.category}</option>}
                          {pv.categories.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </span>
                    </li>
                  ))}
                </ul>
                {linhas.length > 100 && <p className="text-xs text-muted-foreground">{tr("data_tools.so_as_primeiras_100")}</p>}
              </div>
            )}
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
