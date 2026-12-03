// Ders 3 yardımcı aracı: yerelde çalışan İvme'nin veritabanına salt okunur bakar.
// Kullanım (proje klasöründe, uygulama `pnpm start` ile en az bir kez açıldıktan sonra):
//   node docs/dersler/araclar/veri-bak.mjs            → çalışma alanları, sürüm ve boyut
//   node docs/dersler/araclar/veri-bak.mjs KZ-2026-0076 → o önerinin durumu, sahibi, rev'i ve son 3 geçmiş satırı
// Windows, macOS ve Linux'ta aynı çalışır; ek kurulum gerekmez (Node 22'nin yerleşik SQLite'ı).
import { DatabaseSync } from "node:sqlite";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const klasor = join(".wrangler", "state", "v3", "d1", "miniflare-D1DatabaseObject");
let dosya;
try {
  dosya = readdirSync(klasor).find((f) => f.endsWith(".sqlite") && f !== "metadata.sqlite");
} catch {
  /* klasör yok */
}
if (!dosya) {
  console.error("Yerel veritabanı bulunamadı. Önce `pnpm build && pnpm start` ile uygulamayı açıp bir kez giriş yap.");
  process.exit(1);
}
const db = new DatabaseSync(join(klasor, dosya), { readOnly: true });
const id = process.argv[2];

if (!id) {
  console.log("Çalışma alanları (main = kurum kaydı, v:… = demo ziyaretçisi):");
  for (const r of db.prepare("SELECT id, version, length(data) AS bayt FROM workspace").all())
    console.log(`  ${r.id.padEnd(40)} sürüm ${String(r.version).padStart(4)}   ${(r.bayt / 1024).toFixed(0)} KB`);
  console.log("Kullanıcı sayısı:", db.prepare("SELECT COUNT(*) AS n FROM users").get().n);
  console.log("Açık oturum:", db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE expires > ?").get(Date.now()).n);
} else {
  for (const r of db.prepare("SELECT id, version, data FROM workspace").all()) {
    const p = JSON.parse(r.data).proposals.find((x) => x.id === id);
    if (!p) continue;
    console.log(`Alan ${r.id} (sürüm ${r.version})`);
    console.log({ durum: p.status, sahip: p.owner, rev: p.rev ?? "(yok)", anonim: !!p.anonymous });
    console.log("Son geçmiş:", p.history.slice(0, 3).map((h) => `${h.at.slice(0, 16)} ${h.text}`));
  }
}
