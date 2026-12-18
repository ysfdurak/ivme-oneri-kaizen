// Vitrin verisini 2.2.0 puan tablosuna geçirir; vitrin verisi her yeniden üretildiğinde uret.ts ardından çalıştırılır.
//   node $(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1) scripts/test-verisi/puan-tablosu-gecisi.ts
//
// Gerçek bir kurumun geçişini taklit eder: demo kurumu tabloyu yakın zamanda değiştirmiş.
//  - En eski 4 tamamlanan önerinin puanı eski formülle (ölçek + ağırlık) kalır: ekranda "eski tablo", sınıfsız.
//    Ödül kayıtlarına dokunulmaz.
//  - Diğer puanlar aynı basamak seçimleriyle (1–5) yeni tabloya taşınır; puan, sınıf, geçmiş satırı ve ödül kaydı
//    (yeni kural seçimiyle) yeniden yazılır. Bu yalnız örnek veride yapılır; kurum verisinde saklanan puan değişmez.
//  - Ödül kuralları varsayılan sınıf kurallarına geçer (etiketler dile göre).
//  - Hızlı kaizen örnekleri: op.lojistik'in (u9) önünde "zaten uyguladım" diyen iki öneri; iki tamamlanmış öneri
//    aksiyon planlama ve uygulama atlanmış hızlı kaizen olur.
import { readFileSync, writeFileSync } from "node:fs";
import { DEFAULT_SCORING, gradeOf, scoreTotal, type Scoring } from "../../lib/definitions";
import { DEFAULT_REWARD_SETTINGS, pickRule, shares } from "../../lib/rewards";
import { SCORING_EN, REWARD_LABELS_EN } from "./veri-en";

const LEGACY_COUNT = 4;
// Örnekler numarayla değil kurala göre seçilir; veri yeniden üretilince betik değiştirilmeden çalışır.
// TR ve EN aynı tohumla üretildiği için iki dilde aynı öneriler seçilir.
const opLojistik = (JSON.parse(readFileSync("lib/vitrin/users.json", "utf8")) as any[]).find(
  (u) => u.username === "op.lojistik",
)!.id;

