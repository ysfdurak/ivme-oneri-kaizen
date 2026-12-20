// Giriş ekranının sunucudan gelen ayarları: GET /api/auth ve sayfanın sunucuda çizilen ilk hâli (app/page.tsx) aynı yerden okur.
import { env } from "cloudflare:workers";
import { localeFrom, LANG_COOKIE } from "./i18n";
import { demoMode, edition, showcase } from "./server";
import { SHOWCASE_ROLES } from "./vitrin";

/** Vitrinde öteki dildeki demoya bağlantı (IVME_ALT_DEMO_URL). Bağlantı metni o demonun dilindedir. */
export function altDemo() {
  const url = String((env as any).IVME_ALT_DEMO_URL || "").trim();
  if (!/^https:\/\//.test(url)) return null;
  const lang = localeFrom((env as any).IVME_LANG) === "en" ? "tr" : "en";
  return { url, lang, label: lang === "en" ? "English demo with English sample data →" : "Türkçe örnek veriyle Türkçe demo →" };
}
/** Vitrin demosunda ortak ölçüm servisi (OLCUM_URL, OLCUM_PROJE). Şirket kurulumunda hiç gönderilmez. */
export function olcum() {
  const url = String((env as any).OLCUM_URL || "").trim();
  const proje = String((env as any).OLCUM_PROJE || "").trim();
  return /^https:\/\/[a-z0-9.-]+$/i.test(url) && /^[a-z0-9-]{1,40}$/.test(proje) ? { url, proje } : null;
}
/**
 * Vitrin dışında (kurum kurulumu) ağ isteği göndermeyen "Geri bildirim ver" (public/geri-bildirim.js,
 * ysfdurak.com/sablonlar/geri-bildirim). IVME_GERI_BILDIRIM_ADRES kurumun adresine yönlendirir (GitHub ve geliştirici
 * adresi gizlenir), IVME_GERI_BILDIRIM=kapali düğmeyi kaldırır (null). Adres yalnız [A-Za-z0-9.@_+-] karakterleriyle.
 */
export function geriBildirim() {
  if (String((env as any).IVME_GERI_BILDIRIM || "").trim() === "kapali") return null;
  const adres = String((env as any).IVME_GERI_BILDIRIM_ADRES || "").trim().replace(/[^A-Za-z0-9.@_+-]/g, "");
  return adres ? { adres } : {};
}
export type IlkGiris = {
  user: null;
  demo: boolean;
  edition: string;
  showcase: typeof SHOWCASE_ROLES;
  altDemo: ReturnType<typeof altDemo>;
  olcum: ReturnType<typeof olcum>;
};

/**
 * Vitrinde oturumsuz ziyaretçinin giriş ekranı sunucuda hazır çizilir (20 Aralık 2026, istemci performansı): önceden
 * HTML'de yalnız "İvme açılıyor…" vardı, ilk ekran ~340 KB betik ve /api/auth yanıtından sonra çiziliyordu (telefon +
 * yavaş 4G'de LCP 4,7 sn). Bilgi GET /api/auth'un oturumsuz yanıtıyla aynıdır; veri tabanına gidilmez.
 * Çerezler app/page.tsx'te okunur (bu dosya next/headers'a bağlı değil; API testleri derleyip yükler).
 * Oturum çerezi varsa, kurum kurulumunda ya da dil Türkçe değilse null döner ve sayfa eskisi gibi /api/auth'u bekler
 * (sunucu Türkçe çizer, tarayıcı çevirir: başka dilde hazır HTML yanlış dilde görünürdü).
 */
export function vitrinIlkGiris(cerez: (ad: string) => string | undefined): IlkGiris | null {
  if (!showcase() || cerez("ivme_session")) return null;
  const dil = localeFrom(cerez(LANG_COOKIE)) ?? localeFrom((env as any)?.IVME_LANG) ?? "tr";
  if (dil !== "tr") return null;
  return { user: null, demo: demoMode(), edition: edition(), showcase: SHOWCASE_ROLES, altDemo: altDemo(), olcum: olcum() };
}
