import { intlLocale, gunYaz } from "./i18n";
import { kurulumGunu } from "./saat-dilimi.mjs";
export const STAGES = [
  "Ön değerlendirme",
  "Bölüm değerlendirmesi",
  "Aksiyon planlama",
  "Uygulamada",
  "Kazanç girişi",
  "Kazanç onayı",
  "Puanlama",
  "Tamamlandı",
];
/** Revizyonla birlikte en çok bu kadar ek olur; toplam sınır 6, biri "sonra" fotoğrafına kalır. */
export const MAX_REVISION_FILES = 5;
/** Bir önerinin bütün ekleri (base64 karakter). Ekler önerinin satırında durur; D1'de satır en çok 2 MB olabilir. */
export const MAX_FILES_TOTAL = 1_750_000;
export const filesTotal = (list: { data?: string }[]) =>
  list.reduce((n, a) => n + (a?.data?.length || 0), 0);
/** Öneri iyileştirme alanları. */
export const CATEGORY_LIST = [
  "Verimlilik",
  "Kalite",
  "Maliyet",
  "İş güvenliği",
  "Ergonomi",
  "Çevre",
];
/** Aksiyon aşamasında bir nedenle hayata geçirilemeyen önerinin kapanış durumu (kazanç adımına gitmez). */
export const NOT_IMPLEMENTED = "Uygulanamadı";
/** Acil güvenlik riski: öneri süreci işlemez, İSG sorumlusuna iletilir ve öneri sayılmaz. */
export const SAFETY = "İSG'ye iletildi";
export const CLOSED = [
  "Tamamlandı",
  "Reddedildi",
  "İptal edildi",
  NOT_IMPLEMENTED,
  SAFETY,
];
/** Uygulaması süren öneri: aksiyonları devam ediyor, sonradan "Uygulanamadı" ile de kapanabilir. */
export const IN_IMPLEMENTATION = ["Uygulamada"];
/** Uygulaması biten öneri: aksiyonlar bitti, öneri kazanç girişine ya da sonraki aşamalara geçti.
 * "Uygulandı" / "Hayata geçti" sayımları bunu kullanır (yöntem uygunluğu denetimi B7, 17.12.2026). Kaynak:
 * JHRA örneğinde "No rewards for: partial implementation; ideas not implemented" (Kaizen Teian 2, JHRA, s. 47,
 * aktaran Obara / Lean Construction Institute 2018): uygulandı sayımı bitmiş uygulamaya bağlıdır. */
