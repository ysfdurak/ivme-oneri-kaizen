// Tanımlanabilir listeler, puanlama kriterleri ve aşama hedef süreleri.
// Firmaya göre değişen her şey burada: öneri sınıfları (alt sınıflarıyla), ret ve uygulanamama nedenleri,
// kazanç türleri, puanlama kriterleri, hedef süreler. Varsayılanlarla gelir; Tanımlar'dan değiştirilir.
//
// Kurallar:
//  - Kayıtlar maddenin adını taşır; bir madde yeniden adlandırılınca eski kayıtlar da yeni adla güncellenir.
//  - Kullanılmış madde silinemez, pasife alınır: yeni kayıtta seçilmez, eski kayıtta ve raporda görünür.
//  - Kilitli maddeler sistemin kendi kuralıdır ("Mükerrer öneri", "Parasal"): adı değişmez, silinmez.
import {
  adDuzelt,
  CATEGORY_LIST,
  DAY_COUNT,
  DEFAULT_TARGET_DAYS,
  NOT_IMPLEMENTED_REASONS,
  NOT_A_PROPOSAL,
  REJECT_REASONS,
  STAGE_TARGET_DAYS,
  type Proposal,
  type State,
} from "./model";

export type ListItem = {
  id: string;
  name: string;
  active: boolean;
  locked?: boolean;
  subs?: ListItem[];
};
export type ListKey =
  "categories" | "proposalTypes" | "rejectReasons" | "notImplementedReasons" | "gainTypes";
/** Puan tablosunun bir basamağı: ekranda görünen tanım ve karşılık gelen puan. */
export type Level = { label: string; points: number };
/** Puan tablosu ölçütü: kendi tavan puanı (max) ve basamakları vardır; en yüksek basamak tavana eşittir. */
export type Criterion = {
  id: string;
  name: string;
  description?: string;
  max: number;
  levels: Level[];
};
/** Puan sınıfı: toplam puan "min" ve üstündeyse bu sınıf (A en yüksek). */
export type Grade = { name: string; min: number };
/** Puan tablosu (sürüm 2). Tavanlar toplamı 100; toplam puan basamak puanlarının toplamıdır. */
export type Scoring = {
  version: 2;
  criteria: Criterion[];
  grades: Grade[];
  /** "Örnek iyileştirme" rozetinin verildiği en düşük sınıf. */
  badgeGrade: string;
  /** Eski (ölçek + ağırlık) tanımdan otomatik çevrildi; yönetici gözden geçirip kaydedene kadar true. */
  converted?: boolean;
};
/** Sürüm 2.2.0 öncesi tanım: tek ölçek (1–n) ve ağırlıklar; puan = Σ(değer/ölçek × ağırlık)/Σağırlık × 100. */
export type LegacyScoring = {
  scale: number;
  criteria: { id?: string; name: string; description?: string; weight: number }[];
};

export const LIST_META: Record<
  ListKey,
  { title: string; hint: string; subs?: boolean; max: number }
> = {
  categories: {
    title: "Öneri sınıfları",
    hint: "Önerinin iyileştirme alanı. İstenirse alt sınıf eklenir (ör. Verimlilik › Bekleme israfı); alt sınıf varsa formda seçilir.",
    subs: true,
    max: 30,
  },
  proposalTypes: {
    title: "Öneri tipleri",
    hint: "Bölüm sorumlusu öneriyi kabul ederken seçer (ör. sistem, süreç geliştirme).",
    max: 20,
  },
  rejectReasons: {
    title: "Ret nedenleri",
    hint: "Ret kararında seçilir, raporlarda dağılımı görülür.",
    max: 30,
  },
  notImplementedReasons: {
    title: "Uygulanamama nedenleri",
    hint: "Aksiyon aşamasında hayata geçemeyen öneri kapatılırken seçilir.",
    max: 30,
  },
  gainTypes: {
    title: "Kazanç türleri",
    hint: 'Kazanç girişinde seçilir. "Parasal" tutar alan tek türdür; diğerleri parasal olmayan kazançtır.',
    max: 20,
  },
};

