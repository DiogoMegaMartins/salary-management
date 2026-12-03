import { useState } from "react";
import { tr } from "@/i18n/core";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave, type AppState } from "@/lib/app";
import { featuresFromProfile, profileFromFeatures, type Profile } from "@shared/features";
import { errMsg } from "@/components/catalogs";

const OPTIONS: { key: keyof Profile; label: string; help: string }[] = [
  { key: "invest", get label() { return tr("onboarding.tambem_invisto"); }, get help() { return tr("onb.help.invest"); } },
  { key: "goals", get label() { return tr("onboarding.tenho_metas_e_poupancas"); }, get help() { return tr("onb.help.goals"); } },
  { key: "irsJovem", get label() { return tr("onboarding.tenho_irs_jovem"); }, get help() { return tr("onb.help.irs"); } },
];

/**
 * Arranque no primeiro uso: uma pergunta, e a app liga só as funcionalidades certas. Aparece enquanto
 * `settings.onboardingDone` for 0 (uma base que já tinha meses conta como feito). Não se fecha por engano:
 * há sempre uma saída explícita ("Continuar" ou "Ligar tudo").
 */
export function Onboarding() {
  const { data } = useAppState();
  if (!data || data.settings.onboardingDone !== 0) return null;
  return <OnboardingDialog settings={data.settings} />;
}

function OnboardingDialog({ settings }: { settings: AppState["settings"] }) {
  const save = useSave();
  const { toast } = useToast();
  // primeira vez: nada marcado (só salário e despesas); ao repetir, parte do que está ligado agora
  const [profile, setProfile] = useState<Profile>(() =>
    settings.features && settings.features !== "{}" ? profileFromFeatures(settings.features) : { invest: false, goals: false, irsJovem: false },
  );
  const finish = (features: string, title: string) =>
    save.settings.mutate(
      { features, onboardingDone: 1 },
      {
        onSuccess: () => toast({ title, description: tr("onboarding.podes_mudar_tudo_em_definicoes_funcion") }),
        onError: (e) => toast({ title: tr("platform_distribution.nao_foi_possivel_guardar"), description: errMsg(e), variant: "destructive" }),
      },
    );

  return (
    <Dialog open>
      <DialogContent
        className="max-w-md [&>button.absolute]:hidden"
        data-testid="onboarding"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{tr("onboarding.bem_vindo_ao_personal_salary_managemen")}</DialogTitle>
          <DialogDescription>{tr("onboarding.o_que_queres_acompanhar_escolhe_o_que_")}</DialogDescription>
        </DialogHeader>
        <fieldset className="space-y-2" aria-label={tr("onboarding.o_que_queres_acompanhar")}>
          <label className="flex items-start gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
            <Checkbox checked disabled aria-label={tr("onboarding.so_o_meu_salario_e_despesas_sempre_inc")} className="mt-0.5" />
            <span>
              <span className="block text-sm font-medium">{tr("onboarding.so_o_meu_salario_e_despesas")}</span>
              <span className="block text-xs text-muted-foreground">{tr("onboarding.o_essencial_quanto_recebo_e_para_onde_")}</span>
            </span>
          </label>
          {OPTIONS.map((o) => (
            <label key={o.key} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-checked:border-primary/40 has-checked:bg-primary/5">
              <Checkbox
                checked={profile[o.key]}
                onCheckedChange={(v) => setProfile({ ...profile, [o.key]: v === true })}
                data-testid={`onboarding-${o.key}`}
                className="mt-0.5"
              />
              <span>
                <span className="block text-sm font-medium">{o.label}</span>
                <span className="block text-xs text-muted-foreground">{o.help}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <DialogFooter className="gap-2 sm:flex-col sm:space-x-0">
          <Button disabled={save.settings.isPending} onClick={() => finish(featuresFromProfile(profile), "Funcionalidades escolhidas")} data-testid="onboarding-continue">
            {tr("onboarding.continuar")}
          </Button>
          <Button variant="outline" disabled={save.settings.isPending} onClick={() => finish("{}", "Tudo ligado")} data-testid="onboarding-all">
            {tr("onboarding.ligar_tudo_modo_completo")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