export const IMPLEMENTATION_DONE = [
  "Kazanç girişi",
  "Kazanç düzeltmesi bekliyor",
  "Kazanç onayı",
  "Puanlama",
  "Tamamlandı",
];
/** Sonuçsuz kapanan durumlar (kazanç ve ödül hesaplarına girmez). */
export const CLOSED_UNSUCCESSFUL = [
  "Reddedildi",
  "İptal edildi",
  NOT_IMPLEMENTED,
  SAFETY,
];
/** Uygulanamama nedenleri (raporlama için standart liste). */
export const NOT_IMPLEMENTED_REASONS = [
  "Bütçe / yatırım onayı alınamadı",
  "Teknik olarak uygulanamadı",
  "Malzeme / tedarik sağlanamadı",
  "Süreç ya da organizasyon değişti",
  "Mevzuat / iş güvenliği engeli",
  "Maliyeti faydasından yüksek çıktı",
  "Diğer",
];
export const ROLES: any = {
  admin: "Sistem yöneticisi",
  employee: "Çalışan",
  pre: "Ön değerlendirici",
  operation: "Bölüm sorumlusu",
  gain: "Kazanç sorumlusu",
  manager: "Müdür",
  director: "Direktör",
  gm: "Genel müdür",
  score: "Puanlama sorumlusu",
  support: "Destek sorumlusu",
  reward: "Ödül sorumlusu (İK)",
};
export type User = {
  id: string;
  username: string;
  name: string;
  department: string;
  directorate: string;
  role: string;
  manager: string;
  mustChange?: number;
  active?: number;
  /** Bildirim adresi; boşsa e-posta gönderilmez. Yalnız yönetici ve kişinin kendisi görür. */
  email?: string | null;
  /** instant: anında · digest: günlük özet · off: kapalı */
  notify?: string | null;
};
export type Proposal = {
  id: string;
  title: string;
  problem: string;
  solution: string;
  operation: string;
  category: string;
  author: string;
  department: string;
  directorate: string;
  status: string;
  owner: string;
  created: string;
  stageAt: string;
  due: string;
  evaluator?: string;
  revisionTarget?: string;
  lastActiveStage?: string;
  actions: any[];
  support: any[];
  gain?: any;
  score?: any;
  history: any[];
  attachments: any[];
  /** Soru/not yazışmaları. */
  comments?: { at: string; actor: string; text: string }[];
  /** Mükerrer bağlantıları: bu öneri hangisinin tekrarı / hangi öneriler bunun tekrarı. */
  duplicateOf?: string;
  duplicates?: string[];
  /** Standart ret nedeni (raporlama için). */
  rejectReason?: string;
  /** Bulunduğu aşamada karar verilmeden kaç kez yönlendirildi (aşama değişince sıfırlanır). */
  forwards?: number;
  /** Ön değerlendirici işlem yaptı (yönlendirdi ya da bölümü düzeltti): öneren artık geri çekip düzeltemez. */
  reviewed?: boolean;
  /** Öneriyi çalışan adına giren kişi (bilgisayarı olmayan çalışan için). Öneri ve ödül çalışanındır. */
  enteredBy?: string;
  /** Acil risk: kime iletildi, kim iletti, ilgilenildi mi. */
  safety?: {
    to: string;
    by: string;
    at: string;
    note?: string;
    done?: { by: string; at: string; note: string };
  };
  /** "Aynı konu değil" kararı: karşılaştırılan önerilerin numaraları ve gerekçe. */
  notDuplicate?: { of: string[]; reason: string; by: string; at: string };
  /** Tamamlanan aşamaların süreleri: aşama ortalama süresi raporu bundan hesaplanır. */
  stageLog?: { stage: string; from: string; to: string }[];
  /** Öneriyi birlikte verenler (kullanıcı id). */
  coAuthors?: string[];
  /** Ortak önerenlerden "evet, bu öneride varım" diyenler (19 Aralık 2026 kararı). Onaylamayan kişi İşlerim'de
   *  "Ortak öneren olarak eklendin" bilgisini görür; isterse kendini çıkarır. Onay 29 Aralık 2026'da kalktı, alan eski kayıtlarda kalır. */
  coAuthorAck?: string[];
  /** Lokasyon (Tanımlar'daki listeden) ve önerenin beklediği fayda. */
  location?: string;
  expectedBenefit?: string;
  /** Kaydın en son değiştiği çalışma alanı sürümü (eşzamanlı işlem kontrolü). */
  rev?: number;
  /** Anonim öneri: önerenin adı öneren dışındaki herkesten gizlenir (sunucu yanıtında silinir). */
  anonymous?: boolean;
  /** Katıldığı öneri kampanyası (Tanımlar'daki kampanya kimliği). */
  campaign?: string;
  /** Öneri alt sınıfı (sınıfın alt sınıfı tanımlıysa). */
  subcategory?: string;
  /** Öneri tipi (Tanımlar › proposalTypes): bölüm sorumlusu kabulde seçer (29 Aralık 2026 kararı). */
  proposalType?: string;
  /** Yaygınlaştırma: önerinin uygulandığı öteki bölümler. Bölüm sorumlusu yazar, puanlayan görür. Boş liste: yalnız bu bölümde. */
  spread?: { operations: string[]; note?: string; by: string; at: string };
  /** Eski "fikre destek" kayıtları (18.12.2026'da özellik kaldırıldı). Silinmez, istemciye ve MCP'ye gitmez (endorseView). */
  endorsements?: string[];
  /** Uygulanamadı kapanışının nedeni (NOT_IMPLEMENTED_REASONS) ve açıklaması. */
  notImplemented?: { reason: string; note: string; at: string; by: string };
  /** Öneren "Zaten uyguladım" dedi (hızlı kaizen). Bölüm sorumlusu yerinde doğrularsa aksiyon planlama ve
   * uygulama aşamaları atlanır; kazanç girişi, müdür onayı ve puanlama aynen yapılır (kullanıcı kararı 17.12.2026). */
  alreadyImplemented?: boolean;
  /** Bölüm sorumlusunun doğrulaması: aksiyon planlama ve uygulama atlandı (raporlarda "Hızlı kaizen" sayısı). */
  quickKaizen?: { at: string; by: string };
  /** Eski sistemden toplu aktarımla gelen kayıt: eski numara ve aktarım bilgisi. */
  legacyNo?: string;
  imported?: { at: string; by: string; batch?: string };
  /** Listeye yeten kısa kayıt (lib/veri/arsiv.ts › kisaKayit): ayrıntı açılınca tamamı istenir. Yalnız istemcide görülür. */
  kisa?: boolean;
};
export type State = {
  /** Büyük kurumda indirilmemiş eski kayıtların özeti (lib/veri/arsiv.ts). Saklanmaz, yalnız istemciye gider. */
  arsiv?: import("./veri/arsiv").ArsivOzet;
  proposals: Proposal[];
  matrix: any[];
  units: string[];
  operations: string[];
  audit: any[];
  /** Kurum geneli ayarlar. disabledReports: durum panosunda pasife çekilen raporlar. */
  settings?: {
    disabledReports?: string[];
    orgName?: string;
    /** Para birimi simgesi (CURRENCIES); yoksa ₺. */
    currency?: string;
    /** Acil güvenlik riskinin iletileceği kişi (yoksa sistem yöneticileri). */
    safetyOfficer?: string;
    /** İzindeki sorumlunun işi: "wait" bekler (varsayılan), "manager" müdürüne geçer. */
    leaveMode?: "wait" | "manager";
    /** Kazanç kontrolü: onaydan 30/60/90 gün sonra yeniden ölçüm (yoksa kapalı; lib/gain-check.ts). */
    gainCheck?: import("./gain-check").GainCheckSettings;
    /** Kişi → izin tarihleri (YYYY-AA-GG). Nedeni tutulmaz. */
    leaves?: Record<string, { from: string; to: string }>;
    /** Birleştirilen bölüm → yeni bölüm (kapalı önerilerde eski ad kalır). */
    mergedOperations?: Record<string, string>;
    /** Öneri lokasyonları (Tanımlar sayfasından yönetilir). */
    locations?: string[];
    /** Benzer öneri aramasında kullanılan eş anlamlı grupları (ör. ["palet", "yük"]). */
    synonyms?: string[][];
    /** E-posta bildirim kuralları: kapatılan olaylar ve gecikme hatırlatmasının müdüre gitme günü. */
    notify?: { disabled?: string[]; escalateAfterDays?: number };
    /** Tanınma ekranı açık mı (varsayılan açık). */
    recognition?: boolean;
    /** Yapay zekâ ayarları. mcp: MCP erişimi açık mı (varsayılan kapalı). IVME_EDITION=surec (BT kilidi) ise hiç açılamaz. */
    ai?: { mcp?: boolean };
    /** Tanımlanabilir listeler, puanlama ve hedef süreler (lib/definitions.ts). */
    lists?: Partial<
      Record<
        import("./definitions").ListKey,
        import("./definitions").ListItem[]
      >
    >;
    scoring?: import("./definitions").Scoring;
    targetDays?: Record<string, number>;
    /** Gün sayımı: takvim (varsayılan) ya da iş günü; iş gününde düşülecek tatil günleri (YYYY-AA-GG). */
    dayCount?: { mode: "takvim" | "is"; holidays?: string[] };
    /** Ödül kuralları (lib/rewards.ts). */
    rewards?: import("./rewards").RewardSettings;
    /** Dönemsel öneri kampanyaları (ör. "Mart: iş güvenliği ayı"). */
    campaigns?: Campaign[];
    /** Organizasyon: departman → müdürlük → (direktörlük) → (genel müdürlük). Üst iki seviye isteğe bağlı açılır. */
    org?: OrgDefinitions;
  };
  /** Devir kayıtları: geri alma için her devrin önceki/sonraki değerleri saklanır. */
  transfers?: Transfer[];
  /** Ödül kayıtları (puanlama sonrası otomatik; İK onaylar ve ödendi işaretler). */
  rewards?: import("./rewards").Reward[];
  /** Toplu öneri aktarımları: geri alma (paket halinde silme) için. */
  importBatches?: ImportBatch[];
};
export type ImportBatch = {
  id: string;
  at: string;
  by: string;
  count: number;
  /** Aktarımla açılan pasif kullanıcılar (geri alınınca, başka kayıtta geçmiyorsa silinir). */
  newUsers: string[];
  undone?: { at: string; by: string; removed: number };
};
export const fmt = (v: number) =>
  new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 0 }).format(v || 0);
