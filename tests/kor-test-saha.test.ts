// Kör test, saha ve yeni kullanıcı turu (18 Aralık 2026). Her bölüm düzeltmeden önceki kodda kırmızıydı.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyCommand } from "../lib/workflow";
import { migrateState } from "../lib/migrate";
import { initialState, DEMO_USERS } from "../lib/seed";
import { canEnterFor, kisiEtiketi } from "../lib/model";
import { DEFAULT_CONFIG, runReport } from "../lib/report-builder";
import { restorePlace } from "../lib/nav-history";

const users: any[] = DEMO_USERS.map((u) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1 }));
const by = (id: string) => users.find((u) => u.id === id)!;

// 1. Başkası adına giriş yalnız kendi ekibinden biri için; sunucu da reddeder.
{
  const ben = by("calisan");
  const ayniDept = { id: "x1", department: ben.department, manager: "", active: 1, role: "employee" };
  const bagli = { id: "x2", department: "Başka", manager: ben.id, active: 1, role: "employee" };
  const baska = { id: "x3", department: "Başka", manager: "", active: 1, role: "employee" };
  // Saha turu: ekipteki değerlendirici ya da yönetici listede çıkmaz (sistemi kendisi kullanır).
  assert.equal(canEnterFor(ben, { ...ayniDept, role: "pre" }), false);
  assert.equal(canEnterFor(ben, { ...ayniDept, role: "manager" }), false);
  assert.equal(canEnterFor(ben, ayniDept), false, "aynı departman yetmez: yalnız ekip lideri (29 Aralık 2026 kararı)");
  assert.equal(canEnterFor(ben, bagli), true);
  assert.equal(canEnterFor(ben, baska), false);
  assert.equal(canEnterFor(ben, { ...ayniDept, active: 0 }), false);
  assert.equal(canEnterFor(ben, { ...ben }), false);
  const us = [...users, { ...by("calisan"), id: "yabanci", username: "yabanci", name: "Yabancı", department: "Uzak Departman", manager: "" }];
  const s = migrateState(initialState(), us);
  assert.throws(
    () => applyCommand(s, { action: "create", title: "Başkası adına deneme", problem: "Sorun var burada", solution: "Çözüm", operation: s.operations[0], onBehalfOf: "yabanci" }, by("calisan"), us),
    /kendi ekibinden/,
  );
}

// 2. Puanlanmış öneri yokken ortalama puan 0 değil, hesaplanamadı (null); sıralamada sona gider.
{
  const ps: any[] = [
    { id: "A", status: "Tamamlandı", operation: "Depo", author: "calisan", created: "2026-10-01T09:00:00Z", stageAt: "2026-10-05T09:00:00Z", history: [], actions: [], support: [], score: { total: 40, scale: "v2" } },
    { id: "B", status: "Tamamlandı", operation: "Sevkiyat", author: "calisan", created: "2026-10-01T09:00:00Z", stageAt: "2026-10-05T09:00:00Z", history: [], actions: [], support: [] },
  ];
  const r = runReport(ps, { ...DEFAULT_CONFIG, year: "", month: "", status: "completed", groupBy: "operation" as any, measures: ["avgScore"], sortBy: "avgScore" } as any, users);
  const sevk = r.rows.find((x) => x.label === "Sevkiyat")!;
  assert.equal(sevk.values.avgScore, null, "puanı olmayan grubun ortalaması yok");
  assert.equal(r.rows.at(-1)!.label, "Sevkiyat", "hesaplanamayan sona");
  const ekran = readFileSync("app/report-builder.tsx", "utf8");
  assert.ok(/n === null \|\| n === undefined\s*\?\s*"—"/.test(ekran), "ekran null için — yazar");
}

// 3. Aynı adlı iki kişi süzgeçte ayırt edilir.
{
  const us = [
    { id: "m1", name: "Mehmet Özkan", department: "Depo Operasyonları" },
    { id: "m2", name: "Mehmet Özkan", department: "Montaj" },
    { id: "a", name: "Ayşe Kaya", department: "Montaj" },
  ];
  assert.equal(kisiEtiketi(us[0], us), "Mehmet Özkan · Depo Operasyonları");
  assert.equal(kisiEtiketi(us[2], us), "Ayşe Kaya");
}

