import { env } from "cloudflare:workers";
import { agirlikci, kokleri, puanla, tokenize, type SimilarInput } from "../similar";

/* Benzer öneri aramasının kelime dizini (27 Aralık 2026).
 *
 * Neden: her arama bütün önerilerin metnini okuyordu; 100.000 öneride tek arama 16 sn sürdü ve çalışma zamanını düşürdü
 * (docs/YUK_TESTI.md). Kitabın arkasındaki dizin gibi: hangi kök hangi önerilerde geçiyor, önceden yazılıdır.
 *
 *   ws_dizin(n, pid, t, h)      → önerinin kökleri (t başlık, h hepsi; boşlukla ayrılmış). n: kısa sıra numarası
 *   ws_kelime(k, n)             → kök k, n numaralı öneride geçiyor
 *   ws_kelime_say(k, adet)      → kök kaç öneride geçiyor (ağırlık bundan hesaplanır)
 *   ws_ayar 'dizin'             → { imza, rev, id, gone }: nereye kadar işlendi
 *
 * Yalnız kurumun kendi alanı ('main') ve DIZIN_ESIK'ten çok öneri varken kullanılır; altında bellekte arama zaten milisaniyeler
 * sürer. Puan her iki yolda aynı işlevle (lib/similar.ts › puanla) hesaplanır. Dizin değişen önerileri satır sürümünden (rev)
 * bulur: öneri nereden yazılırsa yazılsın (ekran, aktarım, MCP) atlanmaz. */

const d = () => (env as any).DB as D1Database;
const rows = (r: any) => (r?.results || []) as any[];
export const dizinEsigi = () => Number((env as any).IVME_DIZIN_ESIK) || 2000;
/** Yöntem değişince (kök, eş anlamlı listesi) artırılır; dizin baştan kurulur. */
const YONTEM = 1;
const PARCA = 400;
/** Birinci elemede okunacak dizin satırı ve ayrıntılı puanlanacak aday sayısı. */
const OKUMA = 150_000;
const ADAY = 500;

let hazir = false;
async function sema() {
  if (hazir) return;
  await d().batch([
    d().prepare("CREATE TABLE IF NOT EXISTS ws_dizin (n INTEGER PRIMARY KEY, pid TEXT NOT NULL UNIQUE, t TEXT NOT NULL, h TEXT NOT NULL)"),
    d().prepare("CREATE TABLE IF NOT EXISTS ws_kelime (k TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (k,n)) WITHOUT ROWID"),
    d().prepare("CREATE TABLE IF NOT EXISTS ws_kelime_say (k TEXT PRIMARY KEY NOT NULL, adet INTEGER NOT NULL) WITHOUT ROWID"),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_proposal_isle ON ws_proposal (ws,rev,id) WHERE ws='main'"),
  ]);
  hazir = true;
}

/** Dizin bu kurulumda kullanılır mı (yeterince öneri var mı)? */
export async function dizinGerek(ws: string) {
  if (ws !== "main") return false;
  const r = await d().prepare("SELECT 1 AS x FROM ws_liste LIMIT 1 OFFSET ?").bind(dizinEsigi()).first();
  return !!r;
}

type Imlec = { imza: string; rev: number; id: string; gone: number };
const imzasi = (synonyms: string[][]) => YONTEM + ":" + JSON.stringify(synonyms);

