import { kurulumGunu } from "./saat-dilimi.mjs";
// Toplu öneri aktarımı (eski sistemden Excel ile). Saf fonksiyonlar: doğrula → planla → uygula.
//
// Kararlar (12 Kasım 2026):
//  1. Kapanmış ve açık öneriler aktarılır; açık olan bulunduğu aşamada devam eder, sorumlusu atama tablosundan gelir.
//  2. İvme kendi numarasını verir (KZ-…); eski numara "legacyNo" alanında saklanır ve aramada bulunur.
//  3. Sistemde olmayan öneren, pasif kullanıcı olarak oluşturulur (ad ve departman satırdan).
//  4. Aktarımda e-posta gitmez, ödül kaydı oluşmaz.
//  5. Aktarılan kazanç onaylı sayılır; kayıt "imported" etiketi taşır, raporlarda dahil/hariç seçilebilir.
//  6. Puan 100 üzerinden tek sayı olarak alınır (kriter kırılımı yok).
import { STAGES, type Proposal, type State, type User } from "./model";
import { listOf } from "./definitions";

export const IMPORT_STATUSES = [
  ...STAGES,
  "Reddedildi",
  "Uygulanamadı",
  "İptal edildi",
];
export const IMPORT_MAX_ROWS = 2000;
/** D1 satır sınırı 2 MB; çalışma alanı tek satırda tutulduğu için pay bırakılır. */
export const STATE_MAX_BYTES = 1_900_000;

/** Excel başlığı → alan. Başlıklar büyük/küçük harf ve Türkçe karakterden bağımsız eşleşir (istemci çevirir). */
export const IMPORT_COLUMNS: {
  key: string;
  label: string;
  required?: boolean;
  hint: string;
}[] = [
  {
    key: "legacyNo",
    label: "Eski no",
    required: true,
    hint: "Eski sistemdeki öneri numarası; tekrar aktarımı engeller",
  },
  {
    key: "created",
    label: "Öneri tarihi",
    required: true,
    hint: "GG.AA.YYYY ya da YYYY-AA-GG",
  },
  { key: "title", label: "Başlık", required: true, hint: "En az 5 karakter" },
  { key: "problem", label: "Mevcut durum", required: true, hint: "Sorun" },
  { key: "solution", label: "Çözüm önerisi", required: true, hint: "" },
  {
    key: "author",
    label: "Öneren kullanıcı adı",
    required: true,
    hint: "Sistemde yoksa pasif kullanıcı oluşturulur",
  },
  {
    key: "authorName",
    label: "Öneren adı",
    hint: "Yeni (pasif) kullanıcı için zorunlu",
  },
  {
    key: "authorDepartment",
    label: "Öneren departmanı",
    hint: "Yeni (pasif) kullanıcı için zorunlu; Tanımlar'da olmalı",
  },
  {
    key: "coAuthors",
    label: "Birlikte önerenler",
    hint: "Kullanıcı adları, noktalı virgülle",
  },
  {
    key: "operation",
    label: "Bölüm",
    required: true,
    hint: "Tanımlar'daki bölümlerden",
  },
  { key: "category", label: "Öneri sınıfı", hint: "Boşsa ilk sınıf" },
  { key: "subcategory", label: "Alt sınıf", hint: "" },
  { key: "location", label: "Lokasyon", hint: "" },
  {
    key: "status",
    label: "Durum",
    required: true,
    hint: IMPORT_STATUSES.join(", "),
  },
  {
    key: "stageAt",
    label: "Durum tarihi",
    hint: "Kapanış ya da bulunduğu aşamaya giriş tarihi; boşsa öneri tarihi",
  },
  {
    key: "reason",
    label: "Neden",
    hint: "Reddedildi / Uygulanamadı için Tanımlar'daki nedenlerden",
  },
  {
    key: "reasonNote",
    label: "Açıklama",
    hint: "Ret ya da uygulanamama açıklaması",
  },
  { key: "gainType", label: "Kazanç türü", hint: "Parasal, Zaman…" },
  {
    key: "gainAmount",
    label: "Kazanç tutarı",
    hint: "₺; parasal olmayanlarda 0",
  },
  {
    key: "gainPeriod",
    label: "Kazanç dönemi",
    hint: "Tek seferlik, Aylık, Yıllık",
  },
  { key: "gainCost", label: "Uygulama maliyeti", hint: "₺" },
  { key: "gainBefore", label: "Önce", hint: "" },
  { key: "gainAfter", label: "Sonra", hint: "" },
  { key: "score", label: "Puan", hint: "0–100" },
  { key: "anonymous", label: "Anonim", hint: "Evet / Hayır" },
];

