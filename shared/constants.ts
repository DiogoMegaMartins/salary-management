// Constantes sem dependências: o cliente importa daqui para não arrastar drizzle-orm para o bundle inicial.
import { tr } from "./i18n/core";

export const TRANSACTION_TYPES = [
  { value: "expense", get label() { return tr("tt.expense"); } },
  { value: "transfer", get label() { return tr("tt.transfer"); } },
  { value: "withdrawal", get label() { return tr("tt.withdrawal"); } },
  { value: "contribution", get label() { return tr("tt.contribution"); } },
] as const;

export const TX_NATURES = [
  { value: "despesa", get label() { return tr("nat.despesa"); }, baseType: "expense" },
  { value: "entrada", get label() { return tr("nat.entrada"); }, baseType: "contribution" },
  { value: "transferencia", get label() { return tr("nat.transferencia"); }, baseType: "transfer" },
  { value: "ajuste", get label() { return tr("nat.ajuste"); }, baseType: "withdrawal" },
] as const;
