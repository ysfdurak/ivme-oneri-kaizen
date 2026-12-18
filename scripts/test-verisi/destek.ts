// Demo verisinde destek birimi aksiyonun içeriğinden gelir (kör test, saha 18.12.2026: "Kasa tedariki" BT'yi bekliyordu).
// Tedarik ve temin işleri Satın Alma'yı, terminal, sistem ve rapor işleri BT'yi, montaj ve işaretleme Teknik İşler'i bekler.
// Listede olmayan aksiyon için destek beklenmez. Talep numarasının ön eki birimin kendi sisteminden gelir.
import { EK_DESTEK, type Birim } from "./katalog-ek";

const ESKI: Record<string, Birim> = {
  "Randevu ekranını güncelle": "IT",
  "El terminali ekranını hazırla": "IT",
  "Fotoğraf adımını ekle": "IT",
  "Zemin işaretlemesi": "Teknik İşler",
  "Rapor sorgusunu hazırla": "IT",
  "Dalga kurallarını belirle": "IT",
  "El terminali kuralı": "IT",
  "Kasa tedariki": "Satın Alma",
  "Makine programı": "Teknik İşler",
  "Mobil imza uygulaması": "IT",
  "Veri eşleştirme": "IT",
  "Tork test cihazı": "Satın Alma",
  "Kayıt ekranını güncelle": "IT",
  "Hatırlatma kuralı": "IT",
  "Dedektör temini": "Satın Alma",
};

export const DESTEK: Record<string, Birim> = { ...ESKI, ...EK_DESTEK };

/** Aksiyonun (Türkçe başlığıyla) beklediği destek birimi; yoksa undefined. */
export const destekBirimi = (aksiyon: string): Birim | undefined => DESTEK[aksiyon];

/** Talep numarası ön eki: BT olay kaydı, Teknik İşler iş emri, Satın Alma talebi. */
export const talepOnEki = (birim: Birim, en: boolean) =>
  birim === "IT" ? "INC-" : birim === "Teknik İşler" ? (en ? "WO-2026-" : "İE-2026-") : "SAT-";
