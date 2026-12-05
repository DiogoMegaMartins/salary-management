/** Um erro apanhado num `catch` pode ser qualquer coisa: isto devolve sempre uma mensagem e, se existir, o estado HTTP. */
export function comoErro(e: unknown): { message: string; status?: number } {
  if (e && typeof e === "object") {
    const o = e as { message?: unknown; status?: unknown };
    return { message: typeof o.message === "string" ? o.message : "", status: typeof o.status === "number" ? o.status : undefined };
  }
  return { message: typeof e === "string" ? e : "" };
}