/** Para birimi simgesi: Tanımlar → Para birimi (settings.currency). Varsayılan Türk lirası (₺).
 * Arayüz ve kod metinlerinde "₺" yer tutucu olarak yazılır; ekrana çıkarken seçili simgeyle değişir (app/i18n-jsx.ts → withCurrency). */
// Etiketlerde simge değil kod yazılır: "₺" ekranda seçili simgeyle değiştirildiği için etikette kalamaz.
export const CURRENCIES = [
  ["₺", "Türk lirası (TRY)"],
  ["€", "Avro (EUR)"],
  ["$", "ABD doları (USD)"],
  ["£", "İngiliz sterlini (GBP)"],
] as const;
let CURRENCY = "₺";
export const currency = () => CURRENCY;
export function setCurrency(c?: string | null) {
  CURRENCY = CURRENCIES.some(([x]) => x === c) ? (c as string) : "₺";
}
/** Metindeki "₺" yer tutucusunu seçili para birimiyle değiştirir. */
export const withCurrency = (s: string) => (CURRENCY === "₺" || !s.includes("₺") ? s : s.replace(/₺/g, CURRENCY));
/** Eksi işareti simgenin önündedir: "-$500" ("$-500" değil). */
export const money = (v: number) => (v < 0 ? "-" : "") + CURRENCY + fmt(Math.abs(v || 0));
export const date = (v: string) =>
  v ? gunYaz(v) : "—";
/** Kapanmış aksiyon: yapıldı, yapılamadı ya da iptal edildi. Kalan her durum "açık"tır. */
export const actionClosed = (a: { status: string }) =>
  ["Tamamlandı", "Yapılamadı", "İptal edildi"].includes(a.status);
/** Uygulamanın durumu aksiyonlardan okunur: plan yok, açık iş var, hiçbiri yapılamadı, destek bekliyor, hazır. */
export const implementationState = (p: Proposal) =>
  !p.actions.length
    ? "empty"
    : p.actions.some((a) => !actionClosed(a))
      ? "open"
      : !p.actions.some((a) => a.status === "Tamamlandı")
        ? "noneDone"
        : p.support.some(
              (a) =>
                a.blocking && !["Tamamlandı", "İptal edildi"].includes(a.status),
            )
          ? "blocked"
          : "ready";
export const waiting = (p: Proposal) =>
  CLOSED.includes(p.status)
    ? []
    : Array.from(
        new Set(
          p.support
            .filter(
              (x) =>
                x.blocking &&
                ["Bekliyor", "Devam ediyor", "Atama bekliyor"].includes(
                  x.status,
                ),
            )
            .map((x) => x.unit),
        ),
      );
export const age = (v: string) =>
  Math.max(0, Math.floor((Date.now() - new Date(v).getTime()) / 86400000));

/** Standart ret nedenleri: serbest metin gerekçeye ek olarak seçilir ve raporlanır. */
/** Ön değerlendiricinin "bu bir öneri değil" kararı: kayıt durur ama öneri sayısına, katılıma ve rozete girmez. */
export const NOT_A_PROPOSAL = "Öneri değil (şikâyet, arıza, talep)";
export const REJECT_REASONS = [
  "Mükerrer öneri",
  NOT_A_PROPOSAL,
  "Zaten uygulanıyor",
  "Kapsam dışı",
  "Maliyeti faydasından yüksek",
  "Teknik olarak uygulanamaz",
  "İş güvenliği / mevzuata aykırı",
  "Yeterli bilgi yok",
  "Diğer",
];

/** Varsayılan aşama hedef süreleri (varsayılan sayım takvim günü; kurum iş gününe geçebilir, DAY_COUNT).
 * Yayımlanmış bir normdan değil, uygulamanın başlangıç değerleridir; kurum Tanımlar'dan değiştirir
 * (lib/definitions.ts applyTargetDays). */
