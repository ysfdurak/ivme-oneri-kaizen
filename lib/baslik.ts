import { adAnahtari, katla } from "./ortak-metin.mjs"; // kaynağı ysfdurak.com/sablonlar/ortak-cati

/** Dosya başlığını karşılaştırma için katlar: Türkçe ve İngilizce başlık aynı kuralla eşleşir.
 * "EMAIL" Türkçe küçültmede "emaıl" olur ve tanınmazdı; "İ"/"ı" düz "i"ye katlanır (hata defteri
 * "Türkçe büyük harfli CSV başlığı reddedildi"). BOM ve fazla boşluk atılır. Tanınan adlar da aynı işlevden geçer. */
export const baslikKatla = (s: any): string => adAnahtari(s);

/** Arama için katlama: "irsaliye" aramasında "Irsaliye", "siparis" aramasında "Sipariş" bulunur. */
export const aramaKatla = (s: any): string => katla(s);
