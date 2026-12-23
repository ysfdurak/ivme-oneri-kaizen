// Kazanç kontrolü (kullanıcı kararı 22–23.12.2026): onaylanan kazanç 30/60/90 gün sonra yeniden ölçülür. Kurum
// parametresi, varsayılan kapalı; onaylı kazanç, puan ve ödül değişmez.
import assert from "node:assert/strict";
import { applyCommand } from "../lib/workflow";
import { initialState, DEMO_USERS } from "../lib/seed";
import { buildReminders } from "../lib/notify";
import { gainCheckDate, gainCheckDue, gainCheckOwner, gainCheckSettings } from "../lib/gain-check";
import { nextStep } from "../lib/next-step";
import { approvedGainTotals, canSee, todayTR } from "../lib/model";
import { runTool } from "../lib/mcp-tools";

const users: any[] = DEMO_USERS.map((u: any) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1, manager: "mudur", email: u.id + "@x.test", notify: "instant" }));
const s: any = initialState();
const by = (id: string) => users.find((u) => u.id === id)!;
const admin = users.find((u) => u.role === "admin")!.id;
const call = (b: any, id: string) => applyCommand(s, b, by(id), users) as any;
const day = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const base = s.proposals[0];
/** Komutla girilmiş gibi tamamlanmış öneri: n gün önce onaylandı. */
const done = (id: string, n: number, gain: any = {}, x: any = {}) => {
  const p = { ...structuredClone(base), id, author: "calisan", enteredBy: undefined, coAuthors: [], status: "Tamamlandı", owner: "", evaluator: "operasyon", history: [{ at: day(n), actor: "kazanc", text: "Kazanç girişi → Kazanç onayı" }], score: { total: 70, valid: true },
    gain: { amount: 10000, cost: 0, period: "Aylık", type: "Parasal", before: "10 dk", after: "6 dk", explanation: "rapor", approved: true, valid: true, by: "kazanc", approver: "mudur", approvedAt: day(n), previous: [], ...gain }, ...x };
  s.proposals.push(p);
  return p;
};
const p = done("ONR-9001", 95);
const save = (x: any = {}, who = admin) => call({ action: "gainCheckSettings", enabled: true, days: 90, minAmount: 0, ...x }, who);

// 1) Varsayılan kapalı: iş çıkmaz, komut reddedilir, e-posta gitmez
assert.equal(gainCheckSettings(s).enabled, false);
assert.equal(gainCheckDue(p, s, users), null);
const ok = { action: "gainCheck", id: p.id, result: "Sürüyor", amount: 10000, note: "Son 30 günün raporu." };
assert.throws(() => call(ok, "kazanc"), /kontrol günü gelmedi/);
const mail = () => buildReminders([p], users, { appUrl: "x", settings: s.settings });
assert.equal(mail().length, 0);

// 2) Ayar: yalnız yönetici, geçerli değerler; açılmadan önce onaylananlar girmez
assert.throws(() => save({}, "kazanc"), /yalnızca sistem yöneticisi/);
for (const x of [{ days: 45 }, { days: "" }, { minAmount: -1 }, { minAmount: "" }, { minAmount: "abc" }]) assert.throws(() => save(x), /olmalı/);
save();
assert.equal(s.settings.gainCheck.since, todayTR());
assert.equal(gainCheckDate(p, s), null, "açılmadan önce onaylanan kontrole girmez");
save({ days: 60 });
assert.equal(s.settings.gainCheck.since, todayTR(), "süre değişince başlangıç günü korunur");
s.settings.gainCheck.since = "2020-01-01"; // ayar uzun süredir açık

// 3) Kapsam: süre, tutar, tek seferlik, parasal olmayan, onaysız
save({ days: 90 });
assert.equal(gainCheckDue(p, s, users)!.owner, "kazanc");
assert.equal(gainCheckDue(done("ONR-9002", 80), s, users), null, "günü gelmedi");
assert.ok(gainCheckDate(s.proposals.at(-1), s), "günü belli");
for (const g of [{ period: "Tek seferlik" }, { type: "Kalite", amount: 0 }, { approved: false }, { amount: 0 }]) assert.equal(gainCheckDate(done("X", 95, g), s), null, JSON.stringify(g));
save({ minAmount: 120000 });
assert.ok(gainCheckDue(p, s, users), "aylık 10.000 = ilk yıl 120.000, sınırda dahil");
save({ minAmount: 120001 });
assert.equal(gainCheckDue(p, s, users), null);
save();