/** Şablondaki örnek satırları işaretleyen önek: bu önekle başlayan eski no ya da kullanıcı adı aktarılmaz
 * (şablon silinmeden yüklenirse örnek öneri gerçek kayıt olmasın; hata defteri "Şablondaki örnek satır"). */
export const SAMPLE_PREFIXES = ["örnek-", "ornek-", "sample-", "ornek.", "sample."];
export const isSampleKey = (v: any) => {
  const s = String(v ?? "").trim().toLocaleLowerCase("tr");
  return SAMPLE_PREFIXES.some((x) => s.startsWith(x));
};
/** Tarihin sonundaki saati atar: "14.02.2023 13:45:10", "2/14/2023 1:45 PM". Başka ek ("14.02.2023 sabah") kalır, okunmaz. */
export const dateOnly = (v: any) => {
  const s = String(v ?? "").trim();
  // Bu kadar uzun hücre tarih değildir; ifade uzun metinde geri dönerek yavaşlar.
  if (s.length > 100) return s;
  return s
    .replace(/[ \u00a0T,]+\d{1,2}[:.]\d{2}([:.]\d{2}(\.\d+)?)?\s*([AaPp]\.?[Mm]\.?|[ÖöOo][ÖöSsOo])?$/, "")
    .trim();
};
export type ImportLocale = "tr" | "en";
/** "12.03.2025", "2025-03-12" ya da ISO → ISO (öğlen, saat dilimi kaymasın).
 * Noktalı yazım her dilde gün.ay.yıl'dır. Eğik ya da kısa çizgili yazım ("03/04/2025", "03-04-2025") Türkçede gün/ay/yıl;
 * İngilizcede gün ve ay sırası belli değildir (ABD ay/gün yazar): biri 12'den büyükse sıra ondan anlaşılır,
 * ikisi de 12 ve altındaysa tahmin edilmez, null döner (hata defteri "ISO tarih metni 11 Şubat okundu"). */
export function parseDate(v: any, locale: ImportLocale = "tr"): string | null {
  // Eski sistem dökümü çoğunlukla saatle gelir ("14.02.2023 13:45", "29-02-2016 01:16", "2/14/2023 1:45 PM"); gün yeter.
  const s = dateOnly(v);
  if (!s) return null;
  let y: number, m: number, d: number;
  let mm = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) || s.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/);
  if (mm) [y, m, d] = [Number(mm[1]), Number(mm[2]), Number(mm[3])];
  else if ((mm = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)))
    [d, m, y] = [Number(mm[1]), Number(mm[2]), Number(mm[3])];
  else if ((mm = s.match(/^(\d{1,2})([/-])(\d{1,2})\2(\d{4})$/))) {
    mm = [mm[0], mm[1], mm[3], mm[4]] as unknown as RegExpMatchArray;
    const [a, b] = [Number(mm[1]), Number(mm[2])];
    y = Number(mm[3]);
    if (locale === "tr") [d, m] = [a, b];
    else if (a > 12 && b <= 12) [d, m] = [a, b];
    else if (b > 12 && a <= 12) [m, d] = [a, b];
    else if (a === b) [d, m] = [a, b];
    else return null;
  } else return null;
  const dt = new Date(Date.UTC(y, m - 1, d, 9));
  if (
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d ||
    y < 1990 ||
    y > 2100
  )
    return null;
  return dt.toISOString();
}
/** İngilizcede iki anlamlı tarih mi (ör. 03/04/2025): hata iletisinde nedeni söylemek için. */
export const ambiguousDate = (v: any, locale: ImportLocale) => {
  const mm = dateOnly(v).match(/^(\d{1,2})[/-](\d{1,2})[/-]\d{4}$/);
  return locale === "en" && !!mm && Number(mm[1]) <= 12 && Number(mm[2]) <= 12 && mm[1] !== mm[2];
};
/** Sayı yazımı dosyanın diline göre okunur (hata defteri "İngilizce arayüzde \"1,000\" 1,0 okundu").
 * Türkçe: nokta binlik, virgül ondalık ("48.000", "12.500,50"); tek ondalık nokta ("12.5", "0.500") korunur.
 * İngilizce: virgül binlik, nokta ondalık ("48,000", "12,500.50"). İngilizce ekranda açılan Türkçe dosya ("12.500,50",
 * "48.000") 12,5005 ya da 48 okunmaz: virgül noktadan sonraysa ya da noktadan sonra üç hane varsa null döner, satır söylenir. */
