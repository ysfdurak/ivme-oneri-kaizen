// Saha kuralları (17 Aralık 2026): öneri yetkisiz ya da yanlış kişide dolaşmaz, kimse kendi önerisine karar vermez,
// "öneri değil" denen kayıt öneri sayılmaz.
import assert from "node:assert/strict";
import { applyCommand } from "../lib/workflow";
import { initialState, DEMO_USERS } from "../lib/seed";
import { NOT_A_PROPOSAL, STAGES, countsAsProposal } from "../lib/model";
import { activeNames, listOf, validateList } from "../lib/definitions";
import { participation } from "../lib/dashboard";
import { buildRecognition } from "../lib/recognition";
import { buildReminders } from "../lib/notify";
import { setLocale, translate } from "../lib/i18n";

const base = DEMO_USERS.map((u: any) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1, manager: "mudur" }));
const users: any[] = [...base, { ...base.find((u) => u.id === "on")!, id: "on2", username: "on2", name: "İkinci Ön" }];
const by = (id: string) => users.find((u) => u.id === id)!;
let s: any = initialState();
const call = (b: any, id: string, list = users) => applyCommand(s, b, list.find((u) => u.id === id)!, list) as any;
const get = (id: string) => s.proposals.find((p: any) => p.id === id);
const yeni = (kim: string, ek = {}) =>
  call({ action: "create", title: "Raf etiketi düzeni", problem: "Etiketler uzaktan okunmuyor.", solution: "Büyük punto kullan.", operation: "Mal Kabul", ...ek }, kim);

// 1) Yetki: çalışana yönlendirilemez, devredilemez; ön değerlendiriciye olur.
let id = yeni("calisan");
assert.equal(get(id).owner, "on");
const calisan2 = { ...by("calisan"), id: "calisan2", username: "calisan2", name: "Başka Çalışan" };
users.push(calisan2);
assert.throws(() => call({ action: "forward", id, toUser: "calisan2", reason: "bende değil" }, "on"), /yetkisi olan/);
assert.throws(() => call({ action: "transfer", id, owner: "calisan2", reason: "devir" }, "admin"), /yetkisi olan/);
call({ action: "forward", id, toUser: "on2", reason: "bende değil" }, "on");
assert.equal(get(id).owner, "on2");

// 2) Dolaşma: üçüncü yönlendirme üst sorumluya gider, bekleme süresi sıfırlanmaz; yönetici istediğine verebilir.
const stageAt = get(id).stageAt;
call({ action: "forward", id, toUser: "on", reason: "bende değil" }, "on2");
call({ action: "forward", id, toUser: "on2", reason: "bende değil" }, "on");
assert.equal(get(id).owner, "mudur", "üçüncü yönlendirme müdüre");
assert.equal(get(id).stageAt, stageAt);
assert.match(get(id).history[0].text, /2 kez yönlendirildiği/);
call({ action: "undoTransfer", transferId: s.transfers[0].id }, "admin");
assert.equal(get(id).owner, "on");
assert.equal(get(id).forwards, 2, "geri alınan yönlendirme sayılmaz");
call({ action: "forward", id, operation: "Toplama", reason: "bölüm değişsin" }, "on");
assert.equal(get(id).owner, "mudur");
assert.equal(get(id).operation, "Mal Kabul", "üst sorumluya geçerken bölüm değişmez");
call({ action: "forward", id, toUser: "on2", reason: "sen bak" }, "mudur");
assert.equal(get(id).owner, "on2");
call({ action: "accept", id }, "on2");
assert.equal(get(id).status, STAGES[1]);
assert.equal(get(id).forwards, undefined, "aşama değişince sayaç sıfırlanır");

