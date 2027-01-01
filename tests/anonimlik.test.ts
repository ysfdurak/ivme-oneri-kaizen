// Anonimlik süpürmesi (denetim GH-009): anonim önerenin kimliği yetkisiz rollere hiçbir yüzeyden çıkmamalı.
// Yüzeyler: öneri kopyası (redactProposal), ödül kayıtları, devir kayıtları, durum panosu (kişiye göre),
// rapor oluşturucu, tanınma ekranı. Yetkili olanlar: önerenin kendisi; ödeme için yalnız İK (reward) ödül alıcısını görür.
import assert from "node:assert/strict";
import { ANON, redactProposal, redactSideRecords } from "../lib/model";
import { byOwner } from "../lib/dashboard";
import { DEFAULT_CONFIG, runReport } from "../lib/report-builder";
import { buildRecognition } from "../lib/recognition";

const users: any[] = [
  { id: "u-yazar", name: "Zerrin Gizlioğlu", role: "employee", unit: "Depo", operation: "Sevkiyat", active: true },
  { id: "u-deg", name: "Değer Lendirici", role: "evaluator", unit: "Depo", operation: "Sevkiyat", active: true },
  { id: "u-yon", name: "Sistem Yöneticisi", role: "admin", unit: "BT", operation: "BT", active: true },
  { id: "u-ik", name: "İnsan Kaynakları", role: "reward", unit: "İK", operation: "İK", active: true },
  { id: "u-diger", name: "Diğer Çalışan", role: "employee", unit: "Depo", operation: "Sevkiyat", active: true },
];
const AD = "Zerrin Gizlioğlu";
const p: any = {
  id: "KZ-0042", title: "Rampa ışığı", status: "Tamamlandı", anonymous: true, author: "u-yazar", owner: "u-yazar",
  operation: "Sevkiyat", category: "İSG", created: "2026-10-01", updated: "2026-11-01", completed: "2026-11-01",
  history: [{ at: "2026-10-01", actor: "u-yazar", text: "Öneri verildi" }, { at: "2026-10-05", actor: "u-deg", text: `Kullanıcı devri: ${AD} → Değer Lendirici` }],
  comments: [{ at: "2026-10-02", actor: "u-yazar", text: "ek bilgi" }], actions: [{ id: "a1", owner: "u-yazar", title: "ışık", status: "Tamamlandı" }],
  support: [], attachments: [], coAuthors: [], score: 12,
};
const acik: any = { ...p, id: "KZ-0043", anonymous: false, author: "u-diger", owner: "u-deg", history: [], comments: [], actions: [] };
const state: any = {
  proposals: [p, acik],
  rewards: [{ id: "OD-0042-ab", proposalId: "KZ-0042", created: "2026-11-02", status: "Onay bekliyor", ruleLabel: "Kural", kind: "fixed", total: 500, recipients: [{ userId: "u-yazar", value: 500 }], basis: {} }],
  transfers: [{ id: "T1", at: "2026-10-05", actor: "u-yon", kind: "user", from: "u-yazar", to: "u-deg", reason: "izin notu", changes: [
    { type: "owner", proposalId: "KZ-0042", prev: "u-yazar", next: "u-deg" },
    { type: "owner", proposalId: "KZ-0043", prev: "u-yazar", next: "u-deg" },
  ] }],
};
const sizdi = (v: unknown) => { const t = JSON.stringify(v); return t.includes("u-yazar") || t.includes(AD); };

// 1) Öneri kopyası: değerlendirici, yönetici, İK, diğer çalışan → kimlik yok; önerenin kendisi → var.
for (const v of ["u-deg", "u-yon", "u-ik", "u-diger"]) assert.ok(!sizdi(redactProposal(p, v, AD)), `öneri kopyası sızdı: ${v}`);
assert.ok(sizdi(redactProposal(p, "u-yazar", AD)), "önerenin kendisi kendi kaydını görür");

