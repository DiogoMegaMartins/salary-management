/** Passos da visita guiada do ecrã de entrada: chaves de texto do separador e da frase por baixo do título. */
export const TOUR_STEPS = [
  { tab: "login.tour.0.tab", sub: "login.tour.0.sub" },
  { tab: "login.tour.1.tab", sub: "login.tour.1.sub" },
  { tab: "login.tour.2.tab", sub: "login.tour.2.sub" },
  { tab: "login.tour.3.tab", sub: "login.tour.3.sub" },
  { tab: "login.tour.4.tab", sub: "login.tour.4.sub" },
] as const;

/** Tamanho da composição de base (a prancheta ajusta-se ao painel com uma escala entre estes limites). */
export const TOUR_W = 720;
export const TOUR_H = 440;
export const TOUR_MIN_SCALE = 0.45;
export const TOUR_MAX_SCALE = 1.35;

export function tourScale(width: number, height: number): number {
  if (!(width > 0) || !(height > 0)) return 1;
  const k = Math.min(width / TOUR_W, height / TOUR_H);
  return Math.max(TOUR_MIN_SCALE, Math.min(k, TOUR_MAX_SCALE));
}

export type LoginErrors = { email?: "login.val.emailVazio" | "login.val.emailInvalido"; password?: "login.val.senhaVazia" };

/** Validação do formulário de entrada. Devolve chaves de texto (a tradução faz-se no ecrã). */
export function validateLogin(email: string, password: string): LoginErrors {
  const out: LoginErrors = {};
  const e = email.trim();
  if (!e) out.email = "login.val.emailVazio";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) out.email = "login.val.emailInvalido";
  if (!password) out.password = "login.val.senhaVazia";
  return out;
}
