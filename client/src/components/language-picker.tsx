import { LANGUAGES, LANGUAGE_NAMES } from "@shared/language";
import { useT } from "@/i18n";

/** Escolha rápida do idioma (PT | EN). No ecrã de entrada só muda neste aparelho; já dentro, fica guardada na conta. */
export function LanguagePicker({ account = false }: { account?: boolean }) {
  const { t, lang, setLanguage, setLanguageLocal } = useT();
  return (
    <div role="group" aria-label={t("lang.aria")} className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs font-semibold" data-testid="language-picker">
      {LANGUAGES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          title={LANGUAGE_NAMES[l]}
          aria-label={LANGUAGE_NAMES[l]}
          aria-pressed={lang === l}
          onClick={() => (account ? setLanguage(l) : setLanguageLocal(l))}
          className={`rounded-md px-2.5 py-1 transition-colors ${lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          data-testid={`language-${l}`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
