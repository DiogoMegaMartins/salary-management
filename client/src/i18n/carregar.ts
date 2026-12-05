import type { Language } from "@shared/language";
import { DICTS } from "@/i18n/core";

let a_carregar: Promise<void> | null = null;

/**
 * Garante que o dicionário do idioma está carregado antes de o usar. O português vem com a app; o inglês vem à parte,
 * na primeira vez que é pedido, e fica guardado (também no armazenamento offline, porque está entre os ficheiros da app).
 */
export function garantirDicionario(l: Language): Promise<void> {
  if (l !== "en" || Object.keys(DICTS.en).length > 0) return Promise.resolve();
  a_carregar ??= import("@shared/i18n/en").then((m) => { Object.assign(DICTS.en, m.en); }).catch((e) => { a_carregar = null; throw e; });
  return a_carregar;
}
