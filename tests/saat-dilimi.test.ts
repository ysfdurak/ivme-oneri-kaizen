// Kurulumun saat dilimi (IVME_SAAT_DILIMI, 27 Aralık 2026): Türkiye dışındaki kurumda gün, ay ve yıl kurumun saatine göre
// kesilir; ekran, rapor, liste süzgeci ve eski kayıt sorgusu (SQL) aynı günü söyler. Dil etkilemez.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { trGunuIso, todayTR } from "../lib/model";
import { DEFAULT_CONFIG, runReport } from "../lib/report-builder";
import { listeSuz } from "../lib/liste";
import { anYaz, gunYaz, saatNotu, setLocale } from "../lib/i18n";
import { gunAraligi, kurulumSaati, saatDilimi, saatDilimiKur } from "../lib/saat-dilimi.mjs";

const oneri = (id: string, an: string): any => ({
  id, title: id, author: "k1", owner: "k1", department: "Depo", directorate: "L", operation: "S", category: "K", status: "Tamamlandı",
  created: an, stageAt: an, due: "", actions: [], support: [], history: [], attachments: [], comments: [],
  gain: { amount: 1000, cost: 0, period: "Yıllık", type: "Parasal", approved: true, valid: true, approvedAt: an },
});
// New York: kışın UTC-5, yazın UTC-4. Mesai içinde girilen öneri (16:30) Türkiye'de ertesi gündür.
const ps = [
  oneri("mesai", "2026-12-31T21:30:00.000Z"), // NY 31 Aralık 16:30 · Türkiye 1 Ocak 00:30
  oneri("yilbasi", "2027-01-01T05:00:00.000Z"), // NY 1 Ocak 00:00
  oneri("yilsonu", "2027-01-01T04:59:59.999Z"), // NY 31 Aralık 23:59:59
  oneri("yaz", "2026-07-01T03:59:00.000Z"), // NY 30 Haziran 23:59 (yaz saati)
  oneri("gunluk", "2026-12-31"), // yalnız gün taşıyan aktarılmış kayıt
];
const rapor = (x: any) => runReport(ps, { ...DEFAULT_CONFIG, year: "", month: "", status: "all", limit: 0, measures: ["count"], sortBy: "label", dateBasis: "created", ...x } as any, []).rows.map((r) => [r.key, r.values.count]).sort();
const suz = (f: any) => ps.filter(listeSuz(f, "k1", (x) => x)).map((p) => p.id).sort();

assert.ok(saatDilimiKur("America/New_York"));
assert.equal(trGunuIso(ps[0].created), "2026-12-31");
assert.deepEqual(rapor({ groupBy: "month" }), [["2026-06", 1], ["2026-12", 3], ["2027-01", 1]]);
assert.deepEqual(rapor({ groupBy: "year" }), [["2026", 4], ["2027", 1]]);
assert.deepEqual(suz({ from: "2026-12-31", to: "2026-12-31" }), ["gunluk", "mesai", "yilsonu"]);
assert.deepEqual(suz({ to: "2026-06-30" }), ["yaz"]);
for (const [l, gun, an] of [["tr", "31.12.2026", "31.12.2026 16:30:00"], ["en", "31 Dec 2026", "31 Dec 2026, 16:30"]] as const) {
  setLocale(l);
  assert.equal(gunYaz(ps[0].created), gun);
  assert.equal(anYaz(ps[0].created), an);
  assert.equal(gunYaz("2026-12-31"), gun, "yalnız gün taşıyan tarih bir gün geri düşmez");
}
// SQL süzgeci: lib/veri/arsiv.ts'teki ifadenin kendisi çalıştırılır; sonuç ekrandaki süzgeçle aynı olmalı.
const kaynak = readFileSync("lib/veri/arsiv.ts", "utf8");
assert.ok(!/\+3 hours/.test(kaynak), "SQL'de sabit saat farkı yok");
const kalip = /sql: (`CASE WHEN length\(tarih\)[^`]*`)/.exec(kaynak)![1];
const ifade = new Function("uc", "islec", "return " + kalip) as (uc: number, islec: string) => string;
const d = new DatabaseSync(":memory:");
d.exec("CREATE TABLE ws_liste (id TEXT, tarih TEXT)");
for (const p of ps) d.prepare("INSERT INTO ws_liste VALUES (?,?)").run(p.id, p.created);
const sinir = (gun: string, uc: 0 | 1) => new Date(gunAraligi(gun)[uc]).toISOString().slice(0, 19).replace("T", " ");
const sql = (bas: string, bit: string) =>
  (d.prepare(`SELECT id FROM ws_liste WHERE (${ifade(0, ">=")}) AND (${ifade(1, "<=")}) ORDER BY id`).all(sinir(bas, 0), bas, sinir(bit, 1), bit) as any[]).map((r) => r.id);
for (const dilim of ["America/New_York", "Europe/London", "Asia/Kolkata", "Pacific/Auckland", ""]) {
  assert.ok(saatDilimiKur(dilim));
  for (const [a, b] of [["2026-12-31", "2026-12-31"], ["2027-01-01", "2027-01-01"], ["2026-06-30", "2026-07-01"], ["2026-01-01", "2027-12-31"]])
    assert.deepEqual(sql(a, b), suz({ from: a, to: b }), `${dilim || "Türkiye"} ${a}..${b}`);
}
// Boş ayar Türkiye'dir; tanınmayan ad ayarı bozmaz.
assert.equal(saatDilimi(), "Europe/Istanbul");
assert.equal(saatDilimiKur("Londra"), false);
assert.equal(trGunuIso(ps[0].created), "2027-01-01");
assert.equal(todayTR(), new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10));
assert.equal(kurulumSaati(Date.parse("2026-12-27T04:05:00Z")), 7);
// Saat notu yalnız cihaz başka saatteyken görünür.
const yerel = (fark: number) => ({ getTimezoneOffset: () => -fark * 60, valueOf: () => Date.parse("2026-12-27T12:00:00Z") }) as any;
setLocale("en");
assert.equal(saatNotu(yerel(3)), "");
assert.equal(saatNotu(yerel(0)), " · Istanbul time");
saatDilimiKur("America/New_York");
assert.equal(saatNotu(yerel(0)), " · New York time");
setLocale("tr");
saatDilimiKur("");
// Kaynakta sabit saat farkı ya da sabit dilim kalmadı (yeni ekleme yakalansın).
const sabit = execFileSync("git", ["grep", "-lE", "Europe/Istanbul|3 \\* 3600|\\+3 hours|\\+03:00", "--", "app", "lib", "worker"], { encoding: "utf8" }).trim().split("\n").sort();
assert.deepEqual(sabit, ["lib/i18n.ts", "lib/ortak-zaman.mjs", "lib/saat-dilimi.mjs"].filter((f) => sabit.includes(f)), "sabit Türkiye saati: " + sabit);
assert.ok(!/timeZone: "Europe/.test(readFileSync("lib/i18n.ts", "utf8")));
console.log("saat dilimi testi geçti");
