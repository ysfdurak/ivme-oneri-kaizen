// Puan ve ödül hesap izi (denetim GH-010): örnek senaryo, kriter değişikliğinde eski puanın korunması,
// geriye dönük yeniden hesap, eşik sınırları ve kuruş paylaştırması.
import assert from "node:assert/strict";
import { scoreTotal } from "../lib/definitions";
import { buildReward, pickRule, rewardTraceOk, shares } from "../lib/rewards";

// 1) Örnek senaryo: 3 kriter (ağırlık 50/30/20), 5'lik ölçek; değerler 5,3,1 → (1·50 + 0,6·30 + 0,2·20)/100 = %72.
const v1 = { scale: 5, criteria: [{ name: "Etki", weight: 50 }, { name: "Uygulanabilirlik", weight: 30 }, { name: "Yaygınlaştırma", weight: 20 }] } as any;
assert.equal(scoreTotal([5, 3, 1], v1), 72);
// Yuvarlama sınırı: 71,5 → 72 (Math.round, yarım yukarı); belgeyle aynı.
const yarim = { scale: 4, criteria: [{ name: "a", weight: 1 }, { name: "b", weight: 1 }] } as any;
assert.equal(scoreTotal([3, 2], yarim), 63); // (0,75+0,5)/2 = 62,5 → 63

// 2) Kriterler sonradan değişse de saklanan puan kendi kopyasından aynı çıkar (geriye dönük hesap).
const saklanan = { values: [5, 3, 1], total: 72, scale: 5, criteria: v1.criteria.map((c: any, i: number) => ({ ...c, value: [5, 3, 1][i] })) };
const v2 = { scale: 10, criteria: [{ name: "Etki", weight: 70 }, { name: "Maliyet", weight: 30 }] } as any;
assert.notEqual(scoreTotal([5, 3], v2), 72, "yeni kriterlerle farklı sonuç");
assert.equal(scoreTotal(saklanan.values, { scale: saklanan.scale, criteria: saklanan.criteria } as any), saklanan.total, "saklanan kopyadan aynı");

// 3) Ödül: eşik tam sınırda kural uygulanır (>=), bir altında uygulanmaz; kural kopyası kayda yazılır.
const ayar = { enabled: true, split: "equal", rules: [
  { id: "r1", minScore: 80, minNet: 100000, kind: "salary", value: 0.5, label: "Yarım maaş" },
  { id: "r2", minScore: 60, minNet: null, kind: "amount", value: 1000, label: "1.000 ₺" },
] } as any;
const oneri = (score: number, net: number, co: string[] = []) => ({ id: "KZ-0007", author: "a", coAuthors: co, score: { total: score, valid: true }, gain: { approved: true, valid: true, annualSaving: net, cost: 0, items: [] } }) as any;
assert.equal(pickRule({ score: { total: 60, valid: true }, gain: undefined } as any, ayar).rule?.id, "r2");
assert.equal(pickRule({ score: { total: 59, valid: true }, gain: undefined } as any, ayar).rule, null);
assert.equal(pickRule({ score: { total: 80, valid: false }, gain: undefined } as any, ayar).rule, null, "geçersiz puan ödül almaz");
const r = buildReward(oneri(72, 0, ["b", "c"]), ayar, "2026-12-01T10:00:00Z")!;
assert.equal(r.ruleSnapshot?.id, "r2");
assert.equal(r.ruleSnapshot?.index, 1);
assert.deepEqual(r.recipients.map((x) => x.value), [333.34, 333.33, 333.33], "kuruş paylaştırma: toplam 1.000");
assert.equal(Math.round(r.recipients.reduce((a, x) => a + x.value, 0) * 100), 100000);
assert.deepEqual(rewardTraceOk(r, 3), { ok: true, reason: "" });
// Kurallar sonradan değişse de kayıt kendi kopyasıyla doğrulanır.
ayar.rules[1].value = 5000;
assert.deepEqual(rewardTraceOk(r, 3), { ok: true, reason: "" });
// Bozulmuş kayıt (eşik altı puan) yakalanır.
assert.equal(rewardTraceOk({ ...r, basis: { score: 50, net: 0 } }, 3).ok, false);
assert.deepEqual(shares("gift", 0, ["a", "b"], "equal").map((x) => x.value), [0, 0]);

console.log("Scoring trace passed: example scenario, rounding boundary, frozen criteria, reward thresholds, rule snapshot, cent split.");
