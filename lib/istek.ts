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
/** Uyarıyı en son gönderilen isteğin yanıtı belirler: daha önce gönderilip geciken yanıt eski durumu anlatır. */
let sayac = 0;
let sonuncu = 0;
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
/** Bu sekmede hesap değişmişken gelen yanıt önceki kişinindir: ekrana yazılmaz, uyarı da hata da göstermez (lib/hata-metni.ts). */
const gecikenYanit = () => Object.assign(Error("stale"), { name: "StaleAccountResponse" });
export async function apiIstek(adres: string, ayar: RequestInit = {}): Promise<Response> {
  const gonderen = hesap;
  const no = ++sayac;
  const r = await fetch(adres, gonderen ? { ...ayar, headers: { ...(ayar.headers as Record<string, string>), [HESAP_BASLIGI]: encodeURIComponent(gonderen) } } : ayar);
  const baska = r.status === 409 && !!((await r.clone().json().catch(() => null)) as any)?.hesapDegisti;
  if (gonderen && gonderen !== hesap) throw gecikenYanit();
  if (gonderen && no > sonuncu && (baska || r.ok)) {
    sonuncu = no;
    durum(baska);
  }
  if (baska) throw Error(HESAP_DEGISTI);
  return r;
}
