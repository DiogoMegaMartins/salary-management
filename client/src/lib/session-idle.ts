/** Prazo de inatividade da sessão por código: passado este tempo sem atividade da pessoa, a app volta a pedir o código. */
export const SESSION_IDLE_MS = 30 * 60 * 1000;

/** Diz se a sessão já passou do prazo, contado desde a última atividade real (clique, tecla, toque ou deslocação). */
export function sessionIdleExpired(lastActivity: number, now: number, limit = SESSION_IDLE_MS): boolean {
  return now - lastActivity >= limit;
}
