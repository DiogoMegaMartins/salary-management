import { computeMonth, monthName as monthNameOf, allocationAmount, allocatedTotal, availableOf, fmtEur } from "@shared/calc";
import { editableMonthPatch } from "@shared/month-patch";
import { divisionStatus, planLeftover, type LeftoverPart } from "@shared/division";
import { closingPlan, type ClosingDest } from "@shared/closing";
import { executionOfMonth, monthRemainder, nextMonthKey, plannedByParcel } from "@shared/evo08";
import { localDecimal, tr } from "@/i18n/core";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { latestOpenMonth, monthOfDate, parseAmount, parseDate, shiftDate, targetMonth } from "@shared/assistant";
import type { Month } from "@shared/schema";
import type { AppState, useSave } from "@/lib/app";
import { blankMonth } from "@/lib/new-month";
import { errMsg } from "@/components/catalogs";
import type { FeatureKey } from "@shared/features";
import type { Intent } from "@shared/ai-intent";

/* Fluxos do assistente: descrições de passos, sem interface. A interface (assistant-chat) só os desenha. */

export type Row = { label: string; value: string };
type Parsed<T> = { ok: true; value: T; label: string } | { ok: false; error: string };

export type Step =
  | { kind: "choices"; ask: string; choices: { label: string; value: string }[]; next: (value: string, label: string) => Step }
  | { kind: "text"; ask: string; placeholder: string; inputMode?: "decimal" | "text"; parse: (text: string) => Parsed<unknown>; next(value: unknown): Step }
  | { kind: "confirm"; ask: string; rows: Row[]; run: () => Promise<Step> }
  | { kind: "done"; message: string; rows?: Row[]; tone?: "error"; actions?: { label: string; to?: string; flow?: "despesa" }[] };

export type Ctx = {
  state: AppState;
  save: ReturnType<typeof useSave>;
  today: string;
  features: Record<FeatureKey, boolean>;
};

const monthName = (m: { year: number; month: number }) => `${monthNameOf(m.month)} ${m.year}`;
const showDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const home = { get label() { return tr("flows.voltar_inicio"); } };
const fail = (e: unknown): Step => ({ kind: "done", tone: "error", message: tr("flows.erro_gravar", { erro: errMsg(e) }), actions: [home] });

/** Começa uma tarefa pelo nome (usado pelos botões do fim de uma tarefa). */
export function flowStep(name: "despesa", ctx: Ctx): Step {
  return despesaFlow(ctx);
}

/**
 * Entra no fluxo guiado a partir do que a IA percebeu da frase (já validado). Os campos em falta continuam a ser
 * perguntados e o cartão de confirmação é o mesmo: a IA nunca grava.
 */
export function stepFromIntent(intent: Intent, ctx: Ctx): Step {
  const f = ctx.features;
  const desligada = (on: boolean): Step | null => (on ? null : { kind: "done", message: tr("flows.tarefa_desligada"), actions: [home] });
  switch (intent.task) {
    case "mes": return mesFlow(ctx, intent.amount);
    case "despesa": return desligada(f.movimentos) ?? despesaFlow(ctx, { amount: intent.amount, category: intent.category, date: intent.date });
    case "sobra": return desligada(f.divisao) ?? sobraFlow(ctx);
    case "fechar": return fecharFlow(ctx);
    case "resumo": return desligada(f.divisao || f.movimentos) ?? resumoFlow(ctx);
    default: return { kind: "done", message: tr("flows.nao_percebi_tarefa"), actions: [home] };
  }
}

/** Início: só mostra as tarefas cujas funcionalidades estão ligadas. */
export function menuStep(ctx: Ctx): Step {
  const f = ctx.features;
  const choices = [
    { label: tr("flows.registar_mes"), value: "mes" },
    ...(f.movimentos ? [{ label: tr("flows.registar_despesa"), value: "despesa" }] : []),
    ...(f.divisao ? [{ label: tr("flows.distribuir_sobra"), value: "sobra" }] : []),
    { label: tr("flows.fechar_mes"), value: "fechar" },
    ...(f.divisao || f.movimentos ? [{ label: tr("flows.como_estou"), value: "resumo" }] : []),
  ];
  return {
    kind: "choices",
    ask: tr("flows.ola"),
    choices,
    next: (v) => ({ mes: mesFlow, despesa: despesaFlow, sobra: sobraFlow, fechar: fecharFlow, resumo: resumoFlow } as Record<string, (c: Ctx) => Step>)[v](ctx),
  };
}