export function parseNum(v: any, locale: ImportLocale = "tr"): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v ?? "")
    .replace(/[₺€$£\s\u00a0\u202f]/g, "")
    .trim();
  if (!s || s.length > 100) return null;
  if (locale === "en") {
    if (/,\d{1,2}$/.test(s) && !/\./.test(s) && !/^-?\d{1,3}(,\d{3})+$/.test(s)) return null;
    if (/\..*,/.test(s) || /^-?[1-9]\d{0,2}\.\d{3}$/.test(s)) return null;
    s = s.replace(/,/g, "");
  } else if (/,\d+$/.test(s) || /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s))
    s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
/** Gün olarak karşılaştırılır: tarih öğlen saatiyle saklanır, bugünün tarihi sabah "gelecekte" sayılmasın. */
const gelecek = (iso: string) => kurulumGunu(Date.parse(iso)) > kurulumGunu(Date.now());
const yes = (v: any) =>
  ["evet", "e", "1", "true", "x"].includes(
    String(v ?? "")
      .trim()
      .toLocaleLowerCase("tr"),
  );
const norm = (v: any) => String(v ?? "").trim();

export type PlannedRow = {
  line: number;
  row: Record<string, any>;
  authorKey: string;
  coAuthorKeys: string[];
};
export type NewUser = {
  username: string;
  name: string;
  department: string;
  directorate: string;
};