export const DEFAULT_TARGET_DAYS: Record<string, number> = {
  "Ön değerlendirme": 3,
  "Bölüm değerlendirmesi": 5,
  "Aksiyon planlama": 5,
  Uygulamada: 30,
  "Kazanç girişi": 7,
  "Kazanç onayı": 3,
  Puanlama: 3,
  "Revizyon bekliyor": 7,
  "Kazanç düzeltmesi bekliyor": 5,
};
/** Geçerli hedef süreler: varsayılanların kopyası, kurum ayarıyla güncellenir. */
export const STAGE_TARGET_DAYS: Record<string, number> = {
  ...DEFAULT_TARGET_DAYS,
};
/** Gün sayımı (Tanımlar → Aşama hedef süreleri; kullanıcı kararı 17.12.2026). takvim: hafta sonu ve tatil de sayılır
 * (varsayılan, eski davranış). is: Cumartesi, Pazar ve kurumun tatil listesindeki günler sayılmaz. Tatil listesi
 * YYYY-AA-GG biçiminde tutulur; dini bayramlar her yıl değiştiği için listenin bakımı kuruma aittir. */
export type DayCountMode = "takvim" | "is";
export const DAY_COUNT: { mode: DayCountMode; holidays: Set<string> } = {
  mode: "takvim",
  holidays: new Set(),
};
export const dayUnit = () => (DAY_COUNT.mode === "is" ? "iş günü" : "takvim günü");
const DAY_MS = 86400000;
/** Kurulumun saatine göre takvim tarihi (YYYY-AA-GG). */
const trDay = kurulumGunu;
/**
 * Kayıttaki an metninin (created, stageAt, approvedAt, history.at: "2026-12-31T21:30:00.000Z") kurulumdaki günü (IVME_SAAT_DILIMI; Türkiye'de "2027-01-01").
 * Gün, ay ya da yıl kesen her yer (rapor dönemi, liste süzgeci, MCP tarihleri, ödül listesi) bunu kullanır; an metni doğrudan
 * kesilmez (`created.slice(0, 10)` UTC günüdür: Türkiye 00:00-03:00 arası kayıt önceki güne, ay başında önceki aya düşer).
 * Yalnız gün taşıyan eski kayıt ("2026-12-31", içe aktarılan) olduğu gibi kalır. Koruma: tests/tr-gunu.test.ts.
 */
export const trGunuIso = (an?: string | null): string => {
  const s = String(an ?? "");
  if (s.length <= 10) return s;
  const t = Date.parse(s);
  return Number.isNaN(t) ? s.slice(0, 10) : kurulumGunu(t);
};
/** İş günü mü? Hafta sonu ve tatil listesi düşülür (gün kurulumun saatine göre). */
export const isWorkDay = (ymd: string, holidays: Set<string> = DAY_COUNT.holidays) => {
  const d = new Date(ymd + "T12:00:00Z").getUTCDay();
  return d !== 0 && d !== 6 && !holidays.has(ymd);
};
/** İki an arasında geçen gün. Takvim gününde tam 24 saatlik dilimler sayılır (age ile aynı). İş gününde aynı
 * dilimlerin bittiği günlerden iş günü olanlar sayılır: Cuma 17:00 → Salı 17:00 = 4 takvim günü (Cmt, Paz, Pzt, Sa)
 * ama 2 iş günü (Pzt, Sa). */
export function daysBetween(
  from: string | number,
  to: string | number = Date.now(),
  mode: DayCountMode = DAY_COUNT.mode,
  holidays: Set<string> = DAY_COUNT.holidays,
) {
  const a = typeof from === "number" ? from : new Date(from).getTime();
  const b = typeof to === "number" ? to : new Date(to).getTime();
  const n = Math.max(0, Math.floor((b - a) / DAY_MS));
  if (mode !== "is") return n;
  let c = 0;
  for (let k = 1; k <= n; k++) if (isWorkDay(trDay(a + k * DAY_MS), holidays)) c++;
  return c;
}
/** Kaydın bulunduğu aşamada geçen gün (kurumun gün sayımıyla). */
export const stageDays = (v: string) => daysBetween(v);
/** Açık bir kayıt bulunduğu aşamanın hedef süresini aştıysa kaç gün geciktiğini döner (yoksa 0). */
export const overdueDays = (p: Proposal) => {
  if (CLOSED.includes(p.status)) return 0;
  const target = STAGE_TARGET_DAYS[p.status];
  return target ? Math.max(0, stageDays(p.stageAt) - target) : 0;
};

/** Gecikme metni hedef süreyle birlikte: "6 gün gecikti (hedef 7 takvim günü)" ya da "(hedef 3 iş günü)".
 * Kural ekranda görünsün diye birim her zaman yazılır. Gecikme yoksa "". */
export const lateLabel = (p: Proposal) => {
  const late = overdueDays(p);
  return late > 0 ? `${late} gün gecikti (hedef ${STAGE_TARGET_DAYS[p.status]} ${dayUnit()})` : "";
};

/** Öneriyi bekleten açık destek işleri (IT, Teknik İşler…): birim, talep no ve kaç gündür beklediği. */
export const supportWaits = (p: Proposal) =>
  CLOSED.includes(p.status)
    ? []
    : (p.support || [])
        .filter(
          (a: any) =>
            a.blocking && !["Tamamlandı", "İptal edildi"].includes(a.status),
        )
        .map((a: any) => ({
          id: a.id as string,
          unit: a.unit as string,
          ticket: (a.ticket || "") as string,
          days: a.since ? age(a.since) : undefined,
        }));
/** "IT bekleniyor · Talep INC-1 · 6 gün" biçiminde kısa metin. */
export const supportWaitText = (w: {
  unit: string;
  ticket: string;
  days?: number;
}) =>
  w.unit +
  " bekleniyor" +
  (w.ticket ? " · Talep " + w.ticket : " · talep no yok") +
  (w.days !== undefined ? " · " + w.days + " gün" : "");

