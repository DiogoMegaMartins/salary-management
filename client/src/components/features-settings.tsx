import { SectionCard } from "@/components/kpi";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useSave, type AppState } from "@/lib/app";
import { UiModeControl } from "@/components/ui-mode-settings";
import { FEATURES, featuresPatch, parseFeatures } from "@shared/features";

/** Interruptores de funcionalidades. Desligar esconde; não apaga dados. */
export function FeaturesSettings({ settings }: { settings: AppState["settings"] }) {
  const save = useSave();
  const { toast } = useToast();
  const on = parseFeatures(settings.features);
  // Enquanto grava, mostra já o valor escolhido, para dois toques seguidos avançarem dois passos.
  const days = (save.settings.isPending ? Number(save.settings.variables?.reminderDays) || 0 : 0) || settings.reminderDays;
  return (
    <SectionCard className="h-auto min-h-0" title={tr("data.funcionalidades")} description={tr("features_settings.liga_so_o_que_usas_desligar_esconde_na")}>
      <UiModeControl settings={settings} />
      <ul className="grid gap-x-8 md:grid-cols-2 [&>li]:border-b [&>li:last-child]:border-b-0 md:[&>li:nth-last-child(2):nth-child(odd)]:border-b-0" data-testid="features-list">
        {FEATURES.map((f) => {
          const blocked = !!f.requires && !on[f.requires];
          const id = `feature-${f.key}`;
          return (
            <li key={f.key} className="flex items-center justify-between gap-4 py-2.5">
              <div className="min-w-0">
                <label htmlFor={id} className="block text-sm font-medium">{f.label}</label>
                <p id={`${id}-help`} className="text-xs text-muted-foreground">
                  {blocked ? tr("features.precisa_de", { nome: FEATURES.find((x) => x.key === f.requires)?.label ?? "" }) : f.help}
                </p>
              </div>
              <Switch
                id={id}
                aria-describedby={`${id}-help`}
                data-testid={`feature-switch-${f.key}`}
                checked={on[f.key]}
                disabled={blocked}
                onCheckedChange={(v) =>
                  save.settings.mutate(
                    { features: featuresPatch(settings.features, f.key, v) },
                    { onSuccess: () => toast({ title: v ? `${f.label}: ligada` : `${f.label}: desligada` }) },
                  )
                }
              />
            </li>
          );
        })}
      </ul>
      {on.lembreteFixas && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
          {tr("features_settings.antecedencia")}
          <Stepper
            label={tr("features_settings.antecedencia")} testId="stepper-reminder-days" value={days}
            onChange={(v) => save.settings.mutate({ reminderDays: v })}
            options={[...new Set([1, 2, 3, 5, 7, days])].sort((a, b) => a - b).map((n) => ({ value: n, label: tr("features_settings.dias_n", { n }) }))}
          />
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">{tr("features_settings.nao_sabes_o_que_ligar_repete_as_pergun")}</p>
        <Button variant="outline" size="sm" onClick={() => save.settings.mutate({ onboardingDone: 0 })} data-testid="button-repeat-onboarding">
          {tr("features_settings.repetir_o_arranque")}
        </Button>
      </div>
    </SectionCard>
  );
}
