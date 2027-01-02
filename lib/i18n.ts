// İvme · dil desteği (Türkçe / English).
//
// Kaynak dil Türkçedir: kodda metinler Türkçe yazılır ve sözlüğün anahtarı da bu Türkçe metindir
// (lib/i18n/en.json → { "Türkçe metin": "English text" }). Sözlükte olmayan metin olduğu gibi kalır.
//
// Arayüzde metinleri tek tek sarmak gerekmez: app/i18n-jsx.ts, React'in JSX çalışma zamanını sarar ve
// ekrana giden her yazıyı (çocuk metinler ile title / placeholder / aria-label / alt) translate() ile çevirir.
// Veri kodları (aşama adları, sınıflar, ret nedenleri…) veritabanında Türkçe kalır; ekranda çevrilir.
//
// Şablonlar: "{0} öneri bekliyor" gibi anahtarlar, değişken kısmı herhangi bir metin olan kalıplardır.
// Çeviride {0} yer tutucusu kullanılır; {0|proposal|proposals} sayıya göre tekil / çoğul seçer.
// Yakalanan değer sözlükte varsa (ör. aşama adı) o da çevrilir.
import { saatDilimi, saatFarki } from "./saat-dilimi.mjs";
import en from "./i18n/en.json";
import demoEn from "./i18n/demo-en.json";

export type Locale = "tr" | "en";
export const LOCALES: Locale[] = ["tr", "en"];
export const LANG_COOKIE = "ivme_lang";

export function localeFrom(value: unknown): Locale | null {
  const v = String(value ?? "").trim().toLowerCase().slice(0, 2);
  return v === "en" || v === "tr" ? v : null;
}

let current: Locale = "tr";
/** Tarayıcıda <html lang> değerinden başlar (sunucu çerez ve IVME_LANG'e göre yazar). */
if (typeof document !== "undefined") current = localeFrom(document.documentElement.lang) ?? "tr";
/**
 * Sunucuda sayfa çizilirken dil istek başınadır (lib/sayfa-dili.ts, 21 Aralık 2026): worker sayfa isteğini o isteğin
 * diliyle (çerez → IVME_LANG → Türkçe) çalıştırır; böylece İngilizce giriş ekranı da HTML'de hazır gelir. Modül düzeyindeki
 * `current` aynı anda gelen iki isteğin dilini karıştırırdı. Depo globalThis'tedir: sayfa (ssr) ve worker (rsc) ayrı modül
 * kopyalarıyla çalışır; tarayıcıda depo yoktur. API istekleri depoya konmaz: e-posta ve MCP metinleri kurulumun dilinde kalır.
 */
const SAYFA_DILI = Symbol.for("ivme.sayfaDili");
const sayfaDili = (): Locale | undefined => (globalThis as any)[SAYFA_DILI]?.getStore?.();
export const getLocale = (): Locale => sayfaDili() ?? current;
export const setLocale = (l: Locale) => void (current = l);
/** Sayı ve tarih biçimi için Intl dil kodu. */
export const intlLocale = (l: Locale = getLocale()) => (l === "en" ? "en-GB" : "tr-TR");
/** Tarih ekranda: İngilizcede ay adıyla ("18 Dec 2026"), çünkü 18/12/2026 ile 12/18/2026 okura göre değişir
 * (hata defteri "İngilizce sürümde tarih gg/aa/yyyy çıktı"). Türkçede 18.12.2026. */
const GUN_EN: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };
// Gün kurulumun saat dilimine göre yazılır (IVME_SAAT_DILIMI, varsayılan Türkiye; lib/saat-dilimi.mjs): rapor dönemi ve liste
// süzgeci de aynı günü keser. Tarayıcı ya da sunucu başka saat dilimindeyse (Worker UTC'dir) ekrandaki gün raporun gününden
// ayrılmaz. Yalnız gün taşıyan metin ("2026-12-31": hedef tarih, içe aktarılan kayıt) bir an değildir, dilime çevrilmez:
// yoksa New York kurulumunda 30 Aralık görünürdü.
const yalnizGun = (v: unknown) => typeof v === "string" && v.length === 10;
export const gunYaz = (v: string | number | Date) =>
  new Date(v).toLocaleDateString(intlLocale(), { timeZone: yalnizGun(v) ? "UTC" : saatDilimi(), ...(getLocale() === "en" ? GUN_EN : {}) });
/** Tarih ve saat ekranda (aynı kural). Saat de kurulumun saatidir (kullanıcı kararı 27 Aralık 2026): yoksa başka ülkeden bakan
 * kişi aynı kaydın gününü yalnız gün yazan satırda ayrı, saatli satırda ayrı görürdü. */
