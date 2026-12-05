import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { LANGUAGE_KEY, LANGUAGE_LOCALE, DEFAULT_LANGUAGE, parseLanguage, translate, type Language } from "@shared/language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAppState } from "@/lib/app";
import { garantirDicionario } from "@/i18n/carregar";

/** Idioma da app. A conta é a fonte de verdade; a cache local só evita o piscar ao abrir. Sem escolha, português. */

import { DICTS, setCurrentLanguage, type TKey, type Vars } from "@/i18n/core";
export { tNow, tr, currentLanguage, type TKey } from "@/i18n/core";

type Ctx = {
  lang: Language;
  locale: string;
  t: (key: TKey, vars?: Vars) => string;
  setLanguage: (l: Language) => void;
  /** Antes de entrar (sem conta ainda) só muda neste aparelho. */
  setLanguageLocal: (l: Language) => void;
  syncFromAccount: (l: unknown) => void;
};

export const lerCache = (): Language => {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved) return parseLanguage(saved);
  } catch { /* sem armazenamento */ }
  return DEFAULT_LANGUAGE;
};
const guardarCache = (l: Language) => { try { localStorage.setItem(LANGUAGE_KEY, l); } catch { /* sem armazenamento */ } };

const Ctx = createContext<Ctx>({ lang: "pt", locale: LANGUAGE_LOCALE.pt, t: (k, v) => translate(DICTS, "pt", k, v), setLanguage: () => {}, setLanguageLocal: () => {}, syncFromAccount: () => {} });

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>(lerCache);
  setCurrentLanguage(lang);

  useEffect(() => { document.documentElement.lang = LANGUAGE_LOCALE[lang]; }, [lang]);

  /** Muda o idioma só depois de o dicionário estar carregado, para a app nunca se desenhar com textos em falta. */
  const aplicar = useCallback((l: Language) => { void garantirDicionario(l).then(() => setLang((s) => (s === l ? s : l)), () => { /* sem rede: fica no idioma atual */ }); }, []);
  const setLanguage = useCallback((l: Language) => {
    aplicar(l);
    guardarCache(l);
    apiRequest("PATCH", "/api/settings", { language: l })
      .then(() => queryClient.invalidateQueries({ queryKey: ["/api/state"] }))
      .catch(() => { /* a escolha vale neste aparelho; a conta atualiza-se na próxima vez */ });
  }, []);
  const setLanguageLocal = useCallback((l: Language) => { aplicar(l); guardarCache(l); }, [aplicar]);
  const syncFromAccount = useCallback((l: unknown) => {
    const next = parseLanguage(l);
    aplicar(next);
    guardarCache(next);
  }, [aplicar]);

  const value = useMemo<Ctx>(
    () => ({ lang, locale: LANGUAGE_LOCALE[lang], t: (k, v) => translate(DICTS, lang, k, v), setLanguage, setLanguageLocal, syncFromAccount }),
    [lang, setLanguage, setLanguageLocal, syncFromAccount],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useT = () => useContext(Ctx);
/** Dentro do acesso: quando as definições chegam, a conta vence a cache local. */
export function LanguageSync() {
  const { data } = useAppState();
  const { syncFromAccount } = useT();
  const l = (data?.settings as { language?: unknown } | undefined)?.language;
  useEffect(() => { if (l !== undefined) syncFromAccount(l); }, [l, syncFromAccount]);
  return null;
}

/** Volta a desenhar a app quando o idioma muda, para os textos de `t()` (que não são um hook) se atualizarem todos. */
export function LanguageBoundary({ children }: { children: React.ReactNode }) {
  const { lang } = useT();
  return <Fragment key={lang}>{children}</Fragment>;
}
