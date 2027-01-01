import { env } from "cloudflare:workers";
import { aramaKatla } from "../baslik";
import { gainCheckSettings } from "../gain-check";
import { gunGecerli } from "../ortak-zaman.mjs";
import { gunAraligi } from "../saat-dilimi.mjs";
import { CLOSED, CLOSED_UNSUCCESSFUL, MANAGER_ROLES, SAFETY, operationDirectorate, scopeDirectorates, type State } from "../model";

/* Büyük kurum (27 Aralık 2026): ekranlar açık işleri ve son dönemi yükler, eskiler sayfa sayfa gelir.
 *
 * Neden: müdür ve yönetici ekranı her açılışta bütün önerileri belleğe alıyordu. 100.000 öneride yöneticinin ekranı 22 sn
 * sürdü, 10.000 öneride on müdür aynı anda açınca 2,2 GB kullandı (docs/YUK_TESTI.md).
 *
 * Yapı:
 *   ws_liste(id, durum, kapali, tarih, bolum …) → öneri başına dar bir satır: süzme, sayım ve özet metne (satır başına ~3 KB)
 *     dokunmadan cevaplanır.
 *   ws_kisi(kisi, id) → öneride kimliği görme yetkisi veren kişiler (lib/model.ts › canSee).
 * İkisini de veritabanındaki tetikleyiciler ws_proposal'dan üretir: uygulama ayrıca yazmaz, unutulan yazma yolu olmaz, eski
 * sürüme dönülse bile güncel kalır. Yalnız kurumun kendi alanı ('main') için: vitrindeki ziyaretçi kopyaları ek satır yazmaz
 * (D1 günlük yazma kotası).
 * Hesaplanan sütun (GENERATED … VIRTUAL) denendi: SQLite onları kapsayan dizinden okumuyor, her sayım yine metne gidiyordu.
 *
 * Arşiv: kapanmış ve `sinir` tarihinden eski öneri. Kişinin görebildiği kapanmış öneri ESIK'i geçmedikçe arşiv yoktur, her
 * şey eskisi gibi tek seferde gelir. Yetki kararı burada SQL ile daraltılır, son sözü yine canSee söyler. */

