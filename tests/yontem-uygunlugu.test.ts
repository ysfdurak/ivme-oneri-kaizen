// Yöntem uygunluğu denetimi (H grubu, 17 Aralık 2026) düzeltmelerinin testleri.
// Her bölüm denetim raporundaki somut örneği sayılarıyla tekrar eder.
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  pickRule,
  rewardRank,
  rewardRuleWarnings,
  validateRewardSettings,
} from "../lib/rewards";
import {
  IMPLEMENTATION_DONE,
  countsAsProposal,
  IN_IMPLEMENTATION,
  approvedGainTotals,
  lateLabel,
  STAGE_TARGET_DAYS,
} from "../lib/model";
import { DEFAULT_CONFIG, MEASURES, runReport } from "../lib/report-builder";
import { participation } from "../lib/dashboard";
import { buildRecognition } from "../lib/recognition";

// ---------------------------------------------------------------------------------------------
// 1) Ödül kuralı (B1): kurallar hangi sırayla yazılırsa yazılsın yüksek puan düşük kademeye düşmez.
// Rapordaki örnek: (60 puan + 500.000 net → 1 maaş), (85 puan → 5.000 ₺), (0 → teşekkür).
const ornekKurallar = [
  { minScore: 60, minNet: 500000, kind: "salary", value: 1, label: "Bir maaş (büyük kazanç)" },
  { minScore: 85, minNet: null, kind: "amount", value: 5000, label: "Başarı ödülü" },
  { minScore: 0, minNet: null, kind: "gift", value: 0, label: "Teşekkür" },
];
const oneri = (score: number, net: number) =>
  ({
    score: { total: score, valid: true },
    gain: { amount: net, cost: 0, period: "Yıllık", type: "Parasal", approved: true, valid: true },
  }) as any;