export function planImport(
  rows: Record<string, any>[],
  state: State,
  users: User[],
  locale: ImportLocale = "tr",
) {
  const errors: string[] = [];
  const plan: PlannedRow[] = [];
  const newUsers = new Map<string, NewUser>();
  const byUsername = new Map(
    users.map((u) => [String(u.username || "").toLowerCase(), u]),
  );
  const known = new Set(state.proposals.map((p) => p.legacyNo).filter(Boolean));
  const seen = new Set<string>();
  const names = (k: any) => listOf(state, k).map((x) => x.name);
  const categories = listOf(state, "categories");
  /** Kazanç onayı bölüm sorumlusunun yöneticisine düşer; bölüm açılıp matrisi doldurulmadıysa işi alacak kimse yoktur. */
  const kazancOnaycisi = (bolum: string) => {
    const sorumlu = state.matrix.find((m) => m.operation === bolum)?.operationOwner;
    return users.find((x) => x.id === sorumlu)?.manager;
  };
  const depts = state.settings?.org?.departments || [];
  if (rows.length > IMPORT_MAX_ROWS)
    errors.push(
      "Tek seferde en fazla " +
        IMPORT_MAX_ROWS +
        " satır aktarılır; dosyayı bölün.",
    );
  rows.slice(0, IMPORT_MAX_ROWS).forEach((r, i) => {
    const line = "Satır " + (i + 2) + ": ";
    const err = (t: string) => errors.push(line + t);
    const before = errors.length;
    const legacyNo = norm(r.legacyNo);
    if (isSampleKey(legacyNo) || isSampleKey(r.author))
      return err("şablonun örnek satırı; aktarmadan önce silin");
    if (!legacyNo) err("eski no boş");
    else if (known.has(legacyNo))
      err("eski no " + legacyNo + " daha önce aktarılmış");
    else if (seen.has(legacyNo))
      err("eski no " + legacyNo + " dosyada iki kez var");
    const created = parseDate(r.created, locale);
    if (!created)
      err(
        (ambiguousDate(r.created, locale)
          ? "öneri tarihinde gün ve ay ayırt edilemiyor; YYYY-AA-GG yazın ("
          : "öneri tarihi okunamadı (") +
          norm(r.created) +
          ")",
      );
    else if (gelecek(created)) err("öneri tarihi gelecekte");
    if (norm(r.title).length < 5) err("başlık en az 5 karakter olmalı");
    // Uzun metin sessizce kısaltılmaz (hata defteri "Söylenmeden kısaltma"): sınır aşılırsa satır söylenir.
    if (norm(r.title).length > 200) err("başlık 200 karakterden uzun (" + norm(r.title).length + ")");
    for (const [k, ad] of [["problem", "mevcut durum"], ["solution", "çözüm"]] as const)
      if (norm(r[k]).length > 6000) err(ad + " 6000 karakterden uzun (" + norm(r[k]).length + ")");
    if (norm(r.problem).length < 3) err("mevcut durum boş");
    if (norm(r.solution).length < 3) err("çözüm boş");
    if (!state.operations.includes(norm(r.operation)))
      err("bölüm Tanımlar'da yok (" + norm(r.operation) + ")");
    const status = norm(r.status);
    if (!IMPORT_STATUSES.includes(status))
      err("durum tanınmadı (" + status + ")");
    else if (
      STAGES.slice(0, 7).includes(status) &&
      !state.matrix.some((m) => m.operation === norm(r.operation))
    )
      err(
        "açık öneri için bölümün atama tablosu tanımlı olmalı (" +
          norm(r.operation) +
          ")",
      );
    else if (status === STAGES[5] && !kazancOnaycisi(norm(r.operation)))
      err("Kazanç onayı için bölümün sorumlusu ve onun yöneticisi tanımlı olmalı (" + norm(r.operation) + ")");
    const stageAt = r.stageAt ? parseDate(r.stageAt, locale) : created;
    if (r.stageAt && !stageAt) err("durum tarihi okunamadı");
    else if (r.stageAt && gelecek(stageAt!)) err("durum tarihi gelecekte");
    if (created && stageAt && stageAt < created)
      err("durum tarihi öneri tarihinden önce");
    // Öneren: kullanıcı adıyla; yoksa ad + departmanla pasif kullanıcı açılacak.
    const authorKey = norm(r.author).toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(authorKey))
      err("öneren kullanıcı adı geçersiz (" + norm(r.author) + ")");
    else if (!byUsername.has(authorKey) && !newUsers.has(authorKey)) {
      const dept = depts.find(
        (d) =>
          d.name.toLocaleLowerCase("tr") ===
          norm(r.authorDepartment).toLocaleLowerCase("tr"),
      );
      if (!norm(r.authorName))
        err(
          authorKey + " sistemde yok; pasif kullanıcı için öneren adı gerekli",
        );
      else if (!dept)
        err(
          authorKey +
            " sistemde yok; öneren departmanı Tanımlar'da olmalı (" +
            norm(r.authorDepartment) +
            ")",
        );
      else
        newUsers.set(authorKey, {
          username: authorKey,
          name: norm(r.authorName).slice(0, 80),
          department: dept.name,
          directorate: dept.directorate,
        });
    }
    const coAuthorKeys = norm(r.coAuthors)
      .split(/[;,]/)
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean);
    for (const k of coAuthorKeys)
      if (!byUsername.has(k) && !newUsers.has(k))
        err("birlikte öneren " + k + " sistemde yok");
    if (coAuthorKeys.length > 5) err("en fazla 5 birlikte öneren");
    if (yes(r.anonymous) && coAuthorKeys.length)
      err("anonim öneride birlikte öneren olamaz");
    // Sınıf, lokasyon, nedenler (pasif maddeler de kabul: eski kayıtlar).
    const category = norm(r.category) || categories[0]?.name;
    const cat = categories.find((c) => c.name === category);
    if (!cat) err("öneri sınıfı Tanımlar'da yok (" + category + ")");
    if (
      norm(r.subcategory) &&
      !(cat?.subs || []).some((x) => x.name === norm(r.subcategory))
    )
      err("alt sınıf tanımlı değil");
    if (
      norm(r.location) &&
      !(state.settings?.locations || []).includes(norm(r.location))
    )
      err("lokasyon Tanımlar'da yok");
    if (
      status === "Reddedildi" &&
      norm(r.reason) &&
      !names("rejectReasons").includes(norm(r.reason))
    )
      err("ret nedeni Tanımlar'da yok (" + norm(r.reason) + ")");
    if (
      status === "Uygulanamadı" &&
      !names("notImplementedReasons").includes(norm(r.reason))
    )
      err(
        "uygulanamama nedeni Tanımlar'daki listeden olmalı (" +
          norm(r.reason) +
          ")",
      );
    // Kazanç: yalnız kazanç aşamasını geçmiş önerilerde; varsa tür ve dönem listeden.
    const hasGain = [r.gainType, r.gainAmount, r.gainCost].some(
      (x) => norm(x) !== "",
    );
    const gainStages = [STAGES[5], STAGES[6], STAGES[7]];
    if (hasGain) {
      if (!gainStages.includes(status))
        err(
          "kazanç yalnız Kazanç onayı, Puanlama ya da Tamamlandı durumunda girilir",
        );
      if (!names("gainTypes").includes(norm(r.gainType)))
        err("kazanç türü Tanımlar'da yok (" + norm(r.gainType) + ")");
      if (
        !["Tek seferlik", "Aylık", "Yıllık"].includes(
          norm(r.gainPeriod) || "Yıllık",
        )
      )
        err("kazanç dönemi Tek seferlik, Aylık ya da Yıllık olmalı");
      const amount = parseNum(r.gainAmount, locale),
        cost = parseNum(r.gainCost, locale);
      const yazimNotu = locale === "en" ? "; İngilizcede binlik virgül, ondalık noktadır (12,500.50)" : "";
      // Yazılmış ama okunamayan tutar 0 sayılmaz; boş hücre 0'dır.
      if (norm(r.gainAmount) && amount === null) err("kazanç tutarı okunamadı (" + norm(r.gainAmount) + ")" + yazimNotu);
      if (norm(r.gainCost) && cost === null) err("maliyet okunamadı (" + norm(r.gainCost) + ")" + yazimNotu);
      if ((amount ?? 0) < 0 || (cost ?? 0) < 0) err("kazanç ve maliyet negatif olamaz");
      if (norm(r.gainType) !== "Parasal" && (amount ?? 0) > 0)
        err("parasal olmayan kazançta tutar 0 olmalı");
    } else if (gainStages.includes(status))
      err(status + " durumundaki öneride kazanç bilgisi gerekli");
    if (norm(r.score) !== "") {
      const sc = parseNum(r.score, locale);
      if (sc === null || sc < 0 || sc > 100) err("puan 0–100 arası olmalı");
      if (status !== STAGES[7]) err("puan yalnız Tamamlandı durumunda girilir");
    }
    seen.add(legacyNo);
    if (errors.length === before) {
      // Plan, dile bağlı yazımı çözülmüş değerleri taşır: applyImport ISO tarih ve sayı görür, dili bilmesi gerekmez.
      const num = (k: string) => (norm(r[k]) ? parseNum(r[k], locale) : r[k]);
      const row = {
        ...r,
        created,
        ...(r.stageAt ? { stageAt } : {}),
        gainAmount: num("gainAmount"),
        gainCost: num("gainCost"),
        score: num("score"),
      };
      plan.push({ line: i + 2, row, authorKey, coAuthorKeys });
    }
  });
  const byStatus: Record<string, number> = {};
  for (const p of plan)
    byStatus[norm(p.row.status)] = (byStatus[norm(p.row.status)] || 0) + 1;
  return {
    errors,
    plan,
    newUsers: [...newUsers.values()],
    summary: {
      rows: rows.length,
      ready: plan.length,
      byStatus,
      withGain: plan.filter((p) => norm(p.row.gainType)).length,
      newUsers: newUsers.size,
    },
  };
}

