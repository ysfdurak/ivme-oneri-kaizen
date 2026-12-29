// Saha kuralları (17 Aralık 2026): öneri yetkisiz ya da yanlış kişide dolaşmaz, kimse kendi önerisine karar vermez,
// "öneri değil" denen kayıt öneri sayılmaz.
import assert from "node:assert/strict";
import { applyCommand } from "../lib/workflow";
import { initialState, DEMO_USERS } from "../lib/seed";
import { NOT_A_PROPOSAL, SAFETY, STAGES, canSee, countsAsProposal, leaveOf, todayTR } from "../lib/model";
import { activeNames, listOf, validateList } from "../lib/definitions";
import { participation } from "../lib/dashboard";
import { buildRecognition } from "../lib/recognition";
import { nextMove, type Place } from "../lib/nav-history";
import { nextStep } from "../lib/next-step";
import { findSimilar } from "../lib/similar";
import { buildMessages, buildReminders } from "../lib/notify";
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
assert.equal(get(id).operation, "Toplama", "karar üste geçse de seçilen bölüm kaybolmaz (kör test, 29 Aralık 2026)");
call({ action: "forward", id, toUser: "on2", reason: "sen bak buna" }, "mudur");
assert.equal(get(id).owner, "on2");
call({ action: "accept", id, notDuplicate: "Farklı konu" }, "on2");
assert.equal(get(id).status, STAGES[1]);
assert.equal(get(id).forwards, undefined, "aşama değişince sayaç sıfırlanır");

