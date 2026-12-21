// Sunucuda sayfa çizilirken istek başına dil (yalnız worker/index.ts içe aktarır; tarayıcı paketine girmez).
// lib/i18n.ts → getLocale() bu depoyu globalThis'ten okur: sayfa çizimi (ssr) ayrı modül kopyasıyla çalışır.
import { AsyncLocalStorage } from "node:async_hooks";
import { LANG_COOKIE, localeFrom, type Locale } from "./i18n";

const SAYFA_DILI = Symbol.for("ivme.sayfaDili");
const g = globalThis as any;
const depo: AsyncLocalStorage<Locale> = (g[SAYFA_DILI] ??= new AsyncLocalStorage<Locale>());

/** Sayfanın dili app/layout.tsx'teki <html lang> ile aynı sırayla bulunur: çerez → IVME_LANG → Türkçe. */
export function istekDili(request: Request, varsayilan: unknown): Locale {
  const cerez = (request.headers.get("Cookie") || "")
    .split(";")
    .map((x) => x.trim().split("="))
    .find(([ad]) => ad === LANG_COOKIE)?.[1];
  return localeFrom(cerez) ?? localeFrom(varsayilan) ?? "tr";
}

/** Tarayıcının sayfa isteği mi (GET, HTML bekler, /api dışı)? API ve MCP yanıtları kurulumun dilinde kalır. */
export function sayfaIstegi(request: Request): boolean {
  if (request.method !== "GET") return false;
  if (new URL(request.url).pathname.startsWith("/api/")) return false;
  return (request.headers.get("Accept") || "").includes("text/html");
}

export function sayfaDiliyle<T>(dil: Locale | null, calis: () => T): T {
  return dil ? depo.run(dil, calis) : calis();
}
