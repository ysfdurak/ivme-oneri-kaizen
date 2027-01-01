// E-posta biçimi tek yerde denetlenir. Uzunluk ifadeden önce bakılır; ifade her harfi bir kez okur, geri dönüp yeniden denemez.
// Eski ifade uzun metinde karesel yavaşlıyor, sunucuyu o süre tutuyordu (1 Ocak 2027).
const EN_UZUN = 254; // adresin standarttaki üst sınırı
const BICIM = /^[^\s@]+@[^\s@][^\s@.]*\.[^\s@]+$/;

export const epostaMi = (metin: unknown): boolean => typeof metin === "string" && metin.length <= EN_UZUN && BICIM.test(metin);