function convert(file: string, scoring: Scoring, en: boolean) {
  const s = JSON.parse(readFileSync(file, "utf8"));
  const label = (l: string) => (en ? REWARD_LABELS_EN[l] || l : l);
  s.settings.scoring = scoring;
  s.settings.rewards = {
    ...s.settings.rewards,
    rules: DEFAULT_REWARD_SETTINGS.rules.map((r) => ({ ...r, label: label(r.label) })),
  };
  const rs = s.settings.rewards;
  const scored = s.proposals
    .filter((p: any) => p.score && p.status === "Tamamlandı")
    .sort((a: any, b: any) => a.stageAt.localeCompare(b.stageAt));
  const legacy = new Set(scored.slice(0, LEGACY_COUNT).map((p: any) => p.id));
  let switchAt = "";
  const ESKI_AD = en
    ? ["Impact of the improvement", "Sustainability of the change", "Transferability"]
    : ["İyileştirmenin etkisi", "Uygulamanın kalıcılığı", "Yaygınlaştırılabilirlik"];
  for (const p of scored) {
    if (legacy.has(p.id)) {
      switchAt = p.stageAt;
      // Üretici puanı yeni tabloyla verir; en eski dört puan eski formüle (1–5 ölçek, eşit ağırlık) çevrilir.
      if (p.score.table === 2) {
        const values: number[] = p.score.values;
        const total = Math.round((values.reduce((a, b) => a + b, 0) / values.length / 5) * 100);
        p.score = {
          previous: p.score.previous || [],
          values,
          total,
          scale: 5,
          criteria: ESKI_AD.map((name, i) => ({ name, weight: 1, value: values[i] })),
          valid: p.score.valid,
          actor: p.score.actor,
          at: p.score.at,
        };
        for (const h of p.history)
          if (typeof h.text === "string" && h.text.startsWith("Puanlama: "))
            h.text = "Puanlama: " + total + "/100 · " + ESKI_AD.map((n, i) => n + " " + values[i] + "/5").join(", ");
      }
      continue;
    }
    const old = p.score;
    const values: number[] = old.values;
    const total = scoreTotal(values, scoring);
    p.score = {
      previous: old.previous || [],
      table: 2,
      values,
      total,
      grade: gradeOf(total, scoring.grades),
      criteria: scoring.criteria.map((c, i) => ({
        name: c.name,
        max: c.max,
        value: values[i],
        label: c.levels[values[i] - 1].label,
        points: c.levels[values[i] - 1].points,
      })),
      valid: old.valid,
      actor: old.actor,
      at: p.stageAt,
    };
    for (const h of p.history)
      if (typeof h.text === "string" && h.text.startsWith("Puanlama: "))
        h.text =
          "Puanlama: " +
          total +
          "/100 · Sınıf " +
          p.score.grade +
          " · " +
          p.score.criteria.map((c: any) => c.name + " " + c.points + "/" + c.max).join(", ");
    const r = (s.rewards || []).find((x: any) => x.proposalId === p.id);
    if (r) {
      const { rule, score, net, grade, period } = pickRule(p, rs, scoring.grades);
      if (!rule) throw new Error("kural yok: " + p.id);
      const people = r.recipients.map((x: any) => x.userId);
      Object.assign(r, {
        ruleLabel: rule.label,
        kind: rule.kind,
        total: rule.value,
        recipients: shares(rule.kind, rule.value, people, rs.split),
        basis: { score, net, ...(grade ? { grade } : {}), ...(period ? { period } : {}) },
        ruleSnapshot: {
          ...rule,
          index: rs.rules.indexOf(rule),
          split: rs.split,
          ...(rule.minGrade ? { gradeMin: scoring.grades.find((g) => g.name === rule.minGrade)!.min } : {}),
        },
      });
    }
  }
  // Tablo değişikliği denetim kaydı: eski tablolu son puanla ilk yeni puan arasında.
  const at = new Date(Date.parse(switchAt) + 3600_000).toISOString();
  s.audit = [
    ...(s.audit || []),
    {
      at,
      actor: "admin",
      text:
        "Puan tablosu güncellendi · tavanlar: " +
        scoring.criteria.map((c) => c.name + " " + c.max).join(", ") +
        " · sınıflar: " +
        scoring.grades.map((g) => g.name + " ≥ " + g.min).join(", ") +
        ".",
    },
  ].sort((a: any, b: any) => b.at.localeCompare(a.at));

  // Hızlı kaizen: öneren "zaten uyguladım" dedi, bölüm sorumlusunun (op.lojistik) kararı bekliyor.
  const ASK = s.proposals
    .filter((p: any) => p.status === "Bölüm değerlendirmesi" && p.owner === opLojistik)
    .map((p: any) => p.id)
    .sort()
    .slice(0, 2);
  // Hızlı kaizen örneği: eski tabloda kalmayan, bölüm değerlendirmesi ve kazanç girişi kaydı olan en yeni iki öneri.
  const QUICK = scored
    .filter(
      (p: any) =>
        !legacy.has(p.id) &&
        p.stageLog?.some((l: any) => l.stage === "Bölüm değerlendirmesi") &&
        p.stageLog?.some((l: any) => l.stage === "Kazanç girişi"),
    )
    .slice(-2)
    .map((p: any) => p.id);
  if (ASK.length < 2 || QUICK.length < 2) throw new Error("hızlı kaizen adayı yetmedi");
  for (const id of ASK) {
    const p = s.proposals.find((x: any) => x.id === id);
    if (!p || p.status !== "Bölüm değerlendirmesi") throw new Error("aday değil: " + id);
    p.alreadyImplemented = true;
    for (const h of p.history)
      if (h.text === "Öneri gönderildi.") h.text = "Öneri gönderildi (öneren: zaten uyguladım).";
  }
  // Hızlı kaizen: tamamlanmış öneride aksiyon planlama ve uygulama atlanmış. Atlanan süre kadar öncesi ileri alınır.
  for (const id of QUICK) {
    const p = s.proposals.find((x: any) => x.id === id);
    if (!p || p.status !== "Tamamlandı" || legacy.has(id)) throw new Error("aday değil: " + id);
    const skip = new Set(["Aksiyon planlama", "Uygulamada"]);
    const bd = p.stageLog.find((l: any) => l.stage === "Bölüm değerlendirmesi");
    const kg = p.stageLog.find((l: any) => l.stage === "Kazanç girişi");
    const gap = Date.parse(kg.from) - Date.parse(bd.to);
    const shift = (v: string) => new Date(Date.parse(v) + gap).toISOString();
    const before = Date.parse(bd.to);
    p.stageLog = p.stageLog.filter((l: any) => !skip.has(l.stage));
    for (const l of p.stageLog)
      if (Date.parse(l.to) <= before) ((l.from = shift(l.from)), (l.to = shift(l.to)));
    p.created = shift(p.created);
    p.alreadyImplemented = true;
    p.quickKaizen = { at: kg.from, by: p.evaluator };
    p.actions = [];
    p.history = p.history
      .filter(
        (h: any) =>
          !/^Aksiyon/.test(h.text) && !/^Uygulamada →/.test(h.text),
      )
      .map((h: any) => {
        if (Date.parse(h.at) <= before) h = { ...h, at: shift(h.at) };
        if (h.text === "Öneri gönderildi.") h.text = "Öneri gönderildi (öneren: zaten uyguladım).";
        if (/^Bölüm değerlendirmesi → Aksiyon planlama/.test(h.text))
          h.text = h.text.replace("→ Aksiyon planlama", "→ Kazanç girişi").replace(/ · .*$/, "");
        return h;
      });
    // Gerçek akışta önce bu satır, sonra aşama geçişi yazılır (geçmiş en yeni başta): 1 ms önce.
    p.history.push({
      at: new Date(Date.parse(kg.from) - 1).toISOString(),
      actor: p.evaluator,
      text: "Hızlı kaizen: uygulama yerinde doğrulandı; aksiyon planlama ve uygulama aşamaları atlandı.",
    });
    p.history.sort((a: any, b: any) => b.at.localeCompare(a.at));
  }
  writeFileSync(file, JSON.stringify(s));
  console.log(file, "eski tablo:", [...legacy].join(", "));
}

convert("lib/vitrin/state.json", DEFAULT_SCORING, false);
convert("lib/vitrin/en/state.json", SCORING_EN as Scoring, true);