const d = () => (env as any).DB as D1Database;
const rows = (r: any) => (r?.results || []) as any[];
const tirnak = (l: readonly string[]) => l.map((x) => "'" + x.replace(/'/g, "''") + "'").join(",");

/** Görülen kapanmış öneri bu sayıyı geçince arşiv ayrılır; en yeni PENCERE tanesi yine açılışta gelir. */
export const esik = () => Number((env as any).IVME_ARSIV_ESIK) || 3000;
export const pencere = () => Number((env as any).IVME_ARSIV_PENCERE) || 1000;
/** Tek istekte en çok bu kadar eski kayıt. */
export const SAYFA = 1000;

/** K: satırın kaynağı; tetikleyicide NEW, ilk doldurmada p olur. */
const j = (yol: string) => `json_extract(K.data,'$.${yol}')`;
/** lib/ortak-metin.mjs › katla'nın SQL eşi (arama): I/İ/ı → i, Türkçe harf ve şapka katlanır. */
const katlaSql = (x: string) =>
  `lower(${[..."İiıiÇcçcĞgğgÖoöoŞsşsÜuüuÂaâaÎiîiÛuûu"].reduce(
    (a, c, i, l) => (i % 2 ? a : `replace(${a},'${c}','${l[i + 1]}')`),
    x,
  )})`;
const ILK_YIL = `CAST(COALESCE(${j("gain.amount")},0) AS REAL)*(CASE WHEN ${j("gain.period")}='Aylık' THEN 12 ELSE 1 END)`;
const KAZANCLI = `json_type(K.data,'$.gain')='object' AND COALESCE(${j("gain.valid")},1)<>0 AND ${j("status")} NOT IN (${tirnak(CLOSED_UNSUCCESSFUL)})`;
const SUTUNLAR: [string, string, string][] = [
  ["durum", "TEXT", j("status")],
  ["kapali", "INTEGER", `(${j("status")} IN (${tirnak(CLOSED)}))`],
  ["tarih", "TEXT", j("created")],
  ["asama", "TEXT", j("stageAt")],
  ["riskli", "INTEGER", `(${j("status")}='${SAFETY.replace(/'/g, "''")}' AND ${j("safety.done")} IS NULL)`],
  // Kazanç kontrolü yapılabilecek kaydın onay anı (lib/gain-check.ts kesin kararı verir).
  ["onay", "TEXT", `CASE WHEN ${j("status")}='Tamamlandı' AND COALESCE(${j("gain.approved")},0)<>0 AND ${j("gain.check")} IS NULL THEN ${j("gain.approvedAt")} END`],
  ["bolum", "TEXT", j("operation")],
  ["mudurluk", "TEXT", j("directorate")],
  ["departman", "TEXT", j("department")],
  ["alan", "TEXT", j("category")],
  ["lokasyon", "TEXT", `COALESCE(${j("location")},'')`],
  ["yazar", "TEXT", j("author")],
  ["anonim", "INTEGER", `(COALESCE(${j("anonymous")},0)<>0)`],
  ["sorumlu", "TEXT", j("owner")],
  ["degerlendiren", "TEXT", j("evaluator")],
  ["kampanya", "TEXT", j("campaign")],
  ["aktarilan", "INTEGER", `(COALESCE(${j("legacyNo")},'')<>'')`],
  ["kazanc", "REAL", `CASE WHEN ${KAZANCLI} AND COALESCE(${j("gain.approved")},0)<>0 THEN ${ILK_YIL} ELSE 0 END`],
  ["bekleyen", "REAL", `CASE WHEN ${KAZANCLI} AND COALESCE(${j("gain.approved")},0)=0 THEN ${ILK_YIL} ELSE 0 END`],
  ["ara", "TEXT", katlaSql(["title", "id", "legacyNo", "operation", "category", "location"].map((k) => `COALESCE(${j(k)},'')`).join("||' '||"))],
];

const KOLONLAR = SUTUNLAR.map(([ad]) => ad).join(",");
const DEGERLER = (k: string) => SUTUNLAR.map(([, , ifade]) => ifade.replaceAll("K.data", k + ".data")).join(",");

/** canSee'nin baktığı kişiler (yönetici kapsamı ve İK kuralı dışında): tek alanlar ve listeler. */
const KISI_TEK = ["author", "owner", "evaluator", "enteredBy", "safety.to"];
const KISI_LISTE: [string, string][] = [["coAuthors", ""], ["actions", ".owner"], ["support", ".owner"], ["history", ".actor"]];
const listeKisi = (y: string) => (y ? `CASE WHEN e.type='object' THEN json_extract(e.value,'$${y}') END` : "e.value");
/** Bir önerinin kişilerini yazan komutlar. Tek SELECT … UNION değil: D1 birleşik sorguda en çok 5 parçaya izin verir. */
const KISI_YAZ = (k: string, kaynak: string) => [
  `INSERT OR IGNORE INTO ws_kisi (kisi,id) SELECT e.value, ${k}.id FROM ${kaynak} json_each(json_array(${KISI_TEK.map((y) => `json_extract(${k}.data,'$.${y}')`).join(",")})) e WHERE KOSUL COALESCE(e.value,'')<>''`,
  ...KISI_LISTE.map(
    ([l, y]) =>
      `INSERT OR IGNORE INTO ws_kisi (kisi,id) SELECT ${listeKisi(y)}, ${k}.id FROM ${kaynak} json_each(${k}.data,'$.${l}') e WHERE KOSUL COALESCE(${listeKisi(y)},'')<>''`,
  ),
];
const KISI_EKLE = KISI_YAZ("NEW", "").map((q) => q.replace("KOSUL ", "")).join("; ");
const LISTE_EKLE = `INSERT INTO ws_liste (id,${KOLONLAR}) VALUES (NEW.id,${DEGERLER("NEW")})`;
const SIL = "DELETE FROM ws_liste WHERE id=OLD.id; DELETE FROM ws_kisi WHERE id=OLD.id;";
/** Var olan önerilerden tek seferlik doldurma: tetikleyicinin yazdığının aynısı. */
const DOLDUR = [
  `INSERT INTO ws_liste (id,${KOLONLAR}) SELECT p.id,${DEGERLER("p")} FROM ws_proposal p WHERE p.ws='main'`,
  ...KISI_YAZ("p", "ws_proposal p,").map((q) => q.replace("KOSUL", "p.ws='main' AND")),
];

/** Tabloları, dizinleri ve tetikleyicileri kurar (ensureStore çağırır). Var olan kurulumda bir kez doldurulur. */
export async function arsivSemasi() {
  await d().batch([
    d().prepare("CREATE TABLE IF NOT EXISTS ws_ayar (k TEXT PRIMARY KEY NOT NULL, v TEXT NOT NULL)"),
    d().prepare(`CREATE TABLE IF NOT EXISTS ws_liste (id TEXT PRIMARY KEY NOT NULL, ${SUTUNLAR.map(([ad, tur]) => ad + " " + tur).join(", ")})`),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_liste_tarih ON ws_liste (kapali,tarih,id)"),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_liste_bolum ON ws_liste (bolum)"),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_liste_asama ON ws_liste (durum,asama)"),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_liste_kampanya ON ws_liste (kampanya) WHERE kampanya IS NOT NULL"),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_liste_anonim ON ws_liste (id,yazar) WHERE anonim=1"),
    d().prepare("CREATE TABLE IF NOT EXISTS ws_kisi (kisi TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY (kisi,id)) WITHOUT ROWID"),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_kisi_id ON ws_kisi (id)"),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_reward_durum ON ws_reward (ws, json_extract(data,'$.status'), COALESCE(json_extract(data,'$.created'),''), id) WHERE ws='main'"),
    d().prepare(`CREATE TRIGGER IF NOT EXISTS ws_liste_ekle AFTER INSERT ON ws_proposal WHEN NEW.ws='main' BEGIN ${LISTE_EKLE}; ${KISI_EKLE}; END`),
    d().prepare(
      `CREATE TRIGGER IF NOT EXISTS ws_liste_degis AFTER UPDATE OF data ON ws_proposal WHEN NEW.ws='main' BEGIN ${SIL} ${LISTE_EKLE}; ${KISI_EKLE}; END`,
    ),
    d().prepare(`CREATE TRIGGER IF NOT EXISTS ws_liste_sil AFTER DELETE ON ws_proposal WHEN OLD.ws='main' BEGIN ${SIL} END`),
  ]);
  if (await d().prepare("SELECT 1 AS n FROM ws_ayar WHERE k='liste'").first()) return;
  await d().batch([
    d().prepare("DELETE FROM ws_liste"),
    d().prepare("DELETE FROM ws_kisi"),
    ...DOLDUR.map((q) => d().prepare(q)),
    d().prepare("INSERT OR REPLACE INTO ws_ayar (k,v) VALUES ('liste','1')"),
  ]);
}

