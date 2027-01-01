/* Sunucuya giden istek, sayfanın açıldığı hesabı taşır (1 Ocak 2027).
 * Oturum çerezi bütün sekmelerde ortaktır: bir sekmede başka hesapla girilince öteki sekme eski adı gösterirken yazdığı öneri
 * yeni kişinin adına açılıyordu. Sunucu (lib/server.ts › baskaHesap) hesap uyuşmuyorsa 409 + hesapDegisti döner, hiçbir şey
 * yazmaz; sekme yenilemeyi ister. Başlığı göndermeyen eski sekme ve dış istemci eskisi gibi çalışır. */
export const HESAP_BASLIGI = "X-Ivme-Hesap";
export const HESAP_DEGISTI =
  "Bu tarayıcıda başka bir hesapla giriş yapıldı. Hiçbir şey kaydedilmedi. Yazdığın bir şey varsa kopyala, sonra sayfayı yenile.";
/** Bu sekmede açılan oturum. Çıkışta ve her girişte (aynı kişi yeniden girse de) eskisi kapanır. Bekleyen, yinelenen ya da arkada
 * süren iş başladığı oturumu taşır ve isteğini onunla gönderir: oturum kapandıysa istek hiç gitmez (1 Ocak 2027: çıkan
 * yöneticinin yeniden denenen kaydı, sonra girenin adına yazılıyordu). */
export type Oturum = { kimlik: string; acik: boolean };
let oturum: Oturum = { kimlik: "", acik: true };
export const simdikiOturum = () => oturum;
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
/** Giriş ve çıkışta, ekran çizilmeden çağrılır. haber: hesap öteki sekmede değişince true, kişi yeniden aynı hesapla girip isteği
 * geçince false. */
export function hesabiTasi(kimlik: string, haber: (degisti: boolean) => void): Oturum {
  oturum.acik = false;
  oturum = { kimlik, acik: true };
  bildir = haber;
  durum(false);
  return oturum;
}
/** Oturumu kapanmış işin isteği ya da yanıtı: gönderilmez, ekrana yazılmaz, uyarı da hata da göstermez (lib/hata-metni.ts). */
const gecikenYanit = () => Object.assign(Error("stale"), { name: "stale-account" });
/** Uygulamanın sunucuya tek çıkışı (giriş ve çıkışın kendisi dışında). sahip: isteğin ait olduğu oturum; zamanlayıcıdan, sıradan ya
 * da bir bekleyişten sonra gönderen iş kendi oturumunu verir. */
export async function apiIstek(adres: string, ayar: RequestInit = {}, sahip: Oturum = oturum): Promise<Response> {
  if (!sahip.acik) throw gecikenYanit();
  const gonderen = sahip.kimlik;
  const no = ++sayac;
  const gelen = await fetch(adres, gonderen ? { ...ayar, headers: { ...(ayar.headers as Record<string, string>), [HESAP_BASLIGI]: encodeURIComponent(gonderen) } } : ayar);
  // Gövde de burada iner: inerken oturum değiştiyse öncekinin verisi sonrakinin ekranına ulaşmaz.
  const govde = await gelen.arrayBuffer();
  if (!sahip.acik) throw gecikenYanit();
  const r = new Response(govde.byteLength ? govde : null, { status: gelen.status, headers: gelen.headers });
  const baska = r.status === 409 && !!((await r.clone().json().catch(() => null)) as any)?.hesapDegisti;
  if (gonderen && no > sonuncu && (baska || r.ok)) {
    sonuncu = no;
    durum(baska);
  }
  if (baska) throw Error(HESAP_DEGISTI);
  return r;
}
