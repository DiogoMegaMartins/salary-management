import { SubsidiosSettings } from "@/components/subsidios-settings";
import { useId, useRef, useState } from "react";
import { tr, currentLocale } from "@/i18n/core";
import { Calculator, ChevronRight, Download, FileSpreadsheet, FileText, HardDriveDownload, History, Lock, Palette, ShieldCheck, SlidersHorizontal, Upload } from "lucide-react";
import { AppShell } from "@/components/layout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SectionCard } from "@/components/kpi";
import { AccountCard } from "@/components/account-card";
import { UsersCard } from "@/components/users-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDerived } from "@/lib/app";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { errMsg } from "@/components/catalogs";
import { API_BASE, useAppState, useSave } from "@/lib/app";
import { setAccessCode, withAccessCode, getAccessCode } from "@/lib/queryClient";
import { fmtEur } from "@shared/calc";
import { VerifyData, ChangeHistory, CsvImport } from "@/components/data-tools";
import { FeaturesSettings } from "@/components/features-settings";
import { AppearanceSettings } from "@/components/appearance-settings";
import { parseUiMode, visibleSettingsTabs } from "@shared/ui-mode";
import { ReportsSettings } from "@/components/reports-settings";
import { AiSettings } from "@/components/ai-settings";
import { OfflineSettings } from "@/components/offline-status";
import { cn, daysSince } from "@/lib/utils";
import { isValidDecimalDraft, parseDecimalDraft } from "@/components/months/number-field";
import { comoErro } from "@/lib/erro";
import type { ImportPreview } from "@/lib/api-types";

/** Áreas das Definições, em grupos: cada linha é um separador (mantém o teclado e a acessibilidade dos separadores). */
const SETTINGS_GROUPS = [
  { titulo: "data.grupo_geral", itens: [
    { id: "calculo", nome: "data.calculo", desc: "data.desc_calculo", Icon: Calculator },
    { id: "funcionalidades", nome: "data.funcionalidades", desc: "data.desc_funcionalidades", Icon: SlidersHorizontal },
    { id: "aparencia", nome: "data.aparencia", desc: "data.desc_aparencia", Icon: Palette },
  ] },
  { titulo: "data.grupo_dados", itens: [
    { id: "relatorios", nome: "reports.titulo", desc: "reports.descricao_menu", Icon: FileText },
    { id: "backups", nome: "data.backups_e_importacao", desc: "data.desc_backups", Icon: HardDriveDownload },
    { id: "historico", nome: "data.historico", desc: "data.desc_historico", Icon: History },
  ] },
  { titulo: "data.grupo_seguranca", itens: [
    { id: "seguranca", nome: "data.seguranca", desc: "data.desc_seguranca", Icon: ShieldCheck },
  ] },
] as const;

