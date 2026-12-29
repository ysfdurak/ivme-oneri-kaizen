// 29 Aralık 2026 kullanıcı kararları (kör test kapanışı): önerene giden e-posta sayısı, iptal haberi, bordro dönemi sınırı.
// Ortak öneren onayı: tests/kararlar-19-aralik.test.ts · Raporlar: tests/rapor-yetkisi.test.ts · adına giriş: tests/kor-test-saha.test.ts
import assert from "node:assert/strict";
import { applyCommand } from "../lib/workflow";
import { initialState, DEMO_USERS } from "../lib/seed";
import { buildMessages } from "../lib/notify";
import { redactProposal, STAGES, todayTR } from "../lib/model";

const users: any[] = DEMO_USERS.map((u: any) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1, manager: "mudur", email: u.id + "@x.test", notify: "instant" }));
const s: any = initialState();
const by = (id: string) => users.find((u) => u.id === id)!;
const call = (b: any, id: string) => applyCommand(s, b, by(id), users) as any;
const get = (id: string) => s.proposals.find((p: any) => p.id === id);
const mails = () => { const e = s._events || []; s._events = []; return buildMessages(e, s.proposals, users, { appUrl: "x" }); };

// 1) Öneren ara aşamalarda e-posta almaz, uygulamaya alınınca alır; yeni sorumlu her aşamada alır.
const id = call({ action: "create", title: "Rampa kapısı perdesi", problem: "Kışın soğuk giriyor.", solution: "Şerit perde tak.", operation: "Mal Kabul" }, "calisan");
assert.ok(mails().some((m) => m.userId === "calisan" && m.subject.includes("Önerin alındı")));
call({ action: "accept", id }, get(id).owner);
let m = mails();
assert.equal(m.filter((x) => x.userId === "calisan").length, 0, "ön değerlendirme geçince önerene e-posta yok");
assert.ok(m.some((x) => x.userId === get(id).owner), "yeni sorumlu haber alır");
call({ action: "accept", id }, get(id).owner);
assert.equal(mails().filter((x) => x.userId === "calisan").length, 0, "kabul edilince de yok, plan henüz başlamadı");
const sorumlu = get(id).owner;
call({ action: "addAction", id, title: "Perdeyi tak", owner: "teknik", due: todayTR() }, sorumlu);
assert.equal(get(id).status, STAGES[3]);
assert.deepEqual(mails().filter((x) => x.userId === "calisan").map((x) => x.subject.includes("uygulamaya alındı")), [true]);

// 2) İptal eden gerekçe yazar; öneren ve bölüm sorumlusu haber alır.
assert.throws(() => call({ action: "cancel", id }, "admin"), /gerekçe/);
call({ action: "cancel", id, reason: "Kapı değişecek" }, "admin");
m = mails().filter((x) => x.subject.includes("Öneri iptal edildi"));
const bolumSorumlusu = s.matrix.find((r: any) => r.operation === "Mal Kabul").operationOwner;
assert.deepEqual(m.map((x) => x.userId).sort(), ["calisan", bolumSorumlusu].sort());
assert.match(m[0].text, /Kapı değişecek/);

// 3) Bordro dönemi en çok bir ay ileri (yıl sonu dahil).
const [y, a] = todayTR().split("-").map(Number);
const ay = (n: number) => new Date(Date.UTC(y, a - 1 + n, 1)).toISOString().slice(0, 7);
const odul = (i: string) => ({ id: i, proposalId: id, status: "Onaylandı", recipients: [] });
s.rewards = [odul("O1"), odul("O2"), odul("O3")];
assert.throws(() => call({ action: "rewardPaid", rewardId: "O1", period: ay(2) }, "admin"), /en çok bir ay ileri/);
call({ action: "rewardPaid", rewardId: "O1", period: ay(1) }, "admin");
call({ action: "rewardPaid", rewardId: "O2", period: ay(0) }, "admin");
call({ action: "rewardPaid", rewardId: "O3", period: ay(-1) }, "admin");

// 4) Ön değerlendirici bölümü ve alanı düzeltir: yönlendirme hakkı harcanmaz, geçmişte görünür.
const id2 = call({ action: "create", title: "Etiket kontrol masası", problem: "Etiketler karışıyor.", solution: "Masa koy.", operation: "Mal Kabul", category: "Kalite" }, "calisan");
const on = get(id2).owner;
assert.throws(() => call({ action: "correct", id: id2, operation: "Toplama" }, "calisan"), /sorumlusunca/);
assert.throws(() => call({ action: "correct", id: id2, operation: "Mal Kabul", category: "Kalite" }, on), /değişiklik yok/);
call({ action: "correct", id: id2, operation: "Toplama", category: "Ergonomi" }, on);
assert.deepEqual([get(id2).operation, get(id2).category, get(id2).forwards, get(id2).owner], ["Toplama", "Ergonomi", undefined, on]);
assert.ok(get(id2).history.some((h: any) => h.text === "Bölüm düzeltildi: Mal Kabul → Toplama"));
assert.throws(() => call({ action: "withdraw", id: id2 }, "calisan"), /değerlendirme başladı/);
assert.throws(() => call({ action: "forward", id: id2, operation: "Toplama", reason: "Aynı bölüm" }, on), /zaten bu bölümde/);
assert.throws(() => call({ action: "transfer", id: id2, owner: on, reason: "Aynı kişi" }, "admin"), /zaten bu kişide/);
assert.throws(() => call({ action: "reject", id: id2, reasonCode: "Mükerrer öneri", reason: "Aynısı var" }, on), /Hangi önerinin/);

