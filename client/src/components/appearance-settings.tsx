import { SectionCard } from "@/components/kpi";
import { useAppearance } from "@/lib/appearance";
import { COLOR_MODES, PALETTES, type Palette } from "@shared/appearance";
import { LANGUAGES, LANGUAGE_NAMES } from "@shared/language";
import { useT } from "@/i18n";

/** Cores de amostra (fundo, cartão, destaque) de cada paleta, em modo claro. Só para mostrar; as cores reais vêm do CSS. */
const SWATCH: Record<Palette, [string, string, string]> = {
  ceu: ["#eff4fa", "#ffffff", "#2563b0"],
  salvia: ["#eef3ef", "#ffffff", "#1f7a54"],
  pessego: ["#fbf3ee", "#ffffff", "#c4512f"],
  lavanda: ["#f3f1fa", "#ffffff", "#5b45c4"],
  mare: ["#f2f6f4", "#ffffff", "#0e7c86"],
};

const seg =
  "relative cursor-pointer border-r px-3.5 py-1.5 text-sm last:border-r-0 hover:bg-muted has-checked:bg-primary/10 has-checked:font-semibold has-checked:ring-2 has-checked:ring-inset has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-ring pointer-coarse:py-2.5";

/** Escolha do idioma, do modo claro/escuro e da cor da app, numa linha cada. Fica guardada na conta. */
export function AppearanceSettings() {
  const { t, lang, setLanguage } = useT();
  const { palette, mode, setPalette, setMode } = useAppearance();
  const modeKey = (m: (typeof COLOR_MODES)[number]) => t(`ap.modo.${m === "auto" ? "auto" : m === "claro" ? "claro" : "escuro"}` as const);
  return (
    <SectionCard className="h-auto min-h-0" title={t("ap.titulo")} description={t("ap.descricao")}>
      <div data-testid="appearance-settings" className="divide-y">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-3">
          <div className="min-w-0">
            <p id="ap-idioma" className="text-sm font-medium">{t("ap.idioma.titulo")}</p>
            <p className="text-xs text-muted-foreground">{t("ap.idioma.texto")}</p>
          </div>
          <div role="radiogroup" aria-labelledby="ap-idioma" className="inline-flex overflow-hidden rounded-lg border" data-testid="language-settings">
            {LANGUAGES.map((l) => (
              <label key={l} className={seg} data-testid={`language-option-${l}`}>
                <input type="radio" name="language" value={l} className="sr-only" checked={lang === l} onChange={() => setLanguage(l)} aria-label={LANGUAGE_NAMES[l]} lang={l} />
                <span lang={l}>{LANGUAGE_NAMES[l]}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          <div className="min-w-0">
            <p id="ap-modo" className="text-sm font-medium">{t("ap.modo.titulo")}</p>
            <p className="text-xs text-muted-foreground">{t("ap.modo.texto")}</p>
          </div>
          <div role="radiogroup" aria-labelledby="ap-modo" className="inline-flex overflow-hidden rounded-lg border">
            {COLOR_MODES.map((m) => (
              <label key={m} className={seg} data-testid={`mode-${m}`}>
                <input type="radio" name="color-mode" value={m} className="sr-only" checked={mode === m} onChange={() => setMode(m)} aria-label={modeKey(m)} />
                {modeKey(m)}
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 pt-3">
          <div className="min-w-0">
            <p id="ap-cor" className="text-sm font-medium">{t("ap.cor.titulo")}</p>
            <p className="text-xs text-muted-foreground">{t("ap.cor.texto")}</p>
          </div>
          <div role="radiogroup" aria-labelledby="ap-cor" className="flex flex-wrap gap-2">
            {PALETTES.map((p) => {
              const nome = t(`ap.pal.${p}.nome` as const);
              const [fundo, , destaque] = SWATCH[p];
              return (
                <label key={p} className="relative flex cursor-pointer items-center gap-2 rounded-full border bg-card py-1 pl-1 pr-3 text-sm hover:bg-muted has-checked:border-primary has-checked:ring-2 has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-ring pointer-coarse:py-1.5" data-testid={`palette-${p}`} title={t(`ap.pal.${p}.desc` as const)}>
                  <input type="radio" name="palette" value={p} className="sr-only" checked={palette === p} onChange={() => setPalette(p)} aria-label={nome} aria-describedby={`palette-${p}-desc`} />
                  <span id={`palette-${p}-desc`} className="sr-only">{t(`ap.pal.${p}.desc` as const)}</span>
                  <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full" style={{ background: fundo, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.12)" }}>
                    <span className="h-3 w-3 rounded-full" style={{ background: destaque }} />
                  </span>
                  {nome}
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
