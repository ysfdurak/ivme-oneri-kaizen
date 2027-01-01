// Kör test ön kontrolü (18 Aralık 2026): hata defterindeki kuralların İvme'de bulunan karşılıkları.
// Her bölüm düzeltmeden önceki kodda kırmızıydı.
import assert from "node:assert/strict";
import { migrateState } from "../lib/migrate";
import { initialState, DEMO_USERS } from "../lib/seed";
import { planImport, parseDate, parseNum, applyImport } from "../lib/proposal-import";
import { metniCoz } from "../lib/metin-dosyasi";
import { baslikKatla } from "../lib/baslik";
import { gunYaz, setLocale, translate } from "../lib/i18n";
import { readFileSync } from "node:fs";

const users: any[] = DEMO_USERS.map((u) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1 }));
const s = migrateState(initialState(), users);
const op = s.operations[0];
const author = users.find((u) => u.role === "employee")!.username;
const base = (o: Record<string, any> = {}) => ({
  legacyNo: "E-" + Math.random().toString(36).slice(2, 8),
  created: "12.03.2025",
  title: "Forklift şarj alanı işareti",
  problem: "Şarj alanı karışıyor",
  solution: "Zemin işaretlemesi",
  author,
  operation: op,
  status: "Reddedildi",
  reason: "Mükerrer öneri",
  ...o,
});

// 1. Türkçe Excel CSV'si (Windows-1254): "Ayşe Yılmaz" bozulmadan okunur; UTF-8 dosya da aynen kalır.
{
  const w1254 = Uint8Array.from([0x41, 0x79, 0xfe, 0x65, 0x20, 0x59, 0x31, 0x6c, 0x6d, 0x61, 0x7a]); // "Ayşe Y1lmaz" baytları
  w1254[6] = 0xfd; // ı
  const r = metniCoz(w1254);
  assert.equal(r.text, "Ayşe Yılmaz");
  assert.equal(r.encoding, "windows-1254");
  const u = metniCoz(new TextEncoder().encode("\uFEFFAd;Şükrü Çağlar"));
  assert.equal(u.text, "Ad;Şükrü Çağlar", "UTF-8 BOM düşer, harfler korunur");
  assert.equal(u.encoding, "utf-8");
}

// 2. İngilizce dosyada "1,500" 1500'dür, 1,5 değil; Türkçe yazım değişmez. İki anlamlı tarih tahmin edilmez.
{
  assert.equal(parseNum("1,500", "en"), 1500);
  assert.equal(parseNum("12,500.50", "en"), 12500.5);
  assert.equal(parseNum("12,5", "en"), null, "İngilizcede virgüllü ondalık iki anlamlı: okunmaz, söylenir");
  // İngilizce ekranda Türkçe yazılmış dosya: 12.500,50 sessizce 12,5005, 48.000 sessizce 48 oluyordu (1 Ocak 2027).
  for (const v of ["12.500,50", "1.234,56", "1.234.567,89", "1.234.567", "48.000", "-6.500"]) assert.equal(parseNum(v, "en"), null, v);
  for (const [v, n] of [["48000.5", 48000.5], ["0.500", 0.5], ["12.5", 12.5], ["1,234,567.89", 1234567.89], ["48,000", 48000], ["72", 72]] as const) assert.equal(parseNum(v, "en"), n, v);
  assert.equal(parseNum(12.125, "en"), 12.125, "Excel sayı hücresi yazıma bakılmadan okunur");
  assert.equal(parseNum("1,500"), 1.5, "Türkçede virgül ondalıktır");
  assert.equal(parseNum("48.000"), 48000);
  assert.equal(parseDate("03/04/2025", "en"), null, "ay/gün mü gün/ay mı belli değil");
  assert.equal(parseDate("03/14/2025", "en")!.slice(0, 10), "2025-03-14");
  assert.equal(parseDate("14/03/2025", "en")!.slice(0, 10), "2025-03-14");
  assert.equal(parseDate("03/04/2025")!.slice(0, 10), "2025-04-03", "Türkçede gün/ay");
  const r = planImport([base({ created: "03/04/2025" })], s, users, "en");
  assert.ok(r.errors.some((e) => e.includes("gün ve ay ayırt edilemiyor")), r.errors.join("\n"));
  const trTutar = planImport([base({ created: "2025-03-14", status: "Tamamlandı", reason: "", gainType: "Parasal", gainAmount: "12.500,50", gainPeriod: "Yıllık", gainCost: "6.500", score: "70" })], s, users, "en");
  assert.equal(trTutar.plan.length, 0);
  assert.deepEqual(trTutar.errors.map((e) => translate(e, "en").replace(/^.*?: /, "")), [
    "savings amount could not be read (12.500,50); in English use a comma for thousands and a point for decimals (12,500.50)",
    "cost could not be read (6.500); in English use a comma for thousands and a point for decimals (12,500.50)",
  ]);
  // Plan dile bağlı yazımı çözer: applyImport dili bilmeden doğru tutarı yazar.
  const ok = planImport(
    [base({ legacyNo: "EN-1", created: "2025-03-14", status: "Tamamlandı", reason: "", gainType: "Parasal", gainAmount: "1,500", gainPeriod: "Yıllık", gainCost: "200", score: "70" })],
    s,
    users,
    "en",
  );
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.plan[0].row.gainAmount, 1500);
  const st = structuredClone(s);
  const id = new Map(users.map((u) => [u.username, u.id]));
  const byId = new Map(users.map((u) => [u.id, u]));
  applyImport(st, ok.plan, id, byId as any, "admin", new Date().toISOString(), () => "");
  assert.equal(st.proposals.find((p: any) => p.legacyNo === "EN-1")!.gain!.amount, 1500);
}

