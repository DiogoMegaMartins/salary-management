import { SectionCard } from "@/components/kpi";
import { tr } from "@/i18n/core";
import { useToast } from "@/hooks/use-toast";
import { useSave, type AppState } from "@/lib/app";
import { UI_MODES, UI_MODE_LABELS, parseUiMode } from "@shared/ui-mode";

const opcao =
  "relative flex cursor-pointer items-start gap-3 rounded-lg border bg-card px-3 py-2.5 text-sm transition-colors hover:bg-muted has-[:checked]:border-primary has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";

/** Modo de utilização: Básico (o essencial, com o botão Registar despesa) ou Detalhado (tudo). Guardado na conta. */
export function UiModeSettings({ settings }: { settings: AppState["settings"] }) {
  const save = useSave();
  const { toast } = useToast();
  const mode = parseUiMode(settings.uiMode);
  return (
    <SectionCard className="mb-4 h-auto min-h-0" title={tr("ui_mode_settings.modo_de_utilizacao")} description={tr("ui_mode_settings.basico_mostra_so_o_essencial_detalhado")}>
      <div role="radiogroup" aria-label={tr("ui_mode_settings.modo_de_utilizacao")} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-2" data-testid="ui-mode-settings">
        {UI_MODES.map((m) => (
          <label key={m} className={opcao} data-testid={`ui-mode-${m}`}>
            <input
              type="radio"
              name="ui-mode"
              value={m}
              className="sr-only"
              checked={mode === m}
              aria-label={UI_MODE_LABELS[m].nome}
              aria-describedby={`ui-mode-${m}-desc`}
              onChange={() => save.settings.mutate({ uiMode: m } as any, { onSuccess: () => toast({ title: tr("ui_mode_settings.modo_v1", { v1: UI_MODE_LABELS[m].nome.toLowerCase() }) }) })}
            />
            <span className="min-w-0">
              <span className="block font-medium">{UI_MODE_LABELS[m].nome}</span>
              <span id={`ui-mode-${m}-desc`} className="block text-xs text-muted-foreground">{UI_MODE_LABELS[m].descricao}</span>
            </span>
          </label>
        ))}
      </div>
    </SectionCard>
  );
}
