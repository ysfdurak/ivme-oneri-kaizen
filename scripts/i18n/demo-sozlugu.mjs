// Demo sözlüğü (lib/i18n/demo-en.json → "tanim"): Türkçe vitrinde İngilizceye geçince bölüm, birim, müdürlük, lokasyon ve
// kampanya adları eksiksiz çevrilsin diye Türkçe ve İngilizce vitrin verisindeki eş alanlardan üretilir (iki veri aynı sırayla
// üretilir). Vitrin verisi yenilenince: node scripts/i18n/demo-sozlugu.mjs   ·   denetim: --kontrol
// "ornek" bölümü (lib/seed.ts'in 12 örnek önerisi) elle tutulur.
import fs from "node:fs";
const kok = new URL("../../", import.meta.url), oku = (p) => JSON.parse(fs.readFileSync(new URL(p, kok), "utf8"));
const tr = oku("lib/vitrin/state.json"), en = oku("lib/vitrin/en/state.json"), dosya = new URL("lib/i18n/demo-en.json", kok);
const adlar = (s) => [
  ...s.operations, ...s.units, ...s.settings.locations,
  ...s.settings.org.departments.map((d) => d.name), ...s.settings.org.directorates.map((d) => d.name),
  ...s.settings.org.divisions.map((d) => d.name), ...s.settings.org.groups,
  ...s.settings.campaigns.flatMap((k) => [k.title, k.description ?? "", k.reward ?? ""]),
];
const a = adlar(tr), b = adlar(en);
if (a.length !== b.length) throw new Error("Türkçe ve İngilizce vitrin verisi aynı yapıda değil: ikisini birlikte üret.");
const genel = oku("lib/i18n/en.json"), tanim = {};
a.forEach((x, i) => {
  if (!x || x === b[i] || genel[x] === b[i]) return;
  if (tanim[x] && tanim[x] !== b[i]) throw new Error("İki ayrı karşılık: " + x);
  tanim[x] = b[i];
});
const eski = fs.existsSync(dosya) ? JSON.parse(fs.readFileSync(dosya, "utf8")) : { ornek: {} };
const yeni = JSON.stringify({ tanim, ornek: eski.ornek }, null, 1) + "\n";
if (process.argv.includes("--kontrol")) {
  if (yeni !== fs.readFileSync(dosya, "utf8")) { console.error("Demo sözlüğü vitrin verisiyle uyuşmuyor: node scripts/i18n/demo-sozlugu.mjs"); process.exit(1); }
} else { fs.writeFileSync(dosya, yeni); console.log(Object.keys(tanim).length + " ad yazıldı"); }
