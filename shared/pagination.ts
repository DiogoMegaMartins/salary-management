/** Paginação (pura): fatia de uma lista e os números de página a mostrar, com reticências quando são muitas. */

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size));
}

/** Os itens da página `page` (a contar do 0); uma página fora do intervalo é corrigida para a mais próxima. */
export function paginate<T>(items: readonly T[], page: number, size: number): { items: T[]; page: number; pages: number; from: number; to: number } {
  const pages = pageCount(items.length, size);
  const p = Math.min(Math.max(0, page), pages - 1);
  const start = p * size;
  const slice = items.slice(start, start + size);
  return { items: slice, page: p, pages, from: items.length === 0 ? 0 : start + 1, to: start + slice.length };
}

/** Números de página (a contar do 0) com `null` onde há reticências: sempre a primeira, a última e as vizinhas da atual. */
export function pageWindow(page: number, pages: number, around = 1): (number | null)[] {
  const keep = new Set<number>([0, pages - 1]);
  for (let i = page - around; i <= page + around; i++) if (i >= 0 && i < pages) keep.add(i);
  const sorted = Array.from(keep).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push(null);
    out.push(n);
  });
  return out;
}
