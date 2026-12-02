// Kurulum bildirimi ve sürüm kontrolü (kurulum/KURULUM.md → "Haberleşme").
// İkisi de yalnız kurum kurulumunda (vitrin değil) ve yalnız sistem yöneticisi açarsa çalışır:
//  · Bildirim: yönetici "Gönder" derse kurum adı, isteğe bağlı iletişim ve not bir kez gönderilir. "Bildirmeyeceğim"
//    derse bir daha sorulmaz. Hiçbir öneri, kişi ya da kullanım verisi gönderilmez.
//  · Sürüm kontrolü: varsayılan KAPALI. Açılırsa en çok günde bir kez, yalnız proje adı ve kurulu sürüm numarasıyla
//    "yeni sürüm var mı" diye sorulur. Kontrol, yönetici Tanımlar ekranını açtığında yapılır (arka planda zamanlayıcı yok).
// Adresler ortam değişkenlerinden gelir (IVME_BILDIRIM_URL, IVME_SURUM_URL); boşsa ilgili bölüm hiç görünmez.
import { env } from "cloudflare:workers";
import { db, showcase } from "./server";
import { localeFrom } from "./i18n";
import { PROJE, SURUM } from "./surum";

const GUN = 24 * 3600e3;
const httpsUrl = (v: unknown) => {
  const s = String(v ?? "").trim();
  return /^https:\/\/[a-z0-9.-]+(:\d+)?(\/[A-Za-z0-9._~\/-]*)?$/i.test(s) ? s : "";
};
export const bildirimUrl = () => httpsUrl((env as any).IVME_BILDIRIM_URL);
export const surumUrl = () => httpsUrl((env as any).IVME_SURUM_URL);

let tabloHazir = false;
async function tablo() {
  if (tabloHazir) return;
  await db().prepare("CREATE TABLE IF NOT EXISTS kurulum_ayar (anahtar TEXT PRIMARY KEY NOT NULL, deger TEXT NOT NULL)").run();
  tabloHazir = true;
}
async function oku(anahtar: string): Promise<string | null> {
  await tablo();
  const r = await db().prepare("SELECT deger FROM kurulum_ayar WHERE anahtar=?").bind(anahtar).first<any>();
  return r?.deger ?? null;
}
async function yaz(anahtar: string, deger: string) {
  await tablo();
  await db().prepare("INSERT INTO kurulum_ayar (anahtar, deger) VALUES (?, ?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger").bind(anahtar, deger).run();
}

/** Kuruluma özel rastgele kimlik: aynı kurulumun ikinci bildirimi yeni kayıt açmasın diye. Kurum bilgisinden türetilmez. */
async function kimlik() {
  let k = await oku("kimlik");
  if (!k) {
    k = crypto.randomUUID();
    await yaz("kimlik", k);
  }
  return k;
}

export type SurumSonucu = { tarih: number; son?: string; yeni?: boolean; guvenlik?: boolean; adres?: string; hata?: string };
export type KurulumDurumu = {
  surum: string;
  bildirim: { acik: boolean; durum: "sorulmadi" | "gonderildi" | "reddedildi"; tarih?: number; kurum?: string };
  surumKontrol: { acik: boolean; kullanilabilir: boolean; sonuc?: SurumSonucu };
  /** İlk kurulum kontrol listesinde elle işaretlenen adımlar (app/ilk-kurulum.tsx). */
  adimlar: Record<string, boolean>;
  /** E-posta gerçek bir sağlayıcıyla gönderiliyor mu (EMAIL_PROVIDER graph | webhook). */
  eposta: boolean;
};