/** ws_liste üzerinde SQL koşulu. */
export type Kosul = { sql: string; args: any[] };
export const ve = (...k: (Kosul | null | undefined | false)[]): Kosul => {
  const l = k.filter(Boolean) as Kosul[];
  return { sql: l.map((x) => `(${x.sql})`).join(" AND ") || "1", args: l.flatMap((x) => x.args) };
};
const liste = (a: string[]) => JSON.stringify(a);
const ICINDE = "IN (SELECT value FROM json_each(?))";
const kisiKosulu = (id: string): Kosul => ({ sql: "id IN (SELECT id FROM ws_kisi WHERE kisi=?)", args: [id] });

export type Kisi = { id: string; role: string; directorate: string };
type Baglam = { users: any[]; matrix: any[]; settings?: State["settings"]; operations?: string[] };

/** lib/model.ts › canSee kuralının SQL karşılığı. İkisi her rolde aynı öneri kümesini vermeli: tests/buyuk-veri.integration.cjs. */
export function gorur(u: Kisi, b: Baglam): Kosul | null {
  if (u.role === "admin") return null;
  const kisi = kisiKosulu(u.id);
  if (u.role === "reward") return { sql: `durum='Tamamlandı' OR ${kisi.sql}`, args: kisi.args };
  // Ön değerlendirici geçmişte işlem yaptığı için görmez: ws_kisi geçmişi de taşıdığından öteki alanlar ayrıca aranır.
  // Önce dar satırdaki sütunlar bakılır; öneri metni yalnız kalanlarda okunur.
  if (u.role === "pre") {
    const alan = (y: string) => `json_extract(o.data,'$.${y}')=?`;
    const icinde = ([l, y]: [string, string]) => `EXISTS (SELECT 1 FROM json_each(o.data,'$.${l}') e WHERE ${listeKisi(y)}=?)`;
    const kosullar = [...["enteredBy", "safety.to"].map(alan), ...KISI_LISTE.filter(([l]) => l !== "history").map(icinde)];
    return {
      sql: `${kisi.sql} AND (yazar=? OR sorumlu=? OR degerlendiren=? OR EXISTS (SELECT 1 FROM ws_proposal o WHERE o.ws='main' AND o.id=ws_liste.id AND (${kosullar.join(" OR ")})))`,
      args: [...kisi.args, u.id, u.id, u.id, ...kosullar.map(() => u.id)],
    };
  }
  if (!MANAGER_ROLES.includes(u.role)) return kisi;
  const org = b.settings?.org;
  const kapsam = scopeDirectorates(u, org).filter(Boolean);
  const ctx = { users: b.users, matrix: b.matrix, org };
  const bolumler = [...new Set(b.matrix.map((r: any) => r.operation as string))].filter((o) => {
    const m = operationDirectorate(ctx, o);
    return !!m && kapsam.includes(m);
  });
  const kisiler = b.users.filter((x) => kapsam.includes(x.directorate)).map((x) => x.id);
  return {
    sql: `mudurluk ${ICINDE} OR bolum ${ICINDE} OR sorumlu ${ICINDE} OR degerlendiren ${ICINDE} OR ${kisi.sql}`,
    args: [liste(kapsam), liste(bolumler), liste(kisiler), liste(kisiler), ...kisi.args],
  };
}