const slug = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/[ç]/g, "c")
    .replace(/[ğ]/g, "g")
    .replace(/[ı]/g, "i")
    .replace(/[ö]/g, "o")
    .replace(/[ş]/g, "s")
    .replace(/[ü]/g, "u")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30) || "madde";
/** Addan üretilen kimlik başka satırda varsa sonuna sıra eklenir: ikiz kimlikli tablo sonraki her kayıtta reddediliyordu (1 Ocak 2027). */
function benzersizKimlik(taban: string, kullanilan: Set<string>) {
  let k = taban;
  for (let i = 2; kullanilan.has(k); i++) k = taban.slice(0, 36) + "-" + i;
  kullanilan.add(k);
  return k;
}
const kimlikleri = (l: any[]) => new Set<string>(l.map((x) => x?.id).filter((x) => typeof x === "string" && x));
/** Kayıtta kalmış ikiz kimlikler okunurken ayrılır (lib/migrate.ts): ilki aynı kalır, sonrakine hep aynı sıra eklenir. */
export function ikizleriAyir<T extends { id?: string }>(l: T[] | undefined) {
  if (!Array.isArray(l)) return;
  const hepsi = kimlikleri(l), gorulen = new Set<string>();
  for (const x of l) {
    if (x?.id && gorulen.has(x.id)) x.id = benzersizKimlik(x.id, hepsi);
    if (x?.id) gorulen.add(x.id);
  }
}
const fromNames = (names: string[], locked: string[] = []): ListItem[] =>
  names.map((name) => ({
    id: slug(name),
    name,
    active: true,
    ...(locked.includes(name) ? { locked: true } : {}),
  }));

export const DEFAULT_LISTS: Record<ListKey, ListItem[]> = {
  categories: fromNames(CATEGORY_LIST),
  proposalTypes: fromNames(["Süreç geliştirme", "Sistem", "Ekipman ve düzen", "Kutu dışı"]),
  rejectReasons: fromNames(REJECT_REASONS, [
    "Mükerrer öneri",
    NOT_A_PROPOSAL,
  ]),
  notImplementedReasons: fromNames(NOT_IMPLEMENTED_REASONS),
  gainTypes: fromNames(
    ["Parasal", "Zaman", "Kalite", "İş güvenliği", "Ergonomi"],
    ["Parasal"],
  ),
};
// Varsayılan puan tablosu (sürüm 2.2.0, kullanıcı kararı 17.12.2026: "piyasadaki yöntem gibi").
// Japon kökenli öneri sistemlerinde her ölçütün kendi tavan puanı vardır, tavanlar toplamı 100'dür, ölçütün
// her basamağı belli bir puana karşılık gelir ve toplam puan sınıfı belirler; ödül sınıfa bağlanır.
//  - Tavanlar 40 / 40 / 20: "Kaizen Evaluation Metrics" tablosunda tasarruf ×2, etkinlik (kalıcılık, kök neden,
//    hata önleme) ×2, yaygınlaştırma ("duplicated in other areas") ×1 ağırlıklıdır (Obara, Lean Construction
//    Institute 2018, "Kaizen Teian" sunumu; kaynak gösterdiği yer: Kaizen Teian 2, JHRA). Etkinin tavanı 40,
//    Neagoe & Klein (2009) tablosundaki "Effect: 40 points" ile de aynıdır (RECENT 10(3), s. 364, Şekil 2,
//    Nichii Co. değerlendirme standardından uyarlanmış; Originality 25, Effort 20, Possibility 15).
//  - Kalıcılık ve yaygınlık basamak tanımları Obara tablosunun "Effectiveness" ve "Effort" satırlarından,
//    etki basamakları Neagoe & Klein'ın "very significant … not significant" ölçeğinden uyarlandı. Basamak puanları
//    (en düşük 0, eşit aralık) İvme'nin önerisidir; kaynaklarda basamak puanı bu üç ölçüt için yayımlanmamıştır.
//  - Sınıflar A ≥ 85, B ≥ 70, C ≥ 50, D ≥ 30, E ≥ 0: KalDer Ankara Kalite Çemberi ve Kaizen Ödülleri 2025
//    kitapçığı 100 üzerinden puanlar, 70 ve üstü saha ziyaretine, 85 ve üstü ödüle hak kazanır (s. 5). Alt sınıflar
//    Neagoe & Klein'ın 10 puanlık sınıf basamaklarından (50+, 30+) alındı. Eski varsayılan ödül eşikleri (85/70/50)
//    de bunlarla aynıdır.
//  - Rozet: "B" ve üstü. Eski tablodaki 80 puan eşiği (her ölçütte 4/5) yeni tabloda 30 + 30 + 15 = 75 puana,
//    yani B sınıfına denk gelir.
const lv = (labels: string[], max: number): Level[] =>
  labels.map((label, i) => ({
    label,
    points: Math.round((max * i) / (labels.length - 1)),
  }));