/* ------------------------------------------------------------ registar o mês */

function mesFlow(ctx: Ctx, preAmount?: number): Step {
  const { state, save, today } = ctx;
  const t = targetMonth(state.months, today);
  const name = monthName(t);
  const confirmBase = (base: number): Step => {
      const month = t.existing ? ({ ...t.existing, base } as Month) : blankMonth(state.settings, t.year, t.month, base);
      const c = computeMonth(month, [], [], state.settings);
      return {
        kind: "confirm",
        ask: tr("flows.vou_registar"),
        rows: [
          { label: tr("flows.l_mes"), value: name },
          { label: tr("flows.l_base"), value: fmtEur(base) },
          { label: tr("flows.l_liquido"), value: fmtEur(c.net) },
          { label: tr("flows.l_disponivel"), value: fmtEur(c.available) },
          { label: tr("flows.l_divisao"), value: t.existing ? tr("flows.div_mantem") : tr("flows.div_modelo") },
        ],
        run: async () => {
          try {
            let id: number;
            if (t.existing) {
              await save.month.mutateAsync({ id: t.existing.id, patch: { base } });
              id = t.existing.id;
              const hasDivision = state.allocations.some((a) => a.monthId === id && a.value !== 0);
              if (!hasDivision && ctx.features.divisao) await save.applyRules.mutateAsync(id);
            } else {
              const created = await save.createMonth.mutateAsync(editableMonthPatch(month) as Partial<Month>);
              id = created.id;
            }
            return {
              kind: "done",
              message: tr("flows.mes_registado", { mes: name }),
              actions: [...(ctx.features.divisao ? [{ label: tr("flows.abrir_divisao"), to: `/divisao/${id}` }] : []), home],
            };
          } catch (e) {
            return fail(e);
          }
        },
      };
  };
  if (preAmount != null) return confirmBase(preAmount);
  return {
    kind: "text",
    ask: tr("flows.ask_base", { mes: name }),
    placeholder: tr("flows.ph_base"),
    inputMode: "decimal",
    parse: (text) => {
      const v = parseAmount(text);
      return v == null ? { ok: false, error: tr("flows.err_base") } : { ok: true, value: v, label: fmtEur(v) };
    },
    next: confirmBase,
  };
}

/* ---------------------------------------------------------- registar despesa */