/** Arşivin sınırı: kişinin gördüğü kapanmış öneri ESIK'i geçiyorsa en yeni PENCERE tanesinin en eskisi; yoksa null. */
export async function arsivSiniri(g: Kosul | null): Promise<string | null> {
  const k = ve({ sql: "kapali=1", args: [] }, g);
  const t = rows(
    await d()
      .prepare(`SELECT tarih FROM ws_liste WHERE ${k.sql} ORDER BY tarih DESC, id DESC LIMIT ?`)
      .bind(...k.args, esik() + 1)
      .all(),
  );
  return t.length > esik() ? t[Math.min(pencere(), t.length) - 1].tarih : null;
}

/** Kapanmış ama hâlâ iş bekleyen: ilgilenilmemiş acil risk ve (ayar açıksa) kazanç kontrolü yapılacak öneri. */
export function bekleyenKapali(settings?: State["settings"]): Kosul {
  const c = gainCheckSettings({ settings } as any);
  if (!c.enabled) return { sql: "riskli=1", args: [] };
  // Onay günü saatten türetilir; bir gün erkeni de alınır, kesin karar gainCheckDate'te.
  return {
    sql: "riskli=1 OR (kapali=1 AND onay>=?)",
    args: [c.since ? new Date(Date.parse(c.since + "T00:00:00Z") - 86400000).toISOString().slice(0, 10) : ""],
  };
}

/** Açılışta gelen öneriler: açıklar, sınırdan yeni kapananlar ve kapanmış ama iş bekleyenler. */
export const acilis = (sinir: string, settings?: State["settings"], oduller = false): Kosul => {
  const b = bekleyenKapali(settings);
  return { sql: `kapali=0 OR (kapali=1 AND tarih>=?) OR (${b.sql})${oduller ? " OR " + odulOnerileri.sql : ""}`, args: [sinir, ...b.args] };
};
/** Zamanlanmış işler (hatırlatma, izin geçişi) yalnız bunlara bakar. */
export const isBekleyen = (settings?: State["settings"]): Kosul => {
  const b = bekleyenKapali(settings);
  return { sql: `kapali=0 OR (${b.sql})`, args: b.args };
};

