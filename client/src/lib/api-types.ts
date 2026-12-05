/**
 * Formas das respostas da API, tiradas do próprio servidor (só tipos: nada do servidor vai para o pacote da interface).
 * Assim, a interface e o servidor não se desencontram sem o compilador avisar.
 */
import type * as evo8 from "../../../server/evo08";

export type MonthSummary = ReturnType<typeof evo8.monthSummary>;
export type VerifyResult = ReturnType<typeof evo8.verifyData>;
export type ClosureRow = ReturnType<typeof evo8.closureHistory>[number];
export type PendingRow = ReturnType<typeof evo8.pending>[number];
export type RecurringRow = ReturnType<typeof evo8.listRecurring>[number];
export type ReserveRow = ReturnType<typeof evo8.listReserves>[number];
export type ChangeLogRow = ReturnType<typeof evo8.listChangeLog>[number];
export type AppInfo = { version: string; environment: string; schemaVersion: number };
export type CsvPreview = ReturnType<typeof evo8.csvPreview>;
/** Resposta de /api/import/preview: um resumo do ficheiro de cópia, sem alterar dados. */
export type ImportPreview = { ok: boolean; schemaVersion: number; exportedAt: string | null; resumo: Record<string, number> };
