// E-posta gönderim sağlayıcıları. Ayar iki yerden gelebilir:
//  1) Sunucu ayarı (ortam değişkeni) — varsa her zaman bu geçerlidir ve uygulamadan değiştirilemez:
//     EMAIL_PROVIDER=graph   → Microsoft 365 / Outlook (Microsoft Graph, uygulama izni Mail.Send)
//       GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET, GRAPH_SENDER (ör. ivme@firma.com)
//     EMAIL_PROVIDER=webhook → Herhangi bir HTTP uç noktası: Power Automate (Outlook bağlayıcısı), Zapier, n8n
//       veya şirket içi bir SMTP aktarıcısı. EMAIL_WEBHOOK_URL, isteğe bağlı EMAIL_WEBHOOK_SECRET
//       Gövde: { to, subject, html, text } · Başlık: X-Ivme-Secret
//  2) Uygulama ayarı — sunucu ayarı yoksa yönetici Tanımlar → E-posta bildirimleri → "E-posta ayarları"ndan girer
//     (lib/kurulum.ts → epostaKaydet). Vitrinde kapalıdır.
// Hiçbiri yoksa (log) gönderim yapılmaz; e-postalar giden kutusunda "gönderilmedi" olarak görünür.
import { env } from "cloudflare:workers";
import { epostaOku, type EpostaAyari } from "./kurulum";

export type Mail = { to: string; subject: string; html: string; text: string };
export type ProviderInfo = { provider: string; ready: boolean; detail: string; kaynak: "sunucu" | "uygulama" | "yok" };

const e = () => env as any;

/** Geçerli ayar: sunucu ayarı varsa o, yoksa uygulamada kaydedilen. */
export async function mailConfig(): Promise<EpostaAyari & { kaynak: ProviderInfo["kaynak"] }> {
  const p = String(e().EMAIL_PROVIDER || "").toLowerCase();
  if (p === "graph")
    return { provider: "graph", tenant: e().GRAPH_TENANT_ID, client: e().GRAPH_CLIENT_ID, secret: e().GRAPH_CLIENT_SECRET, sender: e().GRAPH_SENDER, kaynak: "sunucu" };
  if (p === "webhook") return { provider: "webhook", url: e().EMAIL_WEBHOOK_URL, hookSecret: e().EMAIL_WEBHOOK_SECRET, kaynak: "sunucu" };
  const a = await epostaOku().catch(() => null);
  return a && a.provider !== "log" ? { ...a, kaynak: "uygulama" } : { provider: "log", kaynak: "yok" };
}

export async function providerInfo(): Promise<ProviderInfo> {
  const c = await mailConfig();
  if (c.provider === "graph") {
    const ready = !!(c.tenant && c.client && c.secret && c.sender);
    return { provider: "graph", ready, kaynak: c.kaynak, detail: ready ? "Outlook (Microsoft Graph) · gönderen: " + c.sender : "Graph ayarları eksik" };
  }
  if (c.provider === "webhook") {
    const ready = !!c.url;
    return { provider: "webhook", ready, kaynak: c.kaynak, detail: ready ? "Web kancası (Power Automate / Zapier / SMTP aktarıcı)" : "Web kancası adresi eksik" };
  }
  return { provider: "log", ready: false, kaynak: c.kaynak, detail: "Gönderim kapalı: e-postalar yalnızca giden kutusuna yazılır" };
}

let graphToken: { key: string; value: string; until: number } | null = null;
export async function graphAccessToken(c: EpostaAyari) {
  const key = c.tenant + "|" + c.client;
  if (graphToken && graphToken.key === key && graphToken.until > Date.now() + 60_000) return graphToken.value;
  const r = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(String(c.tenant))}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: String(c.client),
      client_secret: String(c.secret),
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    }),
  });
  const b: any = await r.json().catch(() => ({}));
  if (!r.ok || !b.access_token) throw new Error("Graph oturumu alınamadı: " + (b.error_description || r.status));
  graphToken = { key, value: b.access_token, until: Date.now() + (b.expires_in || 3000) * 1000 };
  return graphToken.value;
}
/** Ayar değişince eski Graph oturumu kullanılmasın. */
export function graphOturumunuUnut() {
  graphToken = null;
}

/** Tek e-posta gönderir. Hata durumunda istisna fırlatır (giden kutusu tekrar dener). */
export async function sendMail(m: Mail, timeoutMs = 8000): Promise<void> {
  const c = await mailConfig();
  const info = await providerInfo();
  if (!info.ready) throw new Error(info.detail);
  const signal = AbortSignal.timeout(timeoutMs);
  if (c.provider === "graph") {
    const token = await graphAccessToken(c);
    const r = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(String(c.sender))}/sendMail`, {
      method: "POST",
      signal,
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          subject: m.subject,
          body: { contentType: "HTML", content: m.html },
          toRecipients: [{ emailAddress: { address: m.to } }],
        },
        saveToSentItems: false,
      }),
    });
    if (!r.ok) throw new Error("Graph gönderim hatası " + r.status + ": " + (await r.text()).slice(0, 200));
    return;
  }
  const r = await fetch(String(c.url), {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", ...(c.hookSecret ? { "X-Ivme-Secret": String(c.hookSecret) } : {}) },
    body: JSON.stringify(m),
  });
  if (!r.ok) throw new Error("Web kancası hatası " + r.status);
}