export type ArsivOzet = {
  sinir: string;
  toplam: number;
  durumlar: Record<string, number>;
  kazanc: number;
  bekleyen: number;
  aktarilan: boolean;
  departmanlar: string[];
  mudurlukler: string[];
  onerenler: string[];
  /** Sonuçlanmış ödüllerin durum başına sayısı; kayıtları Ödüller ekranında sayfa sayfa gelir. */
  oduller: Record<string, number>;
};
/** Karar ya da ödeme bekleyen ödül. */
const ODUL_DURUM = "json_extract(data,'$.status')";
const ODUL_SURUYOR = `COALESCE(${ODUL_DURUM},'') NOT IN ('Ödendi','Reddedildi','İptal edildi')`;
/** Açılışta gelen ödüller: süren kararlar ve açık önerilerinki. */
export const ACIK_ODUL = `ws='main' AND (${ODUL_SURUYOR} OR pid IN (SELECT id FROM ws_liste WHERE kapali=0))`;
/** Süren ödülün önerisi eski de olsa açılışta gelir: kararı veren kişi kazancını ve başlığını görür. */
export const odulOnerileri: Kosul = { sql: `id IN (SELECT pid FROM ws_reward WHERE ws='main' AND ${ODUL_SURUYOR})`, args: [] };
/** Bir durumdaki ödüller, yeniden eskiye. son: önceki sayfanın son kaydı. */
export async function odulSayfasi(durum: string, son: { created: string; id: string } | null, adet: number) {
  const C = "COALESCE(json_extract(data,'$.created'),'')";
  const n = Math.max(1, Math.min(SAYFA, adet || 100));
  const r = rows(
    await d()
      .prepare(`SELECT data FROM ws_reward WHERE ws='main' AND ${ODUL_DURUM}=?${son ? ` AND (${C},id)<(?,?)` : ""} ORDER BY ${C} DESC, id DESC LIMIT ?`)
      .bind(durum, ...(son ? [son.created, son.id] : []), n)
      .all(),
  ).map((x) => JSON.parse(x.data));
  return { oduller: r, bitti: r.length < n };
}
const eski = (sinir: string): Kosul => ({ sql: "kapali=1 AND tarih<?", args: [sinir] });

/** Arşivde kalanların sayıları: ana sayfa ve liste sayaçları eski kayıtlar indirilmeden doğru gösterir. */
export async function arsivOzeti(sinir: string, g: Kosul | null, me: string, butunOduller = false): Promise<ArsivOzet> {
  const k = ve(eski(sinir), g);
  // Tek tarama; anonim önerinin önereni, departmanı ve müdürlüğü süzgeç listesine de yazılmaz.
  const r = rows(
    await d()
      .prepare(
        `SELECT durum, CASE WHEN anonim=1 AND yazar<>? THEN '' ELSE departman END AS departman, CASE WHEN anonim=1 AND yazar<>? THEN '' ELSE mudurluk END AS mudurluk, CASE WHEN anonim=1 AND yazar<>? THEN '' ELSE yazar END AS y, COUNT(*) AS n, SUM(kazanc) AS k,
         SUM(bekleyen) AS b, MAX(aktarilan) AS a FROM ws_liste WHERE ${k.sql} GROUP BY 1,2,3,4`,
      )
      .bind(me, me, me, ...k.args)
      .all(),
  );
  const durumlar: Record<string, number> = {};
  for (const x of r) durumlar[x.durum] = (durumlar[x.durum] || 0) + x.n;
  const tekil = (al: (x: any) => string) => [...new Set(r.map(al).filter(Boolean))];
  return {
    sinir,
    toplam: r.reduce((a, x) => a + x.n, 0),
    durumlar,
    kazanc: r.reduce((a, x) => a + x.k, 0),
    bekleyen: r.reduce((a, x) => a + x.b, 0),
    aktarilan: r.some((x) => x.a),
    departmanlar: tekil((x) => x.departman),
    mudurlukler: tekil((x) => x.mudurluk),
    onerenler: tekil((x) => x.y),
    oduller: butunOduller
      ? Object.fromEntries(
          rows(
            await d().prepare(`SELECT ${ODUL_DURUM} AS s, COUNT(*) AS n FROM ws_reward WHERE ws='main' AND NOT (${ODUL_SURUYOR}) GROUP BY s`).all(),
          ).map((x) => [x.s, x.n]),
        )
      : {},
  };
}

