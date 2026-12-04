import { tr } from "@/i18n/core";
import { useToast } from "@/hooks/use-toast";
import { useSave, type AppState } from "@/lib/app";
import { UI_MODES, UI_MODE_LABELS, parseUiMode } from "@shared/ui-mode";

/** Controlo compacto do modo de utilização: Básico (o essencial, com o botão Registar despesa) ou Detalhado (tudo). Guardado na conta. */
export function UiModeControl({ settings }: { settings: AppState["settings"] }) {
  const save = useSave();
  const { toast } = useToast();
  const mode = parseUiMode(settings.uiMode);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b pb-3">
      <div className="min-w-0">
        <p id="ui-mode-label" className="text-sm font-medium">{tr("ui_mode_settings.modo_de_utilizacao")}</p>
        <p className="text-xs text-muted-foreground" data-testid="ui-mode-desc">{UI_MODE_LABELS[mode].descricao}</p>
      </div>
      <div role="radiogroup" aria-labelledby="ui-mode-label" className="inline-flex overflow-hidden rounded-lg border" data-testid="ui-mode-settings">
        {UI_MODES.map((m) => (
          <label
            key={m}
            className="relative cursor-pointer border-r px-4 py-1.5 text-sm last:border-r-0 hover:bg-muted has-checked:bg-primary/10 has-checked:font-semibold has-checked:ring-2 has-checked:ring-inset has-checked:ring-primary has-focus-visible:ring-2 has-focus-visible:ring-ring pointer-coarse:py-2.5"
            data-testid={`ui-mode-${m}`}
          >
            <input
              type="radio"
              name="ui-mode"
              value={m}
              className="sr-only"
              checked={mode === m}
              aria-label={UI_MODE_LABELS[m].nome}
              onChange={() => save.settings.mutate({ uiMode: m } as any, { onSuccess: () => toast({ title: tr("ui_mode_settings.modo_v1", { v1: UI_MODE_LABELS[m].nome.toLowerCase() }) }) })}
            />
            {UI_MODE_LABELS[m].nome}
          </label>
        ))}
      </div>
    </div>
  );
}
