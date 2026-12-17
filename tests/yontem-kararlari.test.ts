// Yöntem uygunluğu: kullanıcı kararları (17 Aralık 2026), sürüm 2.2.0.
// Her bölüm kararın somut örneğini sayılarıyla tekrar eder. Bölümler ayrı çalışır ve sonuç tek tek yazılır:
// eski kodda (2.1.0) hepsi KIRMIZI, yeni kodda YEŞİL olmalı. Modüller "* as" ile alınır ki eski kodda olmayan
// bir işlev bütün dosyayı değil yalnız kendi bölümünü düşürsün.
import assert from "node:assert/strict";
import * as D from "../lib/definitions";
import * as M from "../lib/model";
import * as R from "../lib/rewards";
import * as RB from "../lib/report-builder";
import * as T from "../lib/mcp-tools";
import { buildRecognition } from "../lib/recognition";
import { applyCommand } from "../lib/workflow";
import { migrateState } from "../lib/migrate";
import { initialState, DEMO_USERS } from "../lib/seed";

const d: any = D, m: any = M, r: any = R, rb: any = RB, t: any = T;
const sonuc: { ad: string; ok: boolean; hata?: string }[] = [];
async function bolum(ad: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    sonuc.push({ ad, ok: true });
  } catch (e: any) {
    sonuc.push({ ad, ok: false, hata: String(e?.message || e).split("\n")[0].slice(0, 160) });
  }
}
const users: any[] = DEMO_USERS.map((u) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1 }));
const by = (id: string) => users.find((u) => u.id === id)!;
const yeniDurum = () => migrateState(initialState(), users);
const kazanc = (amount: number, period: string, type = "Parasal") => ({
  amount, cost: 0, period, type, approved: true, valid: true, approvedAt: "2026-12-01T10:00:00Z",
});

