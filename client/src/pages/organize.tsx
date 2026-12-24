import { Link, useLocation, useRoute } from "wouter";
import { monthLabelOf } from "@shared/calc";
import { tr } from "@/i18n/core";
import { ArrowLeft, ChevronRight, FolderTree, Landmark, LayoutTemplate, PiggyBank, Receipt, Shapes } from "lucide-react";
import { AppShell } from "@/components/layout";
import { ManageList } from "@/components/manage-list";
import { MovementsManager } from "@/pages/organize-movements";
import { PALETTE } from "@/pages/parcels";
import { ModelsManager } from "@/components/models-manager";
import { Skeleton } from "@/components/ui/skeleton";
import { errMsg, TypesSection } from "@/components/catalogs";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import { cn } from "@/lib/utils";
import { categoryRows, parcelRows, platformRows, usesText } from "@shared/organizar";

/**
 * Organizar: tudo o que a app usa, num só sítio. O ecrã inicial resume as áreas; Parcelas, Categorias e Plataformas
 * têm aqui a sua gestão (listas iguais: procurar, criar, renomear, arquivar, eliminar). Movimentos deixa procurar em todos os meses e mudar vários de uma vez. Modelos reúne os pontos de partida (recibo, divisão, recorrentes, páginas).
 */
export default function OrganizePage() {
  const { data, isLoading } = useAppState();
  const features = useFeatures();
  const save = useSave();
  const { toast } = useToast();
  const { ask, dialog } = useConfirm();
  const [, navigate] = useLocation();
  const [, params] = useRoute("/organizar/:secao?");
  const secao = params?.secao;
  const fail = (title: string) => (e: unknown) => toast({ title, description: errMsg(e), variant: "destructive" });

  if (isLoading || !data) {
    return (
      <AppShell title={tr("organize.organizar")} subtitle={tr("dashboard.a_carregar")}>
        <Skeleton className="h-[240px] rounded-2xl" />
      </AppShell>
    );
  }

  const cats = categoryRows(data.categories, data.transactions);
  const plats = platformRows(data.platforms ?? [], data.parcelPlatforms ?? []);
  const parcs = parcelRows(data.parcels, data.transactions, data.recurringExpenses ?? [], data.reserves ?? []);
  const back = (
    <Link href="/organizar" className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline" data-testid="organizar-voltar">
      <ArrowLeft className="h-4 w-4" aria-hidden /> {tr("organize.organizar")}
    </Link>
  );

  const activeCats = cats.filter((c) => !c.archived);
  const activePlats = plats.filter((p) => !p.archived);
  const parcels = data.parcels.filter((p) => !p.archived);
  const goals = parcels.filter((p) => (p.targetAmount ?? 0) > 0).length;
  const latest = [...data.months].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month))[0];
  const latestCount = latest ? data.transactions.filter((t) => t.monthId === latest.id).length : 0;

  const sections: { key: string; title: string; subtitle: string; count: string; icon: typeof PiggyBank; testId: string; show: boolean; body: React.ReactNode }[] = [
    {
      key: "parcelas", title: tr("organize.parcelas_e_metas"), subtitle: tr("organize.para_onde_vai_o_teu_salario_e_o_que_qu"), icon: PiggyBank, testId: "organizar-parcelas", show: features.parcelas,
      count: `${tr("unit.parcelas", { n: parcels.length })} · ${tr("unit.metas", { n: goals })}`,
      body: (
        <>
            <ManageList
              testPrefix="parc" noun={tr("organize.parcelas")} newTitle={tr("organize.nova_parcela")} colors={PALETTE} rows={parcs} placeholderNew={tr("organize.exemplo_parcela")}
              usesLabel={(n) => usesText(n, tr("organize.mov_res_um"), tr("organize.mov_res_varios"))}
              onCreate={(name, extra) => save.createParcel.mutate({ name, ...extra }, { onError: fail(tr("fail.criar_parcela")) })}
              onRename={(id, name) => save.parcel.mutate({ id, patch: { name } }, { onError: fail(tr("fail.renomear")) })}
              onArchive={(id, archived) => save.parcel.mutate({ id, patch: { archived: archived ? 1 : 0 } }, { onError: fail(tr("fail.alterar")) })}
              onDelete={async (id) => {
                const p = parcs.find((x) => x.id === id);
                if (await ask(tr("organize.eliminar_a_parcela_v1", { v1: p?.name ?? "" }), tr("organize.nao_tem_movimentos_nem_reservas_esta_a"))) save.deleteParcel.mutate(id, { onError: fail("Não foi possível eliminar") });
              }}
            />
            <p className="mt-4 text-sm text-muted-foreground">
              {tr("organize.valores_metas_ecra_completo")}{" "}
              <Link href="/parcelas" className="font-medium text-primary underline-offset-4 hover:underline" data-testid="organizar-parcelas-editor">{tr("organize.abrir_parcelas_e_metas")}</Link>.
            </p>
        </>
      ),
    },
    {
      key: "categorias", title: tr("organize.categorias"), subtitle: tr("organize.para_saberes_em_que_gastas"), icon: FolderTree, testId: "organizar-categorias", show: true,
      count: tr("unit.categorias", { n: activeCats.length }),
      body: (
        <>
            <ManageList
              testPrefix="cat" noun={tr("organize.categorias")} newTitle={tr("organize.nova_categoria")} rows={cats} placeholderNew={tr("organize.exemplo_categoria")}
              usesLabel={(n) => usesText(n, tr("organize.mov_um"), tr("organize.mov_varios"))}
              onCreate={(name) => save.createCategory.mutate({ name }, { onError: fail(tr("fail.criar_categoria")) })}
              onRename={(id, name) => save.updateCategory.mutate({ id, patch: { name } }, { onError: fail(tr("fail.renomear")) })}
              onArchive={(id, archived) => save.updateCategory.mutate({ id, patch: { active: archived ? 0 : 1 } }, { onError: fail(tr("fail.alterar")) })}
              onDelete={async (id) => {
                const c = cats.find((x) => x.id === id);
                if (await ask(tr("organize.eliminar_a_categoria_v1", { v1: c?.name ?? "" }), tr("organize.nao_tem_movimentos_esta_acao_nao_se_de"))) save.deleteCategory.mutate(id, { onError: fail("Não foi possível eliminar") });
              }}
            />
        </>
      ),
    },
    {
      key: "plataformas", title: tr("organize.plataformas"), subtitle: tr("organize.bancos_e_corretoras_onde_o_dinheiro_es"), icon: Landmark, testId: "organizar-plataformas", show: features.plataformas,
      count: tr("unit.plataformas", { n: activePlats.length }),
      body: (
        <>
            <ManageList
              testPrefix="plat" noun={tr("organize.plataformas")} newTitle={tr("organize.nova_plataforma")} rows={plats} placeholderNew={tr("organize.exemplo_plataforma")}
              usesLabel={(n) => usesText(n, tr("organize.parc_um"), tr("organize.parc_varios"))}
              onCreate={(name) => save.createPlatform.mutate({ name }, { onError: fail(tr("fail.criar_plataforma")) })}
              onRename={(id, name) => save.updatePlatform.mutate({ id, patch: { name } }, { onError: fail(tr("fail.renomear")) })}
              onArchive={(id, archived) => save.updatePlatform.mutate({ id, patch: { archived: archived ? 1 : 0 } }, { onError: fail(tr("fail.alterar")) })}
              onDelete={async (id) => {
                const p = plats.find((x) => x.id === id);
                if (await ask(tr("organize.eliminar_a_plataforma_v1", { v1: p?.name ?? "" }), tr("organize.nao_esta_ligada_a_nenhuma_parcela_esta"))) save.deletePlatform.mutate(id, { onError: fail("Não foi possível eliminar") });
              }}
            />
        </>
      ),
    },
    {
      key: "tipos", title: tr("organize.tipos"), subtitle: tr("organize.tipos_de_parcela_e_meta_e_tipos_de_mov"), icon: Shapes, testId: "organizar-tipos", show: true,
      count: tr("unit.tipos", { n: (data.parcelTypes ?? []).filter((t) => !t.archived).length + (data.txTypes ?? []).filter((t) => !t.archived).length }),
      body: (
        <>
            <p className="mb-4 max-w-prose text-sm text-muted-foreground">{tr("organize.os_tipos_organizam_as_parcelas_e_os_mo")}</p>
            <TypesSection state={data} />
        </>
      ),
    },
    {
      key: "movimentos", title: tr("organize.movimentos"), subtitle: tr("organize.todas_as_despesas_entradas_e_saidas"), icon: Receipt, testId: "organizar-movimentos", show: true,
      count: latest ? tr("organize.n_em_mes", { n: latestCount, mes: monthLabelOf(latest) }) : tr("organize.sem_meses"),
      body: (
        <>
            <MovementsManager />
        </>
      ),
    },
    {
      key: "modelos", title: tr("organize.modelos"), subtitle: tr("organize.os_pontos_de_partida_que_a_app_usa_nos"), icon: LayoutTemplate, testId: "organizar-modelos", show: true,
      count: tr("unit.tipos", { n: 4 }),
      body: (
        <>
            <div className="space-y-4" data-testid="organizar-modelos-pagina">
              <ModelsManager onOpenCalculo={() => { try { sessionStorage.setItem("sm.settings.tab", "calculo"); sessionStorage.setItem("sm.settings.open", "1"); } catch { /* sem armazenamento */ } navigate("/dados"); }} />
            </div>
        </>
      ),
    },
  ];
  const visible = sections.filter((x) => x.show);
  const active = visible.find((x) => x.key === secao) ?? null;
  const shown = active ?? visible[0];

  return (
    <AppShell title={active ? active.title : tr("organize.organizar")} subtitle={active ? active.subtitle : tr("organize.tudo_o_que_a_app_usa_num_so_sitio")}>
      {dialog}
      {active && <div className="lg:hidden">{back}</div>}
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start" data-testid="page-organizar">
        <nav className={cn("rounded-2xl border border-card-border bg-card p-1.5", active && "max-lg:hidden")} aria-label={tr("organize.organizar")} data-testid="organizar-lista">
          {visible.map((x) => (
            <Link
              key={x.key} href={`/organizar/${x.key}`} data-testid={x.testId} aria-current={active?.key === x.key ? "page" : undefined}
              className={cn("flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-muted/60", shown.key === x.key ? "lg:bg-accent" : "")}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><x.icon className="h-5 w-5" aria-hidden /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{x.title}</span><span className="block truncate text-xs text-muted-foreground">{x.count}</span></span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          ))}
        </nav>
        <div className={cn("min-w-0", !active && "max-lg:hidden")} data-testid="organizar-painel">
          {!active && (
            <div className="mb-3">
              <h2 className="text-lg font-semibold">{shown.title}</h2>
              <p className="text-sm text-muted-foreground">{shown.subtitle}</p>
            </div>
          )}
          {shown.body}
        </div>
      </div>
    </AppShell>
  );
}