// 3. Okunamayan tutar 0 sayılmaz.
{
  const r = planImport(
    [base({ status: "Tamamlandı", reason: "", gainType: "Parasal", gainAmount: "bin lira", gainPeriod: "Yıllık", score: "70" })],
    s,
    users,
  );
  assert.ok(r.errors.some((e) => e.includes("kazanç tutarı okunamadı")), r.errors.join("\n"));
}

// 4. Şablonun örnek satırı gerçek kayıt olmaz.
{
  const r = planImport([base({ legacyNo: "ÖRNEK-2023-118" }), base({ legacyNo: "SAMPLE-2023-118" })], s, users);
  assert.equal(r.plan.length, 0);
  assert.equal(r.errors.filter((e) => e.includes("şablonun örnek satırı")).length, 2);
  const sablon = readFileSync("app/proposal-import.tsx", "utf8");
  assert.ok(!/"ESKI-20|"OLD-20/.test(sablon), "şablon satırları örnek önekiyle işaretli");
  const kullanici = readFileSync("app/user-import.tsx", "utf8");
  assert.ok(/;ornek\.ayse\.yilmaz;/.test(kullanici) && /,sample\.jane\.smith,/.test(kullanici));
  const komut = readFileSync("app/api/command/route.ts", "utf8");
  assert.ok(/isSampleKey\(username\)/.test(komut), "kullanıcı aktarımı örnek satırı reddeder");
  assert.ok(!/b\.rows\.slice\(0, 2000\)/.test(komut), "kullanıcı aktarımı fazla satırı sessizce atmaz");
}

// 5. Uzun metin sessizce kısaltılmaz.
{
  const r = planImport([base({ title: "x".repeat(201) }), base({ problem: "y".repeat(6001) })], s, users);
  assert.ok(r.errors.some((e) => e.includes("başlık 200 karakterden uzun")));
  assert.ok(r.errors.some((e) => e.includes("mevcut durum 6000 karakterden uzun")));
}

// 6. Büyük harfli İngilizce başlık tanınır.
{
  for (const [h, a] of [["EMAIL", "email"], ["E-MAIL", "e-mail"], ["\uFEFFAD SOYAD", "ad soyad"], ["KULLANICI ADI", "kullanıcı adı"], ["MÜDÜRLÜK", "müdürlük"]])
    assert.equal(baslikKatla(h), baslikKatla(a), h);
}

// 7. İngilizce ekranda tarih ay adıyla yazılır.
{
  setLocale("en");
  assert.match(gunYaz("2026-12-08T09:00:00Z"), /Dec/);
  setLocale("tr");
  assert.equal(gunYaz("2026-12-08T09:00:00Z"), "08.12.2026");
}

// 8. Fazla dosya ve tekerlek: arayüz kuralları kaynakta durur (ekran testi tests/ekran/ekran.json → duzen de dener).
{
  const page = readFileSync("app/uygulama.tsx", "utf8");
  assert.ok(page.includes("Eklenmeyen dosyalar"), "fazla dosya adıyla söylenir");
  assert.ok(/sayiAlaniKoru\(\)/.test(page), "sayı alanında tekerlek koruması");
}
console.log("kor-test-on-kontrol: tamam");
