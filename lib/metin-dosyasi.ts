// Kullanıcının yüklediği CSV/TSV dosyasını metne çevirir.
// Türkçe Excel'in "CSV (virgülle ayrılmış)" kaydı UTF-8 değil Windows-1254'tür; file.text() bu dosyada
// "Ayşe"yi "Ay�e" yapar ve ad sessizce bozuk kaydedilir (hata defteri "Türkçe Excel'in CSV'sinde adlar bozuldu").
// Kodlama, ayraç ve tırnak kuralları ortak paketten gelir (ice-aktarma.mjs; kaynağı ysfdurak.com/sablonlar/ice-aktarma).
import { metinCoz, satirlaraAyir } from "./ice-aktarma.mjs";

export type CozulmusMetin = { text: string; encoding: string };

/** Hangi kodlamanın kullanıldığı döner, ekran bunu kullanıcıya söyleyebilir. Metin olmayan dosyada hata atar. */
export function metniCoz(bytes: ArrayBuffer | Uint8Array): CozulmusMetin {
  const { metin, kodlama } = metinCoz(bytes);
  return { text: metin, encoding: kodlama === "utf-8-bom" ? "utf-8" : kodlama };
}

export async function metinDosyasiOku(f: Blob): Promise<CozulmusMetin> {
  return metniCoz(await f.arrayBuffer());
}

/** CSV ya da Excel'den yapıştırılan metin → satırlar; baştaki boş satırlar atılır (ilk satır başlıktır). */
export function metniTabloyaCevir(text: string): string[][] {
  const { satirlar } = satirlaraAyir(text);
  const ilk = satirlar.findIndex((r) => r.some((h) => h.trim()));
  return ilk < 0 ? [] : satirlar.slice(ilk);
}
