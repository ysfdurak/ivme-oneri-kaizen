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
  assert.equal(canEnterFor(ben, ayniDept), true);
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
for (const f of ["lib/dashboard.ts", "app/page.tsx", "lib/mcp-tools.ts"])
  assert.ok(!readFileSync(f, "utf8").includes("new Date().toISOString().slice(0, 10)"), f + " UTC günü kullanıyor");

// 6. Arama Türkçe ve İngilizce büyük harfte aynı katlamayı kullanır.
{
  const { aramaKatla } = await import("../lib/baslik");
  for (const [a, b] of [["Irsaliye kontrolü", "irsaliye"], ["İRSALİYE", "irsaliye"], ["IŞIK", "ışık"]])
    assert.ok(aramaKatla(a).includes(aramaKatla(b)), a + " / " + b);
  for (const f of ["app/page.tsx", "app/person-picker.tsx"])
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
console.log("kor-test-saha: tamam");