/** Despesa; com `pre` (vindo da IA, já validado) salta as perguntas já respondidas. */
function despesaFlow(ctx: Ctx, pre?: { amount?: number; category?: string; date?: string }): Step {
  const { state, save, today } = ctx;
  const afterAmount = (value: number): Step => {
      const cats = (state.categories ?? []).filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)).slice(0, 6);
      const afterCategory = (category: string, isNew: boolean): Step => (pre?.date ? confirmar(category, isNew, pre.date) : {
        kind: "choices",
        ask: tr("flows.quando"),
        choices: [{ label: tr("flows.hoje"), value: "hoje" }, { label: tr("flows.ontem"), value: "ontem" }, { label: tr("flows.outra_data"), value: "outra" }],
        next: (v) => (v === "outra" ? askDate(category, isNew) : confirmar(category, isNew, v === "hoje" ? today : shiftDate(today, -1))),
      });
      const askDate = (category: string, isNew: boolean): Step => ({
        kind: "text",
        ask: tr("flows.ask_data"),
        placeholder: tr("flows.ph_data"),
        parse: (text) => {
          const d = parseDate(text, today);
          return d ? { ok: true, value: d, label: showDate(d) } : { ok: false, error: tr("flows.err_data") };
        },
        next: (d: string) => confirmar(category, isNew, d),
      });
      const confirmar = (category: string, isNew: boolean, date: string): Step => {
        const month = monthOfDate(state.months, date);
        if (!month)
          return { kind: "done", tone: "error", message: tr("flows.sem_mes", { mes: `${date.slice(5, 7)}/${date.slice(0, 4)}` }), actions: [home] };
        if (month.status === "fechado")
          return { kind: "done", tone: "error", message: tr("flows.mes_fechado", { mes: monthName(month) }), actions: [home] };
        return {
          kind: "confirm",
          ask: tr("flows.vou_registar"),
          rows: [
            { label: tr("flows.l_despesa"), value: fmtEur(value) },
            { label: tr("flows.l_categoria"), value: isNew ? tr("flows.categoria_nova", { nome: category }) : category },
            { label: tr("flows.l_data"), value: showDate(date) },
            { label: tr("flows.l_mes"), value: monthName(month) },
          ],
          run: async () => {
            try {
              if (isNew) await save.createCategory.mutateAsync({ name: category });
              await save.createTransaction.mutateAsync({ monthId: month.id, date, type: "expense", value, category, note: "" });
              return { kind: "done", message: tr("flows.despesa_registada", { valor: fmtEur(value), categoria: category }), actions: [{ label: tr("flows.outra_despesa"), flow: "despesa" }, home] };
            } catch (e) {
              return fail(e);
            }
          },
        };
      };
      if (pre?.category) {
        const same = (state.categories ?? []).find((c) => c.name.trim().toLowerCase() === pre.category!.toLowerCase());
        return afterCategory(same ? same.name : pre.category, !same);
      }
      return {
        kind: "choices",
        ask: tr("flows.ask_cat"),
        choices: [...cats.map((c) => ({ label: c.name, value: `c:${c.name}` })), { label: tr("flows.outra"), value: "outra" }],
        next: (v) =>
          v === "outra"
            ? {
                kind: "text",
                ask: tr("flows.ask_cat_nova"),
                placeholder: tr("flows.ph_cat"),
                parse: (text) => {
                  const n = text.trim();
                  if (!n) return { ok: false, error: tr("flows.err_cat_vazia") };
                  if (n.length > 60) return { ok: false, error: tr("flows.err_cat_longa") };
                  const same = (state.categories ?? []).find((c) => c.name.trim().toLowerCase() === n.toLowerCase());
                  return { ok: true, value: same ? same.name : n, label: same ? same.name : n };
                },
                next: (name: string) => afterCategory(name, !(state.categories ?? []).some((c) => c.name === name)),
              }
            : afterCategory(v.slice(2), false),
      };
  };
  if (pre?.amount != null) return afterAmount(pre.amount);
  return {
    kind: "text",
    ask: tr("flows.ask_valor"),
    placeholder: tr("flows.ph_valor"),
    inputMode: "decimal",
    parse: (text) => {
      const v = parseAmount(text);
      return v == null ? { ok: false, error: tr("flows.err_valor") } : { ok: true, value: v, label: fmtEur(v) };
    },
    next: afterAmount,
  };
}

/* ------------------------------------------------------ distribuir o que sobra */

function divisionOf(ctx: Ctx) {
  const month = latestOpenMonth(ctx.state.months);
  if (!month) return null;
  const available = availableOf(month, ctx.state.settings);
  const parcels = ctx.state.parcels.filter((p) => !p.archived).sort((a, b) => a.sortOrder - b.sortOrder);
  const rows = parcels.map((p) => {
    const a = ctx.state.allocations.find((x) => x.monthId === month.id && x.parcelId === p.id);
    const included = (a?.included ?? 1) !== 0;
    const mode = a?.mode ?? p.defaultMode;
    const amount = included ? allocationAmount({ mode, value: a?.value ?? 0 }, available) : 0;
    return { p, included, mode, amount };
  });
  const allocated = rows.reduce((s, r) => s + r.amount, 0);
  const carry = month.carryIn ?? 0; // transporte do mês anterior: também há que o distribuir
  return { month, available, carry, total: available + carry, rows, allocated, ...divisionStatus(available + carry, allocated) };
}

