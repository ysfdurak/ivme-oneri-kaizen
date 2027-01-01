// Ödül mekanizması (saf fonksiyonlar).
//
// Akış: öneri puanlanıp "Tamamlandı" olunca kurallara göre otomatik bir ödül kaydı oluşur ve ödül sorumlusuna
// (İK) düşer. İK onaylar (gerekirse değeri gerekçeyle değiştirir) ya da reddeder; onaylanan ödül bordro
// döneminde ek ödeme olarak verilip "Ödendi" işaretlenir.
//
// Maaş bilgisi İvme'de TUTULMAZ: "0,5 brüt maaş" bir talimattır, tutarı İK kendi sisteminde hesaplar.
//
// Kural seçimi (yöntem uygunluğu denetimi B1, 17.12.2026): puanı ve (varsa) ilk yıl net kazanç şartını
// karşılayan kurallar arasından EN YÜKSEK KADEMEYİ veren kural uygulanır; kuralların yazılış sırası sonucu
// değiştirmez. Kademe: önce ödül türü (maaş katı > tutar > hediye/belge), sonra değeri. Gerekçe: kaynaklardaki
// iki modelde de ödül, puan ya da tasarruf arttıkça azalmaz. JHRA örneğinde ödül puan seviyesine bağlıdır
// (A=300 $ … E=5 $; Kaizen Teian 2, JHRA, s. 47, aktaran Obara / Lean Construction Institute 2018); CalHR'de
// net tasarrufun %20'sidir (CalHR, Employee Suggestion Program Evaluator's Handbook, Mart 2019). "Uyan en
// yüksek kademe" seçilince puan ya da net arttıkça uyan kural kümesi yalnız büyür, seçilen kademe düşemez.
// Eski sürüm kuralları puan eşiğine göre sıralayıp ilk uyanı alıyordu: (60 puan + 500.000 ₺ → 1 maaş) ile
// (85 puan → 5.000 ₺) yazılınca 90 puanlık öneri 5.000 ₺, 80 puanlık öneri 1 maaş alıyordu.
// Maaş katı ile tutar İvme'de karşılaştırılamaz (maaş tutulmaz); bu yüzden maaş katı her zaman üst kademe
// sayılır ve iki tür birlikte kullanılıp sıra şaşırtıcı olabilecekse kural editörü uyarır (rewardRuleWarnings).
// Sınıf ve kazanç dönemi şartı (sürüm 2.2.0, kullanıcı kararı 17.12.2026):
//  - minGrade: kural bir puan sınıfına bağlanabilir (puan tablosu, lib/definitions.ts). Eski tablo puanı sınıfsızdır,
//    sınıf şartlı kurala uymaz. Kural seçiminde sınıf, güncel tablodaki alt sınırıyla karşılaştırılır.
//  - gainPeriod: "recurring" ise kural yalnız yinelenen (aylık / yıllık) kazançlı öneriye uygulanır; "all" (varsayılan)
//    eski davranıştır. Gerekçe: CalHR (Mart 2019) tek seferlik tasarrufa %5, yinelenen net tasarrufa %20 uygular;
//    İvme tek seferlik tutarı ilk yıl kazancı saydığı için (gainFigures) 120.000 ₺ tek seferlik ile her yıl 120.000 ₺
//    aynı ödülü alıyordu. Ayrımı kurum kuralda kendisi seçer; gizli bir katsayı yoktur.
import { getLocale, intlLocale } from "./i18n";
import { Proposal, gainFigures, currency } from "./model";
import { DEFAULT_GRADES, type Grade, isLegacyScore, kimlikTekrari, scoreGrade } from "./definitions";

