import { accessState } from "./middleware";
import { tr } from "@shared/i18n/core";
import { accountCount, sessionAccount, sessionTokenFrom } from "./accounts";
import { registerAccountRoutes } from "./account-routes";
import { secretCode, hashCode, verifyCode, verifyCodeAsync, isHashed, authLimiter, globalLimiter, GLOBAL_KEY, ipKey, publicState, publicSettings, MIN_CODE_LENGTH } from "./access";
import {
  idParamSchema, platformCreateSchema, platformPatchSchema, parcelTypeCreateSchema, parcelTypePatchSchema,
  txTypeCreateSchema, txTypePatchSchema, goalEntryCreateSchema, goalEntryPatchSchema, subgoalCreateSchema, subgoalPatchSchema,
  contributionLinkCreateSchema, fxRateCreateSchema, valuationCreateSchema, recurringSchema, reserveSchema, reservePaySchema, occurrenceKeySchema,
  closeMonthSchema, reopenMonthSchema, bulkTransactionsSchema, splitTransactionSchema, unsplitTransactionSchema,
} from "./route-schemas";
import { aiStatus, parseSentence } from "./ai";
import { settingsPatchSchema, monthCreateSchema, monthPatchSchema, parcelCreateSchema, parcelPatchSchema, categoryCreateSchema, issueMessage } from "./validation";
import type { ZodType } from "zod";
import * as evo8 from "./evo08";
import { round2 } from "@shared/evo08";
import type { Express, Request, Response } from "express";
import type { Server } from "node:http";
import { storage, httpError, sqlite } from "./storage";
import { currentDataDir } from "./db";
import {
  computeMonth,
  sortMonths,
  MONTH_NAMES,
  descontosOf,
  grossOf,
  mealOf,
  subsidioPrevisto,
} from "@shared/calc";
import * as XLSX from "xlsx";
import { writeFileSync } from "node:fs";
import { pruneFiles } from "./backup";
import { join } from "node:path";
import { registerOffline, stateVersion } from "./offline";

/** Um registo de um ficheiro de cópia: ainda não validado, por isso os campos são `unknown` até serem verificados. */
type Linha = Record<string, unknown>;
/** O corpo de um ficheiro de cópia (ainda por validar): cada coleção é uma lista de registos. */
type CopiaBody = {
  months: Linha[]; parcels: Linha[];
  allocations?: Linha[]; transactions?: Linha[]; categories?: Linha[]; platforms?: Linha[]; parcelPlatforms?: Linha[];
  parcelTypes?: Linha[]; txTypes?: Linha[]; allocationPlatforms?: Linha[]; allocationAssets?: Linha[]; rulePlatforms?: Linha[]; ruleAssets?: Linha[];
  subgoals?: Linha[]; goalEntries?: Linha[]; contributionLinks?: Linha[]; fxRates?: Linha[]; valuations?: Linha[];
  monthClosures?: Linha[]; recurringExpenses?: Linha[]; recurrenceSkips?: Linha[]; reserves?: Linha[]; importBatches?: Linha[]; changeLog?: Linha[];
  settings?: Linha; [outro: string]: unknown;
};
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const oneOf = (lista: readonly string[], v: unknown) => typeof v === "string" && lista.includes(v);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);

