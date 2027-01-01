// Kör testin İngilizce turu (1 Ocak 2027): Türkçede denenen adımlar İngilizce demoda yinelendi. Buradaki her denetim o turda
// görülen bir hatanın karşılığıdır; düzeltmeden önceki kodda kırmızıdır.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { excelIndir } from "../app/excel-indir";
import { DEFAULT_LISTS, DEFAULT_SCORING, guvenlikSinifi, varsayilanPuanlama } from "../lib/definitions";
import { setLocale, translate } from "../lib/i18n";
import { money, setCurrency, supportWaitText } from "../lib/model";
import { DEFAULT_CONFIG, runReport } from "../lib/report-builder";
import { rewardText } from "../lib/rewards";
import { DEMO_USERS, initialState } from "../lib/seed";
import { applyCommand } from "../lib/workflow";

const TR = /[çğışöüÇĞİŞÖÜ]/;
const oku = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const enState = oku("../lib/vitrin/en/state.json");

// 1) İnen dosyanın başlığı kurumun para birimini yazar; kullanıcının yazdığı hücre değişmez.
async function indir(satirlar: any[][]) {
  let blob: Blob | undefined;
  const g = globalThis as any, eski = [g.document, URL.createObjectURL, URL.revokeObjectURL];
  g.document = { createElement: () => ({ click() {} }) };
  URL.createObjectURL = (b: any) => ((blob = b), "blob:x");
  URL.revokeObjectURL = () => {};
  excelIndir("d", [{ ad: "Rapor", satirlar, notlar: ["Tutarlar ₺ olarak."] }]);
  await new Promise((r) => setTimeout(r, 1100)); // excelIndir adresi 1 sn sonra bırakır
  [g.document, URL.createObjectURL, URL.revokeObjectURL] = eski;
  return Buffer.from(await blob!.arrayBuffer()).toString("utf8"); // zip sıkıştırmasızdır
}
const kolonlar = runReport([], { ...DEFAULT_CONFIG, measures: ["gross", "cost", "net"] }, []).columns.map((x) => x.label);
const tablo = [["Ay", ...kolonlar], ["Kasada ₺200 eksik", 1, 2, 3]];
async function dosya() {
  for (const [dil, simge] of [["tr", "€"], ["en", "$"]] as const) {
    setLocale(dil);
    setCurrency(simge);
    const x = await indir(tablo);
    assert.ok(x.includes(dil === "en" ? "Implementation cost $" : "Uygulama maliyeti €"), dil + ": başlık kurumun para birimiyle");
    assert.ok(!x.includes("maliyeti ₺") && !x.includes("cost ₺") && !x.includes("Tutarlar ₺"), dil + ": ₺ başlıkta kalmaz");
    assert.ok(x.includes("Kasada ₺200 eksik"), dil + ": kullanıcının metni değişmez");
  }
  setLocale("tr");
  setCurrency("₺");
  assert.ok((await indir(tablo)).includes("Uygulama maliyeti ₺"));
}

// 2) Acil güvenlik bildiriminin alanı, sınıfın adı çevrilmiş ya da değiştirilmiş olsa da güvenliktir.
function acil(lists?: any) {
  const s: any = initialState();
  if (lists) s.settings = { ...s.settings, lists };
  const u = DEMO_USERS.map((x: any) => ({ ...x, active: 1 })) as any[];
  const kategori = lists?.categories?.[0]?.name || "Verimlilik";
  const id = applyCommand(s, { action: "create", urgent: true, title: "Kırık korkuluk", problem: "Rampada korkuluk yok.", operation: s.operations[0], category: kategori }, u.find((x) => x.id === "calisan"), u) as any;
  return s.proposals.find((p: any) => p.id === id).category;
}
assert.equal(acil(), "İş güvenliği");
assert.equal(acil(enState.settings.lists), "Occupational safety", "İngilizce kurulumda");
const adli = (ad: string, active = true) => ({ categories: DEFAULT_LISTS.categories.map((x) => (x.id === "is-guvenligi" ? { ...x, name: ad, active } : x)) });
assert.equal(acil(adli("İSG")), "İSG", "adı değiştirilmiş sınıf");
assert.equal(guvenlikSinifi({ settings: { lists: adli("İSG", false) } } as any), undefined, "pasif sınıf seçilmez");

// 3) Eksi tutar ve ödül tutarı dilin yazımıyla.
setLocale("en");
setCurrency("$");
assert.deepEqual([money(-500), money(1500), rewardText("amount", 5000)], ["-$500", "$1,500", "$5,000"]);
setLocale("tr");
setCurrency("₺");
assert.deepEqual([money(-500), rewardText("amount", 5000)], ["-₺500", "5.000 ₺"]);