export type RewardKind = "salary" | "amount" | "gift";
export type GainPeriodRule = "all" | "recurring";
/** Yinelenen kazanç dönemleri (tek seferlik dışındakiler). */
export const RECURRING_PERIODS = ["Aylık", "Yıllık"];
export type RewardRule = {
  id: string;
  /** En az puan (0–100). */
  minScore: number;
  /** En az ilk yıl net kazanç (₺); boşsa şart yok. */
  minNet?: number | null;
  /** En az puan sınıfı (ör. "B"); boşsa şart yok. */
  minGrade?: string | null;
  /** Kazanç dönemi şartı: all = hepsi (varsayılan), recurring = yalnız yinelenen (aylık / yıllık). */
  gainPeriod?: GainPeriodRule;
  kind: RewardKind;
  /** salary: maaş katı (ör. 0.5) · amount: ₺ · gift: kullanılmaz (etiket yeterli). */
  value: number;
  /** Görünen ad (ör. "Yarım maaş ikramiye", "Teşekkür belgesi"). */
  label: string;
};
export type RewardSettings = {
  enabled: boolean;
  /** equal: değer birlikte önerenler arasında eşit bölünür · each: her kişi tam değeri alır. */
  split: "equal" | "each";
  rules: RewardRule[];
};
export type RewardStatus =
  "Onay bekliyor" | "Onaylandı" | "Ödendi" | "Reddedildi" | "İptal edildi";
export type Reward = {
  id: string;
  proposalId: string;
  created: string;
  status: RewardStatus;
  ruleLabel: string;
  kind: RewardKind;
  /** Toplam değer (maaş katı ya da ₺; hediyede 0). */
  total: number;
  /** Kişi başı pay. */
  recipients: { userId: string; value: number }[];
  /** Karar dayanağı: puan, ilk yıl net kazanç (₺), puan sınıfı ve kazanç dönemi. */
  basis: { score: number; net: number; grade?: string; period?: string };
  /** Uygulanan kuralın o andaki kopyası ve kural listesindeki sırası (GH-010): kurallar sonradan değişse de
   * bu ödülün neden verildiği denetlenebilir; geriye dönük yeniden hesap aynı sonucu verir. gradeMin: kuralın
   * sınıfının o andaki alt sınırı. */
  ruleSnapshot?: RewardRule & {
    index: number;
    split: RewardSettings["split"];
    gradeMin?: number;
  };
  decidedBy?: string;
  decidedAt?: string;
  note?: string;
  payrollPeriod?: string;
  paidAt?: string;
  paidBy?: string;
};

export const REWARD_STATUSES: RewardStatus[] = [
  "Onay bekliyor",
  "Onaylandı",
  "Ödendi",
  "Reddedildi",
  "İptal edildi",
];
// Varsayılan kurallar sınıfa bağlıdır (A + 100.000 ₺ net → yarım maaş, B → 5.000 ₺, C → 1.500 ₺, hepsi → belge).
// Varsayılan sınıf sınırları (A 85, B 70, C 50) eski puan eşikleriyle aynıdır.
export const DEFAULT_REWARD_SETTINGS: RewardSettings = {
  enabled: false,
  split: "equal",
  rules: [
    {
      id: "r1",
      minScore: 0,
      minGrade: "A",
      minNet: 100000,
      gainPeriod: "all",
      kind: "salary",
      value: 0.5,
      label: "Yarım maaş ikramiye",
    },
    {
      id: "r2",
      minScore: 0,
      minGrade: "B",
      minNet: null,
      gainPeriod: "all",
      kind: "amount",
      value: 5000,
      label: "Başarı ödülü",
    },
    {
      id: "r3",
      minScore: 0,
      minGrade: "C",
      minNet: null,
      gainPeriod: "all",
      kind: "amount",
      value: 1500,
      label: "Hediye çeki",
    },
    {
      id: "r4",
      minScore: 0,
      minGrade: null,
      minNet: null,
      gainPeriod: "all",
      kind: "gift",
      value: 0,
      label: "Teşekkür belgesi",
    },
  ],
};

const tr = (n: number, digits = 2) =>
  n.toLocaleString(intlLocale(), { maximumFractionDigits: digits });
/** Değeri okunur metne çevirir: "0,5 brüt maaş", "5.000 ₺", "Teşekkür belgesi". */
export function rewardText(kind: RewardKind, value: number, label = "") {
  if (kind === "salary") return tr(value) + " brüt maaş";
  if (kind === "amount") return getLocale() === "en" ? currency() + tr(value) : tr(value) + " " + currency();
  return label || "Hediye / belge";
}

