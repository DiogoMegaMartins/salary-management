/** Idioma da app: valores permitidos, deteção e substituição de variáveis. Partilhado entre cliente e servidor. */

export const LANGUAGES = ["pt", "en"] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = "pt";
export const LANGUAGE_KEY = "sm.language";

/** Nome de cada idioma, escrito sempre no próprio idioma (assim reconhece-se mesmo sem perceber o resto). */
export const LANGUAGE_NAMES: Record<Language, string> = { pt: "Português (Portugal)", en: "English" };
/** Código usado para formatar datas e números. */
export const LANGUAGE_LOCALE: Record<Language, string> = { pt: "pt-PT", en: "en-GB" };

export function parseLanguage(v: unknown): Language {
  return (LANGUAGES as readonly unknown[]).includes(v) ? (v as Language) : DEFAULT_LANGUAGE;
}

/** Troca {nome} pelo valor. Variável em falta fica como está, para se ver o erro em vez de desaparecer. */
export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/**
 * Procura a chave; se houver `chave_one`/`chave_other` e `vars.n`, escolhe a forma certa do plural.
 * Sem tradução no idioma pedido, cai no português e, no fim, mostra a própria chave.
 */
export function translate(
  dicts: Record<Language, Record<string, string>>,
  lang: Language,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const pick = (d: Record<string, string>) => {
    if (vars && typeof vars.n === "number") {
      const form = new Intl.PluralRules(LANGUAGE_LOCALE[lang]).select(vars.n);
      const plural = d[`${key}_${form}`] ?? d[`${key}_other`];
      if (plural !== undefined) return plural;
    }
    return d[key];
  };
  const text = pick(dicts[lang]) ?? pick(dicts[DEFAULT_LANGUAGE]) ?? key;
  return interpolate(text, vars);
}
