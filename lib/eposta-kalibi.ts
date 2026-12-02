// Kişi aktarımında e-posta kalıbı: dosyada e-postası boş olan kişilere ad soyaddan adres üretir
// (app/user-import.tsx). Örn. "Şükrü Çağlar" + ad.soyad + sirket.com.tr → sukru.caglar@sirket.com.tr
// Ad = ilk ad, soyad = son kelime. Üretilen adres önizlemede görünür; dosyadaki adres her zaman önceliklidir.

export const KALIPLAR = {
  "ad.soyad": "ad.soyad",
  adsoyad: "adsoyad",
  "a.soyad": "a.soyad",
  ad_soyad: "ad_soyad",
  "soyad.ad": "soyad.ad",
  kullanici: "kullanıcı adı",
} as const;
export type Kalip = keyof typeof KALIPLAR;

/** Türkçe harfleri e-posta için Latin harflere çevirir, harf/rakam dışını atar. */
export function latinle(s: string) {
  return s
    .toLocaleLowerCase("tr")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/i̇/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/[âà]/g, "a")
    .replace(/[îì]/g, "i")
    .replace(/[ûù]/g, "u")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export const alanGecerli = (alan: string) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(alan.trim());

/** Kalıptan e-posta; üretilemiyorsa boş. */
export function kaliptanEposta(adSoyad: string, kullanici: string, kalip: Kalip, alan: string) {
  const d = alan.trim().replace(/^@/, "").toLowerCase();
  if (!alanGecerli(d)) return "";
  const parca = adSoyad.trim().split(/\s+/).map(latinle).filter(Boolean);
  const ad = parca[0] || "";
  const soyad = parca.length > 1 ? parca[parca.length - 1] : "";
  let yerel = "";
  if (kalip === "kullanici") yerel = kullanici.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  else if (!ad || !soyad) return "";
  else if (kalip === "ad.soyad") yerel = `${ad}.${soyad}`;
  else if (kalip === "adsoyad") yerel = ad + soyad;
  else if (kalip === "a.soyad") yerel = `${ad[0]}.${soyad}`;
  else if (kalip === "ad_soyad") yerel = `${ad}_${soyad}`;
  else if (kalip === "soyad.ad") yerel = `${soyad}.${ad}`;
  return yerel ? `${yerel}@${d}` : "";
}

/** Satırlara uygular: e-postası boş olanlara üretir; aynı adres iki kez çıkarsa ikincileri boş bırakır. */
export function kalipUygula<T extends { name: string; username: string; email: string }>(
  satirlar: T[],
  kalip: Kalip,
  alan: string,
): { satirlar: (T & { uretildi?: boolean })[]; uretilen: number; cakisan: string[] } {
  const dolu = new Set(satirlar.map((r) => r.email.trim().toLowerCase()).filter(Boolean));
  const cakisan: string[] = [];
  let uretilen = 0;
  const sonuc = satirlar.map((r) => {
    if (r.email.trim()) return r;
    const e = kaliptanEposta(r.name, r.username, kalip, alan);
    if (!e) return r;
    if (dolu.has(e)) {
      cakisan.push(r.name);
      return r;
    }
    dolu.add(e);
    uretilen++;
    return { ...r, email: e, uretildi: true };
  });
  return { satirlar: sonuc, uretilen, cakisan };
}
