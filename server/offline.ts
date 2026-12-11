import { createHash } from "node:crypto";
import { tr } from "@shared/i18n/core";
import type { Express } from "express";
import { storage, sqlite } from "./storage";
import { publicState } from "./access";
import { supportsOffline, type OfflineOp } from "../shared/offline";
import { editableMonthPatch } from "../shared/month-patch";
import { monthPatchSchema } from "./validation";
import { months } from "../shared/schema";
import { getTableColumns } from "drizzle-orm";

export function stateVersion(state: ReturnType<typeof storage.getState>) {
  // o histórico de alterações não faz parte da versão: não vai para o cliente e só cresce
  const { changeLog: _log, ...rest } = state;
  return createHash("sha256").update(JSON.stringify({ ...rest, settings: { ...state.settings, accessCode: "" } })).digest("hex");
}
const fail = (status: number, message: string, code?: string): never => { throw Object.assign(new Error(message), { status, code }); };
export function registerOffline(app: Express) {
  // Additive only. A batch receipt and its financial writes commit in the SAME SQLite transaction.
  sqlite.exec("CREATE TABLE IF NOT EXISTS offline_receipts (id TEXT PRIMARY KEY, payload_hash TEXT NOT NULL)");
  app.post("/api/offline/sync", (req, res) => {
    try {
      const { id, version, operations } = req.body ?? {};
      if (typeof id !== "string" || id.length > 100 || !id || typeof version !== "string" || !Array.isArray(operations) || !operations.length || operations.length > 500)
        return res.status(400).json({ message: tr("srv_offline.lote_offline_invalido_maximo_500_alter") });
      const hash = createHash("sha256").update(JSON.stringify({ version, operations })).digest("hex");
      const result = sqlite.transaction(() => {
        const receipt = sqlite.prepare("SELECT payload_hash FROM offline_receipts WHERE id=?").get(id) as { payload_hash: string } | undefined;
        if (receipt) {
          if (receipt.payload_hash !== hash) fail(409, tr("srv_offline.identificador_de_sincronizacao_reutili"));
          return { replay: true };
        }
        if (stateVersion(storage.getState()) !== version) fail(409, tr("srv_offline.conflito_os_dados_do_servidor_mudaram_"), "offline_conflict");
        for (const op of operations as OfflineOp[]) {
          if (!supportsOffline(op.method, op.url) || !op.data || typeof op.data !== "object") fail(400, tr("srv_offline.operacao_offline_nao_permitida"));
          const d = op.data, parts = op.url.split("/");
          if (op.method === "PATCH") {
            const allowed = new Set(Object.keys(getTableColumns(months)).filter(k => !["id", "status", "carryIn"].includes(k)));
            if (Object.keys(d).some(k => !allowed.has(k))) fail(400, tr("srv_offline.campos_do_mes_nao_permitidos"));
            for (const [k, v] of Object.entries(d)) if (typeof v === "number" && !Number.isFinite(v)) fail(400, tr("srv_offline.valor_invalido_k", { k: k }));
            const check = monthPatchSchema.safeParse(d);
            if (!check.success) fail(400, tr("srv_offline.dados_do_mes_invalidos"));
            storage.updateMonth(Number(parts[3]), editableMonthPatch(d));
          } else if (op.url === "/api/allocations") {
            const { mode, value } = d;
            if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || (mode !== "fixo" && mode !== "percentagem")) return fail(400, tr("srv_routes.alocacao_invalida"));
            storage.setAllocation(Number(d.monthId), Number(d.parcelId), mode, value, d.included === undefined ? undefined : d.included ? 1 : 0);
          } else if (op.url === "/api/transactions") {
            if (d.type !== "expense" || typeof d.value !== "number" || !Number.isFinite(d.value) || d.value <= 0 || typeof d.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return fail(400, tr("srv_offline.despesa_invalida"));
            storage.createTransaction(d as Parameters<typeof storage.createTransaction>[0]);
          } else if (parts[8] === "assets") {
            storage.setAssets(Number(parts[3]), Number(parts[5]), Number(parts[7]), d.lines as Parameters<typeof storage.setAssets>[3]);
          } else {
            storage.setDistribution(Number(parts[3]), Number(parts[5]), d.lines as Parameters<typeof storage.setDistribution>[2]);
          }
        }
        sqlite.prepare("INSERT INTO offline_receipts (id,payload_hash) VALUES (?,?)").run(id, hash);
        // os recibos só servem para não repetir uma sincronização que acabou de chegar: guardam-se os últimos 2000
        sqlite.prepare("DELETE FROM offline_receipts WHERE rowid <= (SELECT MAX(rowid) FROM offline_receipts) - 2000").run();
        return { replay: false };
      })();
      const state = storage.getState();
      res.json({ ...result, state: publicState(state), version: stateVersion(state) });
    } catch (err) {
      const e = err as { status?: number; message?: string; code?: string };
      // `code` deixa o cliente reconhecer um conflito sem depender do idioma da mensagem
      res.status(e.status ?? 400).json({ message: e.message ?? tr("srv_offline.sincronizacao_recusada_alteracoes_loca"), ...(e.code ? { code: e.code } : {}) });
    }
  });
}
