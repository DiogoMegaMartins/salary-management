/** A conta que entrou, posta no pedido pelo middleware (ver server/middleware.ts). */
declare global {
  namespace Express {
    interface Request {
      account?: { id: number; email: string; role: string; expiresAt: number };
    }
  }
}
export {};