// 1b) Departman ve müdürlük de gider (1 Ocak 2027): müdürlükte tek departman varsa müdürlük adı da kişiyi bulduruyordu.
{
  const birimli: any = { ...p, department: "Kalite", directorate: "Kalite Müdürlüğü" };
  const g = redactProposal(birimli, "u-yon", AD);
  assert.deepEqual([g.department, g.directorate], ["", ""]);
  assert.equal(redactProposal(birimli, "u-yazar", AD).directorate, "Kalite Müdürlüğü", "önerenin kendisi görür");
  assert.equal(birimli.directorate, "Kalite Müdürlüğü", "gerçek kayıt değişmez: müdürün görme kapsamı sunucuda ondan hesaplanır");
  const r = runReport([g] as any, { ...DEFAULT_CONFIG, groupBy: "directorate" as any }, users);
  assert.deepEqual(r.rows.map((x: any) => x.label), ["Anonim öneriler"]);
}

// 2) Ödül: yalnız İK ve önerenin kendisi alıcıyı görür; yönetici artık görmez (önceden görüyordu).
assert.ok(sizdi(redactSideRecords(state, { id: "u-ik", role: "reward" }).rewards), "İK ödeme için görür");
assert.ok(sizdi(redactSideRecords(state, { id: "u-yazar", role: "employee" }).rewards));
const yon = redactSideRecords(state, { id: "u-yon", role: "admin" });
assert.ok(!sizdi(yon.rewards), "yönetici ödül alıcısını görmemeli");
assert.equal(yon.rewards![0].recipients[0].userId, ANON);
assert.equal(yon.rewards![0].total, 500, "tutar ve durum kalır");

// 3) Devir: yalnız yönetici görür; anonim önerinin değişikliği çıkarılır, diğerleri kalır.
assert.deepEqual(redactSideRecords(state, { id: "u-deg", role: "evaluator" }).transfers, []);
const t = yon.transfers![0] as any;
assert.deepEqual(t.changes.map((c: any) => c.proposalId), ["KZ-0043"]);
assert.equal(t.hiddenChanges, 1);
assert.ok(!JSON.stringify(t).includes("KZ-0042"), "devir kaydı anonim öneriyi önerenle eşleştirmez");

// 4) Pano ve raporlar: anonim öneri kişiye yazılmaz (gizlenmiş kopya üzerinde).
const gorunen = [redactProposal(p, "u-yon", AD), acik];
assert.ok(!sizdi(byOwner(gorunen as any, users)), "durum panosu (kişiye göre)");
const rap = runReport(gorunen as any, { ...DEFAULT_CONFIG, groupBy: "author" as any }, users);
assert.ok(!JSON.stringify(rap).includes(AD), "rapor oluşturucu (kişiye göre)");

// 5) Tanınma: anonim tamamlanan öneri başkasına adla görünmez.
const tan = buildRecognition({ ...state, proposals: gorunen } as any, users as any, "u-diger", new Date("2026-11-20"), 90);
assert.ok(!JSON.stringify(tan).includes(AD), "tanınma ekranı");

// 6) Tanınma: anonim öneri departmanını da ele vermez (1 Ocak 2027): departman sayısı değişmez, toplam değişir.
{
  const kadro: any[] = ["a", "b", "c", "d"].map((id) => ({ id, name: id, department: id === "d" ? "Kalite" : "Depo", role: "employee", active: 1 }));
  const oneri = (o: any) => ({ ...acik, created: "2026-11-01", stageAt: "2026-11-10", status: "Tamamlandı", department: "Depo", coAuthors: [], ...o });
  const bak = (...ps: any[]) => buildRecognition({ ...state, proposals: ps } as any, kadro as any, "d", new Date("2026-11-20"), 90);
  const once = bak(oneri({ id: "1", author: "a" }));
  const sonra = bak(oneri({ id: "1", author: "a" }), oneri({ id: "2", author: "b", anonymous: true }));
  assert.deepEqual(sonra.departments, once.departments, "anonim öneri departman kırılımını değiştirmez");
  assert.deepEqual([once.departments[0].contributors, once.departments[0].completed], [1, 1]);
  assert.deepEqual([sonra.totals.submitted, sonra.totals.participants, sonra.totals.completed], [2, 2, 2], "toplamda sayılır");
  // Aynı kişinin adıyla verdiği öneri de varsa departmanda bir kez sayılır.
  assert.equal(bak(oneri({ id: "1", author: "a" }), oneri({ id: "2", author: "a", anonymous: true })).departments[0].contributors, 1);
}

console.log("Anonymity sweep passed: proposal copy, rewards (HR only), transfers (admin, anon changes removed), dashboard, report builder, recognition.");
