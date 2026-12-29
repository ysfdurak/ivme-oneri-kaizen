// Kullanıcının yüklediği CSV/TSV dosyasını metne çevirir.
// Türkçe Excel'in "CSV (virgülle ayrılmış)" kaydı UTF-8 değil Windows-1254'tür; file.text() bu dosyada
// "Ayşe"yi "Ay�e" yapar ve ad sessizce bozuk kaydedilir (hata defteri "Türkçe Excel'in CSV'sinde adlar bozuldu").
// Kodlama, ayraç ve tırnak kuralları ortak paketten gelir (ice-aktarma.mjs; kaynağı ysfdurak.com/sablonlar/ice-aktarma).
import { IceAktarmaHatasi, alanSayisiDenetle, kodMetni, metinCoz, satirlariOku, yazmaEngeli } from "./ice-aktarma.mjs";

export type CozulmusMetin = { text: string; encoding: string };

/** Hangi kodlamanın kullanıldığı döner, ekran bunu kullanıcıya söyleyebilir. Metin olmayan dosyada hata atar. */
export function metniCoz(bytes: ArrayBuffer | Uint8Array): CozulmusMetin {
  const { metin, kodlama } = metinCoz(bytes);
  return { text: metin, encoding: kodlama === "utf-8-bom" ? "utf-8" : kodlama };
}

export async function metinDosyasiOku(f: Blob): Promise<CozulmusMetin> {
  return metniCoz(await f.arrayBuffer());
}

/** Dosyadaki sorun kullanıcıya olduğu gibi gösterilir (ekrandaki genel "okunamadı" cümlesi yerine). */
export class TabloHatasi extends Error {}

/**
 * CSV ya da Excel'den yapıştırılan metin → satırlar; baştaki boş satırlar atılır (ilk satır başlıktır).
 * Bozuk satır sessizce okunmaz (29 Aralık 2026): kapanmayan tırnak bütün kayıtları tek hücreye topluyordu, fazla ayraç sütunları
 * kaydırıyordu. Böyle satır varsa hiçbiri alınmaz, satır numaraları söylenir. Sonunda boş sütunu yazılmamış satır sağlamdır.
 */
export function metniTabloyaCevir(text: string, dil: "tr" | "en" = "tr"): string[][] {
  const en = dil === "en";
  try {
    const { satirlar, ayrac, uyarilar } = satirlariOku(text);
    const ilk = satirlar.findIndex((r) => r.some((h) => h.trim()));
    if (ilk < 0) return [];
    const d = alanSayisiDenetle(satirlar, ilk, ayrac);
    const sorunlu = (yazmaEngeli({ ...d, uyarilar: [...uyarilar, ...d.uyarilar] })?.satirlar ?? []).filter((x) => x.neden !== "dolduruldu");
    if (sorunlu.length)
      throw new TabloHatasi(
        (en ? `The file has ${sorunlu.length} problem row(s); nothing was loaded.` : `Dosyada ${sorunlu.length} sorunlu satır var; hiçbiri alınmadı.`) + " " +
          sorunlu.slice(0, 5).map((x) => `${en ? "Row" : "Satır"} ${x.satir}: ${kodMetni(x.neden, dil)}`).join(" "),
      );
    return satirlar.slice(ilk);
  } catch (e) {
    if (!(e instanceof IceAktarmaHatasi) || e.kod === "bos") throw e;
    const n = e.ayrinti?.dosyaSatiri;
    throw new TabloHatasi((n ? `${en ? "Row" : "Satır"} ${n}: ` : "") + kodMetni(e.kod, dil));
  }
}