export default function DataPage() {
  const { data, isLoading } = useAppState();
  const d = useDerived(data);
  const save = useSave();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  // com duas colunas as fórmulas abrem logo, ao lado dos objetivos
  const [showFormulas, setShowFormulas] = useState(() => window.matchMedia("(min-width: 1280px)").matches);
  const [pending, setPending] = useState<Record<string, unknown> | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [tab, setTabState] = useState(() => { try { return sessionStorage.getItem("sm.settings.tab") || "calculo"; } catch { return "calculo"; } });
  const setTab = (v: string) => { setTabState(v); document.querySelector("main")?.scrollTo(0, 0); try { sessionStorage.setItem("sm.settings.tab", v); } catch { /* sem armazenamento */ } };
  // no telemóvel: primeiro a lista; vindo de outra página (ex.: Modelos) abre logo a área escolhida
  const [screen, setScreenState] = useState<"lista" | "detalhe">(() => { try { return sessionStorage.getItem("sm.settings.open") ? "detalhe" : "lista"; } catch { return "lista"; } });
  const setScreen = (v: "lista" | "detalhe") => { setScreenState(v); try { if (v === "detalhe") sessionStorage.setItem("sm.settings.open", "1"); else sessionStorage.removeItem("sm.settings.open"); } catch { /* sem armazenamento */ } };

  if (isLoading || !data) {
    return (
      <AppShell title={tr("data.definicoes")} subtitle={tr("dashboard.a_carregar")}>
        <Skeleton className="h-[360px] rounded-lg" />
      </AppShell>
    );
  }

  const s = data.settings;
  const since = daysSince(s.lastBackupAt);
  const overdue = since === null || since >= s.backupReminderDays;
  const restoreSince = daysSince(s.lastRestoreAt);

  const ALL_TABS = ["calculo", "funcionalidades", "aparencia", "relatorios", "backups", "seguranca", "historico"];
  const shown = visibleSettingsTabs(ALL_TABS, parseUiMode(s.uiMode));
  const activeTab = shown.includes(tab) ? tab : shown[0];

  const markBackup = () => save.settings.mutate({ lastBackupAt: new Date().toISOString() });

  // download por fetch com cabeçalho: o código de acesso nunca vai no URL
  const openExport = async (path: string) => {
    try {
      const res = await fetch(withAccessCode(path), { headers: getAccessCode() ? { "x-codigo-acesso": getAccessCode() } : {} });
      if (!res.ok) throw new Error(`${res.status}`);
      const name = /filename="?([^";]+)"?/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "exportacao";
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      markBackup();
    } catch (e) {
      toast({ title: tr("data.nao_foi_possivel_exportar"), description: errMsg(e), variant: "destructive" });
    }
  };

  return (
    <AppShell title={tr("data.definicoes")} subtitle={tr("data.calculo_catalogos_backups_seguranca_e_")}>
      <Tabs value={activeTab} onValueChange={setTab} orientation="vertical" className="grid gap-4 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start" data-testid="settings-tabs">
        <TabsList className={cn("h-auto flex-col items-stretch gap-4 overflow-visible bg-transparent p-0 shadow-none lg:sticky lg:top-0", screen === "detalhe" && "hidden lg:flex")} data-testid="settings-tablist">
          {SETTINGS_GROUPS.map((g) => {
            const itens = g.itens.filter((i) => shown.includes(i.id));
            if (!itens.length) return null;
            return (
              <div key={g.titulo} role="presentation" className="space-y-1.5">
                <p className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{tr(g.titulo)}</p>
                <div role="presentation" className="space-y-1.5">
                  {itens.map(({ id, nome, desc, Icon }) => (
                    <TabsTrigger key={id} value={id} onClick={() => setScreen("detalhe")} className="w-full min-w-0 justify-start gap-3 whitespace-normal rounded-lg border border-border bg-card px-3 py-2.5 text-left hover:bg-muted/50 data-[state=active]:border-primary data-[state=active]:bg-primary/5 lg:data-[state=active]:border-primary" data-testid={`settings-tab-${id}`}>
                      <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-foreground">{tr(nome)}</span>
                        <span className="block text-xs font-normal text-muted-foreground">{tr(desc)}</span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground lg:hidden" aria-hidden="true" />
                    </TabsTrigger>
                  ))}
                </div>
              </div>
            );
          })}
        </TabsList>
        <div className={cn("min-w-0 space-y-4 lg:pt-[1.375rem]", screen === "lista" && "hidden lg:block")} data-testid="settings-painel">
          <Button type="button" variant="ghost" size="sm" className="min-h-0! px-1 lg:hidden" onClick={() => setScreen("lista")} data-testid="settings-voltar">
            <ChevronRight className="size-4 rotate-180" aria-hidden="true" />{tr("data.definicoes")}
          </Button>
        <TabsContent value="relatorios" className="mt-0">{d && <ReportsSettings d={d} />}</TabsContent>
        <TabsContent value="calculo" className="mt-0"><div className="grid gap-4 xl:grid-cols-2">
        <SubsidiosSettings />
        <SectionCard title={tr("data.regras_de_calculo")} description={tr("data.definem_como_o_liquido_e_o_valor_dispo")}>
          <div className="space-y-4">
            <label className="flex items-start justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">{tr("data.incluir_subsidio_de_alimentacao_no_dis")}</span>
                <span className="block text-xs text-muted-foreground">
                  {tr("data.ativa_se_dividires_tambem_o_cartao_de_")}
                </span>
              </span>
              <Switch
                checked={!!s.includeMeal}
                onCheckedChange={(v) => save.settings.mutate({ includeMeal: v ? 1 : 0 })}
                data-testid="switch-include-meal"
              />
            </label>

            <label className="flex items-start justify-between gap-4">
              <span>
                <span className="block text-sm font-medium">{tr("data.excluir_outros_rend_suj_a_irs_do_liqui")}</span>
                <span className="block text-xs text-muted-foreground">
                  {tr("data.replica_a_formula_da_tua_folha_de_calc")}
                </span>
              </span>
              <Switch
                checked={!!s.excludeOutrosIrsFromNet}
                onCheckedChange={(v) => save.settings.mutate({ excludeOutrosIrsFromNet: v ? 1 : 0 })}
                data-testid="switch-exclude-outros"
              />
            </label>

            <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
              <Field
                label={tr("data.subsidio_diario_por_omissao")}
                value={s.defaultMealDaily}
                suffix="€"
                onSave={(v) => save.settings.mutate({ defaultMealDaily: v })}
              />
              <Field
                label={tr("data.taxa_seguranca_social")}
                value={s.defaultTaxaSs * 100}
                suffix="%"
                step={0.001}
                onSave={(v) => save.settings.mutate({ defaultTaxaSs: v / 100 })}
              />
              <Field
                label={tr("data.taxa_irs_base")}
                value={s.defaultTaxaIrsBase * 100}
                suffix="%"
                step={0.0001}
                onSave={(v) => save.settings.mutate({ defaultTaxaIrsBase: v / 100 })}
              />
              <Field
                label={tr("data.taxa_irs_extra")}
                value={s.defaultTaxaIrsExtra * 100}
                suffix="%"
                step={0.0001}
                onSave={(v) => save.settings.mutate({ defaultTaxaIrsExtra: v / 100 })}
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title={tr("data.objetivos_e_reserva_de_emergencia")}
          description={tr("data.usados_na_projecao_de_final_de_ano_e_n")}
        >
          <div className="space-y-4">
            <Field
              label={tr("data.meta_de_poupanca_anual")}
              value={s.annualSavingsGoal ?? 0}
              suffix="€"
              step={1}
              onSave={(v) => save.settings.mutate({ annualSavingsGoal: v })}
            />

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("data.parcelas_usadas_como_reserva_de_emerge")}</Label>
              <div className="flex flex-wrap gap-2">
                {d?.allParcels.map((p) => {
                  const ids = (s.emergencyParcelIds || "")
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean);
                  const active = ids.includes(String(p.id));
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        const next = active ? ids.filter((x) => x !== String(p.id)) : [...ids, String(p.id)];
                        save.settings.mutate({ emergencyParcelIds: next.join(",") });
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs transition-colors min-h-8 ${
                        active
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border text-muted-foreground hover:bg-muted/50"
                      }`}
                      data-testid={`button-emergency-parcel-${p.id}`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                {tr("data.seleciona_uma_ou_mais_parcelas_ex_fund")}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("data.janela_do_runway_por_omissao")}</Label>
              <Select
                value={String(s.runwayMonthsWindow ?? 3)}
                onValueChange={(v) => save.settings.mutate({ runwayMonthsWindow: Number(v) })}
              >
                <SelectTrigger aria-label={tr("budget.janela_da_reserva_de_emergencia")} className="h-9 w-48 text-sm" data-testid="select-runway-window-default">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3">{tr("budget.media_3_meses")}</SelectItem>
                  <SelectItem value="6">{tr("budget.media_6_meses")}</SelectItem>
                  <SelectItem value="12">{tr("budget.media_12_meses")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Field
              label={tr("data.sugerir_distribuicao_de_excedente_a_pa")}
              value={s.surplusSuggestionThreshold ?? 50}
              suffix="€"
              step={1}
              onSave={(v) => save.settings.mutate({ surplusSuggestionThreshold: v })}
            />
          </div>
        </SectionCard>

        <SectionCard
          title={tr("data.formulas_usadas")}
          description={tr("data.para_que_saibas_exatamente_o_que_a_apl")}
          collapse={{ open: showFormulas, onToggle: () => setShowFormulas((v) => !v), panelId: "formulas-panel", testId: "button-toggle-formulas" }}
        >
          <div>
          <div className="space-y-2 font-mono text-xs leading-relaxed text-muted-foreground">
            <p>{tr("data.bruto_base_extraordinaria_outros_irs_s")}</p>
            <p>
              {tr("data.descontos_auto_base_outros_irs_ss_taxa")}
            </p>
            <p>{tr("data.liquido_formula", { extra: s.excludeOutrosIrsFromNet ? tr("data.outros_irs") : "" })}</p>
            <p>{tr("data.subsidio_valor_diario_dias")}</p>
            <p>{tr("data.disponivel_formula", { extra: s.includeMeal ? tr("data.subsidio") : "" })}</p>
            <p>{tr("data.parcela_valor_fixo_ou_disponivel")}</p>
            <p>{tr("data.restante_disponivel_parcelas")}</p>
            <p>{tr("data.taxa_de_poupanca_poupanca_investimento")}</p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {tr("data.total_registado", { valor: fmtEur(data.months.length ? data.allocations.reduce((a, x) => a + (x.mode === "fixo" && x.included !== 0 ? x.value : 0), 0) : 0), meses: data.months.length, parcelas: data.parcels.length })}
          </p>
          </div>
        </SectionCard>

        </div></TabsContent>
        <TabsContent value="funcionalidades" className="mt-0"><div className="space-y-4"><FeaturesSettings settings={s} /><AiSettings settings={s} /></div></TabsContent>
        <TabsContent value="aparencia" className="mt-0"><AppearanceSettings /></TabsContent>
        <TabsContent value="backups" className="mt-0"><div className="grid gap-4 xl:grid-cols-2">
        <SectionCard
          title={tr("data.copia_de_seguranca")}
          description={tr("data.os_dados_vivem_nesta_aplicacao_guarda_")}
        >
          <div
            className={`mb-4 flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-xs ${
              overdue ? "border-destructive/40 bg-destructive/10" : "border-primary/40 bg-primary/10"
            }`}
            data-testid="text-backup-status"
          >
            <ShieldCheck className={`mt-0.5 h-4 w-4 ${overdue ? "text-destructive" : "text-primary"}`} />
            <div>
              <p className="font-medium">
                {since === null
                  ? tr("data.ainda_nao_fizeste_nenhuma_copia_de_seg")
                  : since === 0
                    ? tr("data.copia_de_seguranca_feita_hoje")
                    : tr("data.ultima_copia_ha_since_v2", { dias: tr("unit.dias", { n: since }) })}
              </p>
              <p className="text-muted-foreground">
                {tr("data.lembrete_backup", { dias: s.backupReminderDays })}
              </p>
              <p className="mt-1 text-muted-foreground" data-testid="text-last-restore">
                {restoreSince === null
                  ? tr("data.ainda_sem_restauro_de_backups")
                  : restoreSince === 0
                    ? tr("data.ultimo_restauro_hoje")
                    : tr("data.ultimo_restauro_ha_restoresince_v2", { dias: tr("unit.dias", { n: restoreSince }) })}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="gap-1.5" onClick={() => openExport("/api/export/json")} data-testid="button-export-json">
              <Download className="h-4 w-4" />
              {tr("data.backup_json")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => openExport("/api/export/xlsx")}
              data-testid="button-export-xlsx"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {tr("data.exportar_excel")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => fileRef.current?.click()}
              data-testid="button-import"
            >
              <Upload className="h-4 w-4" />
              {tr("data.restaurar_backup")}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                let parsed: unknown;
                try {
                  parsed = JSON.parse(await file.text());
                } catch {
                  toast({ title: tr("data.ficheiro_invalido"), description: tr("data.nao_foi_possivel_ler_o_json"), variant: "destructive" });
                  e.target.value = "";
                  return;
                }
                try {
                  setPreviewError("");
                  const code = getAccessCode();
                  const res = await fetch(`${API_BASE}/api/import/preview`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "x-sm-client": "1", ...(code ? { "x-codigo-acesso": code } : {}) },
                    body: JSON.stringify(parsed),
                  });
                  // a resposta pode não ser JSON (por exemplo, uma página de erro da plataforma)
                  const text = await res.text();
                  let body: (ImportPreview & { message?: string; error?: string }) | null = null;
                  try { body = JSON.parse(text); } catch { /* resposta que não é JSON */ }
                  if (!res.ok) {
                    setPreviewError(body?.message ?? body?.error ?? `O servidor respondeu ${res.status}${text ? `: ${text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160)}` : "."}`);
                    setPreview(null);
                    setPending(null);
                  } else if (!body) {
                    setPreviewError(tr("data.resposta_nao_json"));
                    setPreview(null);
                    setPending(null);
                  } else {
                    setPreview(body);
                    setPending(parsed as Record<string, unknown>);
                  }
                } catch (err) {
                  toast({ title: tr("data.nao_foi_possivel_enviar_o_ficheiro"), description: err instanceof Error ? err.message : tr("data.falha_de_ligacao_ao_servidor"), variant: "destructive" });
                }
                e.target.value = "";
              }}
            />
          </div>

          <div className="mt-4 space-y-1.5">
            <Label className="text-xs text-muted-foreground">{tr("data.lembrete_de_backup_dias")}</Label>
            <Input
              type="number"
              step={1}
              min={1}
              defaultValue={s.backupReminderDays}
              onBlur={(e) => save.settings.mutate({ backupReminderDays: Number(e.target.value) || 30 })}
              className="tnum h-9 w-32 text-sm"
              data-testid="input-reminder-days"
            />
          </div>
        </SectionCard>

        <VerifyData />
        <CsvImport />

        </div></TabsContent>
        <TabsContent value="seguranca" className="mt-0"><div className="space-y-4">
        <OfflineSettings />
        <AccountCard />
        <UsersCard />
        <AccessCodeCard
          hasCode={!!(s.accessCode ?? "").trim()}
          onSave={(code) => {
            // o cabeçalho só passa a ter o código novo depois de o servidor o aceitar (com o antigo)
            save.settings.mutate(
              { accessCode: code },
              {
                onError: (e: unknown) => toast({ title: tr("data.nao_foi_possivel_guardar_o_codigo"), description: comoErro(e).message, variant: "destructive" }),
                onSuccess: () => {
                  setAccessCode(code);
                  toast({
                    title: code ? tr("data.codigo_de_acesso_atualizado") : "Código de acesso removido",
                    description: code
                      ? tr("data.vai_ser_pedido_sempre_que_abrires_a_ap")
                      : tr("data.a_aplicacao_deixa_de_pedir_codigo"),
                  });
                },
              },
            );
          }}
        />


        </div></TabsContent>
        <TabsContent value="historico" className="mt-0"><div className="space-y-4">
        <ChangeHistory />

        </div></TabsContent>
        </div>
      </Tabs>

      <AlertDialog open={!!previewError} onOpenChange={(o) => !o && setPreviewError("")}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("data.nao_foi_possivel_ler_este_backup")}</AlertDialogTitle>
            <AlertDialogDescription data-testid="text-import-error">{previewError}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("expenses.fechar")}</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr("data.substituir_tudo_por_este_backup")}</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="block">
                {tr("data.dados_atuais_substituidos", { meses: data.months.length, parcelas: data.parcels.length, movimentos: data.transactions.length })}
              </span>
              {preview?.resumo && (
                <span className="mt-2 block space-y-0.5 font-mono text-xs" data-testid="text-import-preview">
                  <span className="block">{tr("data.resumo_meses", { n: preview.resumo.meses })}</span>
                  <span className="block">{tr("data.resumo_movimentos", { n: preview.resumo.movimentos })}</span>
                  <span className="block">{tr("data.resumo_parcelas", { n: preview.resumo.parcelas })}</span>
                  <span className="block">{tr("data.resumo_objetivos", { n: preview.resumo.objetivos })}</span>
                  {preview.exportedAt && <span className="block">{tr("data.exportado_em", { data: new Date(preview.exportedAt).toLocaleString(currentLocale()) })}</span>}
                </span>
              )}
              <span className="mt-2 block text-xs">
                {tr("data.e_feita_uma_copia_de_seguranca_automat")}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("budget.cancelar")}</AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-confirm-import"
              onClick={() => {
                save.importJson.mutate(pending, {
                  onSuccess: () => toast({ title: tr("data.backup_restaurado"), description: tr("data.substituido_tudo_pre_visualizacao_conf") }),
                  onError: () => toast({ title: tr("data.falha_ao_restaurar"), variant: "destructive" }),
                });
                setPending(null);
                setPreview(null);
              }}
            >
              {tr("data.substituir_tudo")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

/** Mostra o número com vírgula (formato português), sem zeros a mais. */
const shown = (v: number) => String(Number(v.toFixed(4))).replace(".", ",");

function Field({
  label,
  value,
  suffix,
  onSave,
}: {
  label: string;
  value: number;
  suffix: string;
  step?: number; // já não é usado: o campo aceita qualquer decimal
  onSave: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type="text"
          inputMode="decimal"
          defaultValue={shown(value)}
          onChange={(e) => { if (!isValidDecimalDraft(e.target.value)) e.target.value = e.target.value.slice(0, -1); }}
          onBlur={(e) => {
            // campo vazio, ilegível ou sem alteração não grava (esvaziar não pode virar 0%)
            const n = parseDecimalDraft(e.target.value);
            if (n === null || n === Number(value.toFixed(4))) {
              e.target.value = shown(value);
              return;
            }
            onSave(n);
            e.target.value = shown(n);
          }}
          className="tnum h-9 pr-8 text-sm"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
          {suffix}
        </span>
      </div>
    </div>
  );
}

function AccessCodeCard({
  hasCode,
  onSave,
}: {
  hasCode: boolean;
  onSave: (code: string) => void;
}) {
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = code.trim();
    if (a.length < 8) {
      setError(tr("data.usa_pelo_menos_8_caracteres"));
      return;
    }
    if (a !== confirm.trim()) {
      setError(tr("data.os_dois_campos_nao_coincidem"));
      return;
    }
    setError("");
    setCode("");
    setConfirm("");
    onSave(a);
  };

  return (
    <SectionCard
      title={tr("data.codigo_de_acesso")}
      description={tr("data.protege_o_link_da_aplicacao_com_um_cod")}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-md border border-border bg-muted/40 p-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-xs leading-relaxed text-muted-foreground" data-testid="text-access-state">
            {hasCode
              ? tr("data.protecao_ativa_o_codigo_e_pedido_sempr")
              : tr("data.sem_protecao_quem_tiver_o_link_consegu")}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {hasCode ? tr("data.novo_codigo") : tr("data.codigo")}
              </Label>
              <Input
                type="password"
                autoComplete="new-password"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={tr("data.minimo_8_caracteres")}
                data-testid="input-new-access-code"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">{tr("closing.confirmar")}</Label>
              <Input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder={tr("data.repete_o_codigo")}
                data-testid="input-confirm-access-code"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-destructive" data-testid="text-access-code-error">
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" data-testid="button-save-access-code">
              {hasCode ? tr("data.alterar_codigo") : tr("data.ativar_protecao")}
            </Button>
            {hasCode && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setCode("");
                  setConfirm("");
                  setError("");
                  onSave("");
                }}
                data-testid="button-remove-access-code"
              >
                {tr("data.remover_codigo")}
              </Button>
            )}
          </div>
        </form>

        <p className="text-xs text-muted-foreground">
          {tr("data.o_codigo_fica_guardado_apenas_na_aplic")}
        </p>
      </div>
    </SectionCard>
  );
}
