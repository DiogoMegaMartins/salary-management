import { Link, useLocation, useRoute } from "wouter";
import { monthLabelOf } from "@shared/calc";
import { tr } from "@/i18n/core";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AppShell } from "@/components/layout";
import { ManageList } from "@/components/manage-list";
import { MovementsManager } from "@/pages/organize-movements";
import { ModelsManager } from "@/components/models-manager";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { errMsg, TypesSection } from "@/components/catalogs";
import { useConfirm } from "@/components/confirm";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import { useFeatures } from "@/lib/features";
import { categoryRows, parcelRows, platformRows, usesText } from "@shared/organizar";

function HubCard({ title, count, text, children, to, action, testId }: { title: string; count: string; text: string; children?: React.ReactNode; to: string; action: string; testId: string }) {
  return (
    <section className="flex flex-col rounded-2xl border border-card-border bg-card p-5" data-testid={testId} aria-label={title}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <span className="text-xs text-muted-foreground">{count}</span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      <div className="mt-3 min-h-8 flex-1 text-xs text-muted-foreground">{children}</div>
      <Button asChild variant="outline" className="mt-4 w-fit min-h-10 gap-1.5">
        <Link href={to} data-testid={`${testId}-abrir`}>{action}<ArrowRight className="h-4 w-4" aria-hidden /></Link>
      </Button>
    </section>
  );
}

