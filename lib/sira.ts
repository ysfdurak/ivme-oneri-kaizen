// Aynı süreç (isolate) içinde aynı anda en çok `sinir` işin çalışmasına izin veren sıra.
//
// Neden (14 Aralık 2026, docs/YUK_TESTI.md → "Kurum kipinde OOM"): kurum kurulumu tek workerd sürecidir ve bütün
// çalışma alanı tek JSON kaydındadır. Bin kişi aynı anda istek atınca her istek kaydın tamamını (1-2 MB metin,
// birkaç katı nesne) belleğe alıp veritabanını beklerken sıradaki istek de kendi kopyasını alıyordu: bellekteki kopya
// sayısı bekleyen istek sayısına eşitti ve 2 GB'lık kap OOM ile ölüyordu. Yazmalar ayrıca aynı sürümü okuyup
// birbirini eziyor (409), kaybeden yeniden okuyup yeniden yazıyordu. Sıra bu kopya sayısını sabitler; bekleyen istek
// yalnız küçük bir söz (Promise) tutar.
//
// Cloudflare'de (vitrin) birden çok isolate olabilir; sıra yalnız kendi isolate'ini sıralar, sürüm denetimi
// (UPDATE … WHERE version=?) yine son güvencedir.
export class Sira {
  private calisan = 0;
  private bekleyen: (() => void)[] = [];
  constructor(readonly sinir: number) {}

  async run<T>(is: () => Promise<T>): Promise<T> {
    if (this.calisan < this.sinir) this.calisan++;
    // Yer açılınca biten iş sırayı doğrudan bekleyene devreder (calisan sayısı değişmez).
    else await new Promise<void>((ok) => this.bekleyen.push(ok));
    try {
      return await is();
    } finally {
      const sonraki = this.bekleyen.shift();
      if (sonraki) sonraki();
      else this.calisan--;
    }
  }

  get durum() {
    return { calisan: this.calisan, bekleyen: this.bekleyen.length };
  }
}

/** Çalışma alanına yazan komutlar: tek tek. Okuma-değiştirme-yazma arasında başka yazma araya girmez. */
export const yazmaSirasi = new Sira(1);
/** Çalışma alanını bütünüyle okuyan istekler (liste yenileme): aynı anda en çok 4 kopya. */
export const okumaSirasi = new Sira(4);
