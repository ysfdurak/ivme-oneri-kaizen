// Kullanıcıya gösterilecek hata iletisi. Bağlantı kopunca fetch "Failed to fetch" (TypeError) verir; sunucu yerine bir
// ara katman HTML döndürürse r.json() "Unexpected token" (SyntaxError) verir. Bunlar ekrana ham çıkıyordu (gece ajanı,
// baglanti personası, 14 Aralık 2026); kullanıcı ne olduğunu ve ne yapacağını Türkçe görmeli.
export const BAGLANTI_HATASI = "Bağlantı kurulamadı. İnternetini kontrol edip yeniden dene.";
export function hataMetni(e: unknown): string {
  if (e instanceof Error && e.name === "StaleAccountResponse") return ""; // önceki hesabın yanıtı (lib/istek.ts)
  if (e instanceof TypeError || e instanceof SyntaxError) return BAGLANTI_HATASI;
  const m = e instanceof Error ? e.message : "";
  return m || "İşlem tamamlanamadı. Tekrar deneyin.";
}
