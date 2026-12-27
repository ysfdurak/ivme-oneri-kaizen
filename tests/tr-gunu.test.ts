// K1 (ortak kural, zor veri turu 27 Aralık 2026, bulgu is-uygulamalari-1-01): gün, ay ve yıl sınırı Türkiye saatiyledir.
// UTC 21:30'da (Türkiye 00:30) ayın son günü atılan kayıt SONRAKİ aya, yıl sonunda sonraki yıla sayılır; UTC 20:30'daki kayıt
// aynı ayda kalır. Rapor oluşturucu, liste süzgeci ve MCP araçları aynı işlevi (lib/model.ts › trGunuIso) kullanır.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { trGunuIso } from "../lib/model";
import { DEFAULT_CONFIG, runReport, dayOf } from "../lib/report-builder";
import { listeSuz } from "../lib/liste";
import { runTool } from "../lib/mcp-tools";
import { migrateState } from "../lib/migrate";
import { initialState } from "../lib/seed";
import { trGunu } from "../lib/ortak-zaman.mjs";
import { anYaz, gunYaz, setLocale } from "../lib/i18n";

const SONRA = "2026-12-31T21:30:00.000Z"; // Türkiye: 1 Ocak 2027 00:30
const ONCE = "2026-12-31T20:30:00.000Z"; // Türkiye: 31 Aralık 2026 23:30
const AY_SONRA = "2026-09-30T21:30:00.000Z"; // Türkiye: 1 Ekim 2026 00:30 (ay ve çeyrek sınırı)
const AY_ONCE = "2026-09-30T20:30:00.000Z"; // Türkiye: 30 Eylül 2026 23:30

// 1) Yardımcı: an metni → Türkiye günü. Yalnız gün taşıyan eski kayıt ("2026-12-31") olduğu gibi kalır.
assert.equal(trGunuIso(SONRA), "2027-01-01");
assert.equal(trGunuIso(ONCE), "2026-12-31");
assert.equal(trGunuIso(AY_SONRA), "2026-10-01");
assert.equal(trGunuIso(AY_ONCE), "2026-09-30");
assert.equal(trGunuIso("2026-12-31"), "2026-12-31", "yalnız gün taşıyan kayıt kaymaz");
assert.equal(trGunuIso("2026-12-31T23:59:59.999Z"), "2027-01-01");
assert.equal(trGunuIso("2026-12-31T20:59:59.999Z"), "2026-12-31", "sınırdan 1 ms önce");
assert.equal(trGunuIso("2026-12-31T21:00:00.000Z"), "2027-01-01", "sınır anı yeni günündür");
assert.equal(trGunuIso(""), "");
assert.equal(trGunuIso(undefined), "");
assert.equal(trGunuIso(SONRA), trGunu(Date.parse(SONRA)), "ortak-zaman.mjs ile aynı gün");

// Ekrandaki gün de aynı gündür; tarayıcının ya da sunucunun saat dilimine bağlı değildir (CI UTC'de, test ayrıca
// TZ=America/New_York ile denendi).
setLocale("tr");
assert.equal(gunYaz(SONRA), "01.01.2027");
assert.equal(gunYaz(ONCE), "31.12.2026");
assert.equal(gunYaz("2026-12-31"), "31.12.2026", "yalnız gün taşıyan kayıt");
assert.equal(anYaz(SONRA), "01.01.2027 00:30:00", "saatli gösterim de Türkiye saati");
setLocale("en");
assert.match(anYaz(SONRA), /^1 Jan 2027, 00:30$/);
setLocale("tr");