(async () => {
  // ------------------------------------------------------------------------------------------------
  // K1 · Puan tablosu: tavanlar toplamı 100, en düşük basamak 0, sınıf A–E, ödül sınıfa bağlı.
  await bolum("K1a varsayılan tablo: taban 0, tavan 100, 4-4-4 = 75 (B)", () => {
    const sc = d.scoringOf(null);
    assert.deepEqual(sc.criteria.map((c: any) => c.max), [40, 40, 20], "tavanlar 40/40/20");
    assert.equal(d.scoreTotal([1, 1, 1], sc), 0, "en kötü öneri 0 (eskisi 20)");
    assert.equal(d.scoreTotal([5, 5, 5], sc), 100);
    assert.equal(d.scoreTotal([4, 4, 4], sc), 75, "eskisi 80");
    assert.equal(d.scoreTotal([3, 3, 3], sc), 50, "eskisi 60");
    assert.equal(d.gradeOf(75, sc.grades), "B");
    assert.equal(d.gradeOf(50, sc.grades), "C");
    assert.equal(d.gradeOf(0, sc.grades), "E");
    assert.deepEqual(sc.grades.map((g: any) => g.min), [85, 70, 50, 30, 0]);
  });

  await bolum("K1b tablo doğrulaması: toplam 100, negatif puan, uzun ad, sınıf", () => {
    const tablo = (criteria: any[], extra: any = {}) => ({
      version: 2, criteria, grades: D.DEFAULT_SCORING.grades, badgeGrade: "B", ...extra,
    });
    const iki = (max: number, low = 0) => [{ label: "Az", points: low }, { label: "Çok", points: max }];
    // Hoyrat girişler: tavan toplamı 95, negatif puan, 500 karakterlik ölçüt adı, azalan basamak, boş sınıf.
    assert.throws(() => d.validateScoring(tablo([{ name: "Etki", max: 95, levels: iki(95) }])), /toplamı 100 olmalı \(şu an 95\)/);
    assert.throws(() => d.validateScoring(tablo([{ name: "Etki", max: 100, levels: iki(100, -5) }])), /0 ya da üstü/);
    assert.throws(() => d.validateScoring(tablo([{ name: "Etki", max: 100, levels: [{ label: "a", points: 50 }, { label: "b", points: 20 }, { label: "c", points: 100 }] }])), /artmalı/);
    assert.throws(() => d.validateScoring(tablo([{ name: "Etki", max: 100, levels: iki(90) }])), /tavana eşit/);
    assert.throws(() => d.validateScoring(tablo([{ name: "Etki", max: 100, levels: iki(100) }], { grades: [{ name: "A", min: 50 }, { name: "B", min: 10 }] })), /0 olmalı/);
    assert.throws(() => d.validateScoring({ scale: 5, criteria: [{ name: "Etki", weight: 1 }] }), /puan tablosu/);
    const uzun = "Ö".repeat(500);
    const ok = d.validateScoring(tablo([{ name: uzun, max: 100, levels: iki(100) }]));
    assert.equal(ok.criteria[0].name.length, 60, "ad 60 karakterde kesilir");
  });

  await bolum("K1c eski tanım (ölçek + ağırlık) tabloya çevrilip uyarılır", () => {
    const sc = d.scoringOf({ settings: { scoring: { scale: 5, criteria: [{ name: "Etki", weight: 1 }, { name: "Kalıcılık", weight: 1 }, { name: "Yaygınlık", weight: 1 }] } } });
    assert.equal(sc.converted, true);
    assert.deepEqual(sc.criteria.map((c: any) => c.max), [34, 33, 33]);
    assert.deepEqual(sc.criteria[0].levels.map((l: any) => l.points), [0, 9, 17, 26, 34]);
  });

  await bolum("K1d eski puan değişmez, 'eski tablo' olarak ayrı görünür", () => {
    const eski = { values: [4, 4, 4], total: 80, scale: 5, criteria: [{ name: "Etki", weight: 1, value: 4 }], valid: true };
    const yeni = { table: 2, values: [4, 4, 4], total: 75, grade: "B", valid: true };
    assert.equal(d.isLegacyScore(eski), true);
    assert.equal(d.isLegacyScore(yeni), false);
    assert.equal(d.scoreGrade(eski), "", "eski puan sınıfa girmez");
    assert.equal(d.scoreGrade(yeni), "B");
    // Rapor: sınıf kırılımında eski puan kendi satırında; ortalamalar ayrı.
    const ps: any[] = [
      { id: "1", status: "Tamamlandı", created: "2026-11-01T00:00:00Z", stageAt: "2026-11-05T00:00:00Z", score: eski, author: "a", actions: [], support: [] },
      { id: "2", status: "Tamamlandı", created: "2026-11-01T00:00:00Z", stageAt: "2026-11-05T00:00:00Z", score: yeni, author: "a", actions: [], support: [] },
    ];
    const rep = rb.runReport(ps, { ...rb.DEFAULT_CONFIG, groupBy: "grade", measures: ["count", "avgScore", "avgScoreLegacy"] }, []);
    const satir = Object.fromEntries(rep.rows.map((x: any) => [x.label, x.values.count]));
    assert.deepEqual(satir, { "Eski tablo (sınıfsız)": 1, "Sınıf B": 1 });
    assert.equal(rep.total.avgScore, 75, "eskiden (80 + 75) / 2 = 77,5");
    assert.equal(rep.total.avgScoreLegacy, 80);
  });

  await bolum("K1e rozet sınıfa bağlı (varsayılan B), eski puanda eski kural (80)", () => {
    const s: any = { proposals: [], settings: {} };
    const rozet = (score: any) => {
      s.proposals = [{ id: "1", author: "me", status: "Tamamlandı", created: new Date().toISOString(), stageAt: new Date().toISOString(), score, actions: [], support: [], history: [] }];
      return buildRecognition(s, [{ id: "me", name: "Ben", department: "X", role: "employee" }], "me").me.badges.find((b: any) => b.key === "high")!.earned;
    };
    assert.equal(rozet({ table: 2, total: 75, grade: "B", valid: true }), true, "75 puan B: rozet (eskiden 80 gerekirdi)");
    assert.equal(rozet({ table: 2, total: 69, grade: "C", valid: true }), false);
    assert.equal(rozet({ total: 80, scale: 5, criteria: [], valid: true }), true, "eski tablo 80: verilmiş rozet geri alınmaz");
    s.settings = { scoring: { ...D.DEFAULT_SCORING, badgeGrade: "A" } };
    assert.equal(rozet({ table: 2, total: 75, grade: "B", valid: true }), false, "kurum rozeti A'ya çekerse B almaz");
  });

  await bolum("K1f ödül sınıfa bağlı; eski tablo puanı sınıf şartlı kurala uymaz", () => {
    const rs = { ...R.DEFAULT_REWARD_SETTINGS, enabled: true };
    const ad = (score: any, g = kazanc(150000, "Yıllık")) => r.pickRule({ score, gain: g }, rs, D.DEFAULT_SCORING.grades).rule?.label;
    assert.equal(ad({ table: 2, total: 90, grade: "A", valid: true }), "Yarım maaş ikramiye");
    assert.equal(ad({ table: 2, total: 75, grade: "B", valid: true }), "Başarı ödülü");
    assert.equal(ad({ table: 2, total: 55, grade: "C", valid: true }), "Hediye çeki");
    assert.equal(ad({ total: 90, scale: 5, criteria: [], valid: true }), "Teşekkür belgesi", "eski tablo 90 sınıfsız");
    // Sınıf sınırını kurum değiştirirse kural yeni sınırı izler (A ≥ 95): 90 artık A değil.
    const grades = [{ name: "A", min: 95 }, { name: "B", min: 70 }, { name: "E", min: 0 }];
    assert.equal(r.pickRule({ score: { table: 2, total: 90, valid: true }, gain: kazanc(150000, "Yıllık") }, rs, grades).rule?.label, "Başarı ödülü");
  });

  await bolum("K1g uçtan uca: puan kaydı tabloyla, sınıfı kullanılan sınıf silinemez", () => {
    const s = yeniDurum();
    const call = (b: any, u: any) => applyCommand(s, b, u, users);
    const id = call({ action: "create", title: "Rampa önünde ara stok", problem: "Rampada paletler bekliyor.", solution: "Ara stok alanı.", operation: s.operations[0] }, by("calisan"))!;
    const p: any = s.proposals.find((x) => x.id === id)!;
    const step = (x: any) => call({ id, ...x }, by(p.owner));
    step({ action: "accept" });
    step({ action: "accept" });
    step({ action: "addAction", title: "Zemin çizgisi", owner: "teknik", due: "2026-12-30" });
    step({ action: "start" });
    call({ action: "actionUpdate", id, itemId: p.actions[0].id, status: "Tamamlandı" }, by("teknik"));
    step({ action: "finish", outcome: "implemented" });
    step({ action: "gain", amount: 150000, cost: 0, period: "Yıllık", type: "Parasal", before: "a", after: "b", explanation: "ölçüm açıklaması" });
    // 2.1.0 saha kuralları: kazanç önce değerlendirici, sonra müdür onayıyla (iki adım).
    for (let i = 0; i < 3 && p.status === "Kazanç onayı"; i++) step({ action: "gainApprove" });
    step({ action: "score", values: [5, 5, 3] });
    assert.equal(p.score.total, 90);
    assert.equal(p.score.grade, "A");
    assert.equal(p.score.table, 2);
    assert.deepEqual(p.score.criteria.map((c: any) => c.points), [40, 40, 10]);
    // Ödül kuralı A sınıfını kullanıyor: tablodan A silinemez.
    call({ action: "rewardSettings", settings: { ...R.DEFAULT_REWARD_SETTINGS, enabled: true } }, by("admin"));
    assert.throws(() => call({ action: "defineScoring", scoring: { ...D.DEFAULT_SCORING, grades: D.DEFAULT_SCORING.grades.filter((g) => g.name !== "A"), badgeGrade: "B" } }, by("admin")), /A sınıfını kullanıyor/);
  });

  // ------------------------------------------------------------------------------------------------
  // K2 · Hızlı kaizen: "Zaten uyguladım" → bölüm sorumlusu doğrularsa aksiyon planlama ve uygulama atlanır;
  // kazanç girişi ve müdür onayı zorunlu kalır.
  await bolum("K2 hızlı kaizen: 8 aşama yerine 6, kazanç ve müdür onayı yine zorunlu", () => {
    const s = yeniDurum();
    const call = (b: any, u: any) => applyCommand(s, b, u, users);
    const yeni = (o: any) => call({ action: "create", title: "Raf etiketleri yenilendi", problem: "Etiketler okunmuyordu.", solution: "Yeni etiket bastım.", operation: s.operations[0], ...o }, by("calisan"))!;
    const id = yeni({ alreadyImplemented: true });
    const p: any = s.proposals.find((x) => x.id === id)!;
    const step = (x: any) => call({ id, ...x }, by(p.owner));
    assert.equal(p.alreadyImplemented, true);
    step({ action: "accept" });
    assert.throws(() => step({ action: "accept" }), /yerinde gördünüz mü/, "seçim zorunlu");
    step({ action: "accept", implemented: true });
    assert.equal(p.status, "Kazanç girişi", "aksiyon planlama ve uygulama atlandı");
    assert.ok(p.quickKaizen?.by);
    assert.ok(!p.stageLog.some((l: any) => ["Aksiyon planlama", "Uygulamada"].includes(l.stage)));
    assert.throws(() => step({ action: "gainApprove" }), /yetki/i, "kazanç girmeden onay yok");
    step({ action: "gain", amount: 0, cost: 0, period: "Tek seferlik", type: "Kalite", before: "okunmuyor", after: "okunuyor", explanation: "Sayım hatası ölçümü" });
    assert.equal(p.status, "Kazanç onayı", "müdür onayı atlanmaz");
    for (let i = 0; i < 3 && p.status === "Kazanç onayı"; i++) step({ action: "gainApprove" });
    assert.ok(p.gain.approved, "kazanç onaylı");
    step({ action: "score", values: [3, 3, 2] });
    assert.equal(p.status, "Tamamlandı");
    const gecis = [...new Set([...p.stageLog.map((l: any) => l.stage), p.status])];
    assert.equal(gecis.length, 6, "Ön değ. → Bölüm → Kazanç girişi → Kazanç onayı → Puanlama → Tamamlandı");
    // Doğrulanmayan hızlı kaizen normal akışla ilerler.
    const id2 = yeni({ alreadyImplemented: true, title: "Forklift şarj kablosu askısı", problem: "Şarj kabloları yerde sürünüyor, takılma riski var.", solution: "Duvara askı taktım." });
    const p2: any = s.proposals.find((x) => x.id === id2)!;
    call({ id: id2, action: "accept" }, by(p2.owner));
    call({ id: id2, action: "accept", implemented: false }, by(p2.owner));
    assert.equal(p2.status, "Aksiyon planlama");
    assert.equal(p2.quickKaizen, undefined);
    // Raporda sayılır.
    const rep = rb.runReport(s.proposals.filter((x) => [id, id2].includes(x.id)), { ...rb.DEFAULT_CONFIG, groupBy: "track", measures: ["count", "quickKaizen"] }, users);
    assert.equal(rep.total.quickKaizen, 1);
    assert.deepEqual(Object.fromEntries(rep.rows.map((x: any) => [x.label, x.values.count])), { "Hızlı kaizen": 1, "Normal akış": 1 });
    // Uygulama aşamasına geri alınan hızlı kaizen artık normal akıştadır.
    call({ id, action: "rollback", target: "Aksiyon planlama", reason: "Eksik uygulama" }, by("admin"));
    assert.equal(p.quickKaizen, undefined);
  });

  // ------------------------------------------------------------------------------------------------
  // K3 · Kazanç dönemi şartı: "yalnız yinelenen" kuralı tek seferlik kazanca uygulanmaz; varsayılan "hepsi".
  await bolum("K3 kazanç dönemi: 120.000 tek seferlik ile her yıl 120.000 ayrışır", () => {
    const kurallar = [
      { minGrade: "A", minScore: 0, minNet: 100000, gainPeriod: "recurring", kind: "salary", value: 0.5, label: "Yarım maaş ikramiye" },
      { minGrade: "B", minScore: 0, minNet: null, kind: "amount", value: 5000, label: "Başarı ödülü" },
    ];
    const rs = r.validateRewardSettings({ enabled: true, rules: kurallar }, D.DEFAULT_SCORING.grades);
    const puan = { table: 2, total: 90, grade: "A", valid: true };
    const ad = (g: any) => r.pickRule({ score: puan, gain: g }, rs, D.DEFAULT_SCORING.grades).rule?.label;
    assert.equal(ad(kazanc(120000, "Tek seferlik")), "Başarı ödülü", "eskiden Yarım maaş");
    assert.equal(ad(kazanc(120000, "Yıllık")), "Yarım maaş ikramiye");
    assert.equal(ad(kazanc(10000, "Aylık")), "Yarım maaş ikramiye", "aylık 10.000 × 12 = 120.000 yinelenen");
    // Varsayılan "hepsi": mevcut kurallar aynı davranır.
    const hepsi = r.validateRewardSettings({ enabled: true, rules: kurallar.map((k) => ({ ...k, gainPeriod: undefined })) }, D.DEFAULT_SCORING.grades);
    assert.equal(hepsi.rules[0].gainPeriod, "all");
    assert.equal(r.pickRule({ score: puan, gain: kazanc(120000, "Tek seferlik") }, hepsi, D.DEFAULT_SCORING.grades).rule?.label, "Yarım maaş ikramiye");
    assert.throws(() => r.validateRewardSettings({ rules: [{ ...kurallar[1], gainPeriod: "bazen" }] }), /kazanç dönemi/);
    // Ödül kaydı dönemi ve kural kopyasını taşır; hesap izi tutar.
    const od = r.buildReward({ id: "KZ-1", author: "a", score: puan, gain: kazanc(120000, "Yıllık") }, rs, "2026-12-17T10:00:00Z", D.DEFAULT_SCORING.grades);
    assert.equal(od.basis.period, "Yıllık");
    assert.deepEqual(r.rewardTraceOk(od, 1), { ok: true, reason: "" });
    assert.equal(r.rewardTraceOk({ ...od, basis: { ...od.basis, period: "Tek seferlik" } }, 1).ok, false);
  });

  // ------------------------------------------------------------------------------------------------
  // K4 · İş günü: Cuma 17:00'de aşamaya giren öneri (hedef 3) Salı 17:00'de takvim gününde 1 gün gecikmiş,
  // iş gününde gecikmemiş (2 iş günü). Varsayılan takvim günü.
  await bolum("K4 iş günü: Cuma 17:00 → Salı 17:00 = 4 takvim / 2 iş günü", () => {
    const cuma = "2026-12-11T14:00:00Z"; // 17:00 TR
    const sali = Date.parse("2026-12-15T14:00:00Z");
    assert.equal(m.daysBetween(cuma, sali, "takvim"), 4);
    assert.equal(m.daysBetween(cuma, sali, "is"), 2);
    assert.equal(m.daysBetween(cuma, sali, "is", new Set(["2026-12-14"])), 1, "Pazartesi tatil");
    const gercek = Date.now;
    try {
      Date.now = () => sali;
      const p: any = { status: "Ön değerlendirme", stageAt: cuma };
      D.applyTargetDays({ settings: {} } as any);
      assert.equal(M.overdueDays(p), 1, "varsayılan takvim günü: 1 gün gecikti");
      D.applyTargetDays({ settings: { dayCount: { mode: "is", holidays: [] } } } as any);
      assert.equal(M.overdueDays(p), 0, "iş gününde gecikme yok");
      Date.now = () => Date.parse("2026-12-17T14:00:00Z"); // Perşembe 17:00 → 4 iş günü
      assert.equal(M.overdueDays(p), 1);
      assert.match(M.lateLabel(p), /hedef 3 iş günü/);
    } finally {
      Date.now = gercek;
      D.applyTargetDays({ settings: {} } as any);
    }
    assert.throws(() => d.validateDayCount({ mode: "is", holidays: ["2026-02-30"] }), /geçerli bir tarih/);
    assert.deepEqual(d.validateDayCount({ mode: "is", holidays: ["2027-01-01", "2026-10-29", "2027-01-01"] }).holidays, ["2026-10-29", "2027-01-01"]);
    // Uçtan uca: ayar kaydedilir, denetim kaydı yazılır.
    const s = yeniDurum();
    applyCommand(s, { action: "defineTargetDays", targetDays: { ...M.DEFAULT_TARGET_DAYS }, dayCount: { mode: "is", holidays: ["2027-01-01"] } }, by("admin"), users);
    assert.deepEqual((s.settings as any).dayCount, { mode: "is", holidays: ["2027-01-01"] });
    D.applyTargetDays({ settings: {} } as any);
  });

  // ------------------------------------------------------------------------------------------------
  // K5 · MCP kazanc_ozeti: bölüm ve tür kırılımı aylık/yıllık/tek seferlik ham tutarı toplamaz, ilk yıl kazancını toplar.
  await bolum("K5 MCP kazanc_ozeti: bölüm kırılımı 360.000 (eskiden ham 250.000)", async () => {
    const s = yeniDurum();
    const op = s.operations[0];
    const ornek = (id: string, g: any) => ({ id, title: id, problem: "x", solution: "y", operation: op, category: "Verimlilik", author: "calisan", department: "", directorate: "Lojistik Müdürlüğü", status: "Tamamlandı", owner: "", created: "2026-12-01T00:00:00Z", stageAt: "2026-12-02T00:00:00Z", due: "", actions: [], support: [], history: [], attachments: [], gain: g });
    s.proposals = [
      ornek("KZ-1", kazanc(10000, "Aylık")),
      ornek("KZ-2", kazanc(120000, "Yıllık")),
      ornek("KZ-3", kazanc(120000, "Tek seferlik")),
    ] as any;
    const out: any = await t.runTool("kazanc_ozeti", { baslangic: "2026-12-01" }, s, users, by("admin"));
    const bolumu = out.bolume_gore.find((x: any) => x.ad === op);
    assert.equal(bolumu.ilk_yil_tl, 360000, "aylık × 12 + yıllık + tek seferlik");
    assert.equal(bolumu.tutar_tl, undefined, "karışık ham toplam (250.000) artık yok");
    assert.equal(out.ture_gore.find((x: any) => x.ad === "Parasal").ilk_yil_tl, 360000);
    assert.equal(out.toplam_ilk_yil_tl, 360000);
    assert.equal(out.doneme_gore.find((x: any) => x.ad === "Aylık").tutar_tl, 10000, "dönem kırılımı ham kalır");
    assert.equal(out.doneme_gore.find((x: any) => x.ad === "Aylık").ilk_yil_tl, 120000);
    assert.equal(out.toplam_ilk_yil_tl, M.approvedGainTotals(s.proposals as any).firstYear, "ana sayfa kutusuyla aynı sayı");
  });

  for (const x of sonuc) console.log((x.ok ? "YEŞİL  " : "KIRMIZI") + "  " + x.ad + (x.hata ? "  → " + x.hata : ""));
  if (sonuc.some((x) => !x.ok)) process.exit(1);
  console.log("yontem-kararlari.test.ts: " + sonuc.length + " bölüm geçti");
})();