export const DEFAULT_GRADES: Grade[] = [
  { name: "A", min: 85 },
  { name: "B", min: 70 },
  { name: "C", min: 50 },
  { name: "D", min: 30 },
  { name: "E", min: 0 },
];
export const DEFAULT_SCORING: Scoring = {
  version: 2,
  criteria: [
    {
      id: "etki",
      name: "İyileştirmenin etkisi",
      description: "Sorunu ne kadar çözüyor, kazanç büyüklüğü",
      max: 40,
      levels: lv(["Önemsiz", "Küçük", "Orta", "Büyük", "Çok büyük"], 40),
    },
    {
      id: "kalicilik",
      name: "Uygulamanın kalıcılığı",
      description: "Standarda girdi mi, geri dönüş riski",
      max: 40,
      levels: lv(
        [
          "Yalnız uygulayan kişide işliyor",
          "Eğitilen ekipte işliyor",
          "Her çalışanda işliyor",
          "Kök neden giderildi",
          "Hata önleme ve standartla kalıcı",
        ],
        40,
      ),
    },
    {
      id: "yayginlik",
      name: "Yaygınlaştırılabilirlik",
      description: "Başka bölüm ya da hatlara uygulanabilir mi",
      max: 20,
      levels: lv(
        [
          "Yalnız bu noktada",
          "Birkaç alanda",
          "Tesisin tamamında",
          "Başka tesislerde",
          "Bütün tesislerde",
        ],
        20,
      ),
    },
  ],
  grades: DEFAULT_GRADES,
  badgeGrade: "B",
};

/** "Varsayılana dön": ölçüt ve basamak adları arayüzün dilinde gelir; kaydedilince kurumun kendi metni olur, kimlikler aynı kalır. */
export const varsayilanPuanlama = (cevir: (s: string) => string): Scoring => ({
  ...DEFAULT_SCORING,
  criteria: DEFAULT_SCORING.criteria.map((c) => ({
    ...c,
    name: cevir(c.name),
    description: c.description && cevir(c.description),
    levels: c.levels.map((l) => ({ ...l, label: cevir(l.label) })),
  })),
});
/** Bir listenin güncel hâli (tanımlı değilse varsayılan). */
export function listOf(
  state: Pick<State, "settings"> | null | undefined,
  key: ListKey,
): ListItem[] {
  const own = (state?.settings as any)?.lists?.[key] as ListItem[] | undefined;
  if (!own) return DEFAULT_LISTS[key];
  // Listesini daha önce düzenlemiş kurumda sonradan eklenen sistem maddesi de görünür.
  const missing = DEFAULT_LISTS[key].filter(
    (d) => d.name === NOT_A_PROPOSAL && !own.some((x) => x.name === d.name),
  );
  return missing.length ? [...own, ...missing] : own;
}
/** Yeni kayıtta seçilebilecek (aktif) adlar. */
export function activeNames(
  state: Pick<State, "settings"> | null | undefined,
  key: ListKey,
): string[] {
  return listOf(state, key)
    .filter((x) => x.active)
    .map((x) => x.name);
}
/** Acil güvenlik bildiriminin iyileştirme alanı: kimliğiyle bulunur, kurum adını değiştirmiş ya da çevirmiş olabilir ("Occupational
 * safety"). Ada bakılırken İngilizce kurulumda acil risk formda ilk sırada duran alanla kaydediliyordu (1 Ocak 2027). */