export const anYaz = (v: string | number | Date) =>
  new Date(v).toLocaleString(
    intlLocale(),
    { timeZone: saatDilimi(), ...(getLocale() === "en" ? { ...GUN_EN, hour: "2-digit", minute: "2-digit" } : {}) } as Intl.DateTimeFormatOptions,
  );

/** Kişinin cihazı kurulumdan başka saatteyse üst çubuktaki tarihin yanına yazılır (" · Istanbul time"): saatler onun saatine
 * göre ileri ya da geri görünür, nedeni ekranda dursun. Aynı saatteyse boştur. */
export const saatNotu = (simdi = new Date()) => {
  if (-simdi.getTimezoneOffset() * 60_000 === saatFarki(simdi)) return "";
  const dilim = saatDilimi(), en = getLocale() === "en";
  const sehir = dilim === "Europe/Istanbul" ? (en ? "Istanbul" : "Türkiye") : dilim.split("/").pop()!.replace(/_/g, " ");
  return ` · ${sehir} ${en ? "time" : "saati"}`;
};

const dict: Record<string, string> = { ...(en as any) };
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const LETTER = /[A-Za-zÇĞİŞÖÜçğışöü]/;

// Kendi iletilerimiz kısadır (sözlükteki en uzun anahtar 805 harf). Daha uzunu kişinin yazdığıdır, çevirisi aranmaz.
const EN_UZUN = 4000;
type Pattern = { re: RegExp; to: string; literal: number; sabit: string[]; kenarli: string[] };
/** Kalıbın sabit parçaları metinde sırayla var mı? Düzenli ifade tutmayan uzun metinde uzunluğun küpüyle yavaşlıyor, sunucuyu o süre
 * durduruyordu (1 Ocak 2027); bu bakış metin boyu kadar sürer, tutan metinde ifade de geri dönmeden biter. */
function tutabilir(sabit: string[], key: string) {
  const son = sabit[sabit.length - 1];
  if (!key.startsWith(sabit[0]) || !key.endsWith(son)) return false;
  let i = sabit[0].length;
  for (const x of sabit.slice(1, -1)) {
    const j = key.indexOf(x, i);
    if (j < 0) return false;
    i = j + x.length;
  }
  return i <= key.length - son.length;
}
let patterns: Pattern[] | null = null;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function compile(): Pattern[] {
  const list: Pattern[] = [];
  for (const [k, v] of Object.entries(dict)) {
    if (!/\{\d+\}/.test(k)) continue;
    // Yan yana iki yer tutucu ("{0}{1}") hangi metnin hangisine ait olduğunu belirsiz bırakır; parça parça çevrilir.
    if (/\}\{/.test(k)) continue;
    const literal = k.replace(/\{\d+\}/g, "");
    // Yalnız yer tutucudan oluşan ya da çok kısa kalıplar her metni yakalar; atlanır.
    if ((literal.match(/[A-Za-zÇĞİŞÖÜçğışöü]/g) || []).length < 3) continue;
    const order: number[] = [];
    const src = k
      .split(/(\{\d+\})/)
      .map((part) => {
        const m = /^\{(\d+)\}$/.exec(part);
        if (!m) return escape(part).replace(/ /g, "\\s+");
        order.push(Number(m[1]));
        return "([\\s\\S]*?)";
      })
      .join("");
    // Kalıptaki {n} sırası çeviride aynı numarayla kullanılır; yakalama sırasını numaraya eşle.
    const to = v.replace(/\{(\d+)(\|[^}]*)?\}/g, (_, n, rest) => "{" + order.indexOf(Number(n)) + (rest || "") + "}");
    const sabit = k.replace(/\s+/g, " ").split(/\{\d+\}/), bas = sabit[0].trimStart(), son = sabit[sabit.length - 1].trimEnd();
    list.push({ re: new RegExp("^\\s*" + src + "\\s*$", "d"), to, literal: literal.length, sabit: [bas, ...sabit.slice(1, -1), son], kenarli: [bas && " " + bas, ...sabit.slice(1, -1), son && son + " "] });
  }
  // Daha uzun sabit metni olan kalıp önce denenir (daha özgül).
  return list.sort((a, b) => b.literal - a.literal);
}

const cache: Record<Locale, Map<string, string>> = { tr: new Map(), en: new Map() };
const plural = (value: string, forms: string) => {
  const [one, many] = forms.split("|");
  const n = Number(String(value).replace(/[.,\s]/g, ""));
  return n === 1 ? one : (many ?? one);
};
function fill(to: string, caps: string[], l: Locale) {
  return to.replace(/\{(\d+)(?:\|([^}]*))?\}/g, (_, i, forms) => {
    const v = caps[Number(i)] ?? "";
    return forms !== undefined ? plural(v, forms) : translate(v, l);
  });
}

