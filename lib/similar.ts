// Benzer öneri bulma. Ücretli yapay zekâ kullanmaz; şirket sunucusunda çalışır.
// Yöntem: Türkçe küçük harf → noktalama ve dolgu kelimeleri at → çekim eklerini ayır ("aküleri", "aküsü" → "akü") →
// eş anlamlıları tek köke indir → her köke, öneriler içinde ne kadar az geçtiğine göre ağırlık ver ("forklift" çok,
// "azaltılması" az) → ağırlıklı ortak kelimelere göre puanla (başlık daha ağır) → aynı bölüm ve alan için küçük ek puan.
// Deneme seti ve ölçüm: tests/benzer/ (27 Aralık 2026).
import { Proposal, SAFETY } from "./model";
import { ES_ANLAM } from "./es-anlam";

const kume = (s: string) => new Set(s.split(/\s+/).filter(Boolean));
const STOP = kume(
  "ve ile için bir bu şu o da de ki mi mu mı mü ama fakat veya ya hem gibi kadar daha çok az en her " +
    "aynı anda olan olarak olması olmak yapılması yapılmalı yapmak edilmesi edilmeli var yok sonra önce " +
    "üzerinde içinde arasında nedeniyle dolayı göre yerine zaman şekilde durum durumda bazı tüm hep " +
    "ise değil olup oldu oluyor olur olabilir ediyor yapılıyor biz siz onlar ben sen benim bizim " +
    "bile hiç hangi nasıl neden niye kendi bizi bize sürekli zor kolay yeni eski iyi kötü olsun konsun edilsin yapılsın " +
    "alınsın verilsin takılsın bütün öyle böyle artık yalnız sadece belli diye kaç ne " +
    "the and for with from that this are is was not into onto our their its it of to in on at by be has have",
);
/** Her öneride geçebilen kalıp sözler: tek başına benzerlik sayılmaz. Kökleriyle yazılır. */
const KALIP =
  "azaltılması azalmak artırılması iyileştirilmesi önlenmesi giderilmesi düzenlenmesi oluşturulması kurulması yapılması " +
  "takip kontrol süre süresi bekleme bekliyor bekler kayıp kaybı zaman vakit sorun problem çözüm sistem uygulama kullanım " +
  "gün günlük hafta haftalık ay aylık yıl dakika saat iş işlem çalışma alan yer standart standartlaştırılması otomatik " +
  "geliyor gidiyor alıyor veriyor çıkıyor kalıyor duruyor yapıyor ediyor oluşuyor yaşanıyor geç erken büyük küçük ayrı tek iki " +
  "reduce reducing improve process system time daily weekly monthly control check";
const SESLI = /[aeıioöuü]/;

/* Çekim ekleri, uzundan kısaya. Yapım ekleri (-sız, -lı, -cı) ayrılmaz: "kartonsuz" ile "karton" aynı konu değildir. */
const EKLER = (
  "larımızın lerimizin larından lerinden larında lerinde larını lerini larının lerinin larına lerine larıyla leriyle " +
  "ılması ilmesi ulması ülmesi ınması inmesi unması ünmesi lanması lenmesi ılıyor iliyor uluyor ülüyor " +
  "larımız lerimiz ların lerin ları leri lara lere larda lerde lardan lerden larla lerle lar ler " +
  "ımızın imizin umuzun ümüzün ımız imiz umuz ümüz mızı mizi " +
  "sından sinden sundan sünden sında sinde sunda sünde sını sini sunu sünü sının sinin sunun sünün sına sine suna süne sıyla siyle " +
  "ından inden undan ünden ında inde unda ünde ının inin unun ünün ını ini unu ünü ına ine una üne " +
  "ıyor iyor uyor üyor ması mesi mak mek " +
  "daki deki taki teki dan den tan ten nın nin nun nün yla yle dır dir dur dür tır tir " +
  "sı si su sü ın in un ün yı yi yu yü ya ye da de ta te ing s ı i u ü a e"
)
  .split(" ")
  .sort((a, b) => b.length - a.length);

