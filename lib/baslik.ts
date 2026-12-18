/** Dosya başlığını karşılaştırma için katlar: Türkçe ve İngilizce başlık aynı kuralla eşleşir.
 * "EMAIL" Türkçe küçültmede "emaıl" olur ve tanınmazdı; "İ"/"ı" düz "i"ye katlanır (hata defteri
 * "Türkçe büyük harfli CSV başlığı reddedildi"). BOM ve fazla boşluk atılır. Tanınan adlar da aynı işlevden geçer. */
export const baslikKatla = (s: any) =>
  String(s ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLocaleLowerCase("tr")
    .replace(/i̇/g, "i")
    .replace(/ı/g, "i")
    .replace(/\s+/g, " ");

/** Arama için katlama: "irsaliye" aramasında "Irsaliye", "İrsaliye", "IRSALIYE" bulunur (hata defteri "Her arama kutusu
 * aynı katlama fonksiyonunu kullanır"; kör test 18.12.2026). Başlık katlamasıyla aynı kural. */
export const aramaKatla = baslikKatla;
