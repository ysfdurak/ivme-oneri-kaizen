// Ürün paketi: tek paket (Aralık 2026 standardı). MCP (yapay zekâ bağlantısı) kodu her kurulumda vardır,
// ama sistem yöneticisi Tanımlar'dan açana kadar kapalıdır (settings.ai.mcp, varsayılan kapalı).
//   IVME_EDITION boş ya da "ai" → MCP ayarı Tanımlar'da görünür; açılmadıkça MCP ucu 404 döner.
//   IVME_EDITION=surec          → BT kilidi: MCP ayarı hiç görünmez, uç ve erişim anahtarları her durumda kapalı (404).
//                                 "Bu kurulumda yapay zekâ bağlantısı açılamaz" demek isteyen kurumlar için.
export type Edition = "surec" | "ai";
export function editionFrom(value: unknown): Edition {
  return String(value || "")
    .trim()
    .toLowerCase() === "surec"
    ? "surec"
    : "ai";
}