// 4. Sayfa yenilenince aynı kullanıcının ekranı ve önerisi geri açılır; başka kullanıcıda açılmaz.
{
  const kayit = { user: "u1", page: "reports", detail: "KZ-1", depth: 1 };
  assert.deepEqual(restorePlace(kayit, { user: "u1", page: "overview", detail: null }), { page: "reports", detail: "KZ-1" });
  assert.equal(restorePlace(kayit, { user: "u2", page: "overview", detail: null }), null);
  assert.equal(restorePlace(undefined, { user: "u1", page: "overview", detail: null }), null);
}

// 5. "Bugün" Türkiye saatiyle: gecikme ve aksiyon tarihi UTC günüyle hesaplanmaz.
for (const f of ["lib/dashboard.ts", "app/uygulama.tsx", "lib/mcp-tools.ts"])
  assert.ok(!readFileSync(f, "utf8").includes("new Date().toISOString().slice(0, 10)"), f + " UTC günü kullanıyor");

// 6. Arama Türkçe ve İngilizce büyük harfte aynı katlamayı kullanır.
{
  const { aramaKatla } = await import("../lib/baslik");
  for (const [a, b] of [["Irsaliye kontrolü", "irsaliye"], ["İRSALİYE", "irsaliye"], ["IŞIK", "ışık"]])
    assert.ok(aramaKatla(a).includes(aramaKatla(b)), a + " / " + b);
  for (const f of ["app/uygulama.tsx", "app/person-picker.tsx"])
    assert.ok(readFileSync(f, "utf8").includes("aramaKatla"), f);
}
// 7. Demoda "Ekip lideri" rolü var ve ekibinde adına öneri girebileceği en az üç çalışan bulunur (TR ve EN).
{
  assert.ok(/username: "ekip\.lideri"/.test(readFileSync("lib/vitrin.ts", "utf8")), "vitrin rol düğmesi");
  for (const f of ["lib/vitrin/users.json", "lib/vitrin/en/users.json"]) {
    const us = JSON.parse(readFileSync(f, "utf8"));
    const lider = us.find((u: any) => u.username === "ekip.lideri");
    assert.ok(lider, f);
    assert.ok(us.filter((u: any) => canEnterFor(lider, u)).length >= 3, f + ": ekip lideri için en az 3 kişi");
  }
}
// 8. Demo geçmişi: farklı adımlar aynı saniyeye düşmez, sıra korunur, saatler mesaiye yakın (TR 06–19).
for (const f of ["lib/vitrin/state.json", "lib/vitrin/en/state.json"]) {
  const st = JSON.parse(readFileSync(f, "utf8"));
  let gece = 0,
    toplam = 0;
  for (const p of st.proposals) {
    const gecis = p.history.filter((h: any) => / → /.test(h.text)).map((h: any) => h.at);
    assert.equal(new Set(gecis).size, gecis.length, f + " " + p.id + ": iki geçiş aynı anda");
    const at = p.history.map((h: any) => h.at);
    assert.deepEqual(at, [...at].sort().reverse(), f + " " + p.id + ": geçmiş sırası");
    for (const h of p.history) {
      toplam++;
      const saat = (new Date(h.at).getUTCHours() + 3) % 24;
      if (saat < 6 || saat > 19) gece++;
    }
  }
  assert.ok(gece / toplam < 0.03, f + ": mesai dışı kayıt oranı " + gece + "/" + toplam);
}

// 9. Demo sıfırlaması tam gün kaydırır: kayıtların saati, sıfırlamanın yapıldığı saate göre değişmez.
{
  const src = readFileSync("lib/vitrin.ts", "utf8");
  const body = src.slice(src.indexOf("export function rebase"), src.indexOf("\n}\n", src.indexOf("export function rebase")) + 3);
  const rebase = new Function("DAY", body.replace("export function rebase", "return function rebase").replace(/: string|: number|\?: string/g, ""))(86400000);
  const out = JSON.parse(rebase(JSON.stringify({ a: "2026-01-10T09:15:00.000Z" }), "2026-01-01T16:00:00.000Z", Date.parse("2026-01-11T00:00:00.000Z")));
  assert.equal(out.a, "2026-01-19T09:15:00.000Z", "saat korunur, kayıt gelecekte kalmaz");
}

