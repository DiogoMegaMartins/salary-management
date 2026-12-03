import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { LANGUAGE_KEY, LANGUAGE_LOCALE, DEFAULT_LANGUAGE, parseLanguage, translate, type Language } from "@shared/language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAppState } from "@/lib/app";
import { pt } from "@/i18n/pt";
import { en } from "@/i18n/en";

/** Idioma da app. A conta é a fonte de verdade; a cache local só evita o piscar ao abrir. Sem escolha, português. */

type PtKey = keyof typeof pt;
type PluralBase<K> = K extends `${infer B}_one` | `${infer B}_other` ? B : never;
/** Chave de texto; as de plural ("x_one"/"x_other") usam-se só como "x" com a variável n. */
export type TKey = PtKey | PluralBase<PtKey>;
type Vars = Record<string, string | number>;
const DICTS = { pt, en } as unknown as Record<Language, Record<string, string>>;

type Ctx = {
  lang: Language;
  locale: string;
  t: (key: TKey, vars?: Vars) => string;
  setLanguage: (l: Language) => void;
  /** Antes de entrar (sem conta ainda) só muda neste aparelho. */
  setLanguageLocal: (l: Language) => void;
  syncFromAccount: (l: unknown) => void;
};

const lerCache = (): Language => {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved) return parseLanguage(saved);
  } catch { /* sem armazenamento */ }
  return DEFAULT_LANGUAGE;
};
const guardarCache = (l: Language) => { try { localStorage.setItem(LANGUAGE_KEY, l); } catch { /* sem armazenamento */ } };

/** Idioma atual para código fora de componentes (mensagens, ficheiros exportados). */
let current: Language = "pt";
export const currentLanguage = () => current;
export const tNow = (key: TKey, vars?: Vars) => translate(DICTS, current, key, vars);

const Ctx = createContext<Ctx>({ lang: "pt", locale: LANGUAGE_LOCALE.pt, t: (k, v) => translate(DICTS, "pt", k, v), setLanguage: () => {}, setLanguageLocal: () => {}, syncFromAccount: () => {} });

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>(lerCache);
  current = lang;

  useEffect(() => { document.documentElement.lang = LANGUAGE_LOCALE[lang]; }, [lang]);

  const setLanguage = useCallback((l: Language) => {
    setLang(l);
    guardarCache(l);
    apiRequest("PATCH", "/api/settings", { language: l })
      .then(() => queryClient.invalidateQueries({ queryKey: ["/api/state"] }))
      .catch(() => { /* a escolha vale neste aparelho; a conta atualiza-se na próxima vez */ });
  }, []);
  const setLanguageLocal = useCallback((l: Language) => { setLang(l); guardarCache(l); }, []);
  const syncFromAccount = useCallback((l: unknown) => {
    const next = parseLanguage(l);
    setLang((s) => (s === next ? s : next));
    guardarCache(next);
  }, []);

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