// 4) İngilizce demoda Tanımlar'daki her liste İngilizce; sonradan eklenen liste de (öneri tipleri unutulmuştu).
assert.deepEqual(Object.keys(enState.settings.lists).sort(), Object.keys(DEFAULT_LISTS).sort());
for (const [k, l] of Object.entries<any>(enState.settings.lists))
  for (const x of l) if (!x.locked) assert.doesNotMatch(x.name, TR, k + ": " + x.name);
// "Varsayılana dön" arayüzün dilinde gelir, kimlik ve puanlar aynı kalır.
const en = varsayilanPuanlama((x) => translate(x, "en"));
assert.doesNotMatch(JSON.stringify(en.criteria.map((c) => [c.name, c.description, c.levels.map((l) => l.label)])), TR);
const sayilar = (x: typeof en) => x.criteria.map((c) => [c.id, c.max, c.levels.map((l) => l.points)]);
assert.deepEqual(sayilar(en), sayilar(DEFAULT_SCORING));
assert.deepEqual(varsayilanPuanlama((x) => x), DEFAULT_SCORING);

// 5) Birleştirilerek yazılan metinler ekranda bütünüyle çevrilir.
for (const [tr, beklenen] of [
  ["Devret", "Hand over"],
  ["Aksiyon ekle", "Add action"],
  ["Uygulama maliyeti ($)", "Implementation cost ($)"],
  ["Yer: Dock 3", "Location: Dock 3"],
  ["1 bölüm sorumlu bekliyor", "1 unit needs an owner"],
  ["3 bölüm sorumlu bekliyor", "3 units need an owner"],
  ["2027 sabit resmî tatilleri ekle", "Add 2027 fixed public holidays"],
  [supportWaitText({ unit: "IT", ticket: "", days: 6 }), "Waiting for IT · no ticket no. · 6 days"],
  ["Bölüm değerlendirmesi ret gerekçesi: Mükerrer öneri · KZ-2026-0001 ile aynı konu · Same desk", "Unit evaluation rejection reason: Duplicate proposal · same topic as KZ-2026-0001 · Same desk"],
  // Ret gerekçesi kutusunda baş kısmı atılmış hâli.
  ["Mükerrer öneri · KZ-2026-0001 ile aynı konu · Same desk", "Duplicate proposal · same topic as KZ-2026-0001 · Same desk"],
  ["Kazanç müdür tarafından değiştirildi: 500 (Aylık), maliyet 20 → 700 (Yıllık), maliyet 0 · Gerekçe: Wrong hours", "Gain changed by the manager: 500 (Monthly), cost 20 → 700 (Annual), cost 0 · Reason: Wrong hours"],
  ["KZ-2027-0001 numaralı önerin gönderildi. Ön değerlendirmeyi Zoe Roberts yapacak.", "Your proposal KZ-2027-0001 has been submitted. Zoe Roberts will do the pre-review."],
  ["KZ-2027-0001 numaralı önerin gönderildi. Bölümün sorumlusu belli olunca ön değerlendirme başlar.", "Your proposal KZ-2027-0001 has been submitted. Pre-review starts once the unit has an owner."],
])
  assert.equal(translate(tr, "en"), beklenen);

// 6) Sözlük denetimi Türkçe harf taşımayan metni de görür: harita değeri, düğme adı ve birleştirilmiş parça.
const sozluk = oku("../lib/i18n/en.json");
const aranan = ["Aksiyon ekle", "Devret", "Toplam tutar (₺)", "tavan {0}, basamaklar {1}", "Riskle ilgilenildi"];
for (const k of aranan) delete sozluk[k];
const yol = join(mkdtempSync(join(tmpdir(), "sozluk-")), "en.json");
writeFileSync(yol, JSON.stringify(sozluk));
const r = spawnSync(process.execPath, [new URL("../scripts/i18n/anahtarlar.mjs", import.meta.url).pathname, "--strict", "--sozluk", yol], { encoding: "utf8" });
assert.equal(r.status, 1, "eksik çeviri kırmızıdır");
for (const k of aranan) assert.ok(r.stdout.includes("\t" + k + "\n"), "denetim görmedi: " + k);

dosya().then(() => console.log("İngilizce tur: dosya para birimi, acil riskin alanı, tutar yazımı, hazır değerler, birleşik metinler, sözlük denetimi"));