const Chips = ({ names }: { names: string[] }) => (
  <div className="flex flex-wrap gap-1.5">
    {names.map((n) => <span key={n} className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-foreground">{n}</span>)}
  </div>
);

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

  if (secao === "categorias") {
    return (
      <AppShell title={tr("organize.categorias")} subtitle={tr("organize.para_saberes_em_que_gastas")}>
        {dialog}
        {back}
        <ManageList
          testPrefix="cat" noun={tr("organize.categorias")} rows={cats} placeholderNew={tr("organize.exemplo_categoria")}
          usesLabel={(n) => usesText(n, tr("organize.mov_um"), tr("organize.mov_varios"))}
          onCreate={(name) => save.createCategory.mutate({ name }, { onError: fail(tr("fail.criar_categoria")) })}
          onRename={(id, name) => save.updateCategory.mutate({ id, patch: { name } }, { onError: fail(tr("fail.renomear")) })}
          onArchive={(id, archived) => save.updateCategory.mutate({ id, patch: { active: archived ? 0 : 1 } }, { onError: fail(tr("fail.alterar")) })}
          onDelete={async (id) => {
            const c = cats.find((x) => x.id === id);
            if (await ask(tr("organize.eliminar_a_categoria_v1", { v1: c?.name ?? "" }), tr("organize.nao_tem_movimentos_esta_acao_nao_se_de"))) save.deleteCategory.mutate(id, { onError: fail("Não foi possível eliminar") });
          }}
        />
      </AppShell>
    );
  }

  if (secao === "movimentos") {
    return (
      <AppShell title={tr("organize.movimentos")} subtitle={tr("organize.todas_as_despesas_entradas_e_saidas")}>
        {back}
        <MovementsManager />
      </AppShell>
    );
  }

  if (secao === "tipos") {
    return (
      <AppShell title={tr("organize.tipos")} subtitle={tr("organize.tipos_de_parcela_e_meta_e_tipos_de_mov")}>
        {back}
        <p className="mb-4 max-w-prose text-sm text-muted-foreground">{tr("organize.os_tipos_organizam_as_parcelas_e_os_mo")}</p>
        <TypesSection state={data} />
      </AppShell>
    );
  }

  if (secao === "modelos") {
    return (
      <AppShell title={tr("organize.modelos")} subtitle={tr("organize.os_pontos_de_partida_que_a_app_usa_nos")}>
        {back}
        <div className="space-y-4" data-testid="organizar-modelos-pagina">
          <ModelsManager onOpenCalculo={() => { try { sessionStorage.setItem("sm.settings.tab", "calculo"); sessionStorage.setItem("sm.settings.open", "1"); } catch { /* sem armazenamento */ } navigate("/dados"); }} />
        </div>
      </AppShell>
    );
  }

  if (secao === "parcelas" && features.parcelas) {
    return (
      <AppShell title={tr("organize.parcelas_e_metas")} subtitle={tr("organize.para_onde_vai_o_teu_salario_e_o_que_qu")}>
        {dialog}
        {back}
        <ManageList
          testPrefix="parc" noun={tr("organize.parcelas")} rows={parcs} placeholderNew={tr("organize.exemplo_parcela")}
          usesLabel={(n) => usesText(n, tr("organize.mov_res_um"), tr("organize.mov_res_varios"))}
          onCreate={(name) => save.createParcel.mutate({ name }, { onError: fail(tr("fail.criar_parcela")) })}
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
      </AppShell>
    );
  }

  if (secao === "plataformas" && features.plataformas) {
    return (
      <AppShell title={tr("organize.plataformas")} subtitle={tr("organize.bancos_e_corretoras_onde_o_dinheiro_es")}>
        {dialog}
        {back}
        <ManageList
          testPrefix="plat" noun={tr("organize.plataformas")} rows={plats} placeholderNew={tr("organize.exemplo_plataforma")}
          usesLabel={(n) => usesText(n, tr("organize.parc_um"), tr("organize.parc_varios"))}
          onCreate={(name) => save.createPlatform.mutate({ name }, { onError: fail(tr("fail.criar_plataforma")) })}
          onRename={(id, name) => save.updatePlatform.mutate({ id, patch: { name } }, { onError: fail(tr("fail.renomear")) })}
          onArchive={(id, archived) => save.updatePlatform.mutate({ id, patch: { archived: archived ? 1 : 0 } }, { onError: fail(tr("fail.alterar")) })}
          onDelete={async (id) => {
            const p = plats.find((x) => x.id === id);
            if (await ask(tr("organize.eliminar_a_plataforma_v1", { v1: p?.name ?? "" }), tr("organize.nao_esta_ligada_a_nenhuma_parcela_esta"))) save.deletePlatform.mutate(id, { onError: fail("Não foi possível eliminar") });
          }}
        />
      </AppShell>
    );
  }

  const activeCats = cats.filter((c) => !c.archived);
  const activePlats = plats.filter((p) => !p.archived);
  const parcels = data.parcels.filter((p) => !p.archived);
  const goals = parcels.filter((p) => (p.targetAmount ?? 0) > 0).length;
  const latest = [...data.months].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month))[0];
  const latestCount = latest ? data.transactions.filter((t) => t.monthId === latest.id).length : 0;

  return (
    <AppShell title={tr("organize.organizar")} subtitle={tr("organize.tudo_o_que_a_app_usa_num_so_sitio")}>
      <div className="grid gap-4 md:grid-cols-2" data-testid="page-organizar">
        {features.parcelas && (
          <HubCard testId="organizar-parcelas" title={tr("organize.parcelas_e_metas")} count={`${tr("unit.parcelas", { n: parcels.length })} · ${tr("unit.metas", { n: goals })}`}
            text={tr("organize.para_onde_vai_o_teu_salario_e_o_que_qu_2")} to="/organizar/parcelas" action={tr("organize.gerir_parcelas_e_metas")}>
            <Chips names={parcels.slice(0, 4).map((p) => p.name)} />
          </HubCard>
        )}
        <HubCard testId="organizar-categorias" title={tr("organize.categorias")} count={tr("unit.categorias", { n: activeCats.length })}
          text={tr("organize.para_saberes_em_que_gastas_2")} to="/organizar/categorias" action={tr("organize.gerir_categorias")}>
          {activeCats.length === 0 ? tr("organize.ainda_nao_ha_categorias") : <Chips names={activeCats.slice(0, 4).map((c) => c.name)} />}
        </HubCard>
        {features.plataformas && (
          <HubCard testId="organizar-plataformas" title={tr("organize.plataformas")} count={tr("unit.plataformas", { n: activePlats.length })}
            text={tr("organize.bancos_e_corretoras_onde_o_dinheiro_es_2")} to="/organizar/plataformas" action={tr("organize.gerir_plataformas")}>
            {activePlats.length === 0 ? tr("organize.ainda_nao_ha_plataformas") : <Chips names={activePlats.slice(0, 4).map((p) => p.name)} />}
          </HubCard>
        )}
        <HubCard testId="organizar-tipos" title={tr("organize.tipos")} count={tr("unit.tipos", { n: (data.parcelTypes ?? []).filter((t) => !t.archived).length + (data.txTypes ?? []).filter((t) => !t.archived).length })}
          text={tr("organize.tipos_de_parcela_e_meta_e_tipos_de_mov_2")} to="/organizar/tipos" action={tr("organize.gerir_tipos")}>
          <Chips names={[tr("organize.chip.parcelas_e_metas"), tr("organize.chip.movimentos")]} />
        </HubCard>
        <HubCard testId="organizar-modelos" title={tr("organize.modelos")} count={tr("unit.tipos", { n: 4 })}
          text={tr("organize.pontos_de_partida_o_recibo_dos_meses_n")} to="/organizar/modelos" action={tr("organize.gerir_modelos")}>
          <Chips names={[tr("organize.chip.recibo"), tr("organize.chip.divisao"), tr("organize.chip.recorrentes"), tr("organize.chip.paginas")]} />
        </HubCard>
        <HubCard testId="organizar-movimentos" title={tr("organize.movimentos")} count={latest ? tr("organize.n_em_mes", { n: latestCount, mes: monthLabelOf(latest) }) : tr("organize.sem_meses")}
          text={tr("organize.todas_as_despesas_entradas_e_saidas_2")} to="/organizar/movimentos" action={tr("organize.gerir_movimentos")}>
          {latest ? (latestCount === 0 ? tr("organize.ainda_sem_movimentos_em", { mes: `${monthLabelOf(latest)} ${latest.year}` }) : tr("organize.ultimo_mes", { mes: `${monthLabelOf(latest)} ${latest.year}` })) : tr("organize.cria_um_mes_para_comecares_a_registar")}
        </HubCard>
      </div>
    </AppShell>
  );
}
