// Türkiye'nin tarihi sabit resmî tatilleri (iş günü sayımında Tanımlar'a tek tıkla eklenir).
// Kaynak: 2429 sayılı Ulusal Bayram ve Genel Tatiller Hakkında Kanun, md. 1–2: 29 Ekim Cumhuriyet Bayramı;
// 1 Ocak yılbaşı, 23 Nisan Ulusal Egemenlik ve Çocuk Bayramı, 1 Mayıs Emek ve Dayanışma Günü, 19 Mayıs Atatürk'ü
// Anma, Gençlik ve Spor Bayramı, 15 Temmuz Demokrasi ve Millî Birlik Günü (7036 sayılı Kanunla eklendi),
// 30 Ağustos Zafer Bayramı. Arife günleri (28 Ekim ve bayram arifeleri) yarım gündür, iş günü sayılır.
// Ramazan ve Kurban Bayramı her yıl değişir; tarihleri burada YOK. Kurum Diyanet İşleri Başkanlığı'nın
// yayımladığı dini günler takviminden ekler (kurulum/TATILLER.md). Doğrulanmamış tarih yazılmaz.
export const FIXED_TR_HOLIDAYS = [
  "01-01",
  "04-23",
  "05-01",
  "05-19",
  "07-15",
  "08-30",
  "10-29",
];
/** Bir yılın sabit resmî tatilleri (YYYY-AA-GG). */
export const fixedHolidays = (year: number) =>
  FIXED_TR_HOLIDAYS.map((md) => year + "-" + md);