// 3) Kendi önerisi: yazana yönlendirilemez; sorumlu yazansa üstüne gider; ortak öneren de karar veremez.
id = yeni("on");
assert.equal(get(id).owner, "mudur", "ön değerlendirici kendi önerisini almaz");
assert.throws(() => call({ action: "forward", id, toUser: "on", reason: "geri al" }, "mudur"), /yazan kişiye/);
id = yeni("calisan", { coAuthors: ["on"] });
assert.equal(get(id).owner, "mudur");
id = yeni("admin");
assert.throws(() => call({ action: "accept", id, notDuplicate: "Farklı konu" }, "admin"), /Kendi verdiğin/);
call({ action: "accept", id, notDuplicate: "Farklı konu" }, "on");
// Anonim: yönlendirme uyarısı ve geçmiş yazanı ele vermez, ama yazan karar veremez.
id = yeni("on", { anonymous: true });
assert.doesNotMatch(JSON.stringify(get(id).history), /öneriyi verdiği/);
call({ action: "forward", id, toUser: "on", reason: "bak notu" }, "mudur");
assert.throws(() => call({ action: "accept", id, notDuplicate: "Farklı konu" }, "on"), /Kendi verdiğin/);
// Tek kişilik ilk kurulum kilitlenmez.
{
  const tek = [{ ...by("admin"), manager: "admin" }];
  const eski = s;
  s = initialState();
  for (const r of s.matrix) Object.assign(r, { pre: "admin", operationOwner: "admin", gain: "admin", score: "admin" });
  const x = call({ action: "create", title: "İlk deneme", problem: "Kurulum denemesi yapılıyor.", solution: "Akışı gör.", operation: s.operations[0] }, "admin", tek);
  call({ action: "accept", id: x, notDuplicate: "Farklı konu" }, "admin", tek);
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

// 7) İşten ayrılan öneren: revizyon sahipsiz kalmaz; ortağı, o da yoksa müdürü tamamlar.
setLocale("tr");
s = initialState();
s.proposals = [];
const ayril = (kim: string) => { by(kim).active = 0; return call({ action: "releaseUser", from: kim }, "admin"); };
const don = (kim: string) => { by(kim).active = 1; };
const r1 = yeni("calisan", { title: "Palet yeri çizgisi" });
const r2 = yeni("calisan", { title: "Forklift park alanı", coAuthors: ["calisan2"] });
const r3 = yeni("calisan", { title: "Kapı perdesi değişimi", anonymous: true });
for (const x of [r1, r2, r3]) call({ action: "revision", id: x, reason: "Ölçüm ekle" }, "on");
const yeniden = yeni("calisan", { title: "Sarf malzeme dolabı" });
assert.deepEqual(ayril("calisan"), { proposals: 3, actions: 0 });
assert.equal(get(r1).owner, "mudur");
assert.equal(get(r2).owner, "calisan2");
assert.equal(get(r3).owner, "operasyon", "anonimde müdür değil bölüm sorumlusu");
assert.doesNotMatch(get(r3).history[0].text, new RegExp(by("calisan").name + "|pasif"), "anonim önerenin ayrıldığı yazılmaz");
call({ action: "resubmit", id: r1, problem: "Ölçüldü, günde 30 dakika kayıp var.", solution: "Çizgi çekilsin." }, "mudur");
assert.equal(get(r1).status, STAGES[0]);
call({ action: "revision", id: yeniden, reason: "Fotoğraf ekle" }, "on");
assert.equal(get(yeniden).owner, "mudur", "ayrılandan sonra istenen revizyon da sahipli");
assert.throws(() => call({ action: "undoTransfer", transferId: s.transfers[0].id }, "admin"), /hâlâ pasif/);
don("calisan");
assert.throws(() => call({ action: "releaseUser", from: "calisan" }, "admin"), /pasif değil/);

// 8) İşten ayrılan değerlendirici ve uygulama sorumlusu: öneri ve aksiyon aynı anda müdüre geçer.
const d1 = yeni("calisan", { title: "Işık sensörü koyalım" });
const d2 = yeni("calisan", { title: "Merdiven kilidi ekleyelim" });
call({ action: "accept", id: d2 }, "on");
call({ action: "accept", id: d2 }, "operasyon");
call({ action: "addAction", id: d2, title: "Kilit al", owner: "operasyon", due: "2099-12-30" }, "operasyon");
const bekleme = get(d1).stageAt;
ayril("on");
assert.equal(get(d1).owner, "mudur");
assert.equal(get(d1).stageAt, bekleme, "bekleme süresi sıfırlanmaz");
assert.throws(() => ayril("operasyon") && call({ action: "releaseUser", from: "admin" }, "calisan"), /Yetkiniz yok/);
assert.equal(get(d2).owner, "mudur");
assert.equal(get(d2).actions[0].owner, "mudur");
assert.ok(s.proposals.every((p: any) => !p.owner || by(p.owner).active), "açık iş pasif kişide kalmaz");
don("on"); don("operasyon");

// 9) Mükerrer: aynı bölümde çok benzer öneri varken gerekçesiz kabul yok; karar saklanır, yeniden sorulmaz.
s.proposals = [];
const m = (title: string, problem: string, solution: string, operation = "Mal Kabul") => yeni("calisan", { title, problem, solution, operation });
const ilk = m("Raf etiketlerinin büyütülmesi", "Raf etiketleri uzaktan okunmuyor, yanlış rafa gidiliyor.", "Etiket yazısını büyütelim.");
const ayni = m("Raf etiketi yazıları büyük olsun", "Etiketler uzaktan okunmadığı için yanlış rafa gidiyoruz.", "Büyük punto etiket basalım.");
const farkli = m("Palet etiketlerinin yeri", "Palet etiketleri farklı yerlere yapıştırılıyor, okutmak zor.", "Etiket sağ üst köşeye yapıştırılsın.");
const baska = m("Raf etiketlerinin büyütülmesi", "Raf etiketleri uzaktan okunmuyor, yanlış rafa gidiliyor.", "Etiket yazısını büyütelim.", "Toplama");
assert.throws(() => call({ action: "accept", id: ayni }, "on"), new RegExp(ilk));
assert.throws(() => call({ action: "accept", id: ayni }, "admin"), /çok benzer/, "yönetici de karar yazar");
call({ action: "accept", id: farkli }, "on");
call({ action: "accept", id: baska }, get(baska).owner);
call({ action: "accept", id: ayni, notDuplicate: "Koridor etiketi için" }, "on");
assert.deepEqual(get(ayni).notDuplicate.of, [ilk]);
call({ action: "rollback", id: ayni, target: STAGES[0], reason: "Geri alındı" }, "mudur");
call({ action: "accept", id: ayni }, get(ayni).owner);
call({ action: "reject", id: ilk, reasonCode: "Kapsam dışı", reason: "Uygun değil" }, "on");
const sonra = m("Raf etiketlerinin büyütülmesi", "Raf etiketleri uzaktan okunmuyor, yanlış rafa gidiliyor.", "Etiket yazısını büyütelim.");
assert.throws(() => call({ action: "accept", id: sonra }, "on"), (e: any) => e.message.includes(ayni) && !e.message.includes(ilk));

// 10) Kazanç: önce değerlendirici, sonra müdürü. Değerlendirici kendisi girdiyse yalnız müdürü.
s = initialState();
s.proposals = [];
const uygula = (title: string) => {
  const x = yeni("calisan", { title });
  for (const [b, k] of [
    [{ action: "accept", notDuplicate: "Farklı konu" }, "on"], [{ action: "accept" }, "operasyon"],
    [{ action: "addAction", title: "Dene bak", owner: "operasyon", due: "2099-12-30" }, "operasyon"],
  ] as any) call({ ...b, id: x }, k);
  call({ action: "actionUpdate", id: x, itemId: get(x).actions[0].id, status: "Tamamlandı" }, "operasyon");
  return x;
};
const kazanc = { action: "gain", amount: 12000, cost: 0, period: "Yıllık", type: "Parasal", before: "100 dk", after: "60 dk", explanation: "Yıllık işlem sayısıyla hesaplandı." };
const k1 = uygula("Kazanç iki onaylı");
call({ ...kazanc, id: k1 }, "kazanc");
assert.equal(get(k1).owner, "operasyon", "ilk onay değerlendiricide");
assert.throws(() => call({ action: "gainApprove", id: k1 }, "mudur"), /Yetkiniz yok/);
call({ action: "gainApprove", id: k1 }, "operasyon");
assert.equal(get(k1).status, STAGES[5]);
assert.equal(get(k1).gain.approved, false, "tek onayla kazanç sayılmaz");
assert.equal(get(k1).owner, "mudur");
call({ action: "gainApprove", id: k1 }, "mudur");
assert.equal(get(k1).status, STAGES[6]);
assert.equal(get(k1).gain.evaluatorApproval.by, "operasyon");
const k2 = uygula("Kazancı değerlendiren girdi");
get(k2).owner = "operasyon";
call({ ...kazanc, id: k2 }, "operasyon");
assert.equal(get(k2).owner, "mudur");
const k3 = uygula("Değerlendiren ayrıldı");
call({ ...kazanc, id: k3 }, "kazanc");
ayril("operasyon");
assert.equal(get(k3).owner, "mudur");
call({ action: "gainApprove", id: k3 }, "mudur");
assert.equal(get(k3).status, STAGES[6], "aynı kişiden ikinci onay istenmez");
don("operasyon");

// 11) Acil risk: öneri sayılmaz, İSG'ye hemen gider, kapatılana kadar her gün hatırlatılır.
const posta = (id: string) => {
  const ev = s._events || [];
  s._events = [];
  return buildMessages(ev.filter((e: any) => e.proposalId === id), s.proposals, users.map((u) => ({ ...u, email: u.id + "@x.y", notify: u.id === "it" ? "off" : "instant" })) as any, { appUrl: "http://x", disabled: ["created", "stage"] });
};
s._events = [];
const a0 = yeni("calisan", { title: "Raf devrilecek", solution: "", urgent: true });
assert.equal(get(a0).status, SAFETY);
assert.equal(get(a0).owner, "");
assert.equal(countsAsProposal(get(a0)), false);
assert.ok(posta(a0).some((m) => m.userId === "admin"), "sorumlu seçilmediyse yöneticilere");
call({ action: "safetySettings", userId: "it" }, "admin");
const a1 = yeni("calisan", { title: "Korkuluk kırık" });
assert.throws(() => call({ action: "safety", id: a1, reason: "Düşme riski" }, "calisan2"), /değerlendirme aşamasında/);
call({ action: "safety", id: a1, reason: "Düşme riski" }, "on");
assert.ok(posta(a1).some((m) => m.userId === "it"), "e-posta tercihi kapalı olsa da gider");
assert.ok(canSee(get(a1), by("it") as any));
const hat = () => buildReminders([get(a1)], users.map((u) => ({ ...u, email: u.id + "@x.y" })) as any, { appUrl: "http://x", disabled: ["overdue", "actionDue"] }).map((x) => x.userId);
assert.deepEqual(hat(), ["it"]);
assert.throws(() => call({ action: "safetyAck", id: a1, reason: "Tamam oldu" }, "on"), /Yetkiniz yok/);
call({ action: "safetyAck", id: a1, reason: "Korkuluk değişti" }, "it");
assert.deepEqual(hat(), []);
assert.ok(posta(a1).some((m) => m.userId === "calisan"), "bildiren sonucu öğrenir");
call({ action: "rollback", id: a0, target: STAGES[0], reason: "Acil değilmiş" }, "mudur");
assert.equal(get(a0).status, STAGES[0]);
assert.equal(get(a0).safety, undefined);

// 12) Başkası adına: öneri çalışanın, giren kişi karar veremez.
// 18.12.2026 saha kararı: yalnız kendi ekibinden biri adına (aynı departman ya da yöneticisi giren kişi).
const calisan2Ekip = { department: calisan2.department, manager: calisan2.manager };
if (by("on").department !== calisan2.department) {
  assert.throws(() => yeni("on", { title: "Başka ekipten", onBehalfOf: "calisan2" }), /kendi ekibinden/);
}
calisan2.manager = "on";
const b1 = yeni("on", { title: "Bilgisayarı olmayan çalışan", onBehalfOf: "calisan2" });
assert.equal(get(b1).author, "calisan2");
assert.equal(get(b1).enteredBy, "on");
assert.equal(get(b1).owner, "mudur", "giren kişi ön değerlendiriciyse karar üstüne gider");
assert.ok(canSee(get(b1), by("on") as any));
assert.throws(() => yeni("on", { onBehalfOf: "calisan2", anonymous: true }), /anonim olamaz/);
assert.throws(() => yeni("on", { onBehalfOf: "yok" }), /aktif kullanıcılardan/);
Object.assign(calisan2, calisan2Ekip);

// 13) İşten ayrılanın ödenmemiş ödülü: İK'ya haber gider, ödül değişmez.
users.push({ ...by("it"), id: "ik", username: "ik", name: "İK Kişisi", role: "reward" });
s.rewards = [{ id: "OD1", proposalId: k1, status: "Onaylandı", recipients: [{ userId: "calisan", value: 500 }], total: 500 }];
s._events = [];
ayril("calisan");
assert.deepEqual(posta(k1).filter((m) => m.eventKey === "reward").map((m) => m.userId), ["ik"]);
assert.equal(s.rewards[0].status, "Onaylandı");
don("calisan");
s.rewards = [];

// 14) İzin: varsayılan bekler; ayar açılınca müdüre geçer.
const bugun = todayTR();
const i1 = yeni("calisan", { title: "İzinde bekleyen öneri" });
call({ action: "leave", from: bugun, to: bugun }, "on");
assert.equal(get(i1).owner, "on");
assert.ok(leaveOf(s, "on"));
assert.equal(get(yeni("calisan", { title: "İzinde gelen yeni öneri" })).owner, "on", "varsayılan: bekler");
assert.throws(() => call({ action: "leave", userId: "on", from: bugun, to: bugun }, "calisan"), /Yetkiniz yok/);
assert.throws(() => call({ action: "leave", from: "2020-01-05", to: "2020-01-06" }, "on"), /geçerli tarihlerle/);
call({ action: "leaveSettings", mode: "manager" }, "admin");
assert.equal(get(i1).owner, "mudur");
assert.equal(get(yeni("calisan", { title: "Ayardan sonra gelen" })).owner, "mudur");
assert.equal(call({ action: "applyLeaves" }, "admin").moved, 0, "ikinci çalıştırma bir şey değiştirmez");
call({ action: "leave", from: "", to: "" }, "on");
assert.equal(get(yeni("calisan", { title: "İzin silindi" })).owner, "on");

// 15) Bölüm birleşti: açık öneriler taşınır, kapalı olan eski adla kalır ve geri alınabilir.
s.matrix.find((r: any) => r.operation === "Toplama").pre = "on2";
const m1 = yeni("calisan", { title: "Taşınacak açık öneri" });
const m2 = yeni("calisan", { title: "Kapanmış eski öneri" });
call({ action: "reject", id: m2, reasonCode: "Diğer", reason: "Uygun değil" }, "on");
assert.throws(() => call({ action: "mergeOperation", from: "Mal Kabul", to: "Mal Kabul" }, "admin"), /devralan bölümü/);
call({ action: "mergeOperation", from: "Mal Kabul", to: "Toplama" }, "admin");
assert.equal(get(m1).operation, "Toplama");
assert.equal(get(m1).owner, "on2");
assert.equal(get(m2).operation, "Mal Kabul");
assert.ok(!s.operations.includes("Mal Kabul") && !s.matrix.some((r: any) => r.operation === "Mal Kabul"));
call({ action: "rollback", id: m2, target: STAGES[0], reason: "Yeniden bakılacak" }, "admin");
assert.equal(get(m2).owner, "on2");
assert.ok(s.proposals.every((p: any) => !p.owner || by(p.owner).active));

// 16) Benzerlik oranı %100'ü geçmez.
assert.ok(findSimilar(get(m1), [{ ...get(m1), id: "kopya" }])[0].score <= 1);
// 17) Revizyonda öneren yalnız metni düzeltir: destek birimi, talep no ve değerlendirme işlemleri yapamaz (kör test).
s = initialState();
s.proposals = [];
const v1 = yeni("calisan", { title: "Revizyona dönen öneri" });
call({ action: "supportFlag", id: v1, unit: "IT", selected: true }, "on");
const birim = get(v1).support[0].id;
call({ action: "revision", id: v1, reason: "Ölçüm ekle" }, "on");
assert.equal(get(v1).owner, "calisan");
for (const b of [
  { action: "supportFlag", unit: "Teknik İşler", selected: true },
  { action: "supportFlag", unit: "IT", selected: false },
  { action: "supportTicket", itemId: birim, ticket: "INC-1" },
  { action: "supportUpdate", itemId: birim, status: "Tamamlandı" },
  { action: "accept" }, { action: "reject", reason: "Olmaz", reasonCode: "Diğer" },
  { action: "forward", toUser: "on2", reason: "bak notu" }, { action: "safety", reason: "Risk notu" },
  { action: "addAction", title: "Dene bak", owner: "calisan", due: "2099-12-30" },
])
  assert.throws(() => call({ ...b, id: v1 }, "calisan"), Error, "öneren yapamamalı: " + b.action);
assert.equal(get(v1).support.length, 1);
call({ action: "resubmit", id: v1, problem: "Ölçüldü, günde 30 dakika kayıp var.", solution: "Çizgi çekilsin." }, "calisan");
assert.equal(get(v1).owner, "on");
call({ action: "supportFlag", id: v1, unit: "Teknik İşler", selected: true }, "on");
// 18) Revizyonda fotoğraf eklenebilir; eskiler silinmez, "sonra" fotoğrafına yer kalır (kör test).
const foto = (n: string) => ({ name: n + ".jpg", data: "data:image/jpeg;base64,AAAA" });
const metin = { problem: "Ölçüldü, günde 30 dakika kayıp var.", solution: "Çizgi çekilsin." };
const f1 = yeni("calisan", { title: "Fotoğraf istenen öneri", attachments: [foto("ilk")] });
call({ action: "revision", id: f1, reason: "Fotoğraf ekleyin." }, "on");
assert.throws(() => call({ action: "resubmit", id: f1, ...metin, attachments: [{ name: "x.exe", data: "data:application/x-msdownload;base64,AAAA" }] }, "calisan"), /PNG/);
assert.equal(get(f1).status, "Revizyon bekliyor", "hatalı dosyada hiçbir şey değişmez");
call({ action: "resubmit", id: f1, ...metin, attachments: [foto("a"), foto("b")] }, "calisan");
assert.deepEqual(get(f1).attachments.map((a: any) => a.name), ["ilk.jpg", "a.jpg", "b.jpg"]);
assert.equal(get(f1).attachments[1].kind, "before");
call({ action: "revision", id: f1, reason: "Bir tane daha" }, "on");
assert.throws(() => call({ action: "resubmit", id: f1, ...metin, attachments: [foto("c"), foto("d"), foto("e")] }, "calisan"), /en fazla 5/);
assert.throws(() => call({ action: "resubmit", id: f1, ...metin }, "calisan"), /değişiklik yok/, "hiçbir şey değişmeden geri gönderilmez (29 Aralık 2026)");
call({ action: "resubmit", id: f1, ...metin, solution: metin.solution + " Fotoğraf gerekmiyor." }, "calisan");
assert.equal(get(f1).attachments.length, 3, "dosyasız revizyon eskisi gibi çalışır");
// Toplam boyut veritabanı satırına (2 MB) sığar; sığmayan dosya açık iletiyle reddedilir.
const buyuk = (n: string) => ({ name: n + ".pdf", data: "data:application/pdf;base64," + "A".repeat(690_000) });
assert.throws(() => yeni("calisan", { title: "Üç büyük belge", attachments: [buyuk("1"), buyuk("2"), buyuk("3")] }), /toplamda çok büyük/);
// 19) "Sonraki adım" yazısı yapılan işi görür: plan varken "plan bekleniyor" denmez (kör test).
const n1 = yeni("calisan", { title: "Sonraki adım yazısı" });
call({ action: "accept", id: n1, notDuplicate: "Farklı konu" }, "on");
call({ action: "accept", id: n1 }, "operasyon");
assert.equal(nextStep(get(n1), "calisan").title, "Aksiyon planı bekleniyor");
call({ action: "addAction", id: n1, title: "Dene bak", owner: "operasyon", due: "2099-12-30" }, "operasyon");
// 20) Başlat / bitir düğmesi ve ara durum yok: aksiyon yazılır, kapatılır, öneri sonraki aşamaya geçer (saha kuralı).
const kapat = (id: string, n: number, kim: string, ek: any = {}) =>
  call({ action: "actionUpdate", id, itemId: get(id).actions[n].id, status: "Tamamlandı", ...ek }, kim);
assert.equal(get(n1).status, "Uygulamada", "ilk aksiyonla uygulama başlar");
assert.equal(nextStep(get(n1), "calisan").title, "Uygulama sürüyor");
assert.equal(nextStep(get(n1), "operasyon").title, "Aksiyonları kapat");
assert.throws(() => kapat(n1, 0, "operasyon", { status: "Devam ediyor" }), /Geçersiz durum/);
call({ action: "addAction", id: n1, title: "İkinci iş", owner: "teknik", due: "2099-12-30" }, "operasyon");
kapat(n1, 0, "operasyon");
assert.equal(get(n1).status, "Uygulamada", "açık aksiyon varken ilerlemez");
(s as any)._events = [];
kapat(n1, 1, "teknik");
assert.equal(get(n1).status, "Kazanç girişi", "son aksiyon kapanınca ilerler");
assert.equal(get(n1).owner, "kazanc", "aksiyonu kim kapatırsa kapatsın iş kazanç sorumlusuna gider");
assert.ok((s as any)._events.some((e: any) => e.type === "stage" && e.to === "Kazanç girişi"), "sorumluya haber gider");
// Yanlış kapatılan aksiyon yeniden açılır, unutulan iş sonradan eklenir: ikisi de uygulamaya döndürür.
assert.throws(() => kapat(n1, 1, "calisan", { status: "Başlamadı" }), /yetkiniz yok/);
assert.throws(() => kapat(n1, 1, "operasyon", { status: "Başlamadı" }), /gerekçe/, "yeniden açmanın nedeni yazılır");
const geri = kapat(n1, 1, "operasyon", { status: "Başlamadı", reason: "Etiketler yanlış basılmış" });
assert.equal(get(n1).status, "Uygulamada");
assert.deepEqual(geri, { status: "Uygulamada", owner: get(n1).owner }, "arayüz sonraki aşamayı ve sorumluyu söyleyebilsin");
assert.ok(get(n1).history.some((h: any) => /yeniden açıldı: .* · Neden: Etiketler yanlış basılmış/.test(h.text)), "neden geçmişe yazılır");
kapat(n1, 1, "teknik");
call({ action: "addAction", id: n1, title: "Unutulan iş", owner: "teknik", due: "2099-12-30" }, "operasyon");
assert.equal(get(n1).status, "Uygulamada");
// Son aksiyon kapanınca bekleyen birim işareti öneriyi tutmaz (29 Aralık 2026 kararı).
call({ action: "supportFlag", id: n1, unit: "IT", selected: true }, "operasyon");
kapat(n1, 2, "teknik");
assert.ok(get(n1).history.some((h: any) => h.text === "IT bekleme işareti kaldırıldı: bütün aksiyonlar kapandı."));
assert.equal(get(n1).status, "Kazanç girişi");
call({ action: "gain", id: n1, amount: 1000, cost: 0, period: "Yıllık", type: "Parasal", before: "a", after: "b", explanation: "ölçüm açıklaması" }, "kazanc");
assert.throws(() => kapat(n1, 0, "operasyon", { status: "Başlamadı" }), /değiştirilemez/, "kazanç girildikten sonra aksiyon açılmaz");
// Hiçbiri yapılamadıysa kendiliğinden ilerlemez; karar sorumlunundur.
const n2 = yeni("calisan", { title: "Yapılamayan iş" });
call({ action: "accept", id: n2, notDuplicate: "Farklı konu" }, "on");
call({ action: "accept", id: n2 }, "operasyon");
call({ action: "addAction", id: n2, title: "Dene bak", owner: "operasyon", due: "2099-12-30" }, "operasyon");
kapat(n2, 0, "operasyon", { status: "Yapılamadı", reason: "Malzeme yok" });
assert.equal(get(n2).status, "Uygulamada");
assert.equal(nextStep(get(n2), "operasyon").title, "Yeni aksiyon ekle ya da uygulanamadı olarak kapat");
// Aksiyonları kapalıyken uygulamaya geri alınan öneri takılı kalmaz.
const n3 = uygula("Geri alınan öneri");
assert.equal(get(n3).status, "Kazanç girişi");
call({ action: "rollback", id: n3, target: "Uygulamada", reason: "Yeniden bakılacak" }, "admin");
assert.equal(nextStep(get(n3), get(n3).owner).title, "Kazanç girişine geç");
call({ action: "finish", id: n3, outcome: "implemented" }, get(n3).owner);
assert.equal(get(n3).status, "Kazanç girişi");
// 21) Geri tuşu (kör test): öneri → benzeri → geri = ilk öneri → geri = liste; kapatılan öneri geri tuşuyla yeniden açılmaz.
{
  const gecmis: Place[] = [];
  let yer = { user: "on", page: "tasks", detail: null as string | null, top: false };
  const isle = (): void => {
    const m = nextMove(gecmis.at(-1), yer);
    if (m.type === "replace") gecmis.splice(-1, 1, m.place);
    if (m.type === "push") gecmis.push(...m.places);
    if (m.type === "back") gecmis.splice(-m.steps);
    if (m.type !== "none") isle();
  };
  const git = (x: Partial<typeof yer>) => { yer = { ...yer, ...x }; isle(); };
  const geri = () => { gecmis.pop(); yer = { ...yer, page: gecmis.at(-1)!.page, detail: gecmis.at(-1)!.detail, top: !!gecmis.at(-1)!.top }; isle(); };
  isle(); git({ top: true }); assert.equal(gecmis.length, 2, "ilk ekranda menü açıkken geri tuşu uygulamadan çıkmaz");
  geri(); assert.deepEqual([yer.page, yer.top, gecmis.length], ["tasks", false, 1]);
  git({ detail: "A" }); git({ top: true }); git({ top: false, detail: null });
  assert.equal(gecmis.length, 1, "pencereyle birlikte öneri de kapanınca adım kalmaz");
  git({ detail: "A" }); git({ detail: "B" });
  geri(); assert.equal(yer.detail, "A", "benzerinden geri: ilk öneri");
  geri(); assert.deepEqual([yer.page, yer.detail], ["tasks", null], "öneriden geri: liste");
  git({ detail: "A" }); git({ detail: "B" }); git({ detail: null });
  assert.equal(gecmis.length, 1, "kapatınca açılış adımları kalmaz");
  git({ page: "list" }); git({ detail: "C" }); git({ detail: null, page: "new" });
  geri(); assert.deepEqual([yer.page, yer.detail], ["list", null]);
  git({ page: "list", detail: "D" }); yer = { user: "mudur", page: "overview", detail: null, top: false }; isle();
  assert.equal(gecmis.at(-1)!.user, "mudur", "başka kullanıcının ekranına dönülmez");
}
console.log("Saha kuralları geçti: yetki, dolaşma, kendi önerisi, sayım, ayrılan kişi, mükerrer, kazanç onayı, acil risk, adına giriş, izin, bölüm birleşmesi.");