const siralar = [
  [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
];
for (const sira of siralar) {
  const s = validateRewardSettings({ enabled: true, split: "equal", rules: sira.map((i) => ornekKurallar[i]) });
  const ad = (score: number, net: number) => pickRule(oneri(score, net), s).rule?.label;
  assert.equal(ad(90, 1_000_000), "Bir maaş (büyük kazanç)", "90 puan + 1.000.000 ₺ → 1 maaş (sıra " + sira + ")");
  assert.equal(ad(80, 1_000_000), "Bir maaş (büyük kazanç)", "80 puan + 1.000.000 ₺ → 1 maaş (sıra " + sira + ")");
  assert.equal(ad(90, 0), "Başarı ödülü");
  assert.equal(ad(50, 0), "Teşekkür");
  // Kayıttan sonra liste kademeye göre büyükten küçüğe: ilk uyan = en yüksek kademe.
  assert.deepEqual(s.rules.map((r) => r.label), ["Bir maaş (büyük kazanç)", "Başarı ödülü", "Teşekkür"]);
}
// Kayıt sırası bozuk (eski sürümün puana göre sıraladığı) ayar da doğru seçilir: pickRule listeyi değil kademeyi esas alır.
const eskiSira = { enabled: true, split: "equal", rules: [ornekKurallar[1], ornekKurallar[0], ornekKurallar[2]].map((r, i) => ({ ...r, id: "r" + i })) } as any;
assert.equal(pickRule(oneri(90, 1_000_000), eskiSira).rule?.label, "Bir maaş (büyük kazanç)");

// Monotonluk: rastgele kural setlerinde puan ya da net arttıkça seçilen kademe hiç düşmez.
let tohum = 7;
const rnd = (n: number) => ((tohum = (tohum * 1103515245 + 12345) % 2 ** 31), tohum % n);
for (let deneme = 0; deneme < 300; deneme++) {
  const kurallar = Array.from({ length: 1 + rnd(5) }, (_, i) => {
    const kind = ["salary", "amount", "gift"][rnd(3)];
    return {
      minScore: rnd(101),
      minNet: rnd(2) ? null : rnd(6) * 100000,
      kind,
      value: kind === "salary" ? (1 + rnd(4)) / 4 : kind === "amount" ? (1 + rnd(10)) * 1000 : 0,
      label: "K" + i,
    };
  });
  const s = validateRewardSettings({ enabled: true, rules: kurallar });
  const kademe = (score: number, net: number) => {
    const r = pickRule(oneri(score, net), s).rule;
    return r ? rewardRank(r) : -Infinity;
  };
  for (const net of [0, 100000, 300000, 600000])
    for (let p = 0; p < 100; p += 5)
      assert.ok(kademe(p + 5, net) >= kademe(p, net), "puan artınca kademe düşmemeli");
  for (let p = 0; p <= 100; p += 10)
    assert.ok(kademe(p, 600000) >= kademe(p, 0), "net artınca kademe düşmemeli");
}

// Kural editörü uyarıları: hiç uygulanamayacak kural ve maaş/tutar karşılaştırması görünür.
const golgeli = validateRewardSettings({
  enabled: true,
  rules: [
    { minScore: 50, minNet: null, kind: "amount", value: 5000, label: "Beş bin" },
    { minScore: 80, minNet: null, kind: "amount", value: 2000, label: "İki bin" },
  ],
}).rules;
const u1 = rewardRuleWarnings(golgeli);
assert.ok(u1.some((x) => x.includes("İki bin") && x.includes("hiç uygulanmaz")), u1.join(" | "));
const u2 = rewardRuleWarnings(validateRewardSettings({ enabled: true, rules: ornekKurallar }).rules);
assert.ok(u2.some((x) => x.includes("maaş katı")), "maaş ile tutar karşılaştırma notu: " + u2.join(" | "));
// Varsayılan kurallarda uyarı yok.
assert.deepEqual(
  rewardRuleWarnings(validateRewardSettings({ enabled: true, rules: [
    { minScore: 85, minNet: 100000, kind: "salary", value: 0.5, label: "Yarım maaş ikramiye" },
    { minScore: 70, minNet: null, kind: "amount", value: 5000, label: "Başarı ödülü" },
    { minScore: 50, minNet: null, kind: "amount", value: 1500, label: "Hediye çeki" },
    { minScore: 0, minNet: null, kind: "gift", value: 0, label: "Teşekkür belgesi" },
  ] }).rules),
  [],
);

// ---------------------------------------------------------------------------------------------
// 2) "Yıllık onaylı kazanç" kutusu (B3): aylık kazanç da sayılır, rapor oluşturucuyla aynı sayı.
// Rapordaki örnek: aylık 10.000, tek seferlik 120.000, yıllık 120.000 → kutu 360.000 (eskisi 120.000).
const kayit = (id: string, gain: any, status = "Tamamlandı") =>
  ({
    id, title: id, status, created: "2026-03-01T00:00:00Z", stageAt: "2026-06-01T00:00:00Z",
    author: "u1", coAuthors: [], department: "D", directorate: "M", operation: "O", category: "Maliyet",
    actions: [], support: [], history: [], attachments: [],
    gain: { cost: 0, valid: true, approved: true, approvedAt: "2026-05-20T00:00:00Z", type: "Parasal", ...gain },
    score: { total: 90, valid: true },
  }) as any;
const ornekKazanc = [
  kayit("a", { amount: 10000, period: "Aylık" }),
  kayit("b", { amount: 120000, period: "Tek seferlik" }),
  kayit("c", { amount: 120000, period: "Yıllık" }),
];
const tumu = { ...DEFAULT_CONFIG, year: "", groupBy: "none", measures: ["gross", "cost", "net"] } as any;
assert.equal(approvedGainTotals(ornekKazanc).firstYear, 360000, "kutu: aylık × 12 + yıllık + tek seferlik");
assert.equal(runReport(ornekKazanc, tumu, []).total.gross, 360000, "rapor oluşturucu aynı sayı");
// Onay bekleyen kazanç da aynı kuralla (aylık × 12) hesaplanır.
assert.equal(approvedGainTotals([kayit("d", { amount: 5000, period: "Aylık", approved: false })]).pending, 60000);

// Demo verisi: en az bir onaylı aylık kazanç var ve kutu = rapor oluşturucu "İlk yıl kazanç".
for (const yol of ["lib/vitrin/state.json", "lib/vitrin/en/state.json"]) {
  const ps = JSON.parse(fs.readFileSync(yol, "utf8")).proposals;
  const aylik = ps.filter((p: any) => p.gain?.approved && p.gain?.valid !== false && p.gain.period === "Aylık" && !["Reddedildi", "İptal edildi"].includes(p.status));
  assert.ok(aylik.length >= 1, yol + ": demoda onaylı aylık kazanç kaydı olmalı");
  assert.equal(approvedGainTotals(ps).firstYear, runReport(ps, tumu, []).total.gross, yol + ": kutu ile rapor aynı");
}

// ---------------------------------------------------------------------------------------------
// 3) Parasal olmayan iyileştirme (B9): maliyeti "Uygulama maliyeti"nde görünür, net kazanca girmez.
// Rapordaki örnek: maliyeti 20.000 ₺ olan iş güvenliği iyileştirmesi nete −20.000 olarak giriyordu.
const isg = kayit("e", { amount: 0, cost: 20000, period: "Tek seferlik", type: "İş güvenliği" });
const r9 = runReport([...ornekKazanc, isg], tumu, []).total;
assert.equal(r9.cost, 20000, "maliyet sütunu bütün maliyeti gösterir");
assert.equal(r9.net, 360000, "net yalnız parasal kazançtan: 360.000 (eskisi 340.000)");
assert.match(MEASURES.find((m) => m.id === "net")!.hint!, /parasal olmayan/i);

// ---------------------------------------------------------------------------------------------
// 4) Uygulaması süren ile biten ayrı sayılır (B7). Demo sayıları veriden bağımsız sayılır (veri yeniden üretilebilir;
// 18.12.2026'da öneriler tekilleşince sabit 39/25 bozuldu): biten = uygulaması tamamlanmış aşamalar, süren = Uygulamada.
assert.deepEqual(IN_IMPLEMENTATION, ["Uygulamada"]);
assert.ok(!IMPLEMENTATION_DONE.includes("Uygulamada"));
{
  const ps = JSON.parse(fs.readFileSync("lib/vitrin/state.json", "utf8")).proposals;
  const t = runReport(ps, { ...tumu, measures: ["count", "implemented", "inImplementation"] }, []).total;
  const sayilan = ps.filter((p: any) => countsAsProposal(p));
  const biten = sayilan.filter((p: any) => ["Kazanç girişi", "Kazanç onayı", "Kazanç düzeltmesi bekliyor", "Puanlama", "Tamamlandı"].includes(p.status)).length;
  const suren = sayilan.filter((p: any) => p.status === "Uygulamada").length;
  assert.equal(t.count, sayilan.length);
  assert.ok(biten > 0 && suren > 0, "demoda iki durum da var");
  assert.equal(t.implemented, biten, "uygulaması biten");
  assert.equal(t.inImplementation, suren, "uygulaması süren");
  // "Uygulaması biten" süzgeci de aynı kuralla.
  assert.equal(runReport(ps, { ...tumu, status: "implemented", measures: ["count"] }, []).total.count, biten);
  assert.equal(MEASURES.find((m) => m.id === "implemented")!.label, "Uygulaması biten");
  assert.equal(MEASURES.find((m) => m.id === "inImplementation")!.label, "Uygulaması süren");
}
// Katılım tablosu ve tanınma rozeti: "Uygulamada" bekleyen öneri uygulanmış sayılmaz.
{
  const u = [{ id: "u1", name: "Ali", role: "employee", active: 1, department: "D", directorate: "M" }] as any;
  const suren = [kayit("f", {}, "Uygulamada")];
  const biten = [kayit("g", {}, "Kazanç girişi")];
  const k1 = participation(suren, u).top[0] as any;
  assert.equal(k1.implemented, 0);
  assert.equal(k1.inProgress, 1);
  assert.equal((participation(biten, u).top[0] as any).implemented, 1);
  const rozet = (ps: any[]) =>
    buildRecognition({ proposals: ps, settings: {} } as any, u, "u1").me.badges.find((b) => b.key === "implemented")!;
  assert.equal(rozet(suren).earned, false, "uygulaması süren öneriye 'Hayata geçti' rozeti verilmez");
  assert.equal(rozet(biten).earned, true);
  assert.match(rozet(biten).desc, /uygulaması bitti/);
}

// ---------------------------------------------------------------------------------------------
// 5) Gecikme takvim günüyle sayılır ve ekranda bu yazar (B6).
{
  const gercek = Date.now;
  Date.now = () => Date.parse("2026-12-15T14:00:00Z"); // Salı 17:00 (TR)
  const p = { status: "Ön değerlendirme", stageAt: "2026-12-11T14:00:00Z" } as any; // Cuma 17:00
  assert.equal(STAGE_TARGET_DAYS["Ön değerlendirme"], 3);
  assert.equal(lateLabel(p), "1 gün gecikti (hedef 3 takvim günü)");
  Date.now = gercek;
}

console.log("yontem-uygunlugu.test.ts: tamam");