export const guvenlikSinifi = (state: Pick<State, "settings"> | null | undefined) => {
  const aktif = listOf(state, "categories").filter((x) => x.active);
  return (aktif.find((x) => x.id === "is-guvenligi") || aktif.find((x) => x.name === "İş güvenliği"))?.name;
};
/** Bir sınıfın aktif alt sınıfları. */
export function activeSubs(
  state: Pick<State, "settings"> | null | undefined,
  category: string,
): string[] {
  const c = listOf(state, "categories").find((x) => x.name === category);
  return (c?.subs || []).filter((x) => x.active).map((x) => x.name);
}
export const isLegacyScoring = (x: any): x is LegacyScoring =>
  !!x && x.version !== 2 && Number(x.scale) > 0 && Array.isArray(x.criteria);

/** Eski tanımı (ölçek + ağırlık) puan tablosuna çevirir: tavan = ağırlık payı (toplam 100, en büyük kalan
 * yöntemiyle yuvarlanır), basamaklar 1..ölçek ve puanları 0'dan tavana eşit aralıklı. Sınıflar varsayılan. */
export function fromLegacy(x: LegacyScoring): Scoring {
  const list: LegacyScoring["criteria"] = x.criteria.length ? x.criteria : [{ name: "Puan", weight: 1 }];
  const kullanilan = kimlikleri(list);
  const w = list.reduce((a, c) => a + (Number(c.weight) || 0), 0) || list.length;
  const raw = list.map((c) => ((Number(c.weight) || (w === list.length ? 1 : 0)) / w) * 100);
  const max = raw.map(Math.floor);
  let rest = 100 - max.reduce((a, b) => a + b, 0);
  raw
    .map((r, i) => [r - Math.floor(r), i] as const)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .forEach(([, i]) => {
      if (rest > 0) (max[i]++, rest--);
    });
  const scale = Math.max(2, Number(x.scale) || 5);
  return {
    version: 2,
    criteria: list.map((c, i) => ({
      id: c.id || benzersizKimlik(slug(c.name), kullanilan),
      name: c.name,
      ...(c.description ? { description: c.description } : {}),
      max: max[i],
      levels: lv(
        Array.from({ length: scale }, (_, k) => String(k + 1)),
        max[i],
      ),
    })),
    grades: DEFAULT_GRADES,
    badgeGrade: "B",
    converted: true,
  };
}

/** Kurumun puan tablosu. Eski biçimde kaydedilmiş tanım varsa tabloya çevrilmiş hâli (converted: true) döner;
 * Tanımlar ekranı bunu uyarıyla gösterir. Kayıtlı veri değişmez, yönetici kaydedince yeni biçim yazılır. */
export function scoringOf(
  state: Pick<State, "settings"> | null | undefined,
): Scoring {
  const x = (state?.settings as any)?.scoring;
  if (!x) return DEFAULT_SCORING;
  if (isLegacyScoring(x)) return fromLegacy(x);
  return x as Scoring;
}

/** Eski formül (sürüm 2.2.0 öncesi): her kriter (değer / ölçek) × ağırlık, ağırlık toplamına bölünüp 100 üzerinden.
 * Yalnız eski kayıtları kendi kopyasından yeniden hesaplamak için tutulur (puan izi). */