/** Kural listesini doğrular; hatada açıklayıcı mesajla Error fırlatır. grades verilirse sınıf şartı o
 * sınıflardan biri olmalı. */
export function validateRewardSettings(
  x: any,
  grades?: Grade[],
): RewardSettings {
  const rules: any[] = Array.isArray(x?.rules) ? x.rules : [];
  if (rules.length > 10)
    throw new Error("En fazla 10 ödül kuralı tanımlanabilir.");
  kimlikTekrari(rules);
  const clean = rules.map((r, i) => {
    const line = "Kural " + (i + 1) + ": ";
    const minScore = Number(r.minScore);
    if (!Number.isInteger(minScore) || minScore < 0 || minScore > 100)
      throw new Error(line + "en az puan 0–100 arası tam sayı olmalı.");
    const minNet =
      r.minNet === "" || r.minNet === null || r.minNet === undefined
        ? null
        : Number(r.minNet);
    if (minNet !== null && (!Number.isFinite(minNet) || minNet < 0))
      throw new Error(line + "net kazanç şartı geçersiz.");
    const minGrade =
      r.minGrade === "" || r.minGrade == null ? null : String(r.minGrade);
    if (minGrade && grades && !grades.some((g) => g.name === minGrade))
      throw new Error(line + "puan sınıfı tanımlı değil (" + minGrade + ").");
    if (r.gainPeriod != null && !["all", "recurring"].includes(r.gainPeriod))
      throw new Error(line + "kazanç dönemi şartı geçersiz.");
    const gainPeriod: GainPeriodRule =
      r.gainPeriod === "recurring" ? "recurring" : "all";
    if (!["salary", "amount", "gift"].includes(r.kind))
      throw new Error(line + "ödül türü seçin.");
    const value = Number(r.value) || 0;
    if (r.kind === "salary" && (value <= 0 || value > 12))
      throw new Error(line + "maaş katı 0 ile 12 arasında olmalı.");
    if (r.kind === "amount" && (value <= 0 || value > 10_000_000))
      throw new Error(line + "tutar geçersiz.");
    const label = String(r.label || "")
      .trim()
      .slice(0, 60);
    if (label.length < 2) throw new Error(line + "ödül adı yazın.");
    return {
      id:
        typeof r.id === "string" && /^[a-z0-9-]{1,40}$/.test(r.id)
          ? r.id
          : "r-" + crypto.randomUUID().slice(0, 8),
      minScore,
      minNet,
      minGrade,
      gainPeriod,
      kind: r.kind as RewardKind,
      value: r.kind === "gift" ? 0 : value,
      label,
    };
  });
  // Kademeye göre büyükten küçüğe: listede ilk uyan kural = uyan en yüksek kademe (pickRule ayrıca kademeye bakar).
  clean.sort(byTier);
  return {
    enabled: !!x?.enabled,
    split: x?.split === "each" ? "each" : "equal",
    rules: clean,
  };
}

const KIND_RANK: Record<RewardKind, number> = { gift: 0, amount: 1, salary: 2 };
/** Ödülün kademesi (büyük = daha yüksek ödül): önce tür (maaş katı > tutar > hediye/belge), sonra değer.
 * Tutar en çok 10.000.000, maaş katı en çok 12 olduğundan tür basamağı değeri hiç geçmez. */
export const rewardRank = (r: Pick<RewardRule, "kind" | "value">) =>
  KIND_RANK[r.kind] * 1e8 + (r.kind === "gift" ? 0 : Number(r.value) || 0);
/** Kademe sırası: yüksek ödül önce; aynı ödülde daha zor şartlı kural önce (açıklaması daha belirgin). */
const byTier = (a: RewardRule, b: RewardRule) =>
  rewardRank(b) - rewardRank(a) ||
  b.minScore - a.minScore ||
  (b.minNet ?? -1) - (a.minNet ?? -1);

/** Kuralın puan şartının fiilî alt sınırı: en az puan ile (varsa) sınıfın alt sınırından büyüğü.
 * Sınıf tabloda yoksa kural hiç uygulanmaz (Infinity). */
