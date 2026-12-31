// Kuralların tam sınırı (31 Aralık 2026, bozma testi: tests/bozma.json). Bu kurallar kodda bozulunca bütün takım yeşil
// kalıyordu. Her blok, adındaki kural bozulunca kırmızı olur.
import assert from "node:assert/strict";
import { applyCommand } from "../lib/workflow";
import { initialState, DEMO_USERS } from "../lib/seed";
import { STAGES } from "../lib/model";
import { buildReward, pickRule, type RewardSettings } from "../lib/rewards";
import { gainCheckDate, gainCheckDue } from "../lib/gain-check";

const users: any[] = DEMO_USERS.map((u: any) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1 }));
const by = (id: string) => users.find((u) => u.id === id)!;
const admin = users.find((u) => u.role === "admin")!;
let s: any;
const call = (b: any, u: any, us = users) => applyCommand(s, b, u, us) as any;
const yeni = (u: any, ek: any = {}, us = users) => {
  const id = call({ action: "create", title: "Rampa kapısı perdesi", problem: "Kışın soğuk giriyor.", solution: "Şerit perde takılsın.", operation: "Mal Kabul", ...ek }, u, us);
  return s.proposals.find((p: any) => p.id === id);
};
const kazanc = { amount: 100000, cost: 0, period: "Yıllık", type: "Parasal", explanation: "Ölçüm raporu", approved: true, valid: true, by: "kazanc", previous: [] };
const kur = () => { s = initialState(); s.rewards = []; };

// Aynı kişide kalan yönlendirme (bölüm düzeltme) hak harcamaz, başkasına geçen harcar.
{
  kur();
  const [a, b] = s.matrix;
  b.pre = a.pre;
  const p = yeni(by("calisan"), { operation: a.operation });
  assert.equal(p.owner, a.pre);
  call({ action: "forward", id: p.id, operation: b.operation, reason: "Yanlış bölüm" }, by(a.pre));
  assert.equal(p.operation, b.operation);
  assert.equal(p.forwards || 0, 0);
}
// Karar üste geçerken önerinin sahibi olan müdür atlanır.
{
  kur();
  const on = s.matrix.find((r: any) => r.operation === "Mal Kabul").pre;
  const us = users.map((u) => (u.id === on ? { ...u, manager: "mudur" } : u));
  const p = yeni(us.find((u) => u.id === "mudur"), { coAuthors: [on] }, us);
  assert.deepEqual([p.author, p.coAuthors], ["mudur", [on]]);
  assert.ok(![on, "mudur"].includes(p.owner), "karar öneriyi yazan müdüre düştü: " + p.owner);
}
// Onaylı kazanç yokken puan verilmez; kişi kendi önerisini puanlayamaz.
{
  kur();
  const p = yeni(by("calisan"));
  const puanlayan = s.matrix.find((r: any) => r.operation === "Mal Kabul").score;
  Object.assign(p, { status: STAGES[6], owner: puanlayan, evaluator: "operasyon", gain: { ...kazanc, approved: false } });
  const puan = { action: "score", id: p.id, values: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] };
  assert.throws(() => call(puan, by(puanlayan)), /onaylı kazanç gerekli/);
  p.gain.approved = true;
  assert.throws(() => call(puan, by(puanlayan)), /Her ölçüt/, "onaylı kazançta sıra ölçütlere gelir");
  p.author = puanlayan;
  assert.throws(() => call(puan, by(puanlayan)), /Kendi verdiğin/);
}
// İptal edilen önerinin bekleyen ödülü de iptal olur.
{
  kur();
  const p = yeni(by("calisan"));
  s.rewards = [{ id: "OD-1", proposalId: p.id, status: "Onay bekliyor", recipients: [] }, { id: "OD-2", proposalId: "başka", status: "Onay bekliyor", recipients: [] }];
  call({ action: "cancel", id: p.id, reason: "Kapı değişecek" }, admin);
  assert.deepEqual(s.rewards.map((r: any) => r.status), ["İptal edildi", "Onay bekliyor"]);
}
// Kazanç onayına geri alınan önerinin onayı düşer, kazanç bilgisi durur.
{
  kur();
  const p = yeni(by("calisan"));
  Object.assign(p, { status: STAGES[7], lastActiveStage: STAGES[6], owner: "", evaluator: "operasyon", gain: { ...kazanc } });
  call({ action: "rollback", id: p.id, target: STAGES[5], reason: "Hesap yeniden bakılacak" }, admin);
  assert.deepEqual([p.status, p.gain.approved, p.gain.valid], [STAGES[5], false, true]);
}
// Ödül: tam eşik kazanç yeter, bir lira eksiği yetmez; onaysız kazanç sayılmaz; aynı kişi iki pay almaz.
{
  const ayar: RewardSettings = { enabled: true, split: "equal", rules: [{ id: "r", minScore: 0, minNet: 100000, kind: "amount", value: 1000, label: "Ödül" }] };
  const oneri = (gain: any) => ({ id: "KZ-1", author: "a", coAuthors: ["a", "b"], score: { total: 80, valid: true, table: 2 }, gain }) as any;
  assert.equal(pickRule(oneri(kazanc), ayar).rule?.id, "r");
  assert.equal(pickRule(oneri({ ...kazanc, amount: 99999 }), ayar).rule, null);
  assert.equal(pickRule(oneri({ ...kazanc, approved: false }), ayar).rule, null);
  assert.deepEqual(buildReward(oneri(kazanc), ayar, "2026-12-31")!.recipients, [{ userId: "a", value: 500 }, { userId: "b", value: 500 }]);
}
// Kazanç kontrolü tam gününde açılır, bir gün önce açılmaz.
{
  const p: any = { author: "a", status: STAGES[7], gain: { ...kazanc, approvedAt: "2026-09-01T09:00:00Z" } };
  const st: any = { settings: { gainCheck: { enabled: true, days: 90, minAmount: 0 } } };
  assert.equal(gainCheckDate(p, st), "2026-11-30");
  assert.equal(gainCheckDue(p, st, users, "2026-11-29"), null);
  assert.equal(gainCheckDue(p, st, users, "2026-11-30")?.days, 0);
}
console.log("Kural sınırları: yönlendirme hakkı, üst karar, puan, ödül eşiği ve payı, iptal, geri alma, kontrol günü.");