/** Planı çalışma alanına uygular. ownerFor: açık önerinin aşama sorumlusu (atama tablosu). E-posta ve ödül üretmez. */
export function applyImport(
  state: State,
  plan: PlannedRow[],
  idByUsername: Map<string, string>,
  usersById: Map<string, { department: string; directorate: string }>,
  actor: string,
  now: string,
  ownerFor: (p: Proposal, status: string) => string,
  batch = "",
) {
  let max = state.proposals.reduce(
    (n, p) => Math.max(n, Number(p.id.split("-").at(-1)) || 0),
    0,
  );
  const year = kurulumGunu(Date.parse(now)).slice(0, 4);
  const created: Proposal[] = [];
  for (const { row: r, authorKey, coAuthorKeys } of plan) {
    const author = idByUsername.get(authorKey)!;
    const au = usersById.get(author);
    const status = norm(r.status);
    // Bugünün tarihi öğlene yazılır; sabah yapılan aktarımda kayıt geleceğe düşmesin.
    const enGec = (iso: string) => (iso > now ? now : iso);
    const createdAt = enGec(parseDate(r.created)!);
    const stageAt = enGec((r.stageAt && parseDate(r.stageAt)) || createdAt);
    const closed = [
      "Tamamlandı",
      "Reddedildi",
      "Uygulanamadı",
      "İptal edildi",
    ].includes(status);
    const p: any = {
      id: "KZ-" + year + "-" + String(++max).padStart(4, "0"),
      legacyNo: norm(r.legacyNo),
      imported: { at: now, by: actor, ...(batch ? { batch } : {}) },
      title: norm(r.title).slice(0, 200),
      problem: norm(r.problem).slice(0, 6000),
      solution: norm(r.solution).slice(0, 6000),
      operation: norm(r.operation),
      category: norm(r.category) || listOf(state, "categories")[0]?.name,
      ...(norm(r.subcategory) ? { subcategory: norm(r.subcategory) } : {}),
      author,
      department: au?.department || "",
      directorate: au?.directorate || "",
      status,
      owner: "",
      created: createdAt,
      stageAt,
      due: "",
      actions: [],
      support: [],
      history: [],
      attachments: [],
      coAuthors: coAuthorKeys.map((k) => idByUsername.get(k)!).filter(Boolean),
      location: norm(r.location),
      expectedBenefit: "",
      _touched: true,
      ...(yes(r.anonymous) ? { anonymous: true } : {}),
    };
    if (!closed) p.owner = ownerFor(p, status);
    if (status === "Reddedildi") p.rejectReason = norm(r.reason) || undefined;
    if (status === "Uygulanamadı")
      p.notImplemented = {
        reason: norm(r.reason),
        note: norm(r.reasonNote),
        at: stageAt,
        by: actor,
      };
    if (norm(r.gainType)) {
      p.gain = {
        amount: parseNum(r.gainAmount) ?? 0,
        cost: parseNum(r.gainCost) ?? 0,
        period: norm(r.gainPeriod) || "Yıllık",
        type: norm(r.gainType),
        before: norm(r.gainBefore) || "—",
        after: norm(r.gainAfter) || "—",
        explanation: "Eski sistemden aktarıldı (eski no " + p.legacyNo + ").",
        approved: status !== STAGES[5],
        approvedAt: status !== STAGES[5] ? stageAt : undefined,
        valid: true,
        previous: [],
      };
    }
    if (status === STAGES[7] && norm(r.score) !== "")
      p.score = {
        total: Math.round(parseNum(r.score)!),
        valid: true,
        values: [],
        imported: true,
        at: stageAt,
      };
    // Kapanmış kayıtlarda aşama süresi raporlarını bozmamak için tek bir "aktarım" adımı tutulur.
    p.history = [
      {
        at: now,
        actor,
        text:
          "Eski sistemden toplu aktarımla alındı. Eski no: " +
          p.legacyNo +
          " · durum: " +
          status,
      },
      ...(status === "Reddedildi"
        ? [
            {
              at: stageAt,
              actor,
              text:
                "Aktarım ret gerekçesi: " +
                (norm(r.reason) || "—") +
                " · " +
                (norm(r.reasonNote) || "—"),
            },
          ]
        : []),
      ...(status === "Uygulanamadı"
        ? [
            {
              at: stageAt,
              actor,
              text:
                "Aktarım uygulanamama gerekçesi: " +
                norm(r.reason) +
                " · " +
                (norm(r.reasonNote) || "—"),
            },
          ]
        : []),
    ];
    created.push(p);
  }
  state.proposals.unshift(...created.reverse());
  return created.length;
}
