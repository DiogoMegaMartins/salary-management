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

const opcao =
  "relative flex cursor-pointer items-center gap-3 rounded-lg border bg-card p-3 text-sm transition-colors hover:bg-muted has-[:checked]:border-primary has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";

/** Escolha da cor da app e do modo claro/escuro. Fica guardada na conta. */
export function AppearanceSettings() {
  const { t, lang, setLanguage } = useT();
  const { palette, mode, setPalette, setMode } = useAppearance();
  return (
    <div className="space-y-4" data-testid="appearance-settings">
      <SectionCard className="h-auto min-h-0" title={t("ap.idioma.titulo")} description={t("ap.idioma.texto")}>
        <div role="radiogroup" aria-label={t("ap.idioma.titulo")} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2" data-testid="language-settings">
          {LANGUAGES.map((l) => (
            <label key={l} className={`${opcao} justify-center px-2 py-2 text-center`} data-testid={`language-option-${l}`}>
              <input type="radio" name="language" value={l} className="sr-only" checked={lang === l} onChange={() => setLanguage(l)} aria-label={LANGUAGE_NAMES[l]} lang={l} />
              <span className="font-medium" lang={l}>{LANGUAGE_NAMES[l]}</span>
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{t("ap.idioma.aviso")}</p>
      </SectionCard>
      <SectionCard title={t("ap.cor.titulo")} description={t("ap.cor.texto")}>
        <div role="radiogroup" aria-label={t("ap.cor.titulo")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {PALETTES.map((p) => {
            const nome = t(`ap.pal.${p}.nome` as const);
            const descricao = t(`ap.pal.${p}.desc` as const);
            const [fundo, cartao, destaque] = SWATCH[p];
            return (
              <label key={p} className={opcao} data-testid={`palette-${p}`}>
                <input
                  type="radio"
                  name="palette"
                  value={p}
                  className="peer sr-only"
                  checked={palette === p}
                  onChange={() => setPalette(p)}
                  aria-label={nome}
                  aria-describedby={`palette-${p}-desc`}
                />
                <span aria-hidden className="flex h-10 w-14 shrink-0 items-end gap-1 rounded-md p-1.5" style={{ background: fundo }}>
                  <span className="h-full w-4 rounded-sm" style={{ background: cartao, boxShadow: "0 0 0 1px rgb(0 0 0 / 0.08)" }} />
                  <span className="h-1/2 w-4 rounded-sm" style={{ background: destaque }} />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{nome}</span>
                  <span id={`palette-${p}-desc`} className="block text-xs text-muted-foreground">{descricao}</span>
                </span>
              </label>
            );
          })}
        </div>
      </SectionCard>
      <SectionCard className="h-auto min-h-0" title={t("ap.modo.titulo")} description={t("ap.modo.texto")}>
        <div role="radiogroup" aria-label={t("ap.modo.titulo")} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2">
          {COLOR_MODES.map((m) => (
            <label key={m} className={`${opcao} justify-center px-2 py-2 text-center`} data-testid={`mode-${m}`}>
              <input type="radio" name="color-mode" value={m} className="sr-only" checked={mode === m} onChange={() => setMode(m)} aria-label={t(`ap.modo.${m === "auto" ? "auto" : m === "claro" ? "claro" : "escuro"}` as const)} />
              <span className="font-medium">{t(`ap.modo.${m === "auto" ? "auto" : m === "claro" ? "claro" : "escuro"}` as const)}</span>
            </label>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
