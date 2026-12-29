// Tutar kutusu: yazarken binlik ayırıcı (kör test, 29 Aralık 2026). Saf işlevler; ekran app/tutar-kutusu.tsx.
/** Kutudaki yazıyı sayıya hazır metne çevirir ("1.500,5" → "1500.5"). `eklenen`: son tuşta ya da yapıştırmada giren metin.
 * Türkçede nokta binlik, virgül ondalıktır; ama tuş takımında çoğu kişi ondalığa nokta basar. Yeni basılan ayırıcı ondalık
 * sayılır, kutunun kendi koyduğu ayırıcılar sayılmaz. Silerken "1.500" → "1.50" olan metin 150'dir, 1,50 değil. */
export function tutarOku(yazi: string, eklenen: string, dil: "tr" | "en"): string {
  const ondalik = dil === "tr" ? "," : ".";
  let t = yazi.replace(/[^\d.,]/g, "");
  if (eklenen.length > 1) {
    // Yapıştırma: sondaki ayırıcıdan sonra 1-2 hane varsa ondalıktır ("1500.50", "1,234.5"); üç hane binliktir.
    const m = /^(.*)[.,](\d{1,2})$/.exec(t);
    t = m ? m[1].replace(/[.,]/g, "") + "." + m[2] : t.replace(/[.,]/g, "");
  } else {
    let yer = t.lastIndexOf(ondalik);
    if ((eklenen === "." || eklenen === ",") && eklenen !== ondalik && yer < 0) yer = t.endsWith(eklenen) ? t.length - 1 : -1;
    t = yer < 0 ? t.replace(/[.,]/g, "") : t.slice(0, yer).replace(/[.,]/g, "") + "." + t.slice(yer + 1).replace(/[.,]/g, "").slice(0, 2);
  }
  t = t.replace(/^0+(?=\d)/, "");
  return t.startsWith(".") ? "0" + t : t;
}
/** Saklanan değerin kutudaki yazımı; yazılmakta olan "12." sonundaki ayırıcı korunur. */
export function tutarYaz(deger: string | number | undefined | null, dil: "tr" | "en"): string {
  const t = String(deger ?? "");
  if (!/^\d+(\.\d*)?$/.test(t)) return "";
  const [tam, kesir] = t.split(".");
  const b = tam.replace(/\B(?=(\d{3})+(?!\d))/g, dil === "tr" ? "." : ",");
  return kesir === undefined ? b : b + (dil === "tr" ? "," : ".") + kesir;
}