/** Görünürlük hesabı için kullanıcı, bölüm → müdürlük ve organizasyon hiyerarşisi bilgisi. */
export type VisibilityContext = {
  users: { id: string; directorate: string }[];
  matrix: any[];
  org?: OrgDefinitions;
};
const dirOf = (ctx: VisibilityContext | undefined, userId?: string) =>
  userId ? ctx?.users.find((x) => x.id === userId)?.directorate : undefined;
/** Bölümün (operasyonun) bağlı olduğu müdürlük: matriste tanımlıysa o, yoksa bölüm sorumlusunun müdürlüğü. */
export const operationDirectorate = (
  ctx: VisibilityContext | undefined,
  operation: string,
) => {
  const row = ctx?.matrix.find((r: any) => r.operation === operation);
  return row?.directorate || dirOf(ctx, row?.operationOwner);
};
export const MANAGER_ROLES = ["manager", "director", "gm"];
/** Raporlar ekranı (etki ve kazanç, rapor oluşturucu) ve onun sunucudaki karşılığı (MCP `kazanc_ozeti`) kimin.
 * Kullanıcı kararı 25 Aralık 2026: çalışan Raporlar'ı görmez; kendi önerilerinin sayısı ve kazancı ana sayfadadır.
 * Kullanıcı kararı 29 Aralık 2026 (kör test): ekip lideri de görmez. Bölüm sorumlusu, yönetici, müdür,
 * direktör, genel müdür ve sistem yöneticisi görür. Listede olmayan rol görmez (yeni rol açıkça eklenir).
 * Ekran (menü ve yönlendirici) ile sunucu aynı işlevi kullanır; test: tests/rapor-yetkisi.test.ts. */
export const RAPOR_ROLLERI = ["admin", "operation", ...MANAGER_ROLES];
export const raporGorur = (u: { id: string; role: string } | null | undefined) =>
  !!u && RAPOR_ROLLERI.includes(u.role);
/** Tanım adının saklanan yazımı: baştaki, sondaki ve ardışık boşluk atılır. */
export const adDuzelt = (x: unknown, sinir = 60) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, sinir).trim();
/** İki ad aynı mı: büyük/küçük harf ve boşluk farkı ayrı ad sayılmaz ("Rampa 3" = "rampa 3", kör test 29 Aralık 2026). */
export const adAnahtari = (x: unknown) => adDuzelt(x, 200).toLocaleLowerCase("tr");
/** Zorunlu ya da yazılmışsa denetlenen her metnin en az uzunluğu (kör test, 29 Aralık 2026): gerekçe 3, başlık 5, sorun 10, aksiyon
 * adı 1 karakter istiyordu. Sunucu ve formlar bu tek sayıyı kullanır. */
export const MIN_METIN = 5;
/** Ekranda gerçekten görünen metin: sıfır genişlikli boşluk gibi görünmeyen karakterler (U+200B, U+FEFF …) sayılmaz. Yalnız uzunluk
 * denetiminde kullanılır, saklanan metin değişmez (emoji birleştirenler bozulmasın). trim() bunları atmadığı için beş görünmez
 * karakterle boş gerekçe geçiyordu (1 Ocak 2027). */
export const gorunen = (x: unknown) => (typeof x === "string" ? x.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, "").trim() : "");
/** Uygulama maliyetinin kalemleri (29 Aralık 2026 kararı); toplamı program hesaplar. */
export const MALIYET_KALEMLERI = [
  ["material", "Malzeme"],
  ["labor", "İşçilik"],
  ["software", "Yazılım / lisans"],
  ["service", "Dış hizmet"],
] as const;
/** Kazancın hesabı var mı: yalnız "Parasal" türde tutar, dönem ve maliyet sorulur ve gösterilir. */
export const parasal = (g?: { type?: string } | null) => g?.type === "Parasal";
/** Karar verilmeden en çok bu kadar yönlendirilir; sonrakinde karar sorumlunun üstüne geçer. */
export const MAX_FORWARDS = 2;
/** Değerlendirme aşamalarında karar verebilecek kişi: rolü uygun olan ya da atama matrisinde bu göreve yazılan.
 * Sunucu (yönlendirme, devir) ve kişi seçim listesi aynı kuralı kullanır. */
export const canEvaluate = (
  u: { id: string; role: string; active?: number } | undefined,
  status: string,
  matrix: any[],
) => {
  if (!u || u.active === 0) return false;
  if (u.role === "admin" || MANAGER_ROLES.includes(u.role)) return true;
  if (status === STAGES[0])
    return u.role === "pre" || matrix.some((r) => r.pre === u.id);
  if (status === STAGES[1])
    return (
      u.role === "operation" || matrix.some((r) => r.operationOwner === u.id)
    );
  return false;
};
/** Kurulumun saatiyle bugünün tarihi (YYYY-AA-GG). */
export const todayTR = () => kurulumGunu();
/** Kişi o gün izinde mi; izindeyse tarihleri döner. */
export const leaveOf = (
  s: { settings?: State["settings"] } | null | undefined,
  id: string,
  day = todayTR(),
) => {
  const l = s?.settings?.leaves?.[id];
  return l && l.from <= day && day <= l.to ? l : undefined;
};
/** Kişi etiketi: ad tekil değilse departman eklenir ("Mehmet Özkan · Depo Operasyonları").
 * Kör test 18.12.2026: rapor süzgecinde iki "Mehmet Özkan" ayırt edilemiyordu. Gruplama anahtarı yine kimliktir. */