export type ArsivSuzgec = {
  ara?: string;
  durum?: string;
  bolum?: string;
  departman?: string;
  mudurluk?: string;
  oneren?: string;
  alan?: string;
  lokasyon?: string;
  bas?: string;
  bit?: string;
  kapsam?: string;
};
/** Öneriler ekranının süzgeçleri (app/uygulama.tsx › filtered) SQL'de. İstemci gelen kayıtları kendi süzgecinden yine geçirir. */
function suzgecKosulu(f: ArsivSuzgec, me: string, kisiler: { id: string; name: string; active?: number }[]): Kosul {
  const k: Kosul[] = [];
  const esit = (s: string, v?: string) => v && k.push({ sql: `${s}=?`, args: [v] });
  if (f.durum === "__late") k.push({ sql: "0", args: [] }); // kapanmış öneri gecikmez
  else if (f.durum === "__imported") k.push({ sql: "aktarilan=1", args: [] });
  else esit("durum", f.durum);
  esit("bolum", f.bolum);
  // Anonim önerinin departmanı ve müdürlüğü gizlidir; süzgeçle de bulunmaz.
  if (f.departman) k.push({ sql: "departman=? AND (anonim=0 OR yazar=?)", args: [f.departman, me] });
  if (f.mudurluk) k.push({ sql: "mudurluk=? AND (anonim=0 OR yazar=?)", args: [f.mudurluk, me] });
  esit("alan", f.alan);
  esit("lokasyon", f.lokasyon);
  if (f.oneren) k.push({ sql: "yazar=? AND (anonim=0 OR yazar=?)", args: [f.oneren, me] });
  // Kurulumun takvim günü (K1; lib/liste.ts › listeSuz ile aynı kesim). SQLite saat dilimi bilmez: günün ilk ve son anı burada
  // hesaplanıp UTC olarak karşılaştırılır (sabit saat eklemek yaz saati uygulayan ülkede yanlıştır). Yalnız gün taşıyan eski kayıt metin
  // olarak karşılaştırılır.
  const gunSiniri = (gun: string, uc: 0 | 1, islec: string) =>
    k.push(
      gunGecerli(gun)
        ? { sql: `CASE WHEN length(tarih)>10 THEN datetime(tarih)${uc ? "<" : ">="}? ELSE tarih${islec}? END`, args: [new Date(gunAraligi(gun)[uc]).toISOString().slice(0, 19).replace("T", " "), gun] }
        : { sql: `tarih${islec}?`, args: [gun] },
    );
  if (f.bas) gunSiniri(f.bas, 0, ">=");
  if (f.bit) gunSiniri(f.bit, 1, "<=");
  if (f.kapsam === "mine")
    k.push({ sql: `yazar=? OR (${kisiKosulu(me).sql} AND EXISTS (SELECT 1 FROM ws_proposal p, json_each(p.data,'$.coAuthors') e WHERE p.ws='main' AND p.id=ws_liste.id AND e.value=?))`, args: [me, me, me] });
  if (f.kapsam === "reviewed")
    k.push({
      sql: `yazar<>? AND (COALESCE(degerlendiren,'')=? OR (${kisiKosulu(me).sql} AND EXISTS (SELECT 1 FROM ws_proposal p, json_each(p.data,'$.history') e WHERE p.ws='main' AND p.id=ws_liste.id AND json_extract(e.value,'$.actor')=?)))`,
      args: [me, me, me, me],
    });
  const q = aramaKatla(f.ara || "");
  if (q) {
    // Kişi adı kaydın içinde yok: önce adı uyanlar bulunur. Anonim önerinin önereni adıyla aranamaz.
    const uyan = liste(kisiler.filter((x) => aramaKatla(x.name + (x.active === 0 ? " (pasif)" : "")).includes(q)).map((x) => x.id));
    const gizli = "(anonim=1 AND yazar<>?)";
    k.push({
      sql: `instr(ara,?)>0 OR (yazar ${ICINDE} AND NOT ${gizli}) OR (sorumlu ${ICINDE} AND NOT (${gizli} AND sorumlu=yazar))${
        aramaKatla("Anonim çalışan").includes(q) ? ` OR ${gizli}` : ""
      }`,
      args: [q, uyan, me, uyan, me, ...(aramaKatla("Anonim çalışan").includes(q) ? [me] : [])],
    });
  }
  return ve(...k);
}

