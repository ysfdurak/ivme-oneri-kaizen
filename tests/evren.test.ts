// Ortak demo evreni (ysfdurak.com/sablonlar/evren; kopya lib/evren/evren.json): canlı demonun (TR ve EN) her kullanıcısı
// evrendeki bir kişidir ve müdürlüğü kişinin çalıştığı yerle uyuşur (Üretim → İnegöl fabrikası, Lojistik → Gebze/Tuzla).
// Kural (hata defteri, 18.12.2026): aynı kişi bir uygulamada şef, öbüründe amir olmaz; kişi adları projeler arasında ortaktır.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const evren = JSON.parse(readFileSync("lib/evren/evren.json", "utf8"));
const YER: Record<string, string[]> = {
  "Lojistik Müdürlüğü": ["GBZ", "TZL"],
  "Logistics Management": ["GBZ", "TZL"],
  "Üretim Müdürlüğü": ["INF"],
  "Production Management": ["INF"],
};

for (const [dil, dosya, alan] of [["tr", "lib/vitrin/users.json", "ad"], ["en", "lib/vitrin/en/users.json", "ad_en"]] as const) {
  test(`evren: ${dil} demosunun kullanıcıları evrende, yeri müdürlüğüyle uyumlu`, () => {
    const kisi = new Map(evren.kisiler.map((k: any) => [k[alan], k]));
    const us = JSON.parse(readFileSync(dosya, "utf8"));
    const adlar = us.map((u: any) => u.name);
    assert.equal(new Set(adlar).size, adlar.length, "aynı ad iki kullanıcıda");
    for (const u of us) {
      const k: any = kisi.get(u.name);
      assert.ok(k, `${u.name} evrende yok`);
      const yer = YER[u.directorate];
      if (yer && u.role !== "director") assert.ok(yer.includes(k.depo), `${u.name}: ${u.directorate} ↔ ${k.depo}`);
    }
  });
}