// 2) Rapor oluşturucu: üç tarih esası × ay, çeyrek, yıl kırılımı × yıl ve ay süzgeci.
const oneri = (id: string, an: string): any => ({
  id, title: id, author: "k1", owner: "k1", department: "Depo", directorate: "Lojistik", operation: "Sevkiyat", category: "Kalite",
  status: "Tamamlandı", created: an, stageAt: an, due: "", actions: [], support: [], history: [], attachments: [], comments: [],
  gain: { amount: 100000, cost: 0, period: "Yıllık", type: "Parasal", approved: true, valid: true, approvedAt: an },
});
const ps = [oneri("KZ-1", SONRA), oneri("KZ-2", ONCE), oneri("KZ-3", AY_SONRA), oneri("KZ-4", AY_ONCE)];
const ayar = (x: any) => ({ ...DEFAULT_CONFIG, year: "", month: "", status: "all", limit: 0, measures: ["count", "gross"], sortBy: "label", ...x });
const satir = (x: any) => runReport(ps, ayar(x), []).rows.map((r) => [r.key, r.values.count]);
for (const dateBasis of ["created", "gainApproved", "completed"] as const) {
  assert.equal(dayOf(ps[0], dateBasis), "2027-01-01", dateBasis);
  assert.deepEqual(
    satir({ dateBasis, groupBy: "month" }).sort(),
    [["2026-09", 1], ["2026-10", 1], ["2026-12", 1], ["2027-01", 1]],
    dateBasis + ": ay kırılımı Türkiye ayına göre",
  );
  assert.deepEqual(satir({ dateBasis, groupBy: "quarter" }).sort(), [["2026-Q3", 1], ["2026-Q4", 2], ["2027-Q1", 1]], dateBasis + ": çeyrek");
  assert.deepEqual(satir({ dateBasis, groupBy: "year" }).sort(), [["2026", 3], ["2027", 1]], dateBasis + ": yıl");
  // Yıl süzgeci: 1 Ocak 2027 00:30'daki öneri 2027 raporundadır, 2026 raporunda değildir.
  assert.deepEqual(satir({ dateBasis, year: "2027", groupBy: "month" }), [["2027-01", 1]], dateBasis + ": 2027 süzgeci");
  assert.deepEqual(satir({ dateBasis, year: "2026", groupBy: "none" }), [["all", 3]], dateBasis + ": 2026 süzgeci");
  // Ay süzgeci: 1 Ekim 00:30 ekimdedir; 30 Eylül 23:30 eylüldedir.
  assert.deepEqual(satir({ dateBasis, year: "2026", month: "10", groupBy: "none" }), [["all", 1]], dateBasis + ": ekim");
  assert.deepEqual(satir({ dateBasis, year: "2026", month: "9", groupBy: "none" }), [["all", 1]], dateBasis + ": eylül");
  assert.deepEqual(satir({ dateBasis, year: "2026", month: "12", groupBy: "none" }), [["all", 1]], dateBasis + ": aralık");
}
const etiket = runReport(ps, ayar({ dateBasis: "created", year: "2027", groupBy: "month" }), []).rows[0].label;
assert.match(etiket, /2027$/, "ay etiketi 2027: " + etiket);
// Kazanç toplamı da doğru yıla yazılır (yanlış veri riski: kazanç ekranı).
assert.equal(runReport(ps, ayar({ dateBasis: "gainApproved", year: "2027", groupBy: "none" }), []).rows[0].values.gross, 100000);
assert.equal(runReport(ps, ayar({ dateBasis: "gainApproved", year: "2026", groupBy: "none" }), []).rows[0].values.gross, 300000);

