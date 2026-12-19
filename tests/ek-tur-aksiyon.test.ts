// Ek tur (19 Aralık 2026, bölüm sorumlusu tarayıcı turu): aksiyon planında hedef tarih "0001-01-01" ("01.01.1 Gecikti")
// ve "9999-12-31" kabul ediliyordu; aksiyon adı sınırsızdı (20.000 harf önerinin tek kaydına yazıldı); iş düzenlemede tarih
// biçimi hiç denetlenmiyordu ("yarın" bile yazılabiliyordu).
import assert from "node:assert/strict";
import { applyCommand } from "../lib/workflow";
import { initialState, DEMO_USERS } from "../lib/seed";

const users: any[] = DEMO_USERS.map((u: any) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1, manager: "mudur" }));
const s: any = initialState();
const call = (b: any, id: string) => applyCommand(s, b, users.find((u) => u.id === id)!, users) as any;
const get = (id: string) => s.proposals.find((p: any) => p.id === id);
const id = call({ action: "create", title: "Raf etiketi düzeni", problem: "Etiketler uzaktan okunmuyor.", solution: "Büyük punto kullan.", operation: "Mal Kabul" }, "calisan");
call({ action: "accept", id }, "on");
call({ action: "accept", id }, "operasyon");
const ekle = (b: any) => call({ action: "addAction", id, owner: "operasyon", title: "Etiket bas", due: "2027-01-15", ...b }, "operasyon");

for (const due of ["0001-01-01", "9999-12-31", "2027-02-30", "2027-13-01"])
  assert.throws(() => ekle({ due }), /tarih/, `hedef tarih ${due} reddedilmeli`);
assert.throws(() => ekle({ title: "W".repeat(201) }), /200/, "aksiyon adı 200 harfi aşamaz");
ekle({});
const a = get(id).actions[0];
assert.equal(a.due, "2027-01-15");
for (const due of ["yarın", "9999-12-31", "2027-02-30"])
  assert.throws(
    () => call({ action: "editWork", id, kind: "action", itemId: a.id, title: a.title, owner: "operasyon", due, reason: "tarih kaydı" }, "operasyon"),
    /tarih/,
    `düzenlemede ${due} reddedilmeli`,
  );
assert.throws(
  () => call({ action: "editWork", id, kind: "action", itemId: a.id, title: "W".repeat(201), owner: "operasyon", due: "2027-01-20", reason: "ad değişti" }, "operasyon"),
  /200/,
);
console.log("ek tur aksiyon tarih ve ad sınırı: tamam");