const YUMUSAK: Record<string, string> = { ğ: "k", g: "k", b: "p", d: "t", c: "ç" };
const kokler = new Map<string, string>();
/** Kelimenin çekim eklerinden arınmış hâli. Dilbilgisi olarak kusursuz değil; aynı kelimenin biçimlerini aynı köke indirir. */
export function kok(w: string): string {
  const bilinen = kokler.get(w);
  if (bilinen !== undefined) return bilinen;
  let k = w;
  for (let tur = 0; tur < 4; tur++) {
    const ek = EKLER.find((e) => {
      if (!k.endsWith(e)) return false;
      const kalan = k.slice(0, -e.length);
      const enAz = e.length === 1 ? 4 : 3;
      return kalan.length >= enAz && SESLI.test(kalan) && (e.length > 1 || !SESLI.test(kalan.at(-1)!));
    });
    if (!ek) break;
    k = k.slice(0, -ek.length);
  }
  const son = k.at(-1)!;
  if (k.length > 2 && YUMUSAK[son]) k = k.slice(0, -1) + YUMUSAK[son];
  if (kokler.size > 50000) kokler.clear();
  kokler.set(w, k);
  return k;
}

const kucult = (s: string) =>
  s.toLocaleLowerCase("tr").normalize("NFC").replace(/â/g, "a").replace(/î/g, "i").replace(/û/g, "u");
const kelimeler = (s: string) => kucult(s).replace(/[^a-zçğıöşü0-9\s]/g, " ").split(/\s+/).filter(Boolean);
const kalipKok = new Set(kelimeler(KALIP).map(kok));

type Sozluk = { tek: Map<string, string>; soz: [string[], string][] };
const sozlukler = new WeakMap<string[][], Sozluk>();
const BOS: string[][] = [];
function sozluk(synonyms: string[][]): Sozluk {
  const hazir = sozlukler.get(synonyms);
  if (hazir) return hazir;
  const tek = new Map<string, string>();
  const soz: [string[], string][] = [];
  for (const grup of [...ES_ANLAM, ...synonyms]) {
    const kler = grup.map((g) => kelimeler(g).map(kok)).filter((k) => k.length);
    if (kler.length < 2) continue;
    // Kurumun grubu hazır listedeki bir adı içeriyorsa aynı başa bağlanır; iki liste birbirini bölmez.
    const bas = kler.map((k) => k.length === 1 && tek.get(k[0])).find(Boolean) || kler[0].join("+");
    for (const k of kler) if (k.length === 1) tek.set(k[0], bas as string); else soz.push([k, bas as string]);
  }
  soz.sort((a, b) => b[0].length - a[0].length);
  const s = { tek, soz };
  sozlukler.set(synonyms, s);
  return s;
}

/** Metnin kök listesi: kök → yazıldığı ilk biçim (eşleşme nedenini kullanıcının kelimesiyle göstermek için). */
function kokListesi(text: string, synonyms: string[][]) {
  const s = sozluk(synonyms);
  const ham = kelimeler(text);
  const k = ham.map(kok);
  const out = new Map<string, string>();
  for (let i = 0; i < k.length; i++) {
    const soz = s.soz.find(([p]) => p.every((x, j) => k[i + j] === x));
    if (soz) {
      if (!out.has(soz[1])) out.set(soz[1], ham.slice(i, i + soz[0].length).join(" "));
      i += soz[0].length - 1;
      continue;
    }
    if (ham[i].length < 3 || STOP.has(ham[i]) || /^\d+$/.test(ham[i])) continue;
    const b = s.tek.get(k[i]) || k[i];
    if (!out.has(b)) out.set(b, ham[i]);
  }
  return out;
}

export function tokenize(text: string, synonyms: string[][] = BOS) {
  return new Set(kokListesi(text, synonyms).keys());
}

export type SimilarInput = { id?: string; title: string; problem: string; solution: string; operation: string; category?: string };
export type SimilarHit = { proposal: Proposal; score: number; shared: string[]; sameOperation: boolean; sameCategory: boolean };

/** Eşik: tests/benzer deneme setiyle ayarlandı; düşük tutulur, çünkü karar her zaman insanda. */
export const SIMILAR_THRESHOLD = 0.16;
const BASLIK = 1.6;