export function legacyScoreTotal(values: number[], scoring: LegacyScoring) {
  const w = scoring.criteria.reduce((a, c) => a + c.weight, 0) || 1;
  return Math.round(
    (scoring.criteria.reduce(
      (a, c, i) => a + ((values[i] || 0) / scoring.scale) * c.weight,
      0,
    ) /
      w) *
      100,
  );
}

/** Puan: seçilen basamakların puanları toplanır (values: her ölçütte 1'den başlayan basamak sırası).
 * Eski biçim tanım verilirse eski formülle hesaplanır. */
export function scoreTotal(values: number[], scoring: Scoring | LegacyScoring) {
  if (isLegacyScoring(scoring)) return legacyScoreTotal(values, scoring);
  return scoring.criteria.reduce(
    (a, c, i) => a + (c.levels[(values[i] || 0) - 1]?.points || 0),
    0,
  );
}

/** Sınıflar yüksekten düşüğe (A önce). */
export const sortedGrades = (grades: Grade[]) =>
  [...grades].sort((a, b) => b.min - a.min);
/** Toplam puanın sınıfı (yoksa ""). */
export function gradeOf(total: number, grades: Grade[] = DEFAULT_GRADES) {
  return sortedGrades(grades).find((g) => total >= g.min)?.name || "";
}
/** Sınıfın sırası: 0 en yüksek; tanımlı değilse -1. */
export const gradeRank = (name: string | null | undefined, grades: Grade[]) =>
  name ? sortedGrades(grades).findIndex((g) => g.name === name) : -1;

/** Eski tabloyla (ölçek + ağırlık formülü) ya da eski sistemden aktarımla verilmiş puan mı?
 * Bu puanlar sınıfa girmez, ekranda ve raporlarda "eski tablo" diye ayrı görünür (saklanan puan değişmez). */
export const isLegacyScore = (sc: any) =>
  !!sc &&
  sc.table !== 2 &&
  (sc.scale != null || !!sc.imported || Array.isArray(sc.criteria));

/** Puanın sınıfı: güncel tabloyla verilen puanda kayıttaki sınıf, eski tablo puanında "" (sınıfsız). */
export function scoreGrade(sc: any, grades: Grade[] = DEFAULT_GRADES) {
  if (!sc || typeof sc.total !== "number") return "";
  if (isLegacyScore(sc)) return "";
  return sc.grade || gradeOf(sc.total, grades);
}

/** Bir maddenin kayıtlarda kullanılıp kullanılmadığı (silmeyi engeller). */
export function usageCount(
  proposals: Proposal[],
  key: ListKey,
  name: string,
  parent?: string,
) {
  return proposals.filter((p) => {
    if (key === "categories")
      return parent
        ? p.category === parent && p.subcategory === name
        : p.category === name;
    if (key === "rejectReasons") return p.rejectReason === name;
    if (key === "notImplementedReasons")
      return p.notImplemented?.reason === name;
    return (
      p.gain?.type === name ||
      (p.gain?.previous || []).some((g: any) => g.type === name)
    );
  }).length;
}