// 4) Kime düşer: giren → değerlendiren → onaylayan → yönetici; kimse kendi önerisini ölçmez
assert.equal(gainCheckOwner({ ...p, author: "kazanc" }, users), "operasyon");
assert.equal(gainCheckOwner(p, users.map((u) => (u.id === "kazanc" ? { ...u, active: 0 } : u))), "operasyon");
assert.equal(gainCheckOwner(p, users.map((u) => (["kazanc", "operasyon"].includes(u.id) ? { ...u, active: 0 } : u))), "mudur");
assert.equal(gainCheckOwner({ ...p, gain: { ...p.gain, by: undefined } }, users), "operasyon", "alanı olmayan eski kayıt");
assert.equal(nextStep(p, "kazanc", gainCheckDue(p, s, users)).title, "Kazancı yeniden ölç");
assert.equal(nextStep(p, "calisan", gainCheckDue(p, s, users)).mine, false);
assert.equal(nextStep(p, "kazanc").title, "Sonucu incele", "kontrol yokken eskisi gibi");
const m = mail();
assert.deepEqual(m.map((x) => x.userId), ["kazanc"]);
assert.match(m[0].text, /ONR-9001/);
const mcp = runTool("bekleyen_islerim", {}, structuredClone(s), users, by("kazanc")).then((r: any) =>
  assert.deepEqual(r.kazanc_kontrolleri.map((x: any) => x.oneri), ["ONR-9001"]));

// Gerçek akış: kazancı komutla giren kişi kayda yazılır ve öneri tamamlanınca da kaydı görür; kendi önerisiyse yazılmaz
const flow = (id: string, author: string) => {
  const f = done(id, 95, {}, { status: "Kazanç girişi", owner: "kazanc", author, gain: undefined, score: undefined, history: [] });
  call({ action: "gain", id, amount: 5000, cost: 0, period: "Aylık", type: "Parasal", before: "10", after: "6", explanation: "Süre raporundan hesaplandı." }, "kazanc");
  while (f.status === "Kazanç onayı") call({ action: "gainApprove", id }, f.owner);
  Object.assign(f, { status: "Tamamlandı", owner: "" });
  f.gain.approvedAt = day(95);
  return f;
};
const f1 = flow("ONR-9010", "calisan"), f2 = flow("ONR-9011", "kazanc");
assert.equal(f1.gain.by, "kazanc");
assert.equal(f2.gain.by, undefined);
for (const f of [f1, f2]) {
  const owner = gainCheckDue(f, s, users)!.owner!;
  assert.equal(owner, f === f1 ? "kazanc" : "operasyon");
  assert.ok(canSee(f, by(owner), { users, matrix: s.matrix, org: s.settings?.org }), owner + " kaydı görür");
}
s.proposals = s.proposals.filter((x: any) => x !== f1 && x !== f2);

// 5) Kayıt: yetki, tutarlılık; onaylı kazanç, puan ve ödül değişmez
assert.throws(() => call(ok, "calisan"), /yetkiniz yok/);
for (const [x, re] of [
  [{ result: "Bilmem" }, /Sonucu seçin/], [{ result: "Azaldı", amount: 10000 }, /küçük olmalı/], [{ result: "Sürüyor", amount: 5000 }, /“Azaldı” olmalı/],
  [{ result: "Azaldı", amount: 0 }, /tutarı yazın/], [{ result: "Azaldı", amount: "" }, /tutarı yazın/], [{ note: "kısa" }, /Nasıl ölçtüğünü/],
] as [any, RegExp][]) assert.throws(() => call({ ...ok, ...x }, "kazanc"), re, JSON.stringify(x));
const once = structuredClone({ g: p.gain, sc: p.score, r: s.rewards, t: approvedGainTotals([p]) });
call({ ...ok, result: "Azaldı", amount: 4000 }, "kazanc");
assert.deepEqual([p.gain.check.result, p.gain.check.amount, p.gain.check.by], ["Azaldı", 4000, "kazanc"]);
const { check, ...rest } = p.gain;
assert.deepEqual({ g: rest, sc: p.score, r: s.rewards, t: approvedGainTotals([p]) }, once);
assert.equal(p.status, "Tamamlandı");
assert.equal(gainCheckDue(p, s, users), null, "ikinci kez istenmez");
assert.throws(() => call(ok, "kazanc"), /kontrolü yapıldı/);
assert.equal(mail().length, 0);

// 6) Geri alınan öneride sonuç önceki kayıtta kalır, yeniden onaylanınca yeniden kontrol edilir
call({ action: "rollback", id: p.id, target: "Kazanç onayı", reason: "Tutar yanlış" }, admin);
assert.equal(p.gain.check, undefined);
assert.equal(p.gain.previous.at(-1).check.result, "Azaldı");
// "Kayboldu" tutarı sıfırdır, gönderilen tutar sayılmaz
const k = done("ONR-9003", 95);
call({ ...ok, id: k.id, result: "Kayboldu", amount: 9999 }, admin);
assert.equal(k.gain.check.amount, 0);
// Kapatınca bekleyenler durur
const w = done("ONR-9004", 95);
assert.ok(gainCheckDue(w, s, users));
save({ enabled: false });
assert.equal(gainCheckDue(w, s, users), null);
mcp.then(() => console.log("Kazanç kontrolü: tamam"));