export const kisiEtiketi = (
  u: { id: string; name: string; department?: string } | undefined,
  users: { id: string; name: string }[],
) => {
  if (!u) return "—";
  const ayni = users.filter((x) => x.name === u.name).length > 1;
  return ayni && u.department ? u.name + " · " + u.department : u.name;
};
/** Başkası adına öneri girme (saha kararı 18.12.2026: "kendi ekibinden birine öneri girebilir"; saha turu:
 * yalnız Çalışan rolündekiler, çünkü özellik bilgisayarı olmayan çalışan için; değerlendirici ve yönetici sistemi kendi kullanır).
 * Kullanıcı kararı 29 Aralık 2026 (kör test): yalnız ekip lideri, yöneticisi olduğu çalışan için. Aynı departmandaki
 * çalışma arkadaşı adına girilmez. Kişi kendisi, pasif ya da başka ekipten biri olamaz. Sunucu (lib/workflow.ts › create) ve form aynı işlevi kullanır. */
export const canEnterFor = (
  u: { id: string },
  target: { id: string; manager?: string; active?: number; role?: string } | undefined,
) =>
  !!target &&
  target.role === "employee" &&
  target.id !== u.id &&
  target.active !== 0 &&
  target.manager === u.id;
/** Öneri sayısına giren kayıt: iptal edilen ve "öneri değil" diye reddedilen girmez. */
export const countsAsProposal = (p: {
  status: string;
  rejectReason?: string;
}) =>
  p.status !== "İptal edildi" &&
  p.status !== SAFETY &&
  !(p.status === "Reddedildi" && p.rejectReason === NOT_A_PROPOSAL);
/** Yöneticinin kapsadığı müdürlükler: müdür → kendi müdürlüğü; direktör → direktörlüğüne bağlı müdürlükler;
 * genel müdür → genel müdürlüğe bağlı direktörlüklerin müdürlükleri. Direktör ve genel müdürde unvan birimi
 * kullanıcının "directorate" alanında tutulur. */
export const scopeDirectorates = (
  u: { role: string; directorate: string },
  org?: OrgDefinitions,
): string[] => {
  if (u.role === "manager") return [u.directorate];
  if (!org) return [];
  if (u.role === "director")
    return org.levels.division
      ? org.directorates
          .filter((d) => d.division === u.directorate)
          .map((d) => d.name)
      : [];
  if (u.role === "gm") {
    if (!org.levels.group || !org.levels.division) return [];
    const divisions = org.divisions
      .filter((d) => d.group === u.directorate)
      .map((d) => d.name);
    return org.directorates
      .filter((d) => divisions.includes(d.division))
      .map((d) => d.name);
  }
  return [];
};
/** Yönetici bir öneriyi şu durumlardan biri kendi kapsamındaysa yönetir:
 * önerenin müdürlüğü, bölümün müdürlüğü, önerinin şu an beklediği kişinin veya değerlendiricinin müdürlüğü. */
export const managesProposal = (
  p: Proposal,
  u: { id: string; role: string; directorate: string },
  ctx?: VisibilityContext,
) => {
  if (!MANAGER_ROLES.includes(u.role)) return false;
  const scope = scopeDirectorates(u, ctx?.org);
  return [
    p.directorate,
    operationDirectorate(ctx, p.operation),
    dirOf(ctx, p.owner),
    dirOf(ctx, p.evaluator),
  ].some((d) => !!d && scope.includes(d));
};

/** Öneren (ya da onun adına giren) önerisini hâlâ geri çekip düzeltebilir mi (IVM-05)? Yalnız ilk aşamada ve
 * değerlendirme başlamadan: kimse yönlendirmemiş, başka biri yorum yazmamış, öneri bu aşamaya geri dönmemiş olmalı.
 * Toplu devir ve izin geçişi değerlendirme sayılmaz. Sunucu ve ekran aynı kuralı kullanır. */
export const ownerCanChange = (p: Proposal, userId: string) =>
  p.status === STAGES[0] &&
  (p.author === userId || p.enteredBy === userId) &&
  !p.forwards &&
  !p.reviewed &&
  !p.stageLog?.length &&
  !(p.comments || []).some(
    (c) => c.actor !== p.author && c.actor !== p.enteredBy && !(p.coAuthors || []).includes(c.actor),
  );

/** Kullanıcının bir öneriyi görüp göremeyeceği. Sunucu (state, ek, yorum) aynı kuralı kullanır; SQL karşılığı lib/veri/arsiv.ts › gorur.
 * Süreçte işlem yapan kişi kaydı sonraki aşamalarda da görür. Ön değerlendirici hariç (kullanıcı kararı, 30 Aralık 2026):
 * kararını verince öneri listesinden çıkar; yalnız kendi önerilerini ve hâlâ ona iş düşenleri görür. Geri dönerse yine görünür. */
export const canSee = (
  p: Proposal,
  u: { id: string; role: string; directorate: string },
  ctx?: VisibilityContext,
) =>
  u.role === "admin" ||
  managesProposal(p, u, ctx) ||
  p.author === u.id ||
  (p.coAuthors || []).includes(u.id) ||
  p.owner === u.id ||
  p.evaluator === u.id ||
  p.enteredBy === u.id ||
  p.safety?.to === u.id ||
  p.actions.some((a: any) => a.owner === u.id) ||
  p.support.some((a: any) => a.owner === u.id) ||
  (u.role !== "pre" && p.history.some((h: any) => h.actor === u.id)) ||
  // Ödül sorumlusu (İK) ödül kararı için tamamlanan önerileri görür.
  (u.role === "reward" && p.status === "Tamamlandı");