/** Değişen ve yeni önerileri dizine işler; en çok `ms` kadar çalışır. true: dizin güncel. */
export async function dizinle(synonyms: string[][] = [], ms = 1500): Promise<boolean> {
  await sema();
  const bitis = Date.now() + ms;
  const imza = imzasi(synonyms);
  for (;;) {
    const kayit = await d().prepare("SELECT v FROM ws_ayar WHERE k='dizin'").first<any>();
    let im: Imlec = kayit ? JSON.parse(kayit.v) : { imza, rev: -1, id: "", gone: -1 };
    if (im.imza !== imza) im = { imza, rev: -1, id: "", gone: im.gone };
    const yeni = rows(
      await d()
        .prepare(
          `SELECT id,rev,json_extract(data,'$.title') AS title,json_extract(data,'$.problem') AS problem,json_extract(data,'$.solution') AS solution
           FROM ws_proposal WHERE ws='main' AND (rev,id)>(?,?) ORDER BY rev,id LIMIT ?`,
        )
        .bind(im.rev, im.id, PARCA)
        .all(),
    );
    const giden = rows(
      await d().prepare("SELECT id,rev FROM ws_gone WHERE ws='main' AND rev>? AND id NOT LIKE 'odul:%' ORDER BY rev").bind(im.gone).all(),
    );
    if (!yeni.length && !giden.length) {
      if (kayit && JSON.parse(kayit.v).imza === imza) return true;
    }
    // Aynı numara silinip yeniden açıldıysa (geri alınan aktarım) kayıt durur.
    const sil = giden.length
      ? rows(
          await d()
            .prepare("SELECT value AS id FROM json_each(?) WHERE value NOT IN (SELECT id FROM ws_proposal WHERE ws='main')")
            .bind(JSON.stringify(giden.map((x) => x.id)))
            .all(),
        ).map((x) => x.id as string)
      : [];
    const eski = new Map(
      rows(
        await d()
          .prepare("SELECT n,pid,t,h FROM ws_dizin WHERE pid IN (SELECT value FROM json_each(?))")
          .bind(JSON.stringify([...yeni.map((x) => x.id), ...sil]))
          .all(),
      ).map((x) => [x.pid as string, x]),
    );
    const fark = new Map<string, number>();
    const say = (l: string[], a: number) => l.forEach((k) => fark.set(k, (fark.get(k) || 0) + a));
    const parca = (s: string) => (s ? s.split(" ") : []);
    const cikan: [string, number][] = [];
    const yazilan: { pid: string; t: string; h: string; k: string[] }[] = [];
    for (const pid of sil) {
      const e = eski.get(pid);
      if (!e) continue;
      say(parca(e.h), -1);
      parca(e.h).forEach((k) => cikan.push([k, e.n]));
    }
    for (const p of yeni) {
      const { t, h } = kokleri({ title: p.title || "", problem: p.problem || "", solution: p.solution || "" }, synonyms);
      // Çok kelimeli eş anlamlının başı "+" ile birleşiktir; kökte boşluk bulunmaz.
      const e = eski.get(p.id), T = [...t].join(" "), H = [...h].join(" ");
      if (e && e.t === T && e.h === H) continue; // yorum, onay gibi metni değiştirmeyen işlem
      const once = new Set(e ? parca(e.h) : []);
      const giren = [...h].filter((k) => !once.has(k));
      const cik = [...once].filter((k) => !h.has(k));
      say(giren, 1);
      say(cik, -1);
      cik.forEach((k) => cikan.push([k, e.n]));
      yazilan.push({ pid: p.id, t: T, h: H, k: giren });
    }
    const son = yeni.at(-1);
    const sonraki: Imlec = { imza, rev: son?.rev ?? im.rev, id: son?.id ?? im.id, gone: giden.at(-1)?.rev ?? im.gone };
    const J = JSON.stringify;
    try {
      await d().batch([
        // Aynı anda iki istek aynı parçayı işlerse sayaçlar iki kez artmasın: imleç okunduğu gibi değilse yazma geri alınır.
        d()
          .prepare("INSERT INTO ws_guard (ok) SELECT 0 WHERE COALESCE((SELECT v FROM ws_ayar WHERE k='dizin'),'')<>?")
          .bind(kayit?.v || ""),
        d()
          .prepare("DELETE FROM ws_kelime WHERE (k,n) IN (SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]') FROM json_each(?))")
          .bind(J(cikan)),
        d().prepare("DELETE FROM ws_dizin WHERE pid IN (SELECT value FROM json_each(?))").bind(J(sil)),
        d()
          .prepare(
            `INSERT INTO ws_dizin (pid,t,h) SELECT json_extract(value,'$.pid'),json_extract(value,'$.t'),json_extract(value,'$.h') FROM json_each(?) WHERE true
             ON CONFLICT(pid) DO UPDATE SET t=excluded.t,h=excluded.h`,
          )
          .bind(J(yazilan.map(({ pid, t, h }) => ({ pid, t, h })))),
        d()
          .prepare(
            `INSERT OR IGNORE INTO ws_kelime (k,n) SELECT x.value, i.n FROM json_each(?) y CROSS JOIN ws_dizin i ON i.pid=json_extract(y.value,'$.pid')
             CROSS JOIN json_each(y.value,'$.k') x`,
          )
          .bind(J(yazilan.map(({ pid, k }) => ({ pid, k })))),
        d()
          .prepare(
            `INSERT INTO ws_kelime_say (k,adet) SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]') FROM json_each(?) WHERE true
             ON CONFLICT(k) DO UPDATE SET adet=adet+excluded.adet`,
          )
          .bind(J([...fark].filter(([, a]) => a))),
        d().prepare("INSERT INTO ws_ayar (k,v) VALUES ('dizin',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(J(sonraki)),
      ]);
    } catch (e: any) {
      if (!/constraint|CHECK/i.test(String(e?.message || e))) throw e;
      // Öteki istek bu parçayı işledi; kaldığı yerden sürer.
    }
    if (Date.now() >= bitis) return false;
  }
}

export type DizinHit = { id: string; score: number; shared: string[]; sameOperation: boolean; sameCategory: boolean };

/** Dizinden arama. Önce az geçen ortak köklerle aday seçilir, sonra adaylar bellekteki aramayla aynı işlevle puanlanır. */
export async function dizindenBul(target: SimilarInput, synonyms: string[][] = [], limit = 5): Promise<DizinHit[]> {
  await sema();
  const baslik = tokenize(target.title, synonyms);
  const hepsi = [...new Set([...baslik, ...tokenize(target.problem + " " + target.solution, synonyms)])];
  if (!hepsi.length) return [];
  const n = Number((await d().prepare("SELECT COUNT(*) AS n FROM ws_dizin").first<any>())?.n || 0);
  const bolumler = rows(await d().prepare("SELECT DISTINCT bolum FROM ws_liste WHERE bolum>''").all()).map((x) => x.bolum as string);
  const df = new Map<string, number>();
  const sikOku = async (l: string[]) => {
    const eksik = l.filter((k) => !df.has(k));
    eksik.forEach((k) => df.set(k, 0));
    for (const r of rows(await d().prepare("SELECT k,adet FROM ws_kelime_say WHERE k IN (SELECT value FROM json_each(?))").bind(JSON.stringify(eksik)).all()))
      df.set(r.k, r.adet);
  };
  await sikOku(hepsi);
  const siklik = { df: (k: string) => df.get(k) || 0, n, bolumler };
  const w = agirlikci(target, siklik);
  const sirali = hepsi
    .filter((k) => df.get(k))
    .map((k) => ({ k, w: w(k) * (baslik.has(k) ? 1.6 : 1), n: df.get(k)! }))
    .sort((a, b) => b.w - a.w);
  const secilen: typeof sirali = [];
  let okunan = 0;
  for (const x of sirali) {
    if (secilen.length >= 3 && okunan + x.n > OKUMA) continue;
    secilen.push(x);
    okunan += x.n;
  }
  if (!secilen.length) return [];
  const aday = rows(
    await d()
      .prepare(
        `SELECT p.id, p.durum AS status, p.bolum AS operation, p.alan AS category, i.t, i.h FROM (
           SELECT x.n AS n, SUM(json_extract(q.value,'$.a')) AS s FROM json_each(?) q CROSS JOIN ws_kelime x ON x.k=json_extract(q.value,'$.k')
           GROUP BY x.n ORDER BY s DESC LIMIT ?) c
         CROSS JOIN ws_dizin i ON i.n=c.n CROSS JOIN ws_liste p ON p.id=i.pid`,
      )
      .bind(JSON.stringify(secilen.map((x) => ({ k: x.k, a: x.w * w(x.k) }))), ADAY)
      .all(),
  ).map((x) => ({
    p: { id: x.id as string, status: x.status as string, operation: x.operation as string, category: x.category as string },
    t: new Set<string>(x.t ? x.t.split(" ") : []),
    h: new Set<string>(x.h ? x.h.split(" ") : []),
  }));
  await sikOku([...new Set(aday.flatMap((x) => [...x.h]))]);
  return puanla(target, aday, synonyms, siklik)
    .slice(0, limit)
    .map(({ proposal, ...x }) => ({ id: proposal.id, ...x }));
}
