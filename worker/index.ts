import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { LANG_COOKIE, localeFrom, setLocale } from "../lib/i18n";
import { saatDilimiKur } from "../lib/saat-dilimi.mjs";
import { istekDili, sayfaDiliyle, sayfaIstegi } from "../lib/sayfa-dili";

/** Sunucuda üretilen metinlerin (e-posta, MCP) dili kurulumun varsayılanıdır: IVME_LANG (tr | en). */
const serverLocale = (env: Cloudflare.Env) => {
  setLocale(localeFrom((env as any).IVME_LANG) ?? "tr");
  // Kurulumun saat dilimi (gün, ay, yıl sınırı ve ekrandaki saatler). Tanınmayan ad Türkiye'de kalır ve kayda yazılır; kendi
  // sunucusunda kurulum bu durumda hiç başlamaz (kurulum/baslat.sh).
  const dilim = (env as any).IVME_SAAT_DILIMI;
  if (!saatDilimiKur(dilim) && !dilimUyarisi) {
    dilimUyarisi = true;
    console.error(`IVME_SAAT_DILIMI tanınmadı: "${dilim}". Türkiye saati kullanılıyor. Örnek: Europe/London`);
  }
};
let dilimUyarisi = false;

/** Adresteki ?lang=en|tr seçimi çereze yazılır ve parametresiz adrese yönlendirilir. */
function languageRedirect(request: Request): Response | null {
  if (request.method !== "GET") return null;
  const url = new URL(request.url);
  const lang = localeFrom(url.searchParams.get("lang"));
  if (!url.searchParams.has("lang")) return null;
  url.searchParams.delete("lang");
  // "//kotu-site.com/?lang=en" gibi bir adreste pathname "//kotu-site.com/" olur ve tarayıcı
  // Location'ı başka siteye giden adres sayar (açık yönlendirme). Baştaki eğik çizgiler teke indirilir.
  const path = "/" + url.pathname.replace(/^[/\\]+/, "");
  const headers = new Headers({ Location: path + url.search + url.hash, "Cache-Control": "no-store" });
  if (lang)
    headers.append("Set-Cookie", `${LANG_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`);
  return new Response(null, { status: 302, headers });
}

// Worker'ın ürettiği her yanıta temel güvenlik başlıkları; statik dosyalar aynılarını
// public/_headers ile alır. Uygulamanın kendi koyduğu başlığın üzerine yazılmaz.
const GUVENLIK_BASLIKLARI: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Strict-Transport-Security": "max-age=31536000",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  // Tam politika (Kasım 2026 taraması): yalnız kendi adresi; satır içi betik çerçeve (vinext) için gerekli.
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};
function guvenlikBasliklari(response: Response, env?: any): Response {
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries(GUVENLIK_BASLIKLARI)) if (!out.headers.has(k)) out.headers.set(k, v);
  // Yalnız canlı vitrinde ortak ölçüm servisinin betiğine ve bağlantısına izin (app/olcum.ts).
  // Şirket kurulumunda (IVME_VITRIN=0) politika yalnız 'self' kalır; tarayıcı dışarıya istek atamaz.
  const olcum = String(env?.OLCUM_URL ?? "").replace(/\/+$/, "");
  if (String(env?.IVME_VITRIN ?? "0") === "1" && /^https:\/\/[a-z0-9.-]+$/i.test(olcum)) {
    const csp = out.headers.get("Content-Security-Policy");
    if (csp && !csp.includes(olcum))
      out.headers.set(
        "Content-Security-Policy",
        csp.replace("script-src 'self'", "script-src 'self' " + olcum).replace("connect-src 'self'", "connect-src 'self' " + olcum),
      );
  }
  return out;
}

const worker = {
  async fetch(
    request: Request,
    env: Cloudflare.Env,
    ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>,
  ) {
    return guvenlikBasliklari(await uygulama(request, env, ctx), env);
  },
  // Zamanlanmış görev (wrangler.jsonc → triggers.crons): vitrin demosunda her gece veriyi sıfırlar.
  async scheduled(
    _event: ScheduledController,
    env: Cloudflare.Env,
    ctx: ExecutionContext,
  ) {
    serverLocale(env);
    if (String((env as any).IVME_VITRIN ?? "0") !== "1") return;
    const { resetShowcase } = await import("../lib/vitrin");
    ctx.waitUntil(resetShowcase());
  },
};

async function uygulama(
  request: Request,
  env: Cloudflare.Env,
  ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>,
) {
    serverLocale(env);
    const redirect = languageRedirect(request);
    if (redirect) return redirect;
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt)
            return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return {
              status: "request_context_expired",
              message: "This request has expired. Please try again.",
            };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    // Sayfa isteği o isteğin diliyle çizilir (lib/sayfa-dili.ts): İngilizce giriş ekranı da HTML'de hazır gelir.
    const dil = sayfaIstegi(request) ? istekDili(request, (env as any).IVME_LANG) : null;
    return runWithConnectorBinding(binding, () =>
      sayfaDiliyle(dil, () => handler.fetch(request, env, ctx)),
    );
}

export default worker;