export type OrgDefinitions = {
  departments: { name: string; directorate: string }[];
  directorates: { name: string; division: string }[];
  divisions: { name: string; group: string }[];
  groups: string[];
  levels: { division: boolean; group: boolean };
};
export type TransferChange = {
  type: "owner" | "action" | "matrix";
  proposalId?: string;
  actionId?: string;
  operation?: string;
  key?: string;
  prev: string;
  next: string;
  /** Bölüm değiştiren yönlendirmede önceki/sonraki bölüm (geri almada bölüm de döner). */
  prevOperation?: string;
  nextOperation?: string;
};
export type Transfer = {
  id: string;
  at: string;
  actor: string;
  kind: "user" | "proposal" | "bulk" | "matrix";
  from?: string;
  to: string;
  reason: string;
  changes: TransferChange[];
  /** Toplu devirde aynı işlemle yapılan devirler aynı batch değerini taşır. */
  batch?: string;
  undone?: { at: string; actor: string; reverted: number; skipped: number };
  /** Bölüm birleştirmesi: geri almada bölüm, matris satırı ve kampanyalar eski hâline döner. */
  merge?: { from: string; to: string; row: any; index: number; campaigns: string[] };
};

/** Anonim önerilerde istemciye giden kayıtta önerenin yerine geçen değer. */
export const ANON = "anonim";
/** Anonim önerinin geçmiş metinlerinde önerenin adı yerine yazılan ifade. */
export const ANON_LABEL = "Öneren (anonim)";
/** Metindeki adı yalnız tam ad olarak ANON_LABEL ile değiştirir: "Ali Kaya" gizlenirken "Ali Kayalı" bozulmaz.
 * \b Türkçe harfleri tanımadığı için harf/rakam sınırı Unicode sınıflarıyla aranır. */
export function scrubName(text: string, name?: string) {
  if (!name) return text;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp("(?<![\\p{L}\\p{N}])" + esc + "(?![\\p{L}\\p{N}])", "gu"), () => ANON_LABEL);
}
/** Anonim öneriyi öneren dışındaki bir görüntüleyici için gizler: önerenin kimliği geçen her alan ANON olur.
 * Yetki kontrolleri sunucuda gerçek kayıt üzerinde yapılır; bu yalnızca dışarı giden kopyayı değiştirir. */
export function redactProposal<T extends Proposal>(p: T, viewerId: string, authorName?: string): T {
  if (!p.anonymous || p.author === viewerId) return p;
  const a = p.author;
  const r = (id: any) => (id === a ? ANON : id);
  // Geçmiş metinleri de önerenin adını taşıyabilir (ör. eski kayıtlarda "Kullanıcı devri: Ad → …"); ad varsa metinden de silinir.
  const scrub = (t: any) =>
    authorName && typeof t === "string" ? scrubName(t, authorName) : t;
  return {
    ...p,
    author: ANON,
    // Küçük departmanda departman adı, tek departmanlı müdürlükte müdürlük adı kişiyi ele verir (29 Aralık 2026 ve 1 Ocak 2027).
    department: "",
    directorate: "",
    owner: r(p.owner),
    history: (p.history || []).map((h: any) => ({ ...h, actor: r(h.actor), text: scrub(h.text) })),
    comments: p.comments?.map((c) => ({ ...c, actor: r(c.actor) })),
    actions: (p.actions || []).map((x: any) => ({ ...x, owner: r(x.owner) })),
    support: (p.support || []).map((x: any) => ({ ...x, owner: r(x.owner) })),
  };
}

/** Anonim önerilerin yan kayıtlarını (ödül, devir) görüntüleyiciye göre gizler (denetim GH-009).
 * - Ödül: alıcı listesinde önerenin kimliği yalnız ödeme için İK'ya (role "reward") ve önerenin kendisine açıktır;
 *   sistem yöneticisi ve diğerleri "anonim" görür (KVKK bilgilendirmesi ve form açıklaması böyle söyler).
 * - Devir: kayıtlar yalnız sistem yöneticisine gider; onda da anonim önerinin önceki/sonraki sorumlusu öneren ise "anonim" olur
 *   (revizyondaki anonim önerinin sorumlusu öneren olduğundan "X'in işleri devredildi" kaydı kimliği ele verirdi).
 * Proposal listesi redactProposal ile ayrıca gizlenir; bu işlev yalnız State'in diğer alanlarını değiştirir. */
export function redactSideRecords(
  s: Pick<State, "proposals" | "rewards" | "transfers">,
  viewer: { id: string; role: string },
): { rewards: State["rewards"]; transfers: State["transfers"] } {
  const anon = new Map(s.proposals.filter((p) => p.anonymous).map((p) => [p.id, p.author]));
  const rewards = (s.rewards || []).map((r) => {
    const author = anon.get(r.proposalId);
    if (!author || viewer.role === "reward" || viewer.id === author) return r;
    return { ...r, recipients: r.recipients.map((x) => (x.userId === author ? { ...x, userId: ANON } : x)) };
  });
  const transfers =
    viewer.role !== "admin"
      ? []
      : (s.transfers || []).map((t) => {
          // Önerenin sorumlu olduğu anonim öneri değişikliği istemci kopyasından çıkarılır: "X'in işleri" kaydında
          // ANON yazmak bile, değişikliğin önceki sahibinin X olduğu bilindiği için kimliği ele verirdi. Geri alma sunucuda
          // gerçek kayıt üzerinde çalışır; burada yalnız sayısı kalır.
          const gizli = (c: TransferChange) =>
            !!c.proposalId && anon.has(c.proposalId) && (c.prev === anon.get(c.proposalId) || c.next === anon.get(c.proposalId));
          const kalan = t.changes.filter((c) => !gizli(c));
          return kalan.length === t.changes.length ? t : { ...t, changes: kalan, hiddenChanges: t.changes.length - kalan.length };
        });
  return { rewards, transfers };
}