/** E-posta gerçekten gönderilebilir mi (sunucu ya da uygulama ayarı tam). lib/mailer.ts → providerInfo ile aynı kural. */
async function epostaHazir() {
  const p = String((env as any).EMAIL_PROVIDER ?? "").toLowerCase();
  const e = env as any;
  if (p === "graph") return !!(e.GRAPH_TENANT_ID && e.GRAPH_CLIENT_ID && e.GRAPH_CLIENT_SECRET && e.GRAPH_SENDER);
  if (p === "webhook") return !!e.EMAIL_WEBHOOK_URL;
  const a = await epostaOku().catch(() => null);
  return !!a && ((a.provider === "graph" && !!(a.tenant && a.client && a.secret && a.sender)) || (a.provider === "webhook" && !!a.url));
}

/** İlk kurulum listesinde elle işaretlenebilen adımlar; diğerleri veriden kendiliğinden anlaşılır. */
export const ELLE_ADIMLAR = ["liste", "eposta", "duyuru", "gizle"] as const;

export async function durum(): Promise<KurulumDurumu> {
  const b = JSON.parse((await oku("bildirim")) || "{}");
  const sk = (await oku("surum_kontrol")) === "1";
  const sonuc = JSON.parse((await oku("surum_sonuc")) || "null") || undefined;
  return {
    surum: SURUM,
    bildirim: { acik: !!bildirimUrl(), durum: b.durum || "sorulmadi", tarih: b.tarih, kurum: b.kurum },
    surumKontrol: { acik: sk && !!surumUrl(), kullanilabilir: !!surumUrl(), sonuc },
    adimlar: JSON.parse((await oku("adimlar")) || "{}"),
    eposta: await epostaHazir(),
  };
}

// ---- E-posta ayarı (uygulamadan) ----
// Sunucu ayarı (EMAIL_PROVIDER) yoksa yönetici buradan girer. Gizli değerler (Graph istemci sırrı, web kancası sırrı)
// veritabanında durur ve ekrana hiç geri gönderilmez; boş bırakılırsa eskisi korunur.
export type EpostaAyari = {
  provider: "log" | "graph" | "webhook";
  tenant?: string;
  client?: string;
  secret?: string;
  sender?: string;
  url?: string;
  hookSecret?: string;
};
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function epostaOku(): Promise<EpostaAyari | null> {
  if (showcase()) return null;
  return JSON.parse((await oku("eposta")) || "null");
}

/** Ekranda gösterilecek hâli: gizli değerler yerine yalnız "kayıtlı mı". */
export async function epostaGorunum() {
  const a = (await epostaOku()) || { provider: "log" as const };
  return {
    provider: a.provider,
    tenant: a.tenant || "",
    client: a.client || "",
    sender: a.sender || "",
    url: a.url || "",
    secretKayitli: !!a.secret,
    hookSecretKayitli: !!a.hookSecret,
  };
}

export async function epostaKaydet(b: any) {
  if (showcase()) throw Error("Vitrinde e-posta ayarı değiştirilemez.");
  const once = (await epostaOku()) || { provider: "log" as const };
  const t = (v: unknown, n = 300) => temiz(v, n);
  const provider = ["log", "graph", "webhook"].includes(b.provider) ? b.provider : "log";
  let a: EpostaAyari = { provider };
  if (provider === "graph") {
    a = {
      provider,
      tenant: t(b.tenant, 80),
      client: t(b.client, 80),
      sender: t(b.sender, 200),
      secret: t(b.secret, 500) || (once.provider === "graph" ? once.secret : undefined),
    };
    if (!GUID.test(a.tenant!) && !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(a.tenant!)) throw Error("Kiracı (Tenant) kimliği geçersiz.");
    if (!GUID.test(a.client!)) throw Error("Uygulama (Client) kimliği geçersiz.");
    if (!EPOSTA.test(a.sender!)) throw Error("Gönderen e-posta adresi geçersiz.");
    if (!a.secret) throw Error("İstemci sırrını (Client secret) yazın.");
  } else if (provider === "webhook") {
    a = {
      provider,
      url: t(b.url, 1000),
      hookSecret: b.hookSecretSil ? undefined : t(b.hookSecret, 300) || (once.provider === "webhook" ? once.hookSecret : undefined),
    };
    if (!/^https:\/\/[^\s]+$/i.test(a.url!)) throw Error("Web kancası adresi https:// ile başlamalı.");
  }
  await yaz("eposta", JSON.stringify(a));
}