// 3) Öneri listesinin tarih süzgeci (her gün 00:00-03:00 arası kayıt önceki güne düşüyordu).
const suz = (f: any) => ps.filter(listeSuz(f, "k1", (x) => x)).map((p) => p.id).sort();
assert.deepEqual(suz({ from: "2027-01-01" }), ["KZ-1"]);
assert.deepEqual(suz({ from: "2026-12-31", to: "2026-12-31" }), ["KZ-2"]);
assert.deepEqual(suz({ to: "2026-09-30" }), ["KZ-4"]);
assert.deepEqual(suz({ from: "2026-10-01", to: "2026-10-01" }), ["KZ-3"]);
// Sunucudaki süzgeç (arşiv sayfası) aynı günü keser: SQL metni UTC gününü kesmez. Davranışı tests/buyuk-veri.integration.cjs
// gerçek veritabanında listeSuz ile satır satır karşılaştırır.
const arsiv = readFileSync(new URL("../lib/veri/arsiv.ts", import.meta.url), "utf8");
assert.doesNotMatch(arsiv, /substr\(tarih,1,10\)/, "arşiv süzgeci UTC gününü kesmez");
// SQL sonucunun ekrandaki süzgeçle aynı olduğu beş saat diliminde tests/saat-dilimi.test.ts içinde ölçülür.

// 4) MCP araçları: gönderim, hareket ve yorum tarihleri; kazanç özetinin başlangıç ve bitiş süzgeci.
(async () => {
  const users: any[] = JSON.parse(readFileSync(new URL("../lib/vitrin/users.json", import.meta.url), "utf8"));
  const admin = users.find((u) => u.username === "admin")!;
  const s = migrateState(initialState(), users);
  const ornek = s.proposals[0];
  const mcp = (id: string, an: string): any => ({
    ...structuredClone(ornek), id, status: "Tamamlandı", created: an, stageAt: an, anonymous: false,
    history: [{ at: an, actor: admin.id, text: "işlem" }], comments: [{ at: an, actor: admin.id, text: "yorum" }],
    gain: { amount: 1000, cost: 0, period: "Tek seferlik", type: "Parasal", approved: true, valid: true, approvedAt: an, before: "x", after: "y" },
  });
  s.proposals = [mcp("KZ-2027-9001", SONRA), mcp("KZ-2026-9002", ONCE)];
  const d1: any = await runTool("oneri_detayi", { id: "KZ-2027-9001" }, s, users, admin);
  assert.equal(d1.gonderim, "2027-01-01");
  assert.equal(d1.son_hareketler[0].tarih, "2027-01-01");
  assert.equal(d1.yorumlar[0].tarih, "2027-01-01");
  const d2: any = await runTool("oneri_detayi", { id: "KZ-2026-9002" }, s, users, admin);
  assert.equal(d2.gonderim, "2026-12-31");
  assert.equal(d2.son_hareketler[0].tarih, "2026-12-31");
  const ozet = async (a: any) => ((await runTool("kazanc_ozeti", a, s, users, admin)) as any).oneri_sayisi;
  assert.equal(await ozet({}), 2);
  assert.equal(await ozet({ baslangic: "2027-01-01" }), 1, "1 Ocak 00:30'da onaylanan kazanç 2027'dedir");
  assert.equal(await ozet({ bitis: "2026-12-31" }), 1, "31 Aralık 23:30'da onaylanan 2026'dadır");
  assert.equal(await ozet({ baslangic: "2026-12-31", bitis: "2026-12-31" }), 1);

  // 5) Kaynakta an metnini doğrudan kesen yer kalmadı (yeni eklenen de buraya takılır).
  for (const f of ["lib/report-builder.ts", "lib/liste.ts", "lib/mcp-tools.ts", "app/rewards-page.tsx", "app/report-builder.tsx"]) {
    const k = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.doesNotMatch(k, /(created|approvedAt|stageAt|decidedAt|\.at\)?)\??\.slice\(0, (4|7|10)\)/, f + ": an metni doğrudan kesilmiş");
    assert.doesNotMatch(k, /String\([^)]*(approvedAt|stageAt|\.at)[^)]*\)\.slice\(0, 10\)/, f + ": an metni doğrudan kesilmiş");
  }
  console.log("K1 Türkiye günü: rapor (3 tarih esası × ay, çeyrek, yıl), liste süzgeci, arşiv SQL'i ve MCP tarihleri ay ve yıl sınırında doğru.");
})().catch((e) => { console.error(e); process.exit(1); });