/** Eski "fikre destek" kimlik listesini dışarı giden kopyadan siler (özellik 18.12.2026'da kaldırıldı; veri kalır). */
export function endorseView<T extends Proposal>(p: T, _viewerId?: string): T {
  const { endorsements: _gizli, ...rest } = p;
  void _gizli;
  return rest as T;
}

/** İstemciye giden öneri: anonimlik uygulanır; eklerin içeriği değil yalnız adı ve boyutu gider (/api/attachment). */
export function sunulan(p: any, viewerId: string, users: { id: string; name: string }[]): any {
  return {
    // Anonim önerilerde önerenin kimliği yalnızca önerenin kendisine gider.
    ...endorseView(redactProposal(p, viewerId, users.find((x) => x.id === p.author)?.name), viewerId),
    attachments: (p.attachments || []).map((a: any, i: number) => ({
      index: i,
      name: a.name,
      kind: a.kind || "",
      size: Math.round(((a.data || "").length * 3) / 4),
      type: (a.data || "").slice(5, (a.data || "").indexOf(";")),
    })),
  };
}

export type Campaign = {
  id: string;
  title: string;
  description?: string;
  /** YYYY-AA-GG, iki uç dahil. */
  start: string;
  end: string;
  /** Odak alanı (isteğe bağlı): iyileştirme alanı ve/veya bölüm. */
  category?: string;
  operation?: string;
  /** Ödül / tanınma açıklaması (ör. "En yüksek puanlı 3 öneriye hediye çeki"). */
  reward?: string;
};
/** Bugün (kurulumun saati) açık olan kampanyalar. */
export const activeCampaigns = (
  campaigns: Campaign[] = [],
  today = kurulumGunu(),
) => campaigns.filter((c) => c.start <= today && today <= c.end);

/** Onaylı kazancın sayıldığı kayıt mı? Geçerli, müdür onaylı ve sonuçsuz kapanmamış. Ana sayfa kutusu ve
 * rapor oluşturucu aynı süzgeci kullanır (yöntem denetimi B3). */
export const hasApprovedGain = (p: Pick<Proposal, "status" | "gain">) =>
  !!p.gain && !!p.gain.approved && p.gain.valid !== false && !CLOSED_UNSUCCESSFUL.includes(p.status);
/** Ana sayfadaki kazanç kutusu: onaylı ve onay bekleyen ilk yıl brüt kazanç (aylık × 12, yıllık, tek seferlik).
 * Rapor oluşturucunun "İlk yıl kazanç" ölçüsüyle aynı sayıdır. Eski kutu yalnız "Yıllık" dönemi topluyordu:
 * aylık 10.000 + tek seferlik 120.000 + yıllık 120.000 için kutu 120.000, rapor 360.000 gösteriyordu. */
export function approvedGainTotals(ps: Pick<Proposal, "status" | "gain">[]) {
  let firstYear = 0,
    pending = 0;
  for (const p of ps) {
    if (hasApprovedGain(p)) firstYear += gainFigures(p.gain).annual;
    else if (p.gain && !p.gain.approved && p.gain.valid !== false && !CLOSED_UNSUCCESSFUL.includes(p.status))
      pending += gainFigures(p.gain).annual;
  }
  return { firstYear: Math.round(firstYear), pending: Math.round(pending) };
}

/** Kazanç rakamları: ilk yıl brüt kazanç (aylık × 12, yıllık, tek seferlik olduğu gibi), uygulama maliyeti,
 * ilk yıl net kazanç (brüt − maliyet) ve maliyetin kaç ayda geri döndüğü (tekrarlayan kazançlarda). */
export function gainFigures(
  g?: { amount?: number; cost?: number; period?: string } | null,
) {
  const amount = Number(g?.amount) || 0,
    cost = Number(g?.cost) || 0;
  const annual = g?.period === "Aylık" ? amount * 12 : amount;
  const monthly =
    g?.period === "Aylık" ? amount : g?.period === "Yıllık" ? amount / 12 : 0;
  return {
    annual,
    cost,
    net: annual - cost,
    paybackMonths:
      cost > 0 && monthly > 0 ? Math.ceil((cost / monthly) * 10) / 10 : null,
  };
}

/** Kişinin üzerindeki işler: sorumlu olduğu açık öneriler, açık önerilerdeki açık aksiyonları ve matris görevleri. */
/** Tam sayıya yuvarlanan yüzde; %0 yalnız hiç yoksa, %100 yalnız hepsiyse yazılır. 300 kişide 1 kişi "%0", 299 kişi "%100"
 * görünüyordu: uçlarda bir ondalık verilir (0,3 · 99,7). */
export function yuzde(n: number, toplam: number) {
  if (!toplam) return 0;
  const o = (n / toplam) * 100, t = Math.round(o);
  if (n > 0 && t === 0) return Math.max(0.1, Math.round(o * 10) / 10);
  if (n < toplam && t === 100) return Math.min(99.9, Math.round(o * 10) / 10);
  return t;
}

export function workloadOf(
  proposals: { status: string; owner?: string; actions: { owner?: string; status: string }[] }[],
  matrix: Record<string, any>[],
  id: string,
) {
  const open = proposals.filter((p) => !CLOSED.includes(p.status));
  return {
    proposals: open.filter((p) => p.owner === id).length,
    actions: open
      .flatMap((p) => p.actions)
      .filter(
        (a) =>
          a.owner === id &&
          !["Tamamlandı", "İptal edildi", "Yapılamadı"].includes(a.status),
      ).length,
    matrix: matrix.filter((r) =>
      ["pre", "operationOwner", "gain", "score"].some((k) => r[k] === id),
    ).length,
  };
}
