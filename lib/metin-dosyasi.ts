// Kullanıcının yüklediği CSV/TSV dosyasını metne çevirir.
// Türkçe Excel'in "CSV (virgülle ayrılmış)" kaydı UTF-8 değil Windows-1254'tür; file.text() bu dosyada
// "Ayşe"yi "Ay�e" yapar ve ad sessizce bozuk kaydedilir (hata defteri "Türkçe Excel'in CSV'sinde adlar bozuldu").
// Önce katı UTF-8 denenir; geçersiz bayt varsa Windows-1254 ile çözülür. Hangi kodlamanın kullanıldığı döner,
// ekran bunu kullanıcıya söyleyebilir.
export type CozulmusMetin = { text: string; encoding: "utf-8" | "windows-1254" };

export function metniCoz(bytes: ArrayBuffer | Uint8Array): CozulmusMetin {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  try {
    // fatal: geçersiz UTF-8 baytında hata atar; BOM varsa düşürülür.
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(u8), encoding: "utf-8" };
  } catch {
    return { text: new TextDecoder("windows-1254").decode(u8), encoding: "windows-1254" };
  }
}

export async function metinDosyasiOku(f: Blob): Promise<CozulmusMetin> {
  return metniCoz(await f.arrayBuffer());
}