// 3) Kendi önerisi: yazana yönlendirilemez; sorumlu yazansa üstüne gider; ortak öneren de karar veremez.
id = yeni("on");
assert.equal(get(id).owner, "mudur", "ön değerlendirici kendi önerisini almaz");
assert.throws(() => call({ action: "forward", id, toUser: "on", reason: "geri" }, "mudur"), /yazan kişiye/);
id = yeni("calisan", { coAuthors: ["on"] });
assert.equal(get(id).owner, "mudur");
id = yeni("admin");
assert.throws(() => call({ action: "accept", id }, "admin"), /Kendi önerin/);
call({ action: "accept", id }, "on");
// Anonim: yönlendirme uyarısı ve geçmiş yazanı ele vermez, ama yazan karar veremez.
id = yeni("on", { anonymous: true });
assert.doesNotMatch(JSON.stringify(get(id).history), /kendi önerisini/);
call({ action: "forward", id, toUser: "on", reason: "bak" }, "mudur");
assert.throws(() => call({ action: "accept", id }, "on"), /Kendi önerin/);
// Tek kişilik ilk kurulum kilitlenmez.
{
  const tek = [{ ...by("admin"), manager: "admin" }];
  const eski = s;
  s = initialState();
  for (const r of s.matrix) Object.assign(r, { pre: "admin", operationOwner: "admin", gain: "admin", score: "admin" });
  const x = call({ action: "create", title: "İlk deneme", problem: "Kurulum denemesi yapılıyor.", solution: "Akışı gör.", operation: s.operations[0] }, "admin", tek);
  call({ action: "accept", id: x }, "admin", tek);
  assert.equal(get(x).status, STAGES[1]);
  s = eski;
}

// 4) Müdürü olmayan sorumlunun gecikmesi yöneticiye gider.
id = yeni("calisan");
get(id).stageAt = new Date(Date.now() - 40 * 864e5).toISOString();
const kisiler = (m?: string) => users.map((u) => ({ ...u, email: u.id + "@x.y", manager: u.id === "on" ? m : u.manager }));
const alan = (m?: string) => buildReminders([get(id)], kisiler(m) as any, { appUrl: "http://x" }).map((x) => x.userId).sort();
assert.deepEqual(alan("mudur"), ["mudur", "on"]);
assert.deepEqual(alan(undefined), ["admin", "on"]);

// 5) "Öneri değil" sayılmaz; diğer retler sayılır.
s = initialState();
s.proposals = [];
const a = yeni("calisan"), c = yeni("calisan");
call({ action: "reject", id: a, reasonCode: NOT_A_PROPOSAL, reason: "Klima arızası; teknik işlere bildirin." }, "on");
call({ action: "reject", id: c, reasonCode: "Kapsam dışı", reason: "Başka tesisin konusu." }, "on");
assert.equal(countsAsProposal(get(a)), false);
assert.equal(participation(s.proposals, users as any).top[0].count, 1);
const tanima: any = buildRecognition(s, users as any, "calisan");
assert.ok(tanima);
call({ action: "rollback", id: a, target: STAGES[0], reason: "Yeniden bakılacak" }, "mudur");
assert.equal(countsAsProposal(get(a)), true, "geri alınırsa yeniden sayılır");
// Listesini daha önce düzenlemiş kurumda da seçilebilir, silinemez.
s.settings = { ...(s.settings || {}), lists: { rejectReasons: [{ id: "x", name: "Mükerrer öneri", active: true, locked: true }] } };
assert.ok(activeNames(s, "rejectReasons").includes(NOT_A_PROPOSAL));
assert.throws(() => validateList("rejectReasons", [{ id: "x", name: "Mükerrer öneri" }], listOf(s, "rejectReasons"), []), /silinemez/);

// 6) İngilizce
setLocale("en");
assert.equal(translate("Yönlendirildi: A → B · Karar verilmeden 2 kez yönlendirildiği için karar üst sorumluya geçti · x", "en"), "Routed: A → B · Routed 2 times without a decision, so it passed to the line manager · x");
assert.equal(translate(NOT_A_PROPOSAL, "en"), "Not a proposal (complaint, fault, request)");
console.log("Saha kuralları geçti: yetki, dolaşma, kendi önerisi, yönetici yedeği, öneri sayımı.");