// 5) Bölüm sorumlusu tipi seçer; son aksiyon kapanınca birim beklemesi de kapanır.
call({ action: "accept", id: id2, notDuplicate: "Farklı konu" }, on);
assert.throws(() => call({ action: "reject", id: id2, reasonCode: "", reason: "Geç kaldım" }, on), /artık “Bölüm değerlendirmesi”|Yetkiniz yok/);
const bolum = get(id2).owner;
assert.throws(() => call({ action: "accept", id: id2, proposalType: "Olmayan" }, bolum), /tipini listeden/);
call({ action: "accept", id: id2, proposalType: "Süreç geliştirme" }, bolum);
assert.equal(get(id2).proposalType, "Süreç geliştirme");
assert.throws(() => call({ action: "reject", id: id2, reasonCode: "", reason: "İkinci sekme" }, bolum), /başka bir sekme/);
call({ action: "addAction", id: id2, title: "Masayı kur", owner: "teknik", due: todayTR() }, bolum);
call({ action: "supportFlag", id: id2, unit: "IT", selected: true }, bolum);
call({ action: "actionUpdate", id: id2, itemId: get(id2).actions[0].id, status: "Tamamlandı" }, "teknik");
assert.equal(get(id2).status, STAGES[4], "IT işareti öneriyi bekletmez");

// 6) Yaygınlaştırmayı bölüm sorumlusu yazar.
assert.throws(() => call({ action: "spread", id: id2, operations: ["Sevkiyat"] }, "calisan"), /bölüm sorumlusu girer/);
assert.throws(() => call({ action: "spread", id: id2, operations: ["Toplama"] }, bolum), /kendi bölümü dışındaki/);
call({ action: "spread", id: id2, operations: ["Sevkiyat"], note: "İki masa" }, bolum);
assert.deepEqual(get(id2).spread.operations, ["Sevkiyat"]);

// 7) Kazanç: maliyet kalemlerin toplamıdır; parasal değilse yalnız açıklama istenir; müdür değiştirir, giren haber alır.
const giren = get(id2).owner;
assert.throws(() => call({ action: "gain", id: id2, type: "Parasal", period: "Yıllık", amount: 0, cost: 0, explanation: "Sıfır tutar" }, giren), /başka bir tür/);
assert.throws(() => call({ action: "gain", id: id2, type: "Parasal", period: "Yıllık", amount: 100, costItems: { material: -5 }, explanation: "Eksi kalem" }, giren), /Geçerli kazanç/);
call({ action: "gain", id: id2, type: "Parasal", period: "Yıllık", amount: "12000", costItems: { material: "500.5", labor: "250", service: "" }, explanation: "Yılda 400 işlem" }, giren);
assert.deepEqual([get(id2).gain.amount, get(id2).gain.cost, get(id2).gain.costItems], [12000, 750.5, { material: 500.5, labor: 250 }]);
if (get(id2).gain.evaluatorPending) {
  assert.throws(() => call({ action: "gainEdit", id: id2, ...get(id2).gain, amount: 1, reason: "Erken değişiklik" }, get(id2).owner), /son onaydaki müdür/);
  call({ action: "gainApprove", id: id2 }, get(id2).owner);
}
const mudur = get(id2).owner;
mails();
assert.throws(() => call({ action: "gainEdit", id: id2, ...get(id2).gain, amount: 9000, reason: "" }, mudur), /gerekçe/);
assert.throws(() => call({ action: "gainEdit", id: id2, ...get(id2).gain, reason: "Değişmedi ki" }, mudur), /değişiklik yok/);
call({ action: "gainEdit", id: id2, ...get(id2).gain, amount: 9000, reason: "İşlem sayısı 300" }, mudur);
assert.deepEqual([get(id2).gain.amount, get(id2).gain.by, get(id2).gain.previous.at(-1).amount, get(id2).status], [9000, giren, 12000, STAGES[5]]);
assert.ok(mails().some((x) => x.userId === giren && x.subject.includes("müdür tarafından değiştirildi")));
call({ action: "gainReturn", id: id2, reason: "Kanıt ekle" }, mudur);
assert.throws(() => call({ action: "gain", id: id2, ...get(id2).gain }, get(id2).owner), /değişiklik yok/);
call({ action: "gain", id: id2, type: "Zaman", explanation: "Günde 20 dakika" }, get(id2).owner);
assert.deepEqual([get(id2).gain.amount, get(id2).gain.cost, get(id2).gain.type], [0, 0, "Zaman"]);