export async function adimAyarla(anahtar: unknown, tamam: unknown) {
  if (!ELLE_ADIMLAR.includes(anahtar as any)) throw Error("Adım tanınmadı.");
  const a = JSON.parse((await oku("adimlar")) || "{}");
  if (tamam) a[anahtar as string] = true;
  else delete a[anahtar as string];
  await yaz("adimlar", JSON.stringify(a));
}

const temiz = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);

export async function bildir(girdi: { kurum?: unknown; iletisim?: unknown; not?: unknown }, fetchFn: typeof fetch = fetch) {
  const url = bildirimUrl();
  if (!url) throw Error("Bu kurulumda bildirim adresi tanımlı değil.");
  const kurum = temiz(girdi.kurum, 120);
  const iletisim = temiz(girdi.iletisim, 200);
  const not = temiz(girdi.not, 1000);
  if (kurum.length < 2) throw Error("Kurum adını yazın.");
  if (iletisim && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(iletisim)) throw Error("E-posta adresi geçerli görünmüyor.");
  const r = await fetchFn(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ p: PROJE, surum: SURUM, kimlik: await kimlik(), kurum, iletisim, not, dil: localeFrom((env as any).IVME_LANG) ?? "tr" }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!r || !r.ok) throw Error("Bildirim gönderilemedi. Sunucunuz dışarıya bağlanamıyor olabilir; isterseniz e-postayla bildirin.");
  await yaz("bildirim", JSON.stringify({ durum: "gonderildi", tarih: Date.now(), kurum }));
}

export async function reddet() {
  await yaz("bildirim", JSON.stringify({ durum: "reddedildi", tarih: Date.now() }));
}

export async function surumKontrolAyarla(acik: boolean) {
  await yaz("surum_kontrol", acik ? "1" : "0");
  if (!acik) await yaz("surum_sonuc", "null");
}

/** Sürüm karşılaştırma: "1.10.0" > "1.9.3". */
export function yeniMi(son: string, kurulu: string) {
  const p = (s: string) => s.split(/[.-]/).slice(0, 3).map((x) => parseInt(x, 10) || 0);
  const a = p(son), b = p(kurulu);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** Açıksa ve son kontrolden bu yana bir gün geçtiyse (ya da zorla) sorar; sonucu saklar. */
export async function surumKontrolEt(zorla = false, fetchFn: typeof fetch = fetch): Promise<SurumSonucu | undefined> {
  const url = surumUrl();
  if (!url || (await oku("surum_kontrol")) !== "1") return undefined;
  const once: SurumSonucu | null = JSON.parse((await oku("surum_sonuc")) || "null");
  if (!zorla && once && Date.now() - once.tarih < GUN) return once;
  const u = new URL(url);
  u.searchParams.set("p", PROJE);
  u.searchParams.set("s", SURUM);
  let sonuc: SurumSonucu = { tarih: Date.now(), hata: "Sürüm bilgisine ulaşılamadı." };
  try {
    const r = await fetchFn(u.toString(), { signal: AbortSignal.timeout(5000) });
    const b: any = r.ok ? await r.json() : null;
    if (b && typeof b.surum === "string" && /^\d+\.\d+\.\d+$/.test(b.surum)) {
      const adres = httpsUrl(b.adres);
      sonuc = { tarih: Date.now(), son: b.surum, yeni: yeniMi(b.surum, SURUM), guvenlik: !!b.guvenlik && yeniMi(b.surum, SURUM), ...(adres ? { adres } : {}) };
    }
  } catch {
    /* ağ yok: hata metni kalır */
  }
  await yaz("surum_sonuc", JSON.stringify(sonuc));
  return sonuc;
}
