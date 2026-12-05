// Teslim paketi hazırlar: node scripts/paketle.mjs
// Tek paket (Aralık 2026 standardı): yapay zekâ (MCP) kodu pakette vardır ama sistem yöneticisi Tanımlar'dan
// açana kadar kapalıdır. Kurum "hiç açılamasın" derse IVME_EDITION=surec (BT kilidi) verir; ayrı paket gerekmez.
// Çıktı: paket/ivme-kaynak/ klasörü (+ zip aracı varsa paket/ivme-kaynak.zip).
import { cpSync, rmSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { join } from "node:path";

const root = process.cwd();
const ad = "ivme-kaynak";
const out = join(root, "paket", ad);
const skip = [
  "node_modules",
  ".wrangler",
  "dist",
  ".next",
  ".sites-runtime",
  ".git",
  "paket",
  // Sürüm paketi iş akışının çıktı klasörleri (surum.yml): kaynak paketine girmemeli.
  "cikti",
  "kit",
  "tsconfig.tsbuildinfo",
];
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
// Kök klasördeki her öğe ayrı kopyalanır (paket klasörü kökün içinde olduğu için kökü bütün olarak kopyalamak olmaz).
for (const name of readdirSync(root)) {
  if (skip.includes(name)) continue;
  cpSync(join(root, name), join(out, name), {
    recursive: true,
    filter: (src) =>
      !/scripts[\\/]test-verisi[\\/](state|users)\.json$/.test(src) &&
      // Kurulum ayar dosyası (şifreler) ve yerel veri pakete girmez.
      !/kurulum[\\/](\.env|veri)$/.test(src),
  });
}
writeFileSync(
  join(out, "PAKET.txt"),
  "İvme kaynak paketi (tek paket)\n" +
    "Yapay zekâ (MCP) bağlantısı: Tanımlar'dan açılana kadar kapalı. Hiç açılamasın: IVME_EDITION=surec\n" +
    "Hazırlanma: " +
    new Date().toISOString() +
    "\n",
);
try {
  execSync(`cd "${join(root, "paket")}" && rm -f ${ad}.zip && zip -qr ${ad}.zip ${ad}`);
  console.log("Hazır:", join("paket", ad + ".zip"));
} catch {
  console.log("Hazır (klasör):", out);
}
