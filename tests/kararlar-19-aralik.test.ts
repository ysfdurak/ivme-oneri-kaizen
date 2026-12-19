// 19 Aralık 2026 kullanıcı kararları (Tur 2 soruları): ortak önerene eklenen kişiye haber gider ve kişi "Ben yokum"
// diyebilir (B); yeni aksiyonun hedef tarihi bugünden önce olamaz, eski öneri aktarımı muaf (B); vitrinde Puanlama
// sorumlusu rol kartı. Eski kodda: ortak öneren haberdar olmadan ödülü paylaşıyor ve değerlendirici kendi önerisi
// sayılıp karardan çekiliyordu; dünün tarihiyle açılan aksiyon doğduğu an "Gecikti" sayılıyordu.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyCommand } from "../lib/workflow";
import { initialState, DEMO_USERS } from "../lib/seed";
import { buildMessages } from "../lib/notify";
import { todayTR } from "../lib/model";
import { nextStep } from "../lib/next-step";

const users: any[] = DEMO_USERS.map((u: any) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1, manager: "mudur", email: u.id + "@x.test", notify: "instant" }));
const s: any = initialState();
const by = (id: string) => users.find((u) => u.id === id)!;
const call = (b: any, id: string) => applyCommand(s, b, by(id), users) as any;
const get = (id: string) => s.proposals.find((p: any) => p.id === id);
const events = () => { const e = s._events || []; s._events = []; return e; };

// 1) Ortak öneren: haber gider, "Ben yokum" listeden çıkarır
events();
const id = call({ action: "create", title: "Rampa kapısı perdesi", problem: "Kışın soğuk giriyor.", solution: "Şerit perde tak.", operation: "Mal Kabul", coAuthors: ["on", "teknik"] }, "calisan");
const mails = buildMessages(events(), s.proposals, users, { appUrl: "x" });
for (const c of ["on", "teknik"]) {
  const m = mails.find((x) => x.userId === c && x.subject.includes("Ortak öneren olarak eklendin"));
  assert.ok(m, c + " ortak öneren olarak eklendiğini e-postayla öğrenir");
  assert.match(m!.text, /Ben yokum/);
}
assert.equal(nextStep(get(id), "teknik").title, "Ortak öneren misin? Yanıtla", "İşlerim'de soru olarak görünür");
// Ön değerlendirici ortak öneren yazılınca kendi önerisi sayılıyordu; "Ben yokum" deyince listeden çıkar
assert.throws(() => call({ action: "coAuthorAnswer", id, answer: "no" }, "kazanc"), /ortak önerenleri arasında değilsin/, "listede olmayan çıkamaz");
assert.throws(() => call({ action: "coAuthorAnswer", id, answer: "belki" }, "on"), /geçersiz/);
call({ action: "coAuthorAnswer", id, answer: "no" }, "on");
assert.deepEqual(get(id).coAuthors, ["teknik"]);
assert.ok(get(id).history.some((h: any) => /ortak önerenlerden çıktı: /.test(h.text)));
const left = buildMessages(events(), s.proposals, users, { appUrl: "x" });
assert.ok(left.some((m) => m.userId === "calisan" && m.subject.includes("Ortak öneren listeden çıktı")), "önerene haber gider");
// Başkası adına "ben yokum" denemez: komut yalnız oturumdaki kişiyi çıkarır
call({ action: "coAuthorAnswer", id, answer: "yes" }, "teknik");
assert.deepEqual(get(id).coAuthorAck, ["teknik"]);
assert.deepEqual(get(id).coAuthors, ["teknik"], "onaylayan listede kalır");
assert.notEqual(nextStep(get(id), "teknik").title, "Ortak öneren misin? Yanıtla", "onaydan sonra soru kalkar");
// Ödül oluştuktan sonra listeden çıkmak ödülü sessizce değiştirmez
s.rewards = [{ id: "OD-1", proposalId: id, status: "Onay bekliyor", recipients: [] }];
assert.throws(() => call({ action: "coAuthorAnswer", id, answer: "no" }, "teknik"), /ödülü oluşturuldu/);
s.rewards = [];

// 2) Yeni aksiyonun hedef tarihi bugünden önce olamaz; bugün ve ileri olur
// "on" ortak öneren yazıldığı için ön değerlendirme üste gitmişti; kim bekliyorsa o karar verir
call({ action: "accept", id }, get(id).owner);
call({ action: "accept", id }, get(id).owner);
const dun = new Date(Date.parse(todayTR() + "T12:00:00Z") - 86400000).toISOString().slice(0, 10);
const sorumlu = get(id).owner;
const ekle = (due: string) => call({ action: "addAction", id, owner: "operasyon", title: "Perde siparişi " + due, due }, sorumlu);
assert.throws(() => ekle(dun), /bugünden önce olamaz/, "dünün tarihi reddedilir");
assert.throws(() => ekle("2020-01-01"), /bugünden önce olamaz/);
ekle(todayTR());
assert.equal(get(id).actions.length, 1);
// Düzenlemede (gerekçeyle) geçmiş tarih kuralı yok; eski öneri aktarımı addAction'dan geçmez (lib/proposal-import.ts)
const a = get(id).actions[0];
call({ action: "editWork", id, kind: "action", itemId: a.id, title: a.title, owner: "operasyon", due: dun, reason: "Geriye dönük kayıt" }, sorumlu);
assert.equal(get(id).actions[0].due, dun);
assert.ok(!/addAction/.test(readFileSync(new URL("../lib/proposal-import.ts", import.meta.url), "utf8")), "aktarım addAction kuralına bağlı değil");

// 3) Vitrinde Puanlama sorumlusu rol kartı; örnekte Puanlama'da bekleyen öneriler bu kişide
const vitrin = readFileSync(new URL("../lib/vitrin.ts", import.meta.url), "utf8");
assert.match(vitrin, /username: "k16",\s*label: "Puanlama sorumlusu"/);
for (const dil of ["", "en/"]) {
  const vu = JSON.parse(readFileSync(new URL(`../lib/vitrin/${dil}users.json`, import.meta.url), "utf8"));
  const vs = JSON.parse(readFileSync(new URL(`../lib/vitrin/${dil}state.json`, import.meta.url), "utf8"));
  const k16 = vu.find((u: any) => u.username === "k16");
  assert.equal(k16?.role, "score", dil + " k16 puanlama sorumlusu");
  const st = vs.state || vs;
  assert.ok(st.proposals.filter((p: any) => p.status === "Puanlama" && p.owner === k16.id).length >= 1, dil + " rol kartının bekleyen işi var");
}
console.log("19 Aralık kararları: ortak öneren haberi ve 'Ben yokum', yeni aksiyonda geçmiş hedef tarih yok, vitrinde puanlama rolü: tamam");