export function findSimilar(
  target: SimilarInput,
  proposals: Proposal[],
  synonyms: string[][] = BOS,
  limit = 5,
  /** Kelime sıklığının ölçüldüğü küme; süzülmüş listeyle arayan (possibleDuplicates) bütün önerileri verir. */
  corpus: Proposal[] = proposals,
): SimilarHit[] {
  const onbellek = new Map<Proposal, { t: Set<string>; h: Set<string> }>();
  const oku = (p: Proposal) => {
    let x = onbellek.get(p);
    if (!x) {
      const t = tokenize(p.title, synonyms);
      x = { t, h: new Set([...t, ...tokenize(p.problem + " " + p.solution, synonyms)]) };
      onbellek.set(p, x);
    }
    return x;
  };
  const df = new Map<string, number>();
  for (const p of corpus) for (const k of oku(p).h) df.set(k, (df.get(k) || 0) + 1);
  const n = corpus.length;
  // Bölüm adındaki kelimeler ("Toplama") o bölümün her önerisinde geçer; ortak olmaları benzerlik değildir.
  const bolumKok = new Set(kelimeler([target.operation, ...new Set(corpus.map((p) => p.operation))].join(" ")).map(kok));
  // +20: yeni kurulumda az öneri varken bir kelimenin bir kez geçmesi onu "nadir" yapmasın.
  const w = (k: string) =>
    Math.log((n + 20) / ((df.get(k) || 0) + 1)) * (kalipKok.has(k) ? 0.2 : bolumKok.has(k) ? 0.3 : 1);

  const tBaslik = kokListesi(target.title, synonyms);
  const tHepsi = new Map([...tBaslik, ...[...kokListesi(target.problem + " " + target.solution, synonyms)].filter(([k]) => !tBaslik.has(k))]);
  const agirlik = (k: string, baslikta: boolean) => w(k) * (baslikta ? BASLIK : 1);
  let tKare = 0;
  for (const k of tHepsi.keys()) tKare += agirlik(k, tBaslik.has(k)) ** 2;

  const hits: SimilarHit[] = [];
  for (const p of proposals) {
    if (p.id === target.id || p.status === "İptal edildi") continue;
    const { t, h } = oku(p);
    let ortak = 0, pKare = 0;
    const katki: [string, number][] = [];
    for (const k of h) {
      const b = agirlik(k, t.has(k));
      pKare += b * b;
      if (!tHepsi.has(k)) continue;
      const c = b * agirlik(k, tBaslik.has(k));
      ortak += c;
      katki.push([k, c]);
    }
    if (!ortak) continue;
    const sameOperation = p.operation === target.operation;
    const sameCategory = !!target.category && p.category === target.category;
    const score = ortak / Math.sqrt(tKare * pKare) + (sameOperation ? 0.04 : 0) + (sameCategory ? 0.02 : 0);
    if (score < SIMILAR_THRESHOLD) continue;
    // Eşleşme nedeni: puana en çok katkı veren ortak kelimeler, kullanıcının yazdığı biçimle.
    const shared = katki.sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => tHepsi.get(k)!);
    hits.push({ proposal: p, score: Math.min(1, Math.round(score * 100) / 100), shared, sameOperation, sameCategory });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Bu oranın üstündeki benzerlikte, kabul etmeden önce "aynı konu mu" kararı istenir. */
export const DUPLICATE_THRESHOLD = 0.4;
/** Kabulü durduran çok benzer öneriler. Yalnız aynı bölüm: başka bölümdeki aynı fikir yaygınlaştırma olabilir.
 * Reddedilenler sayılmaz; daha önce "aynı konu değil" denmiş olanlar yeniden sorulmaz. */
export function possibleDuplicates(
  p: Proposal,
  proposals: Proposal[],
  synonyms: string[][] = BOS,
): SimilarHit[] {
  const seen = new Set(p.notDuplicate?.of || []);
  // Kelime sıklığı da yalnız aynı bölümden: kabul adımı bütün önerileri değil bölümünkileri okur, ekranla aynı puan çıkmalı.
  const bolum = proposals.filter((x) => x.operation === p.operation);
  const pool = bolum.filter(
    (x) =>
      !["Reddedildi", "İptal edildi", SAFETY].includes(x.status) &&
      !seen.has(x.id),
  );
  return findSimilar(p, pool, synonyms, 5, bolum).filter(
    (h) => h.score >= DUPLICATE_THRESHOLD,
  );
}
