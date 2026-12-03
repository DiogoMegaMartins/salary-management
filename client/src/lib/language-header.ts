import { currentLanguage } from "@/i18n/core";

/** Todos os pedidos à API levam o idioma escolhido (`x-sm-lang`), para o servidor responder com as mensagens nesse idioma. */
export function installLanguageHeader() {
  if (typeof window === "undefined" || (window as unknown as { __smLang?: boolean }).__smLang) return;
  (window as unknown as { __smLang?: boolean }).__smLang = true;
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    try {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (/(^|\/\/[^/]+)\/api\//.test(url) || url.startsWith("/api/")) {
        const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
        headers.set("x-sm-lang", currentLanguage());
        return original(input, { ...init, headers });
      }
    } catch { /* se algo falhar, o pedido segue sem o cabeçalho */ }
    return original(input, init);
  };
}