/** Pedido com a conta que entrou (posta pelo middleware). */
type Req = Request;
/** Erros do servidor levam um estado HTTP (ver `httpError`); o resto é um erro inesperado. */
type HttpErr = { status?: number; message?: string };
const asHttp = (e: unknown): HttpErr => (e && typeof e === "object" ? (e as HttpErr) : {});

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  /** Valida o corpo com um esquema; erro 400 com mensagem clara. */
  const parse = <T>(schema: ZodType<T>, body: unknown): T => {
    const r = schema.safeParse(body ?? {});
    if (!r.success) throw httpError(400, issueMessage(r.error));
    return r.data;
  };
  /** Identificador de rota (`/:id`): inteiro positivo, senão 400. */
  const pid = (v: unknown): number => {
    const r = idParamSchema.safeParse(v);
    if (!r.success) throw httpError(400, tr("srv_routes.identificador_invalido"));
    return r.data;
  };

  /* ------------------------------------------------- codigo de acesso */
  // O código guarda-se só como hash. Se ACCESS_CODE estiver definido no ambiente, é ele que manda
  // (não pode ser alterado pela API): protege a instância desde o primeiro arranque.
  const envCode = (process.env.ACCESS_CODE ?? "").trim();
  const envManaged = envCode.length >= MIN_CODE_LENGTH;
  if (envCode && !envManaged) console.warn(`ACCESS_CODE ignorado: tem de ter pelo menos ${MIN_CODE_LENGTH} caracteres.`);
  {
    const stored = storage.getAccessCode().trim();
    if (secretCode()) {
      /* Worker: compara-se o segredo em texto; não se grava hash (o scrypt não cabe no limite de CPU) */
    } else if (envManaged) {
      if (!isHashed(stored) || !verifyCode(stored, envCode)) storage.updateSettings({ accessCode: hashCode(envCode) });
    } else if (stored && !isHashed(stored)) {
      storage.updateSettings({ accessCode: hashCode(stored) }); // migra códigos antigos em claro
    }
  }
  const currentCode = () => storage.getAccessCode().trim();
  if (process.env.NODE_ENV === "production" && !currentCode())
    console.warn("AVISO: sem código de acesso (ACCESS_CODE ou definições). Qualquer pessoa com o endereço lê e altera os dados e pode definir um código.");

  // estado de saúde para a plataforma/monitorização: sem dados, sem autenticação
  app.get("/api/health", (_req, res) => {
    try { sqlite.prepare("SELECT 1").get(); res.json({ ok: true }); } catch { res.status(503).json({ ok: false }); }
  });

  // O estado diz à interface o que mostrar: ecrã do código, pedido de login por conta, ou nada (já está dentro).
  app.get("/api/auth/status", async (req, res) => {
    const acc = await accessState(req);
    // contas com email e palavra-passe: havendo contas, é preciso uma sessão (o código deixa de servir)
    const temContas = accountCount() > 0;
    const sessao = temContas ? sessionAccount(sessionTokenFrom(req.headers)) : null;
    const base = temContas
      ? { enabled: !sessao, managed: envManaged, accounts: { login: true, signedIn: !!sessao, role: sessao?.role, expiresAt: sessao?.expiresAt, reset: !!(process.env.ACCOUNT_RESET_CODE ?? "").trim() } }
      : { enabled: currentCode().length > 0, managed: envManaged, setup: { reset: !!(process.env.ACCOUNT_RESET_CODE ?? "").trim() } };
    if (acc.state === "desligado") return res.json(base);
    if (acc.state === "ok") return res.json({ enabled: false, managed: envManaged, access: { signedIn: true, expiresAt: acc.identity!.exp * 1000 } });
    // o Access está ligado mas este pedido não tem uma conta válida
    const needLogin = acc.required;
    res.json({ ...base, enabled: needLogin ? true : base.enabled, access: { needLogin, denied: acc.state === "negado" } });
  });

  // POST /api/auth: mesmas regras de limite que o cabeçalho (ver middleware.ts)
  app.post("/api/auth", async (req, res) => {
    const acc = await accessState(req);
    if (acc.state === "ok") return res.json({ ok: true });
    if (acc.required) return res.status(401).json({ ok: false, access: "sessao", message: tr("srv_routes.entra_com_a_tua_conta") }); // com o login por conta obrigatório, o código não entra
    if (accountCount() > 0) return res.status(401).json({ ok: false, login: "conta", message: tr("srv_routes.entra_com_o_teu_email_e_palavra_passe") }); // havendo contas, o código deixa de entrar
    const code = currentCode();
    const given = String(req.body?.code ?? "").trim();
    if (!code) return res.json({ ok: true });
    const ip = ipKey(req.ip);
    // o limite vem antes de verificar o código (ver middleware.ts): bloqueado é bloqueado, mesmo com o código certo
    const wait = Math.max(authLimiter.retryAfterSeconds(ip), globalLimiter.retryAfterSeconds(GLOBAL_KEY));
    if (wait) {
      res.setHeader("Retry-After", String(wait));
      return res.status(429).json({ ok: false, message: tr("srv_routes.demasiadas_tentativas_tenta_novamente_") });
    }
    if (await verifyCodeAsync(code, given)) {
      authLimiter.reset(ip);
      return res.json({ ok: true });
    }
    authLimiter.fail(ip);
    globalLimiter.fail(GLOBAL_KEY);
    res.status(401).json({ ok: false, message: tr("srv_routes.codigo_incorreto") });
  });

  registerAccountRoutes(app);

  app.get("/api/state", (_req, res) => {
    const state = storage.getState();
    res.setHeader("X-State-Version", stateVersion(state));
    res.setHeader("Cache-Control", "no-store");
    res.json(publicState(state));
  });

  app.patch("/api/settings", (req, res) => {
    const parsed = settingsPatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: issueMessage(parsed.error) });
    const patch: Record<string, unknown> = parsed.data;
    if (("aiEnabled" in patch || "aiModel" in patch) && naoDono(req as Req))
      return res.status(403).json({ message: tr("srv_routes.so_o_dono_da_conta_pode_usar_a_ia") });
    if ("accessCode" in patch) {
      if (envManaged) return res.status(403).json({ message: tr("srv_routes.o_codigo_de_acesso_e_definido_pela_var") });
      patch.accessCode = typeof patch.accessCode === "string" && patch.accessCode ? hashCode(patch.accessCode) : "";
    }
    if (!Object.keys(patch).length) return res.json(publicSettings(storage.getState().settings));
    res.json(publicSettings(storage.updateSettings(patch as Parameters<typeof storage.updateSettings>[0])));
  });

  /* ---------------------------------------------------------- parcelas */
  app.post("/api/parcels", (req, res) => {
    const { platformIds, platforms: _legacy, ...raw } = req.body ?? {};
    let rest;
    try { rest = parse(parcelCreateSchema, raw); } catch (err) { const e = asHttp(err); return res.status(e.status ?? 400).json({ message: e.message }); }
    const parcel = storage.createParcel(rest);
    if (Array.isArray(platformIds) && platformIds.length) {
      try {
        storage.setParcelPlatforms(parcel.id, platformIds);
      } catch (err) { const e = asHttp(err);
        return res.status(e.status ?? 400).json({ message: e.message });
      }
    }
    res.json(parcel);
  });
  app.patch("/api/parcels/:id", (req, res) => {
    // `platforms` (texto) deriva do catálogo; não aceitar escrita direta
    const { platforms: _legacy, platformIds, ...raw } = req.body ?? {};
    const id = pid(req.params.id);
    let patch: ReturnType<typeof parcelPatchSchema.parse>;
    try { patch = parse(parcelPatchSchema, raw); } catch (err) { const e = asHttp(err); return res.status(e.status ?? 400).json({ message: e.message }); }
    if (!storage.getState().parcels.some((p) => p.id === id)) return res.status(404).json({ message: tr("srv_routes.parcela_nao_encontrada") });
    if (patch.typeId != null) {
      const t = storage.getState().parcelTypes.find((x) => x.id === Number(patch.typeId));
      if (!t) return res.status(400).json({ message: tr("srv_routes.tipo_inexistente") });
      patch.kind = t.baseKind as typeof patch.kind; // o comportamento base mantém os cálculos
    }
    try {
      if (Array.isArray(platformIds)) storage.setParcelPlatforms(id, platformIds);
    } catch (err) { const e = asHttp(err);
      return res.status(e.status ?? 400).json({ message: e.message });
    }
    res.json(Object.keys(patch).length ? storage.updateParcel(id, patch) : storage.getState().parcels.find((p) => p.id === id));
  });

  /* ---------------------------------------- assistente com IA (frases livres) */
  /** A chave da IA é do servidor (do dono): as outras pessoas não a ligam nem a usam. Sem sessão de conta (código de acesso), vale como dono. */
  const naoDono = (req: Req) => !!req.account && req.account.role !== "owner";
  app.get("/api/assistant/ai-status", (req, res) => res.json(naoDono(req) ? { ...aiStatus({ aiEnabled: 0, aiModel: "haiku" }) } : aiStatus(storage.getState().settings)));
  app.post("/api/assistant/parse", async (req, res) => {
    try {
      if (naoDono(req)) return res.status(403).json({ message: tr("srv_routes.so_o_dono_da_conta_pode_usar_a_ia") });
      const state = storage.getState();
      const categories = (state.categories ?? []).filter((c) => c.active).map((c) => c.name);
      res.json(await parseSentence({ sentence: req.body?.sentence, clientToday: req.body?.today, categories, settings: state.settings }));
    } catch (err) { const e = asHttp(err);
      if (!e.status) console.error(e);
      res.status(e.status ?? 500).json({ message: e.status ? e.message : tr("srv_routes.erro_interno") });
    }
  });

  /* --------------------------------------------- catálogos (EVO-02) */
  const guard = (fn: (req: Req, res: Response) => unknown) => (req: Req, res: Response) => {
    try {
      res.json(fn(req, res));
    } catch (err) { const e = asHttp(err);
      if (!e.status) console.error(e);
      res.status(e.status ?? 500).json({ message: e.status ? e.message : tr("srv_routes.erro_interno") });
    }
  };
  /* --------------------------------- metas: saldos, submetas, taxas (EVO-04) */
  app.post("/api/goal-entries", guard((req) => storage.createGoalEntry(parse(goalEntryCreateSchema, req.body))));
  app.patch("/api/goal-entries/:id", guard((req) => storage.updateGoalEntry(pid(req.params.id), parse(goalEntryPatchSchema, req.body))));
  app.delete("/api/goal-entries/:id", guard((req) => (storage.deleteGoalEntry(pid(req.params.id)), { ok: true })));
  app.post("/api/subgoals", guard((req) => storage.createSubgoal(parse(subgoalCreateSchema, req.body))));
  app.patch("/api/subgoals/:id", guard((req) => storage.updateSubgoal(pid(req.params.id), parse(subgoalPatchSchema, req.body))));
  app.delete("/api/subgoals/:id", guard((req) => (storage.deleteSubgoal(pid(req.params.id)), { ok: true })));
  app.post("/api/contribution-links", guard((req) => storage.createContributionLink(parse(contributionLinkCreateSchema, req.body))));
  app.delete("/api/contribution-links/:id", guard((req) => (storage.deleteContributionLink(pid(req.params.id)), { ok: true })));
  app.post("/api/fx-rates", guard((req) => storage.createFxRate(parse(fxRateCreateSchema, req.body))));
  app.delete("/api/fx-rates/:id", guard((req) => (storage.deleteFxRate(pid(req.params.id)), { ok: true })));
  app.post("/api/valuations", guard((req) => storage.createValuation(parse(valuationCreateSchema, req.body))));
  app.delete("/api/valuations/:id", guard((req) => (storage.deleteValuation(pid(req.params.id)), { ok: true })));

  app.put("/api/months/:monthId/parcels/:parcelId/distribution/:platformId/assets", guard((req) =>
    storage.setAssets(pid(req.params.monthId), pid(req.params.parcelId), pid(req.params.platformId), req.body?.lines ?? [])));
  app.post("/api/platforms", guard((req) => storage.createPlatform(parse(platformCreateSchema, req.body))));
  app.patch("/api/platforms/:id", guard((req) => storage.updatePlatform(pid(req.params.id), parse(platformPatchSchema, req.body))));
  app.delete("/api/platforms/:id", guard((req) => (storage.deletePlatform(pid(req.params.id)), { ok: true })));
  app.post("/api/parcel-types", guard((req) => storage.createParcelType(parse(parcelTypeCreateSchema, req.body))));
  app.patch("/api/parcel-types/:id", guard((req) => storage.updateParcelType(pid(req.params.id), parse(parcelTypePatchSchema, req.body))));
  app.delete("/api/parcel-types/:id", guard((req) => (storage.deleteParcelType(pid(req.params.id)), { ok: true })));
  app.post("/api/tx-types", guard((req) => storage.createTxType(parse(txTypeCreateSchema, req.body))));
  app.patch("/api/tx-types/:id", guard((req) => storage.updateTxType(pid(req.params.id), parse(txTypePatchSchema, req.body))));
  app.delete("/api/tx-types/:id", guard((req) => (storage.deleteTxType(pid(req.params.id)), { ok: true })));
  app.delete("/api/parcels/:id", guard((req) => (storage.deleteParcel(pid(req.params.id)), { ok: true })));

  /* ------------------------------------------------------------- meses */
  // um mês novo nasce com o modelo das parcelas aplicado (se houver); tudo ou nada
  app.post("/api/months", guard((req) => {
    const body = parse(monthCreateSchema, req.body);
    return storage.transaction(() => {
      const created = storage.createMonth(body);
      storage.applyModel(created.id);
      return created;
    });
  }));
  app.patch("/api/months/:id", guard((req) => {
    const id = pid(req.params.id);
    if (!storage.getState().months.some(m => m.id === id)) throw Object.assign(new Error(tr("srv_routes.mes_nao_encontrado")), { status: 404 });
    const b = req.body ?? {};
    // status/carryIn seguem para o armazenamento, que os recusa (e exige mês aberto) como antes
    const protectedFields: Record<string, unknown> = {};
    if ("status" in b) protectedFields.status = b.status;
    if ("carryIn" in b) protectedFields.carryIn = b.carryIn;
    return storage.updateMonth(id, { ...(parse(monthPatchSchema, b)), ...protectedFields });
  }));
  app.delete("/api/months/:id", guard((req) => (storage.deleteMonth(pid(req.params.id)), { ok: true })));

  /** Duplica um mês (valores do vencimento e alocações) para um novo mês, sempre aberto e sem transporte. */
  app.post("/api/months/:id/duplicate", guard((req) => {
    const state = storage.getState();
    const src = state.months.find((m) => m.id === pid(req.params.id));
    if (!src) throw httpError(404, tr("srv_routes.mes_nao_encontrado"));
    const { id: _id, status: _status, carryIn: _carry, ...rest } = src;
    const year = Number(req.body?.year ?? src.year);
    const month = Number(req.body?.month ?? src.month);
    const label = String(req.body?.label ?? MONTH_NAMES[month - 1] ?? "").trim();
    // o subsídio é o do mês de destino, não o do mês copiado
    const subsidy = subsidioPrevisto({ ...src, month }, state.settings);
    const target = parse(monthCreateSchema, { ...rest, subsidy, year, month, label });
    // tudo ou nada: se algo falhar, não fica um mês a meio
    return storage.transaction(() => {
      const created = storage.createMonth(target);
      for (const a of state.allocations.filter((x) => x.monthId === src.id)) storage.setAllocation(created.id, a.parcelId, a.mode, a.value, a.included);
      return created;
    });
  }));

  /** Aplica as regras por omissão de cada parcela (fixo ou % do disponível). */
  /** Aplica o modelo de cada parcela (entra, valor, plataformas e ativos) ao mês. */
  app.post("/api/months/:id/apply-rules", (req, res) => {
    const { semDetalhe } = storage.applyModel(pid(req.params.id));
    res.json({ ...publicState(storage.getState()), modelo: { semDetalhe } });
  });

  /** Guarda a divisão do mês como modelo das parcelas. */
  app.post("/api/months/:id/save-as-rules", (req, res) => {
    storage.saveAsModel(pid(req.params.id));
    res.json(publicState(storage.getState()));
  });

  /** Apaga o modelo de uma parcela, ou de todas (`all`). A divisão dos meses já feitos não muda. */
  app.delete("/api/parcels/:id/model", guard((req) => {
    const id = pid(req.params.id);
    if (!storage.getState().parcels.some((p) => p.id === id)) throw httpError(404, tr("srv_routes.parcela_nao_encontrada"));
    storage.clearParcelModel(id);
    return { ok: true };
  }));
  app.delete("/api/parcel-models", guard(() => (storage.clearParcelModel(), { ok: true })));

  /* -------------------------------------------------------- alocações */
  app.put("/api/allocations", (req, res) => {
    const { monthId, parcelId, mode, value, included } = req.body ?? {};
    const v = Number(value);
    if (!Number.isFinite(v) || v < 0) return res.status(400).json({ message: tr("srv_routes.valor_invalido") });
    if (mode !== "fixo" && mode !== "percentagem") return res.status(400).json({ message: tr("srv_routes.modo_invalido") });
    res.json(storage.setAllocation(pid(monthId), pid(parcelId), String(mode), v, included === undefined ? undefined : included ? 1 : 0));
  });

  /** Distribuição planeada de uma parcela mensal por plataformas (EVO-03). */
  app.put("/api/months/:monthId/parcels/:parcelId/distribution", (req, res) => {
    const lines = Array.isArray(req.body?.lines) ? req.body.lines : null;
    if (!lines) return res.status(400).json({ message: tr("srv_routes.linhas_em_falta") });
    res.json(storage.setDistribution(pid(req.params.monthId), pid(req.params.parcelId), lines));
  });

  /* -------------------------------------------------------- movimentos */
  const TX_TYPES = new Set(["expense", "transfer", "withdrawal", "contribution"]);

  app.get("/api/months/:id/transactions", (req, res) => {
    res.json(storage.listTransactions(pid(req.params.id)));
  });

  app.post("/api/transactions", (req, res) => {
    const b = req.body ?? {};
    let typeId: number | null = null;
    if (b.typeId != null && b.typeId !== "") {
      const t = storage.getState().txTypes.find((x) => x.id === Number(b.typeId));
      if (!t) return res.status(400).json({ message: tr("srv_routes.tipo_de_movimento_inexistente") });
      typeId = t.id;
      // a natureza do tipo personalizado decide o comportamento base (cálculos inalterados)
      b.type = ({ despesa: "expense", entrada: "contribution", transferencia: "transfer", ajuste: "withdrawal" } as Record<string, string>)[t.nature];
    }
    if (!TX_TYPES.has(b.type)) {
      return res.status(400).json({ message: tr("srv_routes.tipo_de_movimento_invalido") });
    }
    if (b.type === "transfer" && (!b.parcelId || !b.targetParcelId)) {
      return res.status(400).json({ message: tr("srv_routes.transferencia_exige_origem_e_destino") });
    }
    // desfazer a remoção de uma despesa que vinha de uma repetição: mantém a ligação, para a ocorrência
    // não voltar a aparecer como pendente ao lado da despesa restaurada
    let recurrenceId: number | null = null;
    let occurrenceKey: string | null = null;
    if (typeof b.occurrenceKey === "string" && Number.isInteger(Number(b.recurrenceId))) {
      const rid = Number(b.recurrenceId);
      if (new RegExp(`^${rid}:\\d{4}-\\d{2}$`).test(b.occurrenceKey) && !storage.getState().transactions.some((x) => x.occurrenceKey === b.occurrenceKey)) {
        recurrenceId = rid;
        occurrenceKey = b.occurrenceKey;
      }
    }
    res.json(
      storage.createTransaction({
        recurrenceId,
        occurrenceKey,
        monthId: Number(b.monthId),
        date: String(b.date ?? new Date().toISOString().slice(0, 10)),
        type: b.type,
        typeId,
        value: Number(b.value) || 0,
        parcelId: b.parcelId != null ? Number(b.parcelId) : null,
        targetParcelId: b.targetParcelId != null ? Number(b.targetParcelId) : null,
        category: String(b.category ?? ""),
        note: String(b.note ?? ""),
      }),
    );
  });

  app.patch("/api/transactions/:id", (req, res) => {
    const b = req.body ?? {};
    if (b.type && !TX_TYPES.has(b.type)) {
      return res.status(400).json({ message: tr("srv_routes.tipo_de_movimento_invalido") });
    }
    const allowed = ["date", "value", "parcelId", "targetParcelId", "category", "note", "type", "monthId"];
    const patch: Record<string, unknown> = {};
    for (const k of allowed) if (k in b) patch[k] = b[k];
    res.json(storage.updateTransaction(pid(req.params.id), patch as Parameters<typeof storage.updateTransaction>[1]));
  });

  /** Vários movimentos de uma vez (Organizar): mudar a categoria/parcela ou eliminar. Tudo ou nada: se um falhar (mês fechado, por exemplo), nenhum muda. */
  app.post("/api/transactions/bulk", (req, res) => {
    const b = parse(bulkTransactionsSchema, req.body ?? {});
    const ids = Array.from(new Set(b.ids));
    const count = storage.transaction(() => {
      const have = new Set(storage.getState().transactions.map((t) => t.id));
      const missing = ids.filter((i) => !have.has(i));
      if (missing.length) throw httpError(404, tr("srv_routes.length_movimento_s_ja_nao_existem_atua", { length: missing.length }));
      for (const id of ids) {
        if (b.action === "delete") storage.deleteTransaction(id);
        else {
          const patch: Parameters<typeof storage.updateTransaction>[1] = {};
          if (b.patch?.category !== undefined) patch.category = b.patch.category.trim();
          if (b.patch?.parcelId !== undefined) patch.parcelId = b.patch.parcelId;
          storage.updateTransaction(id, patch);
        }
      }
      return ids.length;
    });
    res.json({ ok: true, count });
  });

  /**
   * Divide uma despesa por categorias: a original fica com a primeira parte e nascem as outras, com a mesma data, parcela e descrição.
   * Tudo ou nada: se algo falhar (mês fechado, por exemplo), nada muda. As partes têm de somar o valor da despesa ao cêntimo.
   */
  app.post("/api/transactions/:id/split", (req, res) => {
    const id = pid(req.params.id);
    const b = parse(splitTransactionSchema, req.body ?? {});
    const cur = storage.getState().transactions.find((t) => t.id === id);
    if (!cur) throw httpError(404, tr("srv_storage.movimento_nao_encontrado"));
    if (cur.type !== "expense") throw httpError(400, tr("srv_routes.so_se_dividem_despesas"));
    const cents = (n: number) => Math.round(n * 100 + 1e-9);
    if (b.parts.reduce((a, p) => a + cents(p.value), 0) !== cents(cur.value)) throw httpError(400, tr("srv_routes.as_partes_tem_de_somar_o_valor_da_despesa"));
    const out = storage.transaction(() => {
      const first = storage.updateTransaction(id, { value: b.parts[0].value, category: b.parts[0].category.trim() });
      const rest = b.parts.slice(1).map((p) => storage.createTransaction({
        monthId: cur.monthId, date: cur.date, type: cur.type, typeId: cur.typeId, value: p.value, parcelId: cur.parcelId, targetParcelId: cur.targetParcelId, category: p.category.trim(), note: cur.note,
      }));
      return [first, ...rest];
    });
    res.json({ ok: true, transactions: out });
  });

  /**
   * Desfaz uma divisão: a despesa `:id` volta ao `value` e à `category` de antes e as partes `ids` (as que nasceram da divisão) são eliminadas.
   * Só se aceita se essas partes forem despesas do mesmo mês, data, parcela e descrição, e se tudo somar o `value` ao cêntimo. Tudo ou nada.
   */
  app.post("/api/transactions/:id/unsplit", (req, res) => {
    const id = pid(req.params.id);
    const b = parse(unsplitTransactionSchema, req.body ?? {});
    const all = storage.getState().transactions;
    const cur = all.find((t) => t.id === id);
    if (!cur) throw httpError(404, tr("srv_storage.movimento_nao_encontrado"));
    const ids = Array.from(new Set(b.ids)).filter((x) => x !== id);
    const parts = ids.map((i) => all.find((t) => t.id === i));
    const cents = (n: number) => Math.round(n * 100 + 1e-9);
    const same = (t: (typeof all)[number] | undefined) => !!t && t.type === "expense" && t.monthId === cur.monthId && t.date === cur.date && t.parcelId === cur.parcelId && t.note === cur.note;
    if (cur.type !== "expense" || !ids.length || parts.some((t) => !same(t))) throw httpError(400, tr("srv_routes.so_se_desfaz_uma_divisao_de_despesas_iguais"));
    if (cents(cur.value) + parts.reduce((a, t) => a + cents(t!.value), 0) !== cents(b.value)) throw httpError(400, tr("srv_routes.as_partes_tem_de_somar_o_valor_da_despesa"));
    const out = storage.transaction(() => {
      for (const i of ids) storage.deleteTransaction(i);
      return storage.updateTransaction(id, { value: b.value, category: b.category.trim() });
    });
    res.json({ ok: true, transaction: out });
  });

  app.delete("/api/transactions/:id", (req, res) => {
    storage.deleteTransaction(pid(req.params.id));
    res.json({ ok: true });
  });

  /* ---------------------------------------------------------- categorias (SM-004) */
  /* ---------------------------------------------------- EVO-08 */
  evo8.installGuards();
  registerOffline(app);
  const h = (fn: (req: Req) => unknown) => (req: Req, res: Response) => {
    try { res.json(fn(req) ?? { ok: true }); } catch (err) { const e = asHttp(err); res.status(e.status ?? 500).json({ message: e.status ? e.message : tr("srv_routes.erro_interno") }); }
  };
  app.get("/api/app-info", h(() => ({ version: evo8.APP_VERSION, environment: evo8.ENV_NAME, schemaVersion: SCHEMA_VERSION })));
  app.get("/api/verify", h(() => evo8.verifyData()));
  app.get("/api/change-log", h(() => evo8.listChangeLog()));
  app.get("/api/months/:id/summary", h((r) => evo8.monthSummary(pid(r.params.id))));
  app.post("/api/months/:id/close", h((r) => evo8.closeMonth(pid(r.params.id), parse(closeMonthSchema, r.body ?? {}))));
  app.post("/api/months/:id/reopen", h((r) => evo8.reopenMonth(pid(r.params.id), parse(reopenMonthSchema, r.body ?? {}).note ?? "")));
  app.get("/api/closures", h((r) => evo8.closureHistory(r.query.monthId ? Number(r.query.monthId) : undefined)));
  app.get("/api/recurring", h(() => evo8.listRecurring()));
  app.post("/api/recurring", h((r) => evo8.saveRecurring(parse(recurringSchema, r.body))));
  app.patch("/api/recurring/:id", h((r) => evo8.saveRecurring(parse(recurringSchema, r.body), pid(r.params.id))));
  app.delete("/api/recurring/:id", h((r) => evo8.deleteRecurring(pid(r.params.id))));
  app.get("/api/recurring/pending", h(() => evo8.pending()));
  app.post("/api/recurring/confirm", h((r) => evo8.confirmOccurrence(parse(occurrenceKeySchema, r.body).key)));
  app.post("/api/recurring/skip", h((r) => evo8.skipOccurrence(parse(occurrenceKeySchema, r.body).key)));
  app.get("/api/reserves", h(() => evo8.listReserves()));
  app.post("/api/reserves", h((r) => evo8.saveReserve(parse(reserveSchema, r.body))));
  app.patch("/api/reserves/:id", h((r) => evo8.saveReserve(parse(reserveSchema, r.body), pid(r.params.id))));
  app.delete("/api/reserves/:id", h((r) => evo8.deleteReserve(pid(r.params.id))));
  app.post("/api/reserves/:id/pay", h((r) => evo8.payReserve(pid(r.params.id), parse(reservePaySchema, r.body))));
  app.post("/api/import/csv/preview", h((r) => evo8.csvPreview(r.body ?? {})));
  app.post("/api/import/csv", h((r) => evo8.csvImport(r.body ?? {})));

  app.get("/api/categories", (_req, res) => {
    res.json(storage.listCategories());
  });
  app.post("/api/categories", guard((req) => {
    const b = req.body ?? {};
    return (
      storage.createCategory({
        name: parse(categoryCreateSchema, { name: b.name }).name,
        monthlyBudget: Number(b.monthlyBudget) || 0,
        essential: b.essential ? 1 : 0,
        active: 1,
        sortOrder: Number(b.sortOrder) || 0,
      })
    );
  }));
  app.patch("/api/categories/:id", (req, res) => {
    const b = req.body ?? {};
    const patch: Parameters<typeof storage.updateCategory>[1] = {};
    if (b.name != null) patch.name = String(b.name).trim();
    if (b.monthlyBudget != null) patch.monthlyBudget = Number(b.monthlyBudget) || 0;
    if (b.essential != null) patch.essential = b.essential ? 1 : 0;
    if (b.active != null) patch.active = b.active ? 1 : 0;
    if (b.sortOrder != null) patch.sortOrder = Number(b.sortOrder) || 0;
    res.json(storage.updateCategory(pid(req.params.id), patch));
  });
  app.delete("/api/categories/:id", (req, res) => {
    storage.deleteCategory(pid(req.params.id));
    res.json({ ok: true });
  });

  /** Justificação do défice/excedente do mês (SM-001). */
  app.patch("/api/months/:id/reconciliation", (req, res) => {
    const { deficitReason, deficitNote } = req.body ?? {};
    res.json(
      storage.updateMonth(pid(req.params.id), {
        deficitReason: String(deficitReason ?? ""),
        deficitNote: String(deficitNote ?? ""),
      }),
    );
  });

  /* --------------------------------------------------- backup / export */
  const SCHEMA_VERSION = 4;

  app.get("/api/export/json", (_req, res) => {
    const full = storage.getState();
    const state = { ...full, settings: { ...full.settings, accessCode: "" } }; // o backup leva tudo, menos o código
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="backup-salario-${stamp}.json"`);
    res.send(
      JSON.stringify(
        {
          schemaVersion: SCHEMA_VERSION,
          version: SCHEMA_VERSION,
          currency: "EUR",
          createdAt: new Date().toISOString(),
          exportedAt: new Date().toISOString(),
          ...state,
        },
        null,
        1,
      ),
    );
  });

  app.get("/api/export/xlsx", (_req, res) => {
    const state = storage.getState();
    const parcels = [...state.parcels].sort((a, b) => a.sortOrder - b.sortOrder);
    const wb = XLSX.utils.book_new();
    const years = Array.from(new Set(state.months.map((m) => m.year))).sort();

    for (const year of years) {
      const rows: Record<string, string | number>[] = [];
      for (const m of sortMonths(state.months.filter((x) => x.year === year))) {
        const c = computeMonth(m, state.allocations, state.parcels, state.settings);
        const row: Record<string, string | number> = {
          [tr("xlsx.mes")]: m.label,
          [tr("xlsx.vencimento_base")]: m.base,
          [tr("xlsx.retribuicao_extraordinaria")]: m.extraordinaria,
          [tr("xlsx.outros_irs_ss")]: m.outrosIrsSs,
          [tr("xlsx.outros_irs")]: m.outrosIrs,
          [tr("xlsx.isentos")]: m.isentos,
          [tr("xlsx.bruto")]: round2(grossOf(m)),
          [tr("xlsx.descontos")]: round2(descontosOf(m)),
          [tr("xlsx.liquido")]: round2(c.net),
          [tr("xlsx.subsidio")]: round2(mealOf(m)),
          [tr("xlsx.subsidio_ferias_natal")]: round2(m.subsidy),
          [tr("xlsx.disponivel")]: round2(c.available),
        };
        for (const p of parcels) row[p.name] = round2(c.byParcel[p.id] ?? 0);
        row[tr("srv_routes.valor_restante")] = round2(c.remaining);
        row[tr("srv_routes.taxa_de_poupanca")] = round2(c.savingsRate * 100);
        rows.push(row);
      }
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, String(year));
    }

    const parcelRows = parcels.map((p) => ({
      [tr("xlsx.parcela")]: p.name,
      [tr("xlsx.tipo")]: p.kind,
      [tr("xlsx.plataformas")]: p.platforms,
      [tr("xlsx.regra")]: p.defaultMode === "percentagem" ? `${p.defaultValue}%` : `${p.defaultValue} €`,
      [tr("xlsx.meta")]: p.targetAmount ?? "",
      [tr("xlsx.data_alvo")]: p.targetDate ?? "",
      [tr("xlsx.acumulado")]: round2(
        state.months.reduce((acc, m) => {
          const c = computeMonth(m, state.allocations, state.parcels, state.settings);
          return acc + (c.byParcel[p.id] ?? 0);
        }, 0),
      ),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(parcelRows), tr("xlsx.folha_parcelas"));

    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="particao-do-salario-${stamp}.xlsx"`);
    res.send(buf);
  });

  /** Valida tipos, enums e limites de um backup antes de aplicar. Devolve mensagem de erro ou null. */
  function validateBackupShape(body: CopiaBody): string | null {
    const colls = ["monthClosures", "recurringExpenses", "recurrenceSkips", "reserves", "importBatches", "changeLog", "months", "parcels", "allocations", "transactions", "categories", "platforms", "parcelPlatforms", "parcelTypes", "txTypes", "allocationPlatforms", "allocationAssets", "rulePlatforms", "ruleAssets", "subgoals", "goalEntries", "contributionLinks", "fxRates", "valuations"];
    for (const k of colls) {
      const arr = body[k];
      if (arr === undefined) continue;
      if (!Array.isArray(arr) || arr.length > 100000) return tr("srv_routes.colecao_k_invalida", { k: k });
      for (const x of arr) if (!x || typeof x !== "object" || !isNum(x.id)) return tr("srv_routes.colecao_k_contem_registos_sem_id_numer", { k: k });
    }
    for (const m of body.months) if (!isNum(m.year) || !isNum(m.month) || m.month < 1 || m.month > 12) return tr("srv_routes.mes_com_ano_mes_invalido");
    // as mesmas regras das rotas normais: um backup editado à mão não passa por cima dos limites
    for (const m of body.months) {
      const r = monthPatchSchema.safeParse(m);
      if (!r.success) return tr("srv_routes.mes_month_year_invalido_v3", { month: String(m.month), year: String(m.year), v3: issueMessage(r.error) });
    }
    for (const p of body.parcels) {
      const r = parcelPatchSchema.safeParse(p);
      if (!r.success) return tr("srv_routes.parcela_v1_invalida_v2", { v1: String(p?.name ?? p?.id), v2: issueMessage(r.error) });
    }
    for (const a of body.allocations ?? []) if (!oneOf(["fixo", "percentagem"], a.mode) || !isNum(a.value)) return tr("srv_routes.alocacao_invalida");
    for (const t of body.transactions ?? []) {
      if (!oneOf(["expense", "transfer", "withdrawal", "contribution"], t.type) || !isNum(t.value) || !isDate(t.date)) return tr("srv_routes.movimento_invalido");
      if (t.value <= 0) return tr("srv_routes.movimento_com_valor_igual_ou_inferior_");
    }
    for (const l of body.allocationPlatforms ?? []) if (!oneOf(["fixo", "percentagem"], l.mode) || !isNum(l.value) || l.value < 0) return tr("srv_routes.distribuicao_por_plataforma_invalida");
    for (const x of body.allocationAssets ?? []) {
      if (typeof x.name !== "string" || !x.name.trim() || !isNum(x.percent) || x.percent <= 0 || x.percent > 100) return tr("srv_routes.ativo_invalido");
    }
    for (const x of body.subgoals ?? []) if (typeof x.name !== "string" || !x.name.trim() || !/^[A-Z]{3}$/.test(String(x.currency))) return tr("srv_routes.submeta_invalida");
    for (const e of body.goalEntries ?? []) {
      if (!oneOf(["inicial", "ajuste"], e.kind) || !isNum(e.amount) || !isDate(e.date)) return tr("srv_routes.saldo_ajuste_invalido");
    }
    for (const l of body.contributionLinks ?? []) if (!isNum(l.amount) || l.amount <= 0) return tr("srv_routes.atribuicao_invalida");
    for (const r of body.fxRates ?? []) {
      if (!/^[A-Z]{3}$/.test(String(r.fromCurrency)) || !/^[A-Z]{3}$/.test(String(r.toCurrency)) || !isDate(r.date)) return tr("srv_routes.taxa_de_conversao_invalida");
    }
    for (const v of body.valuations ?? []) {
      if (!isDate(v.date) || !isNum(v.value) || v.value < 0) return tr("srv_routes.valor_de_carteira_invalido");
    }
    return null;
  }

  /** Valida referências de um backup antes de aplicar (EVO-02). Devolve mensagem de erro ou null. */
  function validateBackupRefs(body: CopiaBody): string | null {
    const ids = (a: Linha[] | undefined) => new Set((a ?? []).map((x) => x.id));
    const parcelIds = ids(body.parcels);
    const monthIds = ids(body.months);
    const platformIds = ids(body.platforms);
    const pTypeIds = ids(body.parcelTypes);
    const tTypeIds = ids(body.txTypes);
    for (const l of body.parcelPlatforms ?? []) {
      if (!parcelIds.has(l.parcelId) || !platformIds.has(l.platformId)) return tr("srv_routes.backup_com_ligacao_parcela_plataforma_");
    }
    for (const p of body.parcels ?? []) if (p.typeId != null && !pTypeIds.has(p.typeId)) return tr("srv_routes.parcela_name_refere_um_tipo_inexistent", { name: String(p.name) });
    for (const t of body.transactions ?? []) {
      if (t.typeId != null && !tTypeIds.has(t.typeId)) return tr("srv_routes.movimento_com_tipo_inexistente");
      if (!monthIds.has(t.monthId)) return tr("srv_routes.movimento_com_mes_inexistente");
    }
    for (const a of body.allocations ?? []) if (!monthIds.has(a.monthId) || !parcelIds.has(a.parcelId)) return tr("srv_routes.alocacao_com_referencia_invalida");
    const subIds = ids(body.subgoals);
    const txIds = ids(body.transactions);
    for (const sg of body.subgoals ?? []) if (!parcelIds.has(sg.parcelId)) return tr("srv_routes.submeta_com_meta_inexistente");
    for (const e of body.goalEntries ?? []) {
      if (!parcelIds.has(e.parcelId) || (e.subgoalId != null && !subIds.has(e.subgoalId))) return tr("srv_routes.saldo_ajuste_com_referencia_invalida");
    }
    for (const l of body.contributionLinks ?? []) {
      if (!subIds.has(l.subgoalId) || !txIds.has(l.transactionId)) return tr("srv_routes.atribuicao_a_submeta_com_referencia_in");
    }
    for (const r of body.fxRates ?? []) if (!(Number(r.rate) > 0)) return tr("srv_routes.taxa_de_conversao_invalida_tem_de_ser_");
    for (const v of body.valuations ?? []) if (!parcelIds.has(v.parcelId)) return tr("srv_routes.valor_de_carteira_com_parcela_inexiste");
    const allocIds = ids(body.allocations);
    for (const l of body.allocationPlatforms ?? []) {
      if (!allocIds.has(l.allocationId) || !platformIds.has(l.platformId)) return tr("srv_routes.distribuicao_por_plataforma_com_refere");
    }
    const platOf = new Map((body.allocationPlatforms ?? []).map((l) => [`${l.allocationId}:${l.platformId}`, 1]));
    for (const x of body.allocationAssets ?? []) {
      if (!platOf.has(`${x.allocationId}:${x.platformId}`)) return tr("srv_routes.distribuicao_por_ativos_sem_plataforma");
      if (!(Number(x.percent) > 0 && Number(x.percent) <= 100)) return tr("srv_routes.percentagem_de_ativo_invalida");
    }
    return null;
  }

  /** Valida a estrutura e devolve um resumo, sem alterar dados (SM-003). */
  app.post("/api/import/preview", (req, res) => {
    const body = req.body as CopiaBody | undefined;
    if (!body || !Array.isArray(body.months) || !Array.isArray(body.parcels)) {
      return res.status(400).json({ message: tr("srv_routes.ficheiro_de_backup_invalido_faltam_mes") });
    }
    const schemaVersion = Number(body.schemaVersion ?? body.version ?? 1);
    if (!Number.isFinite(schemaVersion) || schemaVersion > SCHEMA_VERSION) {
      return res.status(400).json({
        error: tr("srv_routes.versao_do_backup_schemaversion_mais_re", { schemaVersion: schemaVersion, SCHEMA_VERSION: SCHEMA_VERSION }),
      });
    }
    const refErr = validateBackupShape(body) ?? validateBackupRefs(body);
    if (refErr) return res.status(400).json({ message: refErr });
    const goals = (body.parcels ?? []).filter((p) => p.targetAmount != null).length;
    res.json({
      ok: true,
      schemaVersion,
      exportedAt: body.exportedAt ?? body.createdAt ?? null,
      resumo: {
        meses: body.months.length,
        movimentos: Array.isArray(body.transactions) ? body.transactions.length : 0,
        parcelas: body.parcels.length,
        objetivos: goals,
        categorias: Array.isArray(body.categories) ? body.categories.length : 0,
        plataformas: Array.isArray(body.platforms) ? body.platforms.length : 0,
        tiposParcela: Array.isArray(body.parcelTypes) ? body.parcelTypes.length : 0,
        submetas: Array.isArray(body.subgoals) ? body.subgoals.length : 0,
        saldosEAjustes: Array.isArray(body.goalEntries) ? body.goalEntries.length : 0,
        taxasManuais: Array.isArray(body.fxRates) ? body.fxRates.length : 0,
        valoresCarteira: Array.isArray(body.valuations) ? body.valuations.length : 0,
        distribuicoesAtivos: Array.isArray(body.allocationAssets) ? body.allocationAssets.length : 0,
        distribuicoesPlataforma: Array.isArray(body.allocationPlatforms) ? body.allocationPlatforms.length : 0,
        tiposMovimento: Array.isArray(body.txTypes) ? body.txTypes.length : 0,
      },
    });
  });

  app.post("/api/import", (req, res) => {
    const body = req.body as CopiaBody | undefined;
    if (!body || !Array.isArray(body.months) || !Array.isArray(body.parcels)) {
      return res.status(400).json({ message: tr("srv_routes.ficheiro_de_backup_invalido") });
    }
    const importVersion = Number(body.schemaVersion ?? body.version ?? 1);
    if (!Number.isFinite(importVersion) || importVersion > SCHEMA_VERSION) {
      return res.status(400).json({ message: tr("srv_routes.versao_do_backup_importversion_mais_re", { importVersion: importVersion, SCHEMA_VERSION: SCHEMA_VERSION }) });
    }
    const refErr = validateBackupShape(body) ?? validateBackupRefs(body);
    if (refErr) return res.status(400).json({ message: refErr });
    // copia de seguranca automatica do estado atual antes de substituir (SM-003)
    const before = storage.snapshotState();
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    try {
      writeFileSync(
        join(currentDataDir(), `pre-import-backup-${stamp}.json`),
        JSON.stringify({ schemaVersion: SCHEMA_VERSION, autoBackupBeforeImportAt: new Date().toISOString(), ...before, settings: { ...(before).settings, accessCode: "" } }),
        { mode: 0o600 },
      );
    } catch {
      /* melhor esforço: nao bloquear a importacao se a escrita falhar */
    }
    pruneFiles(currentDataDir(), /^pre-import-backup-.*\.json$/, 10); // guarda só as 10 últimas
    try {
      // o ficheiro já passou pelas validações de forma e de referências acima: daqui para a frente confia-se nele
      type Dados = Parameters<typeof storage.replaceAll>[0];
      storage.replaceAll({
      platforms: body.platforms,
      parcelPlatforms: body.parcelPlatforms,
      parcelTypes: body.parcelTypes,
      txTypes: body.txTypes,
      allocationPlatforms: body.allocationPlatforms,
      allocationAssets: body.allocationAssets,
      rulePlatforms: body.rulePlatforms,
      ruleAssets: body.ruleAssets,
      subgoals: body.subgoals,
      goalEntries: body.goalEntries,
      contributionLinks: body.contributionLinks,
      fxRates: body.fxRates,
      valuations: body.valuations,
      monthClosures: body.monthClosures,
      recurringExpenses: body.recurringExpenses,
      recurrenceSkips: body.recurrenceSkips,
      reserves: body.reserves,
      importBatches: body.importBatches,
      changeLog: body.changeLog,
      settings: body.settings && typeof body.settings === "object" ? (({ accessCode: _c, ...rest }: Linha) => rest)(body.settings) : undefined, // o restauro nunca altera o código de acesso
      parcels: body.parcels,
      months: body.months,
      allocations: body.allocations ?? [],
      transactions: body.transactions ?? [],
      categories: body.categories ?? [],
      } as unknown as Dados);
    } catch (err) { const e = asHttp(err);
      return res.status(400).json({ message: tr("srv_routes.restauro_falhou_e_nada_foi_alterado_me", { message: e.message ?? "" }) });
    }
    storage.updateSettings({ lastRestoreAt: new Date().toISOString() });
    res.json(publicState(storage.getState()));
  });

  return httpServer;
}