// 10. Öneri listesi: tarih görünür; çalışanda gereksiz süzgeç ve dışa aktarım yok; sıfır sayılı süzgeç gösterilmez.
{
  const page = readFileSync("app/uygulama.tsx", "utf8");
  assert.ok(page.includes('className="card-date"') && page.includes("{date(p.created)}"), "listede gönderim tarihi");
  assert.ok(/\{!isEmployee && \(\s*<button\s[\s\S]{0,500}Excel'e aktar/.test(page), "çalışanda CSV yok");
  assert.ok(/\{!isEmployee && \(\s*<button\s+className=\{"secondary " \+ \(filters/.test(page), "çalışanda Filtreler yok");
  assert.ok(page.includes("sıfır sayılı süzgeçler gösterilmez"), "boş süzgeç gizli");
  // 27 Aralık 2026: satır başına Date.now() eşit bekleyenleri rastgele sıralıyordu.
  assert.ok(!/wait: [^\n]*Date\.now/.test(page), "bekleme sırası o anki saate bağlı değil");
}
// 11. Demo verisi tutarlı (saha 18.12.2026): öneriler tekil; destek birimi aksiyonun içeriğinden; bölüm sorumlusu
// süreç geliştirmeci, kazancı da o girer; onun müdürü bölümün bağlı olduğu müdürlüğün müdürüdür.
{
  const yukle = (d: string) => ({
    s: JSON.parse(readFileSync(`lib/vitrin/${d}state.json`, "utf8")),
    u: JSON.parse(readFileSync(`lib/vitrin/${d}users.json`, "utf8")) as any[],
  });
  const tr = yukle(""), en = yukle("en/");
  for (const { s } of [tr, en]) {
    const t = s.proposals.map((p: any) => p.title);
    assert.equal(new Set(t).size, t.length, "aynı başlıkla iki öneri yok");
  }
  const DESTEK: Record<string, string> = {};
  for (const f of ["scripts/test-verisi/destek.ts", "scripts/test-verisi/katalog-ek.ts"]) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/"([^"]+)": "(IT|Teknik İşler|Satın Alma)"/g)) DESTEK[m[1]] = m[2];
    for (const m of src.matchAll(/\["([^"]+)", "[^"]+", "(IT|Teknik İşler|Satın Alma)"\]/g)) DESTEK[m[1]] = m[2];
  }
  const onEk: Record<string, RegExp> = { IT: /^INC-/, "Teknik İşler": /^İE-2026-/, "Satın Alma": /^SAT-/ };
  let n = 0;
  for (const p of tr.s.proposals)
    for (const d of p.support || []) {
      n++;
      const acik = p.actions.find((a: any) => !["Tamamlandı", "Yapılamadı"].includes(a.status));
      assert.ok(acik, p.id + ": destek bekleyen öneride açık aksiyon var");
      assert.equal(d.unit, DESTEK[acik.title], p.id + ": " + acik.title + " için destek birimi");
      if (d.ticket) assert.match(d.ticket, onEk[d.unit], p.id + ": talep no ön eki birimin sistemi");
      const e = en.s.proposals.find((x: any) => x.id === p.id);
      assert.equal((e.support || []).length, (p.support || []).length, p.id + ": EN aynı destek kaydı");
    }
  assert.ok(n > 0, "demoda destek bekleyen örnek var");
  for (const { s, u } of [tr, en])
    for (const r of s.matrix) {
      const sorumlu = u.find((x) => x.id === r.operationOwner);
      assert.equal(r.gain, r.operationOwner, r.operation + ": kazancı bölüm sorumlusu girer");
      const mudur = u.find((x) => x.id === sorumlu.manager);
      assert.equal(mudur.directorate, r.directorate, r.operation + ": onaylayan, bölümün müdürlüğünün müdürü");
    }
}
// Kaldırılan "fikre destek" (18.12.2026) hiçbir ekranda önerilmez. Benzer öneri uyarısında kalmıştı (kör test, 25.12.2026).
for (const f of ["app/similar-panel.tsx", "app/uygulama.tsx", "lib/i18n/en.json"])
  assert.ok(!/destekleyebilirsin|you can support it/i.test(readFileSync(f, "utf8")), f + ": kaldırılan fikre destek anlatılıyor");
console.log("kor-test-saha: tamam");