/** Eski kayıtların bir sayfası (yeniden eskiye). son: önceki sayfanın son kaydı; toplam yalnız ilk sayfada sayılır. */
export async function arsivSayfasi(o: {
  sinir: string;
  gorur: Kosul | null;
  suzgec: ArsivSuzgec;
  me: string;
  kisiler: any[];
  son?: { tarih: string; id: string } | null;
  adet?: number;
}) {
  const k = ve(eski(o.sinir), o.gorur, suzgecKosulu(o.suzgec, o.me, o.kisiler));
  const adet = Math.max(1, Math.min(SAYFA, o.adet || SAYFA));
  // Önce dar tablodan yalnız kimlikler, sonra o satırların metni: süzgeç bütün metinleri okutmasın.
  const r = rows(
    await d()
      .prepare(
        `SELECT p.id,p.ord,p.rev,p.data,s.tarih FROM (SELECT id,tarih FROM ws_liste WHERE ${k.sql}${o.son ? " AND (tarih,id)<(?,?)" : ""} ORDER BY tarih DESC, id DESC LIMIT ?) s
         CROSS JOIN ws_proposal p ON p.ws='main' AND p.id=s.id ORDER BY s.tarih DESC, s.id DESC`,
      )
      .bind(...k.args, ...(o.son ? [o.son.tarih, o.son.id] : []), adet)
      .all(),
  );
  const toplam = o.son
    ? undefined
    : Number((await d().prepare(`SELECT COUNT(*) AS n FROM ws_liste WHERE ${k.sql}`).bind(...k.args).first<any>())?.n || 0);
  const s = r.at(-1);
  return {
    satirlar: r.map((x) => ({ ...JSON.parse(x.data), rev: x.rev, ord: x.ord })),
    toplam,
    son: r.length === adet && s ? { tarih: s.tarih as string, id: s.id as string } : null,
  };
}

/** Listeye ve raporlara yeten kısa kayıt: uzun metinler, yazışma ve ekler yok; ayrıntı açılınca tamamı istenir. */
export function kisaKayit(p: any, me: string) {
  const { problem, solution, expectedBenefit, comments, attachments, history, notDuplicate, coAuthorAck, ...q } = p;
  void problem, solution, expectedBenefit, comments, attachments, notDuplicate;
  const is = (a: any) => ({ id: a.id, owner: a.owner, unit: a.unit, blocking: a.blocking, status: a.status, due: a.due });
  const gecmis = [...((history || []) as any[])].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const kendi = gecmis.find((h) => h.actor === me);
  const ret = p.status === "Reddedildi" ? gecmis.find((h) => String(h.text).includes("ret gerekçesi:")) : undefined;
  if (q.gain) {
    const { before, after, explanation, previous, ...g } = q.gain;
    void before, after, explanation, previous;
    q.gain = g;
  }
  if (q.score) {
    // Ortalama ve sınıf için yeten alanlar (lib/definitions.ts › isLegacyScore ölçüt listesinin varlığına bakar).
    const { total, valid, table, grade, scale, imported, criteria } = q.score;
    q.score = { total, valid, table, grade, scale, imported, ...(Array.isArray(criteria) ? { criteria: [] } : {}) };
  }
  return {
    ...q,
    ...(coAuthorAck ? { coAuthorAck } : {}),
    problem: "",
    solution: "",
    attachments: [],
    // Sayımlar açık önerilere bakar; listede yalnız kişinin kendi işi "sıradaki adım"ı belirler (lib/next-step.ts).
    actions: (p.actions || []).filter((a: any) => a.owner === me).map(is),
    support: (p.support || []).filter((a: any) => a.owner === me).map(is),
    // Son işlem ("Önerilerin nerede?"), kişinin kendi izi ("İşlem yaptıklarım") ve listede yazan ret gerekçesi.
    history: gecmis.filter((h, i) => !i || h === kendi || h === ret),
    kisa: true,
  };
}

/** Tanınma ekranının baktığı öneriler: dönemdekiler, dönemde tamamlananlar, süren kampanyalar ve kişinin kendisininkiler. */
export function taninmaKosulu(from: string, me: string, kampanyalar: string[]): Kosul {
  return {
    sql: `(kapali IN (0,1) AND tarih>=?) OR (durum='Tamamlandı' AND asama>=?) OR kampanya ${ICINDE} OR ${kisiKosulu(me).sql}`,
    args: [from, from, liste(kampanyalar), me],
  };
}