// 8) Anonim öneride departman da gizlenir; öneren kendisi görür. Acil riskte e-postası olmayan İSG sorumlusu yerine yönetici.
const id3 = call({ action: "create", title: "Mola düzeni", problem: "Molalar çakışıyor.", solution: "Sıralı mola.", operation: "Mal Kabul", anonymous: true }, "calisan");
assert.equal(redactProposal(get(id3), "admin").department, "");
assert.equal(redactProposal(get(id3), "calisan").department, by("calisan").department);
mails();
s.settings = { ...s.settings, safetyOfficer: "teknik" };
const eposta = by("teknik").email;
by("teknik").email = "";
const id4 = call({ action: "create", urgent: true, title: "Kırık korkuluk", problem: "Rampada korkuluk yok.", operation: "Mal Kabul", category: "Verimlilik" }, "calisan");
assert.equal(get(id4).category, "İş güvenliği");
assert.ok(mails().some((x) => x.userId === "admin" && x.subject.includes("ACİL")));
by("teknik").email = eposta;

// 9) Yeni bölüm sorumlusuz gelir: öneri havuzda bekler, yönetici haber alır; sorumlu girilince "Hayır" seçilse de ona geçer.
assert.throws(() => call({ action: "operation", operation: " mal   KABUL " }, "admin"), /Benzersiz/, "harf ve boşluk farkı ayrı bölüm sayılmaz");
call({ action: "operation", operation: "Paketleme  Hattı" }, "admin");
assert.ok(s.operations.includes("Paketleme Hattı"));
mails();
const id5 = call({ action: "create", title: "Bant yüksekliği", problem: "Bant alçak kalıyor.", solution: "Bandı yükselt.", operation: "Paketleme Hattı" }, "calisan");
assert.deepEqual([get(id5).owner, get(id5).status], ["", STAGES[0]]);
assert.ok(mails().some((x) => x.userId === "admin" && x.subject.includes("Sorumlusu olmayan bölüme")));
assert.throws(() => call({ action: "accept", id: id5 }, "on"), /Yetkiniz yok/);
const atama = call({ action: "matrix", operation: "Paketleme Hattı", pre: "on", operationOwner: "operasyon", gain: "kazanc", score: "puan", transfer: false }, "admin");
assert.deepEqual([atama.havuzdan, get(id5).owner], [1, "on"]);
assert.ok(mails().some((x) => x.userId === "on"));

// 10) Kullanılmayan bölüm ve birim silinir, kullanılan silinmez.
assert.throws(() => call({ action: "removeOperation", operation: "Paketleme Hattı" }, "admin"), /1 öneride kullanılan/);
call({ action: "operation", operation: "Yanlış bölüm" }, "admin");
assert.throws(() => call({ action: "removeOperation", operation: "Yanlış bölüm" }, "mudur"), /Yetkiniz yok/);
call({ action: "removeOperation", operation: "Yanlış bölüm" }, "admin");
assert.ok(!s.operations.includes("Yanlış bölüm") && !s.matrix.some((r: any) => r.operation === "Yanlış bölüm"));
assert.throws(() => call({ action: "unit", unit: "ıt" }, "admin") || call({ action: "unit", unit: "IT" }, "admin"), /Benzersiz/);
call({ action: "unit", unit: "Deneme birimi" }, "admin");
call({ action: "removeUnit", unit: "Deneme birimi" }, "admin");
assert.ok(!s.units.includes("Deneme birimi"));

// 11) Bölüm birleştirme geri alınır: bölüm, matris satırı ve öneriler eski yerine döner.
const satir = JSON.stringify(s.matrix.find((r: any) => r.operation === "Paketleme Hattı"));
call({ action: "mergeOperation", from: "Paketleme Hattı", to: "Mal Kabul" }, "admin");
assert.deepEqual([get(id5).operation, s.operations.includes("Paketleme Hattı")], ["Mal Kabul", false]);
assert.throws(() => call({ action: "removeOperation", operation: "Mal Kabul" }, "admin"), /kullanılan/);
call({ action: "undoTransfer", transferId: s.transfers[0].id }, "admin");
assert.deepEqual([get(id5).operation, get(id5).owner], ["Paketleme Hattı", "on"]);
assert.equal(JSON.stringify(s.matrix.find((r: any) => r.operation === "Paketleme Hattı")), satir);

// 12) Lokasyonda harf farkı ikinci kayıt açmaz; izin girince kaç işin kime geçtiği döner.
call({ action: "defineLocations", locations: ["Rampa 3", "rampa  3", "Hat 2"] }, "admin");
assert.deepEqual(s.settings.locations, ["Rampa 3", "Hat 2"]);
call({ action: "leaveSettings", mode: "manager" }, "admin");
const izin = call({ action: "leave", userId: "on", from: todayTR(), to: todayTR() }, "admin");
assert.ok(izin.moved >= 1);
assert.deepEqual(izin.to, ["mudur"]);
console.log("29 Aralık kararları: önerene giden e-postalar, iptal haberi, bordro dönemi sınırı, düzeltme, tip, yaygınlaştırma, kazanç, anonim departman, İSG e-postası: tamam");
