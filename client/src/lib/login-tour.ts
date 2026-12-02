/** Passos da visita guiada do ecrã de entrada: separador, frase por baixo do título e valores de exemplo. */
export const TOUR_STEPS = [
  { tab: "Início", sub: "Vê num relance quanto tens disponível e quanto já poupaste." },
  { tab: "Plano do mês", sub: "Reparte o salário por parcelas e decide quanto vai para cada uma." },
  { tab: "Meses", sub: "Compara os meses e percebe se estás a poupar mais ou menos." },
  { tab: "Organizar", sub: "Mantém parcelas, categorias, plataformas e modelos em ordem." },
  { tab: "Carteira", sub: "Acompanha o valor do que já juntaste, em cada plataforma." },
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

/** Palavra-passe: caracteres a mostrar/esconder e mensagens de validação do formulário. */
export function validateLogin(email: string, password: string): { email?: string; password?: string } {
  const out: { email?: string; password?: string } = {};
  const e = email.trim();
  if (!e) out.email = "Indica o teu email.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) out.email = "Escreve um email completo, por exemplo ana@exemplo.pt.";
  if (!password) out.password = "Indica a palavra-passe.";
  return out;
}