/** Aynı kimlik iki satırda gelirse hangisinin kayıtlı satır olduğu bilinmez, ikisi de yazılıyordu (1 Ocak 2027). Ekran böyle göndermez. */
export function kimlikTekrari(satirlar: any[]) {
  const k = satirlar.map((x) => x?.id).filter((x) => typeof x === "string" && x);
  if (new Set(k).size !== k.length) throw new Error("Aynı satır iki kez gönderildi. Sayfayı yenileyip yeniden dene.");
}
/** Kaydedilecek listeyi doğrular; yeniden adlandırmaları (eski ad → yeni ad) döner. Hatalı girişte Error fırlatır. */
export function validateList(
  key: ListKey,
  next: any[],
  prev: ListItem[],
  proposals: Proposal[],
) {
  const meta = LIST_META[key];
  if (!Array.isArray(next) || !next.length)
    throw new Error(meta.title + ": en az bir madde olmalı.");
  if (next.length > meta.max)
    throw new Error(meta.title + ": en fazla " + meta.max + " madde.");
  const renames: { from: string; to: string; parent?: string }[] = [];
  const clean = (
    items: any[],
    prevItems: ListItem[],
    parent?: string,
  ): ListItem[] => {
    kimlikTekrari(items);
    const kullanilan = kimlikleri([...items, ...prevItems]);
    const seen = new Set<string>();
    const out = items.map((x) => {
      const name = adDuzelt(x?.name);
      if (name.length < 2)
        throw new Error(meta.title + ": madde adı en az 2 karakter olmalı.");
      if (seen.has(name.toLocaleLowerCase("tr")))
        throw new Error(meta.title + ': "' + name + '" iki kez yazılmış.');
      seen.add(name.toLocaleLowerCase("tr"));
      const old = prevItems.find((p) => p.id === x.id);
      if (old?.locked) {
        if (old.name !== name || x.active === false)
          throw new Error(
            '"' +
              old.name +
              '" sistemin kendi maddesidir; adı değişmez, pasife alınmaz.',
          );
      }
      if (old && old.name !== name)
        renames.push({ from: old.name, to: name, parent });
      const item: ListItem = {
        // Yeni satırın kimliğini ekran verir (lib/gonderim.ts); vermeyen eski sekmede sunucu üretir.
        id: old
          ? old.id
          : typeof x.id === "string" && /^m-[0-9a-f]{12}$/.test(x.id)
          ? x.id
          : benzersizKimlik(slug(name) + "-" + Math.random().toString(36).slice(2, 6), kullanilan),
        name,
        active: x.active !== false,
        ...(old?.locked ? { locked: true } : {}),
      };
      if (meta.subs && !parent)
        item.subs = clean(
          Array.isArray(x.subs) ? x.subs : [],
          old?.subs || [],
          name,
        );
      return item;
    });
    // Silinen maddeler: kullanılıyorsa engel.
    for (const old of prevItems) {
      if (out.some((o) => o.id === old.id)) continue;
      if (old.locked)
        throw new Error(
          '"' + old.name + '" sistemin kendi maddesidir; silinemez.',
        );
      const parentName = parent
        ? renames.find((r) => !r.parent && r.to === parent)?.from || parent
        : undefined;
      const used = usageCount(proposals, key, old.name, parentName);
      if (used)
        throw new Error(
          '"' +
            old.name +
            '" ' +
            used +
            " kayıtta kullanılıyor; silmek yerine pasife alın.",
        );
    }
    return out;
  };
  const items = clean(next, prev);
  return { items, renames };
}

/** Yeniden adlandırmayı eski kayıtlara uygular (kayıtlar maddenin adını taşır). */
export function applyRenames(
  proposals: Proposal[],
  key: ListKey,
  renames: { from: string; to: string; parent?: string }[],
) {
  let changed = 0;
  // Önce alt sınıflar (üst sınıfın eski adıyla eşleşir), sonra üst sınıflar.
  const subs = renames.filter((r) => r.parent);
  const tops = renames.filter((r) => !r.parent);
  for (const p of proposals) {
    for (const r of subs) {
      const parentOld = tops.find((t) => t.to === r.parent)?.from || r.parent;
      if (
        key === "categories" &&
        p.category === parentOld &&
        p.subcategory === r.from
      )
        ((p.subcategory = r.to), changed++);
    }
    for (const r of tops) {
      if (key === "categories" && p.category === r.from)
        ((p.category = r.to), changed++);
      if (key === "rejectReasons" && p.rejectReason === r.from)
        ((p.rejectReason = r.to), changed++);
      if (
        key === "notImplementedReasons" &&
        p.notImplemented?.reason === r.from
      )
        ((p.notImplemented.reason = r.to), changed++);
      if (key === "gainTypes") {
        if (p.gain?.type === r.from) ((p.gain.type = r.to), changed++);
        for (const g of p.gain?.previous || [])
          if (g.type === r.from) g.type = r.to;
      }
    }
  }
  return changed;
}