export function ruleScoreFloor(r: RewardRule, grades: Grade[] = DEFAULT_GRADES) {
  const g = r.minGrade ? grades.find((x) => x.name === r.minGrade) : null;
  if (r.minGrade && !g) return Infinity;
  return Math.max(Number(r.minScore) || 0, g ? g.min : 0);
}
/** Önerinin kazancı yinelenen mi (aylık / yıllık)? */
export const isRecurringGain = (g: any) =>
  !!g && RECURRING_PERIODS.includes(g.period);

/** Öneriye uyan kurallar arasından en yüksek kademeyi veren kural (yoksa null).
 * Kayıtlı listenin sırası (eski sürümde puana göre dizilmiş olabilir) sonucu etkilemez. Sınıf şartı güncel puan
 * tablosunun sınıflarıyla (grades) karşılaştırılır; eski tablo puanı sınıfsızdır ve sınıf şartlı kurala uymaz. */
export function pickRule(
  p: Pick<Proposal, "score" | "gain">,
  settings: RewardSettings,
  grades: Grade[] = DEFAULT_GRADES,
) {
  const valid = p.score?.valid !== false;
  const score = valid ? Number(p.score?.total) || 0 : 0;
  const legacy = isLegacyScore(p.score);
  const grade = valid ? scoreGrade(p.score, grades) : "";
  const approved = p.gain?.approved && p.gain?.valid !== false;
  const net = approved ? gainFigures(p.gain).net : 0;
  const recurring = approved && isRecurringGain(p.gain);
  const rule =
    settings.rules
      .filter(
        (r) =>
          score >= (Number(r.minScore) || 0) &&
          (!r.minGrade || (!legacy && score >= ruleScoreFloor(r, grades))) &&
          (r.minNet == null || net >= r.minNet) &&
          (r.gainPeriod !== "recurring" || recurring),
      )
      .sort(byTier)[0] || null;
  return {
    rule,
    score,
    net,
    grade,
    period: approved ? String(p.gain?.period || "") : "",
  };
}

/** Kural editörü uyarıları: hiç uygulanamayacak kural (üst kademedeki bir kural aynı ya da daha kolay şartla
 * onu her zaman geçer), tabloda olmayan sınıf ve maaş katı ile tutarın birlikte kullanıldığı, sıranın şaşırtıcı
 * olabileceği durum. Şart karşılaştırması: puan (sınıfın alt sınırıyla birlikte), net kazanç ve kazanç dönemi. */
export function rewardRuleWarnings(
  rules: RewardRule[],
  grades: Grade[] = DEFAULT_GRADES,
) {
  const out: string[] = [];
  const net = (r: RewardRule) => r.minNet ?? 0;
  const floor = (r: RewardRule) => ruleScoreFloor(r, grades);
  // Dönem şartı: "hepsi" kuralı, "yalnız yinelenen" kuralından daha kolaydır.
  const periodEasier = (h: RewardRule, l: RewardRule) =>
    h.gainPeriod !== "recurring" || l.gainPeriod === "recurring";
  for (const r of rules)
    if (r.minGrade && !grades.some((g) => g.name === r.minGrade))
      out.push(
        `"${r.label}" ${r.minGrade} sınıfına bağlı, ama puan tablosunda bu sınıf yok: kural uygulanmaz.`,
      );
  const sorted = [...rules].sort(byTier);
  sorted.forEach((low, i) => {
    if (floor(low) === Infinity) return;
    const over = sorted
      .slice(0, i)
      .find(
        (h) =>
          floor(h) <= floor(low) && net(h) <= net(low) && periodEasier(h, low),
      );
    if (over)
      out.push(
        `"${low.label}" hiç uygulanmaz: "${over.label}" aynı ya da daha kolay şartla daha yüksek ya da aynı ödülü veriyor.`,
      );
  });
  for (const s of rules.filter((r) => r.kind === "salary"))
    for (const a of rules.filter((r) => r.kind === "amount"))
      if (
        (floor(s) < floor(a) || net(s) < net(a) || !periodEasier(a, s)) &&
        !out.some((x) => x.startsWith(`"${s.label}"`) || x.startsWith(`"${a.label}"`))
      )
        out.push(
          `"${s.label}" (maaş katı) şartı "${a.label}" (tutar) kuralından kolay olduğu halde üst kademe sayılır: ikisine de uyan öneri maaş katı ödülü alır. Amaç bu değilse maaş katı kuralın şartlarını yükseltin.`,
        );
  return out;
}