const cap = (x: string) => x.charAt(0).toLocaleUpperCase("tr") + x.slice(1);
const low = (x: string) => (x.charAt(0) === "İ" ? "i" : x.charAt(0).toLowerCase()) + x.slice(1);
/**
 * Birleştirilmiş metinler için son çare:
 *  - küçük harfle başlayan metin ("bölüm") büyük harfli karşılığıyla aranır,
 *  - "Etiket: değer" biçiminde etiket ve değer ayrı çevrilir,
 *  - " · " ile ayrılmış parçalar tek tek çevrilir.
 * Hiçbir parça değişmezse undefined döner.
 */
function composite(key: string, l: Locale): string | undefined {
  if (/^[a-zçğıöşü]/.test(key)) {
    const up = dict[cap(key)];
    if (up !== undefined && up !== cap(key)) return low(up);
  }
  if (key.includes(" · ")) {
    const parts = key.split(" · ");
    const next = parts.map((x) => translate(x, l));
    if (next.some((x, i) => x !== parts[i])) return next.join(" · ");
  }
  // Geçmişteki aşama geçişi ("Bölüm değerlendirmesi → Aksiyon planlama") Türkçe kodla saklanır; iki yanı ayrı çevrilir.
  if (key.includes(" → ")) {
    const parts = key.split(" → ");
    const next = parts.map((x) => translate(x, l));
    if (next.some((x, i) => x !== parts[i])) return next.join(" → ");
  }
  const m = /^([^:]{2,60}): (.+)$/.exec(key);
  if (m && dict[m[1]] !== undefined) return dict[m[1]] + ": " + translate(m[2], l);
  if (m && dict[m[1] + ":"] !== undefined) return dict[m[1] + ":"] + " " + translate(m[2], l);
  return undefined;
}

/**
 * Demo sözlüğü (lib/i18n/demo-en.json): vitrinin ve örnek kurulumun bölüm, birim, lokasyon adları. Yalnız demoda açılır. Kurumda
 * bu adlar kullanıcının verisidir ve olduğu gibi görünür; ortak sözlükteyken "Toplama" "Picking" oluyor, sözlükte olmayan
 * "Montaj Hattı" aynı tabloda Türkçe kalıyordu (24 Aralık 2026). ornek: lib/seed.ts'in 12 örnek önerisi de çevrilsin mi (yerel demo).
 */
export function demoSozlugunuAc(ornek = false) {
  Object.assign(dict, ornek ? demoEn.ornek : {}, demoEn.tanim);
  for (const c of Object.values(cache)) c.clear();
  patterns = null;
  reverse = null;
}

/** Metni seçili dile çevirir. Baştaki ve sondaki boşluklar korunur. */
export function translate(text: string, l: Locale = getLocale()): string {
  if (l === "tr" || typeof text !== "string" || text.length > EN_UZUN || !LETTER.test(text)) return text;
  const hit = cache[l].get(text);
  if (hit !== undefined) return hit;
  const lead = /^\s*/.exec(text)![0];
  const trail = text.slice(text.trimEnd().length);
  const key = norm(text);
  let out: string | undefined = dict[key];
  if (out === undefined) {
    // "Kayıt: X" ya da "X." gibi küçük farklar için sondaki nokta / iki nokta denenir.
    const m = /^(.*?)([.:…!?])$/.exec(key);
    if (m && dict[m[1]] !== undefined) out = dict[m[1]] + m[2];
  }
  if (out === undefined) {
    patterns ??= compile();
    for (const p of patterns) {
      const m = tutabilir(p.sabit, key) && p.re.exec(key);
      if (m) {
        out = fill(p.to, m.slice(1), l);
        break;
      }
    }
  }
  if (out === undefined) out = composite(key, l);
  const result = out === undefined ? text : lead + out + trail;
  if (cache[l].size < 20000) cache[l].set(text, result);
  return result;
}

/**
 * JSX'te yan yana gelen metin ve sayı çocuklarını birlikte çevirir ("Toplam ", 5, " öneri" → "Total 5 proposals").
 * Kalıbın değişken kısımları çocuk sınırlarına denk gelmelidir; böylece kalıp, başka parçaların içine taşmaz.
 * Uyan kalıp yoksa null döner (çocuklar tek tek çevrilir).
 */
