/**
 * Funcionalidades que a pessoa pode ligar e desligar em Definições › Funcionalidades.
 * Guardadas em `settings.features` como JSON só com o que está desligado (`{"parcelas":false}`).
 * Chave em falta, JSON inválido ou valor que não é booleano = ligada, por isso dados e backups antigos ficam "tudo ligado".
 */
import { tr } from "./i18n/core";

export type FeatureKey = "divisao" | "movimentos" | "parcelas" | "plataformas" | "irsJovem" | "reconciliacao" | "assistente" | "lembreteDistribuir" | "lembreteFechar" | "lembreteFixas";

export const FEATURES: { key: FeatureKey; label: string; help: string; requires?: FeatureKey }[] = [
  { key: "divisao", get label() { return tr("feature.divisao.label"); }, get help() { return tr("feature.divisao.help"); } },
  { key: "movimentos", get label() { return tr("feature.movimentos.label"); }, get help() { return tr("feature.movimentos.help"); } },
  { key: "parcelas", get label() { return tr("feature.parcelas.label"); }, get help() { return tr("feature.parcelas.help"); } },
  { key: "plataformas", get label() { return tr("feature.plataformas.label"); }, get help() { return tr("feature.plataformas.help"); } },
  { key: "irsJovem", get label() { return tr("feature.irsJovem.label"); }, get help() { return tr("feature.irsJovem.help"); } },
  { key: "reconciliacao", get label() { return tr("feature.reconciliacao.label"); }, get help() { return tr("feature.reconciliacao.help"); }, requires: "movimentos" },
  { key: "assistente", get label() { return tr("feature.assistente.label"); }, get help() { return tr("feature.assistente.help"); } },
  { key: "lembreteDistribuir", get label() { return tr("feature.lembreteDistribuir.label"); }, get help() { return tr("feature.lembreteDistribuir.help"); } },
  { key: "lembreteFechar", get label() { return tr("feature.lembreteFechar.label"); }, get help() { return tr("feature.lembreteFechar.help"); } },
  { key: "lembreteFixas", get label() { return tr("feature.lembreteFixas.label"); }, get help() { return tr("feature.lembreteFixas.help"); } },
];

function rawOff(json: string | null | undefined): Record<string, unknown> {
  if (!json) return {};
  try {
    const v = JSON.parse(json);
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function parseFeatures(json: string | null | undefined): Record<FeatureKey, boolean> {
  const raw = rawOff(json);
  const out = {} as Record<FeatureKey, boolean>;
  for (const f of FEATURES) out[f.key] = raw[f.key] !== false;
  for (const f of FEATURES) if (f.requires && !out[f.requires]) out[f.key] = false;
  return out;
}

/** JSON novo com a funcionalidade ligada ou desligada; só guarda as desligadas. */
export function featuresPatch(json: string | null | undefined, key: FeatureKey, on: boolean): string {
  const raw = rawOff(json);
  const off: Record<string, false> = {};
  for (const f of FEATURES) if (raw[f.key] === false) off[f.key] = false;
  if (on) delete off[key];
  else off[key] = false;
  return JSON.stringify(off);
}

/** O que a pessoa diz que acompanha no arranque. Divisão e Movimentos ficam sempre ligados. */
export type Profile = { invest: boolean; goals: boolean; irsJovem: boolean };

/** Funcionalidades (JSON só com o desligado) para um perfil: reconciliação fica desligada (só em "ligar tudo"). */
export function featuresFromProfile(p: Profile): string {
  const off: Record<string, false> = { reconciliacao: false };
  if (!p.invest) off.plataformas = false;
  if (!p.goals) off.parcelas = false;
  if (!p.irsJovem) off.irsJovem = false;
  return JSON.stringify(off);
}

/** Perfil que corresponde às funcionalidades de agora (para pré-selecionar ao repetir o arranque). */
export function profileFromFeatures(json: string | null | undefined): Profile {
  const f = parseFeatures(json);
  return { invest: f.plataformas, goals: f.parcelas, irsJovem: f.irsJovem };
}