export const SCORING_LIMITS = {
  criteria: 6,
  levels: 10,
  grades: 7,
  name: 60,
  description: 160,
  level: 40,
  grade: 12,
};
const int = (v: any) => (v === "" || v == null ? NaN : Number(v));
/** Puan tablosunu doğrular; hatada açıklayıcı mesajla Error fırlatır. Eski biçim (ölçek + ağırlık) kabul
 * edilmez (kayıtlı eski tanım scoringOf'ta çevrilir, yönetici çevrilmiş tabloyu kaydeder). Kurallar: 1–6 ölçüt, tavan 1–100 tam sayı, tavanlar toplamı tam 100; her ölçütte
 * 2–10 basamak, puanlar 0 ve üstü tam sayı, artan, en yüksek basamak tavana eşit; 2–7 sınıf, alt sınırlar
 * farklı, en düşük sınıf 0'dan başlar; rozet sınıfı tanımlı sınıflardan biri. */
export function validateScoring(x: any): Scoring {
  if (isLegacyScoring(x))
    throw new Error(
      "Eski biçim (ölçek ve ağırlık) artık kaydedilmez; puan tablosu gönderin.",
    );
  const L = SCORING_LIMITS;
  const list: any[] = Array.isArray(x?.criteria) ? x.criteria : [];
  if (list.length < 1 || list.length > L.criteria)
    throw new Error("1 ile 6 arasında puanlama ölçütü olmalı.");
  kimlikTekrari(list);
  const kullanilan = kimlikleri(list);
  const seen = new Set<string>();
  const criteria: Criterion[] = list.map((c, i) => {
    const name = String(c?.name || "")
      .trim()
      .slice(0, L.name);
    if (name.length < 2) throw new Error("Ölçüt " + (i + 1) + ": ad yazın.");
    if (seen.has(name.toLocaleLowerCase("tr")))
      throw new Error('"' + name + '" iki kez yazılmış.');
    seen.add(name.toLocaleLowerCase("tr"));
    const max = int(c?.max);
    if (!Number.isInteger(max) || max < 1 || max > 100)
      throw new Error(name + ": tavan puanı 1–100 arası tam sayı olmalı.");
    const lv: any[] = Array.isArray(c?.levels) ? c.levels : [];
    if (lv.length < 2 || lv.length > L.levels)
      throw new Error(name + ": 2 ile 10 arasında basamak olmalı.");
    const levels: Level[] = lv.map((l, k) => {
      const label =
        String(l?.label ?? "")
          .trim()
          .slice(0, L.level) || String(k + 1);
      const points = int(l?.points);
      if (!Number.isInteger(points) || points < 0)
        throw new Error(
          name + ": basamak puanı 0 ya da üstü tam sayı olmalı (" + label + ").",
        );
      if (points > max)
        throw new Error(name + ": basamak puanı tavanı (" + max + ") geçemez.");
      return { label, points };
    });
    for (let k = 1; k < levels.length; k++)
      if (levels[k].points <= levels[k - 1].points)
        throw new Error(
          name + ": basamak puanları alttan üste artmalı.",
        );
    if (levels[levels.length - 1].points !== max)
      throw new Error(name + ": en yüksek basamağın puanı tavana eşit olmalı.");
    return {
      id:
        typeof c.id === "string" && c.id ? c.id.slice(0, 40) : benzersizKimlik(slug(name), kullanilan),
      name,
      ...(String(c?.description || "").trim()
        ? {
            description: String(c.description)
              .trim()
              .slice(0, L.description),
          }
        : {}),
      max,
      levels,
    };
  });
  const sum = criteria.reduce((a, c) => a + c.max, 0);
  if (sum !== 100)
    throw new Error(
      "Tavan puanlarının toplamı 100 olmalı (şu an " + sum + ").",
    );
  const gl: any[] = Array.isArray(x?.grades) ? x.grades : [];
  if (gl.length < 2 || gl.length > L.grades)
    throw new Error("2 ile 7 arasında puan sınıfı olmalı.");
  const gseen = new Set<string>();
  const grades: Grade[] = sortedGrades(
    gl.map((g) => {
      const name = String(g?.name || "")
        .trim()
        .slice(0, L.grade);
      if (!name) throw new Error("Her sınıfa ad yazın.");
      if (gseen.has(name.toLocaleLowerCase("tr")))
        throw new Error('Sınıf "' + name + '" iki kez yazılmış.');
      gseen.add(name.toLocaleLowerCase("tr"));
      const min = int(g?.min);
      if (!Number.isInteger(min) || min < 0 || min > 100)
        throw new Error(
          "Sınıf " + name + ": alt sınır 0–100 arası tam sayı olmalı.",
        );
      return { name, min };
    }),
  );
  if (new Set(grades.map((g) => g.min)).size !== grades.length)
    throw new Error("İki sınıfın alt sınırı aynı olamaz.");
  if (grades[grades.length - 1].min !== 0)
    throw new Error("En düşük sınıfın alt sınırı 0 olmalı.");
  const badgeGrade = String(x?.badgeGrade || "");
  if (!grades.some((g) => g.name === badgeGrade))
    throw new Error("Rozet için tanımlı sınıflardan birini seçin.");
  return { version: 2, criteria, grades, badgeGrade };
}

