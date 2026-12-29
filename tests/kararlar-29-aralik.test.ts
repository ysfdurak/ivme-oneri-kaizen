// 29 Aralık 2026 kullanıcı kararları (kör test kapanışı): önerene giden e-posta sayısı, iptal haberi, bordro dönemi sınırı.
// Ortak öneren onayı: tests/kararlar-19-aralik.test.ts · Raporlar: tests/rapor-yetkisi.test.ts · adına giriş: tests/kor-test-saha.test.ts
import assert from "node:assert/strict";
import { applyCommand } from "../lib/workflow";
import { initialState, DEMO_USERS } from "../lib/seed";
import { buildMessages } from "../lib/notify";
import { STAGES, todayTR } from "../lib/model";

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
console.log("29 Aralık kararları: önerene giden e-postalar, iptal haberi, bordro dönemi sınırı: tamam");
