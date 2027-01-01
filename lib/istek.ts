/* Sunucuya giden istek, sayfanın açıldığı hesabı taşır (1 Ocak 2027).
 * Oturum çerezi bütün sekmelerde ortaktır: bir sekmede başka hesapla girilince öteki sekme eski adı gösterirken yazdığı öneri
 * yeni kişinin adına açılıyordu. Sunucu (lib/server.ts › baskaHesap) hesap uyuşmuyorsa 409 + hesapDegisti döner, hiçbir şey
 * yazmaz; sekme yenilemeyi ister. Başlığı göndermeyen eski sekme ve dış istemci eskisi gibi çalışır. */
export const HESAP_BASLIGI = "X-Ivme-Hesap";
export const HESAP_DEGISTI =
  "Bu tarayıcıda başka bir hesapla giriş yapıldı. Hiçbir şey kaydedilmedi. Yazdığın bir şey varsa kopyala, sonra sayfayı yenile.";
let hesap = "";
let degisti = false;
let bildir: (degisti: boolean) => void = () => {};
const durum = (yeni: boolean) => {
  if (degisti === yeni) return;
  degisti = yeni;
  bildir(yeni);
};
/** Sayfanın hesabı. haber: hesap değişince true, kişi yeniden aynı hesapla girip isteği geçince false. */
export function hesabiTasi(kimlik: string, haber: (degisti: boolean) => void) {
  hesap = kimlik;
  bildir = haber;
  durum(false);
}
export async function apiIstek(adres: string, ayar: RequestInit = {}): Promise<Response> {
  const r = await fetch(adres, hesap ? { ...ayar, headers: { ...(ayar.headers as Record<string, string>), [HESAP_BASLIGI]: encodeURIComponent(hesap) } } : ayar);
  if (r.status === 409 && ((await r.clone().json().catch(() => null)) as any)?.hesapDegisti) {
    durum(true);
    throw Error(HESAP_DEGISTI);
  }
  if (r.ok && hesap) durum(false);
  return r;
}