/**
 * Kişi başı pay. Eşit bölmede tutar tam kuruş (maaş katında yüzde bir) üzerinden dağıtılır ve
 * payların toplamı onaylanan tutara eşittir: artan kuruşlar listedeki sırayla (önce öneri sahibi)
 * birer birer eklenir. Ör. 100 TL / 3 → 33,34 + 33,33 + 33,33. Hediyede ve "kişi başı" kuralda herkes tutarın tamamını alır.
 */
export function shares(
  kind: RewardKind,
  total: number,
  people: string[],
  split: RewardSettings["split"],
) {
  if (kind === "gift" || split === "each")
    return people.map((userId) => ({ userId, value: total }));
  const n = Math.max(1, people.length);
  const cents = Math.round(total * 100);
  const base = Math.trunc(cents / n);
  const rest = cents - base * n; // 0 ≤ rest < n (eksi tutarda da işaretle uyumlu)
  return people.map((userId, i) => ({
    userId,
    value: (base + (i < Math.abs(rest) ? Math.sign(rest) : 0)) / 100,
  }));
}

/** Tamamlanan öneri için ödül kaydı üretir (kural yoksa null). grades: güncel puan tablosunun sınıfları. */
export function buildReward(
  p: Proposal,
  settings: RewardSettings,
  now: string,
  grades: Grade[] = DEFAULT_GRADES,
): Reward | null {
  if (!settings.enabled) return null;
  const { rule, score, net, grade, period } = pickRule(p, settings, grades);
  if (!rule) return null;
  const people = [...new Set([p.author, ...(p.coAuthors || [])])];
  const gradeMin = rule.minGrade
    ? grades.find((g) => g.name === rule.minGrade)?.min
    : undefined;
  return {
    id:
      "OD-" + p.id.replace(/^KZ-/, "") + "-" + crypto.randomUUID().slice(0, 4),
    proposalId: p.id,
    created: now,
    status: "Onay bekliyor",
    ruleLabel: rule.label,
    kind: rule.kind,
    total: rule.value,
    recipients: shares(rule.kind, rule.value, people, settings.split),
    basis: {
      score,
      net,
      ...(grade ? { grade } : {}),
      ...(period ? { period } : {}),
    },
    ruleSnapshot: {
      ...rule,
      index: settings.rules.indexOf(rule),
      split: settings.split,
      ...(gradeMin != null ? { gradeMin } : {}),
    },
  };
}

/** Ödül kaydını kendi anlık kopyasından yeniden hesaplar; kayıttaki değerlerle aynı mı (hesap izi denetimi, GH-010)? */
export function rewardTraceOk(r: Reward, peopleCount: number) {
  const k = r.ruleSnapshot;
  if (!k) return { ok: false, reason: "kural kopyası yok (eski kayıt)" };
  if (r.basis.score < k.minScore) return { ok: false, reason: "puan kural eşiğinin altında" };
  if (k.minGrade && (k.gradeMin == null || r.basis.score < k.gradeMin))
    return { ok: false, reason: "puan sınıf şartının altında" };
  if (k.minNet != null && r.basis.net < k.minNet) return { ok: false, reason: "net kazanç kural eşiğinin altında" };
  if (k.gainPeriod === "recurring" && !RECURRING_PERIODS.includes(r.basis.period || ""))
    return { ok: false, reason: "kazanç yinelenen değil" };
  const people = Array.from({ length: peopleCount }, (_, i) => "p" + i);
  const beklenen = shares(k.kind, k.value, people, k.split).map((x) => x.value);
  const kayit = r.recipients.map((x) => x.value);
  if (r.status === "Onay bekliyor" && JSON.stringify(beklenen) !== JSON.stringify(kayit)) return { ok: false, reason: "paylar kuraldan farklı" };
  return { ok: true, reason: "" };
}
