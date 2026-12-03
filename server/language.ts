import { AsyncLocalStorage } from "node:async_hooks";
import type { NextFunction, Request, Response } from "express";
import { parseLanguage, type Language } from "@shared/language";
import { setLanguageResolver } from "@shared/i18n/core";

/** Idioma de cada pedido: o cliente envia `x-sm-lang` (pt ou en); sem cabeçalho, português. */
const store = new AsyncLocalStorage<Language>();
setLanguageResolver(() => store.getStore());

export const LANGUAGE_HEADER = "x-sm-lang";

export function languageMiddleware(req: Request, _res: Response, next: NextFunction) {
  const raw = req.headers[LANGUAGE_HEADER];
  store.run(parseLanguage(Array.isArray(raw) ? raw[0] : raw), next);
}