function sobraFlow(ctx: Ctx): Step {
  const d = divisionOf(ctx);
  if (!d) return { kind: "done", message: tr("flows.sem_mes_aberto"), actions: [home] };
  const name = monthName(d.month);
  if (d.status === "completo") return { kind: "done", message: tr("flows.tudo_distribuido", { mes: name }), actions: [home] };
  if (d.status === "excede") return { kind: "done", tone: "error", message: tr("flows.excede", { mes: name, valor: fmtEur(-d.remaining) }), actions: [{ label: tr("flows.abrir_divisao"), to: `/divisao/${d.month.id}` }, home] };
  const parts: LeftoverPart[] = d.rows.filter((r) => r.included).map((r) => ({ id: r.p.id, name: r.p.name, amount: r.amount, fixed: r.mode === "fixo" }));
  const hasFixed = parts.some((p) => p.fixed && p.amount > 0);
  const confirmar = (changes: ReturnType<typeof planLeftover>): Step => ({
    kind: "confirm",
    ask: tr("flows.vou_alterar"),
    rows: changes.map((c) => ({ label: parts.find((p) => p.id === c.id)?.name ?? "", value: `+ ${fmtEur(c.amount - (parts.find((p) => p.id === c.id)?.amount ?? 0))}` })),
    run: async () => {
      try {
        for (const c of changes) await ctx.save.allocation.mutateAsync({ monthId: d.month.id, parcelId: c.id, mode: "fixo", value: c.amount });
        return { kind: "done", message: tr("flows.distribuidos", { valor: fmtEur(d.remaining), mes: name }), actions: [{ label: tr("flows.abrir_divisao"), to: `/divisao/${d.month.id}` }, home] };
      } catch (e) {
        return fail(e);
      }
    },
  });
  return {
    kind: "choices",
    ask: tr("flows.ask_sobra", { mes: name, valor: fmtEur(d.remaining) }),
    choices: [
      { label: tr("flows.c_uma"), value: "uma" },
      ...(hasFixed ? [{ label: tr("flows.c_prop"), value: "proporcional" }] : []),
      { label: tr("flows.c_deixar"), value: "deixar" },
    ],
    next: (v) => {
      if (v === "deixar") return { kind: "done", message: tr("flows.deixar_ok"), actions: [home] };
      if (v === "proporcional") return confirmar(planLeftover("proporcional", d.remaining, parts));
      return {
        kind: "choices",
        ask: tr("flows.ask_parcela"),
        choices: parts.map((p) => ({ label: p.name, value: String(p.id) })),
        next: (id) => confirmar(planLeftover("uma", d.remaining, parts, Number(id))),
      };
    },
  };
}

/* ------------------------------------------------------------------- resumo */

function resumoFlow(ctx: Ctx): Step {
  const d = divisionOf(ctx);
  if (!d) return { kind: "done", message: tr("flows.sem_mes_aberto"), actions: [home] };
  const spent = ctx.state.transactions.filter((t) => t.monthId === d.month.id && t.type === "expense").reduce((s, t) => s + t.value, 0);
  return {
    kind: "done",
    message: `${monthName(d.month)}:`,
    rows: [
      { label: tr("flows.l_disponivel"), value: fmtEur(d.available) },
      ...(d.carry > 0 ? [{ label: tr("flows.l_transporte"), value: fmtEur(d.carry) }] : []),
      { label: tr("flows.l_alocado"), value: fmtEur(d.allocated) },
      { label: d.status === "excede" ? tr("flows.l_excede_em") : tr("flows.l_por_distribuir"), value: fmtEur(Math.abs(d.remaining)) },
      { label: tr("flows.l_despesas_reg"), value: fmtEur(spent) },
    ],
    actions: [...(ctx.features.divisao || ctx.features.movimentos ? [{ label: tr("flows.abrir_divisao"), to: `/divisao/${d.month.id}` }] : []), home],
  };
}

/* ------------------------------------------------------------- fechar o mês */