export const TARGET_STAGES = Object.keys(DEFAULT_TARGET_DAYS);
export function validateTargetDays(x: any): Record<string, number> {
  const out: Record<string, number> = {};
  for (const st of TARGET_STAGES) {
    const v = Number(x?.[st] ?? DEFAULT_TARGET_DAYS[st]);
    if (!Number.isInteger(v) || v < 1 || v > 365)
      throw new Error(st + ": hedef süre 1–365 gün arası tam sayı olmalı.");
    out[st] = v;
  }
  return out;
}

/** Gün sayımı ayarını doğrular: mod "takvim" ya da "is"; tatiller YYYY-AA-GG, geçerli tarih, en çok 400,
 * tekrarsız ve sıralı. Hatada Error fırlatır. */
export function validateDayCount(x: any): { mode: "takvim" | "is"; holidays: string[] } {
  const mode = x?.mode === "is" ? "is" : x?.mode === "takvim" || x?.mode == null ? "takvim" : null;
  if (!mode) throw new Error("Gün sayımı takvim günü ya da iş günü olmalı.");
  const list: any[] = Array.isArray(x?.holidays) ? x.holidays : [];
  if (list.length > 400) throw new Error("En fazla 400 tatil günü yazılabilir.");
  const out = new Set<string>();
  for (const h of list) {
    const d = String(h || "").trim();
    if (!d) continue;
    const ok =
      /^\d{4}-\d{2}-\d{2}$/.test(d) &&
      new Date(d + "T12:00:00Z").toISOString().slice(0, 10) === d;
    if (!ok)
      throw new Error("Tatil günü YYYY-AA-GG biçiminde geçerli bir tarih olmalı: " + d.slice(0, 20));
    out.add(d);
  }
  return { mode, holidays: [...out].sort() };
}

/** Kurumun hedef sürelerini ve gün sayımını uygular. Gecikme hesapları (overdueDays) bu tabloyu okur;
 * sunucuda her istekte durum yüklenince, tarayıcıda durum her geldiğinde çağrılır. */
export function applyTargetDays(
  state: Pick<State, "settings"> | null | undefined,
) {
  const custom = (state?.settings as any)?.targetDays || {};
  for (const st of TARGET_STAGES)
    STAGE_TARGET_DAYS[st] = Number(custom[st]) || DEFAULT_TARGET_DAYS[st];
  const dc = (state?.settings as any)?.dayCount;
  DAY_COUNT.mode = dc?.mode === "is" ? "is" : "takvim";
  DAY_COUNT.holidays = new Set(Array.isArray(dc?.holidays) ? dc.holidays : []);
}