export function translateParts(parts: string[], l: Locale = getLocale()): string | null {
  if (l === "tr") return null;
  const asil = parts.join("");
  if (asil.length > EN_UZUN || !LETTER.test(asil)) return null;
  const lead = /^\s*/.exec(asil)![0];
  const trail = asil.slice(asil.trimEnd().length);
  // Kalıptaki boşluk çok sayıda boşlukla eşleşebilir; uzun boşluk dizisi eşlemeyi yavaşlatır. Eşleme kısaltılmış metinle yapılır,
  // değer asıl metinden yazılır (2 Ocak 2027).
  const kisa = parts.map((p) => p.replace(/\s{9,}/g, (x) => x.slice(0, 8)));
  const joined = kisa.join("");
  const key = norm(joined);
  const bosluklu = " " + joined.trim().replace(/\s/g, " ") + " ";
  const exact = dict[key];
  if (exact !== undefined) return lead + exact + trail;
  // Her konum için hangi çocuk sınırında olduğu (sınırın yanındaki boşluklar dahil).
  const edge = new Map<number, number>();
  let at = 0;
  const mark = (pos: number, i: number) => {
    edge.set(pos, i);
    for (let j = pos; j < joined.length && /\s/.test(joined[j]); ) edge.set(++j, i);
    for (let j = pos; j > 0 && /\s/.test(joined[j - 1]); ) edge.set(--j, i);
  };
  mark(0, 0);
  kisa.forEach((p, i) => mark((at += p.length), i + 1));
  patterns ??= compile();
  for (const p of patterns) {
    // İki sözün arasındaki değişken boşsa boşluklar yan yana gelir; sadeleşmiş metinde bu görünmez.
    if (!tutabilir(p.sabit, key) && !tutabilir(p.kenarli, bosluklu)) continue;
    const m = p.re.exec(joined) as (RegExpExecArray & { indices?: [number, number][] }) | null;
    if (!m) continue;
    // Her değişken tam olarak bir çocuğa denk gelmeli.
    const ok = (m.indices || []).slice(1).every((r) => {
      if (!r) return true;
      const a = edge.get(r[0]), b = edge.get(r[1]);
      return a !== undefined && b !== undefined && (b === a + 1 || (r[0] === r[1] && b === a));
    });
    const deger = (x: string, i: number) => {
      const a = edge.get(m.indices?.[i + 1]?.[0] ?? -1) ?? -1, t = x.trim();
      return kisa[a]?.trim() === t ? parts[a].trim() : t;
    };
    if (ok) return lead + fill(p.to, m.slice(1).map(deger), l) + trail;
  }
  return null;
}

/** Açıkça çağırmak için: t("{0} öneri", n). Değişkenler {0}, {1}… yerine konur. */
export function t(text: string, ...vars: (string | number)[]): string {
  const filled = vars.length ? text.replace(/\{(\d+)\}/g, (_, i) => String(vars[Number(i)] ?? "")) : text;
  return translate(filled);
}

let reverse: Map<string, string[]> | null = null;
/**
 * İngilizce bir sabiti Türkçe koduna geri çevirir (ör. Excel aktarımında "Completed" → "Tamamlandı").
 * Büyük / küçük harf önemsizdir; bulunamazsa değer olduğu gibi döner. Aynı İngilizce karşılığı olan
 * birden çok Türkçe metin varsa, verilen aday listesindeki ilk eşleşme seçilir.
 */
export function untranslate(value: string, candidates?: string[]): string {
  if (typeof value !== "string" || !value.trim()) return value;
  const v = value.trim().toLowerCase();
  if (candidates) return candidates.find((c) => (dict[c] ?? c).toLowerCase() === v) ?? value;
  if (!reverse) {
    reverse = new Map();
    for (const [k, en] of Object.entries(dict))
      if (!/\{\d/.test(k) && en) reverse.set(en.toLowerCase(), [...(reverse.get(en.toLowerCase()) || []), k]);
  }
  return reverse.get(v)?.[0] ?? value;
}

/** Yüzde: Türkçede "%14", İngilizcede "14%". */
export const pct = (v: number | string) => (getLocale() === "en" ? v + "%" : "%" + ondalik(v));
/** Ondalıklı sayı ekranda dilin yazımıyla: Türkçede 99,7. */
export const ondalik = (v: number | string) => (getLocale() === "en" || typeof v !== "number" ? String(v) : String(v).replace(".", ","));

/** Dosya çıktıları (CSV) için hücre hücre çeviri. */
export const translateCells = (rows: unknown[][]) =>
  rows.map((r) => r.map((c) => (typeof c === "string" ? translate(c) : c)));