/** Fechar um mês aberto. Sem restante (ou em défice) não há destino a escolher; com restante, transporta-se por defeito. */
function fecharFlow(ctx: Ctx): Step {
  const { state } = ctx;
  const open = state.months.filter((m) => m.status !== "fechado").sort((a, b) => a.year - b.year || a.month - b.month);
  if (!open.length) return { kind: "done", message: tr("flows.nenhum_aberto"), actions: [home] };
  const forMonth = (month: Month): Step => {
    const available = availableOf(month, state.settings);
    const allocs = state.allocations.filter((a) => a.monthId === month.id);
    const allocated = allocatedTotal(allocs, available);
    const carry = month.carryIn ?? 0;
    const remainder = monthRemainder(available, carry, allocated, state.transactions.filter((t) => t.monthId === month.id), plannedByParcel(allocs, available));
    const nk = nextMonthKey(month.year, month.month);
    const next = state.months.find((m) => m.year === nk.year && m.month === nk.month);
    const plan = closingPlan(remainder, !!next && next.status !== "fechado");
    const name = monthName(month);
    const rows: Row[] = [
      { label: tr("flows.l_mes"), value: name },
      { label: tr("flows.l_disponivel"), value: fmtEur(available) },
      ...(carry > 0 ? [{ label: tr("flows.l_transporte"), value: fmtEur(carry) }] : []),
      { label: tr("flows.l_restante"), value: fmtEur(remainder) },
    ];
    const txs = state.transactions.filter((t) => t.monthId === month.id);
    const spendingIds = new Set(state.parcels.filter((p) => p.kind === "gastos").map((p) => p.id));
    const porGastar = !next || next.status !== "fechado" ? executionOfMonth(available, allocs, txs, spendingIds).porExecutar : 0;
    const resumo = (dest: ClosingDest, parcelId: number | null, what: string, spendingCarry: number): Step => ({
      kind: "confirm",
      ask: tr("flows.vou_fechar"),
      rows: [
        ...rows,
        { label: tr("flows.l_destino"), value: what },
        ...(porGastar > 0.005 ? [{ label: tr("flows.l_dos_gastos"), value: fmtEur(spendingCarry) }] : []),
      ],
      run: async () => {
        try {
          await apiRequest("POST", `/api/months/${month.id}/close`, { destination: dest, targetParcelId: parcelId, note: "", spendingCarry });
          await queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/api/") });
          return { kind: "done", message: tr("flows.mes_fechado_ok", { mes: name }), actions: [home] };
        } catch (e) {
          return fail(e);
        }
      },
    });
    // com dinheiro por gastar, pergunta quanto passa para o mês seguinte (como na janela do Fecho)
    const confirmar = (dest: ClosingDest, parcelId: number | null, what: string): Step =>
      porGastar <= 0.005
        ? resumo(dest, parcelId, what, 0)
        : {
            kind: "text",
            ask: tr("flows.ask_gastos", { valor: fmtEur(porGastar) }),
            placeholder: localDecimal(porGastar.toFixed(2)),
            inputMode: "decimal",
            parse: (text) => {
              const v = /^\s*0([.,]0+)?\s*€?\s*$/.test(text) ? 0 : parseAmount(text);
              return v == null || v > porGastar + 0.005 ? { ok: false, error: tr("flows.err_gastos", { valor: fmtEur(porGastar) }) } : { ok: true, value: Math.min(v, porGastar), label: fmtEur(v) };
            },
            next: (v) => resumo(dest, parcelId, what, v as number),
          };
    if (!plan.needsDestination)
      return confirmar("manter", null, plan.kind === "deficit" ? tr("flows.deficit", { valor: fmtEur(-remainder) }) : tr("flows.sem_restante"));
    const choices = [
      ...(plan.canCarry ? [{ label: tr("flows.c_transportar", { mes: monthName(next!) }), value: "transportar" }] : []),
      { label: tr("flows.c_reforcar"), value: "reforcar" },
      { label: tr("flows.d_manter"), value: "manter" },
    ];
    return {
      kind: "choices",
      ask: tr("flows.ask_restam", { mes: name, valor: fmtEur(remainder) }) + (plan.canCarry ? "" : " " + tr("flows.ask_restam_sem")),
      choices,
      next: (v) => {
        if (v === "transportar") return confirmar("transportar", null, tr("flows.c_transportar", { mes: monthName(next!) }));
        if (v === "manter") return confirmar("manter", null, tr("flows.d_manter"));
        const parcels = state.parcels.filter((p) => !p.archived).sort((a, b) => a.sortOrder - b.sortOrder);
        return {
          kind: "choices",
          ask: tr("flows.ask_parcela_reforcar"),
          choices: parcels.map((p) => ({ label: p.name, value: String(p.id) })),
          next: (id) => confirmar("reforcar", Number(id), tr("flows.d_reforcar", { nome: parcels.find((p) => String(p.id) === id)?.name ?? "" })),
        };
      },
    };
  };
  if (open.length === 1) return forMonth(open[0]);
  return {
    kind: "choices",
    ask: tr("flows.ask_mes_fechar"),
    choices: open.slice(0, 5).map((m) => ({ label: monthName(m), value: String(m.id) })),
    next: (id) => forMonth(open.find((m) => String(m.id) === id)!),
  };
}
