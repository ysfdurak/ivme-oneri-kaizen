import { env } from "cloudflare:workers";
import { STAGES, type State } from "./model";
import { ACIK_ODUL, arsivSemasi, type Kosul } from "./veri/arsiv";

/* Satır bazlı depolama (Aralık 2026).
 *
 * Neden: çalışma alanı tek bir JSON satırındaydı (workspace.data). Her liste yenilemesi bütün kaydı okuyor, her işlem
 * bütün kaydı yeniden yazıyor, aynı anda yazan herkes aynı satırda çakışıyordu. Kurum kipindeki bin kişilik yük testinde
 * 385 öneri kaydedilirken 2 192 sürüm çakışması oldu, p95 17–26 sn'ye çıktı, kap 2 GB'ta bellekten öldü
 * (docs/YUK_TESTI.md). D1'in 2 MB satır sınırı da ~800 öneride kurumu durduruyordu.
 *
 * Yapı:
 *   workspace(id, data, version)   → yalnız başlık: version her yazmada bir artar (data boş; eski kurulumda JSON)
 *   ws_proposal(ws, id, ord, rev, data) → öneri başına bir satır; ord sırayı (yeni en üstte), rev son yazan sürümü tutar
 *   ws_doc(ws, k, rev, data)       → öneri dışı parçalar (settings, matrix, units, operations, transfers …)
 *   ws_reward(ws, id, pid, ord, rev, data) → ödül başına bir satır (26 Aralık 2026); pid önerisi, ord oluşma sırası
 *   ws_audit(ws, seq, rev, data)   → işlem geçmişi; yalnız eklenir
 *   ws_gone(ws, id, rev)           → silinen önerinin izi (açık sekmeler listeden çıkarsın)
 *   ws_rapor(ws, kisi, ad, veri, at) → kişinin kaydettiği rapor ayarları (/api/raporlarim)
 *   ws_gonderim(ws, kisi, anahtar, id, at) → yeni önerinin gönderim kimliği: yanıtı kaybolan istek yinelenirse ikinci
 *                                    kayıt açılmaz, ilk önerinin numarası döner (kör test, 29 Aralık 2026)
 * Durum, bölüm, tarih gibi sütunlar (ws_liste) ve kişi eşlemesi (ws_kisi): lib/veri/arsiv.ts.
 *
 * İş kuralları (lib/workflow.ts → applyCommand) değişmedi: durum bellekte bütün olarak kurulur, işlem uygulanır, sonra
 * yalnız DEĞİŞEN satırlar yazılır. Her değişen satır okunduğu sürümde mi diye denetlenir (iyimser kilit, satır başına):
 * farklı önerilere yazan iki kişi artık çakışmaz; aynı satıra yazan ikinci kişi yeniden dener.
 */

const d = () => {
  if (!(env as any).DB) throw new Error("Veri tabanı bağlantısı bulunamadı.");
  return (env as any).DB as D1Database;
};

/** Bütün olarak saklanmayan anahtarlar: öneriler, ödüller ve geçmiş kendi tablolarında; "_" ile başlayanlar geçicidir. */
const ROW_KEYS = new Set(["proposals", "rewards", "audit"]);
const docKeys = (s: any) => Object.keys(s).filter((k) => !ROW_KEYS.has(k) && !k.startsWith("_") && s[k] !== undefined);

/** Önerinin saklanan biçimi: sürüm (rev) ve sıra (ord) sütundadır, geçici işaretler saklanmaz. */
export function canon(p: any) {
  const { rev, ord, _touched, ...rest } = p || {};
  return JSON.stringify(rest);
}

let ready = false;
export async function ensureStore() {
  if (ready) return;
  await d().batch([
    d().prepare(
      "CREATE TABLE IF NOT EXISTS workspace (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL, version INTEGER DEFAULT 1 NOT NULL)",
    ),
    d().prepare(
      "CREATE TABLE IF NOT EXISTS ws_proposal (ws TEXT NOT NULL, id TEXT NOT NULL, ord INTEGER NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (ws, id))",
    ),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_proposal_rev ON ws_proposal (ws, rev)"),
    d().prepare(
      "CREATE TABLE IF NOT EXISTS ws_doc (ws TEXT NOT NULL, k TEXT NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (ws, k))",
    ),
    d().prepare(
      "CREATE TABLE IF NOT EXISTS ws_audit (ws TEXT NOT NULL, seq INTEGER NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (ws, seq))",
    ),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_audit_rev ON ws_audit (ws, rev)"),
    d().prepare(
      "CREATE TABLE IF NOT EXISTS ws_gone (ws TEXT NOT NULL, id TEXT NOT NULL, rev INTEGER NOT NULL, PRIMARY KEY (ws, id))",
    ),
    d().prepare(
      "CREATE TABLE IF NOT EXISTS ws_reward (ws TEXT NOT NULL, id TEXT NOT NULL, pid TEXT NOT NULL, ord INTEGER NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (ws, id))",
    ),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_reward_pid ON ws_reward (ws, pid)"),
    d().prepare("CREATE INDEX IF NOT EXISTS ws_reward_rev ON ws_reward (ws, rev)"),
    d().prepare("CREATE TABLE IF NOT EXISTS ws_rapor (ws TEXT NOT NULL, kisi TEXT NOT NULL, ad TEXT NOT NULL, veri TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (ws, kisi, ad))"),
    d().prepare(
      "CREATE TABLE IF NOT EXISTS ws_gonderim (ws TEXT NOT NULL, kisi TEXT NOT NULL, anahtar TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (ws, kisi, anahtar))",
    ),
    // İyimser kilidin bekçisi: koşul tutmazsa buraya 0 yazılmaya çalışılır, CHECK hatası bütün toplu yazmayı geri alır.
    d().prepare("CREATE TABLE IF NOT EXISTS ws_guard (ok INTEGER NOT NULL CHECK (ok = 1))"),
  ]);
  await arsivSemasi();
  await kazancOnar();
  ready = true;
}

/* 1 Ocak 2027 öncesi: iptal edilip Puanlama'ya geri alınan önerinin onaylı kazancı geçersiz kalıyordu (lib/workflow.ts ›
 * rollback). Onaylı ama geçersiz kazanç Puanlama'da ve Tamamlandı'da başka yoldan oluşmaz: bu kayıtlar bir kez onarılır,
 * nedeni önerinin geçmişine yazılır. Onay, tutar, puan ve ödül değişmez. Yalnız kurumun kendi alanı. */
const KAZANC_ONARIM = "Kazanç yeniden geçerli sayıldı: iptal geri alınırken onaylı kazanç raporlardan yanlışlıkla düşmüştü.";
async function kazancOnar() {
  if (await d().prepare("SELECT 1 AS n FROM ws_ayar WHERE k='kazanc-onarim'").first()) return;
  await splitLegacy("main");
  const satir = JSON.stringify({ at: new Date().toISOString(), actor: "", text: KAZANC_ONARIM });
  const yeniRev = "(SELECT version+1 FROM workspace WHERE id='main')";
  await d().batch([
    d()
      .prepare(
        `UPDATE ws_proposal SET rev=${yeniRev}, data=json_set(data,'$.gain.valid',json('true'),'$.history',
           json('['||?||CASE WHEN json_array_length(data,'$.history')>0 THEN ','||substr(json_extract(data,'$.history'),2) ELSE ']' END))
         WHERE ws='main' AND json_extract(data,'$.status') IN (?,?)
           AND json_extract(data,'$.gain.approved')=1 AND json_extract(data,'$.gain.valid')=0`,
      )
      .bind(satir, STAGES[6], STAGES[7]),
    // Sürüm yalnız onarılan kayıt varsa artar: açık sekmeler onları kısmi yenilemeyle alır.
    d().prepare(`UPDATE workspace SET version=version+1 WHERE id='main' AND EXISTS (SELECT 1 FROM ws_proposal WHERE ws='main' AND rev=${yeniRev})`),
    d().prepare("INSERT OR REPLACE INTO ws_ayar (k,v) VALUES ('kazanc-onarim','1')"),
  ]);
}

/* Ödüller 2.4.0'a kadar ws_doc'ta tek JSON dizisiydi: her ödül kararı bütün diziyi yeniden yazıyor, dizi D1'in satır
 * sınırına (bulutta 2 MB, ~3 700 ödül; kendi sunucunda 8 MB, ~15 700 ödül) dayanınca puanlama ve ödül kararı
 * kaydedilemiyordu. Bölme veritabanının içinde yapılır (json_each): dizi uygulamaya hiç taşınmaz.
 * Aynı numara iki kez geçiyorsa ikincisi "-2" ekiyle korunur, kayıt kaybolmaz. */
const ODUL_BOL = (kaynak: string, rev: string) =>
  `INSERT INTO ws_reward (ws,id,pid,ord,rev,data)
   SELECT ws, CASE WHEN n=1 THEN rid ELSE rid||'-'||n END, COALESCE(json_extract(v,'$.proposalId'),''), sira, rev,
          CASE WHEN n=1 THEN v ELSE json_set(v,'$.id',rid||'-'||n) END
   FROM (SELECT ${kaynak === "?" ? "?" : "d.ws"} AS ws, ${rev} AS rev, e.value AS v, e.key+1 AS sira,
                json_extract(e.value,'$.id') AS rid,
                ROW_NUMBER() OVER (PARTITION BY json_extract(e.value,'$.id') ORDER BY e.key) AS n
         FROM ${kaynak === "?" ? "json_each(?) e" : `${kaynak} d, json_each(d.data) e WHERE d.ws=? AND d.k='rewards'`})`;

/** Bir çalışma alanını baştan yazan komutlar (ilk kurulum, vitrin şablonu, ziyaretçi alanı, eski biçimden geçiş).
 * Çağıran bunları kendi toplu yazmasına ekler; böylece kullanıcı kayıtlarıyla aynı işlemde yazılır. */
export function writeFullStatements(ws: string, state: any, version = 1) {
  const stmts: D1PreparedStatement[] = [
    d().prepare("DELETE FROM ws_proposal WHERE ws=?").bind(ws),
    d().prepare("DELETE FROM ws_doc WHERE ws=?").bind(ws),
    d().prepare("DELETE FROM ws_reward WHERE ws=?").bind(ws),
    d().prepare("DELETE FROM ws_audit WHERE ws=?").bind(ws),
    d().prepare("DELETE FROM ws_gone WHERE ws=?").bind(ws),
    d().prepare("DELETE FROM ws_gonderim WHERE ws=?").bind(ws),
    d().prepare("DELETE FROM ws_rapor WHERE ws=?").bind(ws),
    d()
      .prepare(
        "INSERT INTO workspace (id,data,version) VALUES (?,'',?) ON CONFLICT(id) DO UPDATE SET data='', version=excluded.version",
      )
      .bind(ws, version),
  ];
  const ps: any[] = state.proposals || [];
  ps.forEach((p, i) =>
    stmts.push(
      d()
        .prepare("INSERT INTO ws_proposal (ws,id,ord,rev,data) VALUES (?,?,?,?,?)")
        .bind(ws, p.id, ps.length - i, version, canon(p)),
    ),
  );
  for (const k of docKeys(state))
    stmts.push(
      d().prepare("INSERT INTO ws_doc (ws,k,rev,data) VALUES (?,?,?,?)").bind(ws, k, version, JSON.stringify(state[k])),
    );
  if (state.rewards?.length)
    stmts.push(d().prepare(ODUL_BOL("?", "?")).bind(ws, version, JSON.stringify(state.rewards)));
  const au: any[] = state.audit || [];
  au.forEach((a, i) =>
    stmts.push(
      d()
        .prepare("INSERT INTO ws_audit (ws,seq,rev,data) VALUES (?,?,?,?)")
        .bind(ws, au.length - i, version, JSON.stringify(a)),
    ),
  );
  return stmts;
}

/** Bütün çalışma alanını yazar (ensureStore dahil). */
export async function writeFull(ws: string, state: any, version = 1) {
  await ensureStore();
  await d().batch(writeFullStatements(ws, state, version));
}

/** Eski biçim (workspace.data içinde bütün JSON) satırlara bir kez bölünür. Aynı anda iki istek bölmeye kalkarsa
 * ikincisinin toplu yazması bekçiye takılır (satırlar zaten var) ve sessizce geçer. */
async function splitLegacy(ws: string) {
  const row = await d().prepare("SELECT data,version FROM workspace WHERE id=?").bind(ws).first<any>();
  if (!row?.data) return;
  const state = JSON.parse(row.data);
  try {
    await d().batch([
      d()
        .prepare("INSERT INTO ws_guard (ok) SELECT 0 WHERE (SELECT data FROM workspace WHERE id=?) = ''")
        .bind(ws),
      ...writeFullStatements(ws, state, row.version),
    ]);
  } catch (e) {
    if (!conflictError(e)) throw e;
  }
}

/** ws_doc'taki eski ödül dizisini satırlara bir kez böler. Aynı anda iki istek bölmeye kalkarsa ikincisi bekçiye takılır. */
async function splitRewards(ws: string) {
  try {
    await d().batch([
      d()
        .prepare("INSERT INTO ws_guard (ok) SELECT 0 WHERE NOT EXISTS (SELECT 1 FROM ws_doc WHERE ws=? AND k='rewards')")
        .bind(ws),
      d().prepare(ODUL_BOL("ws_doc", "d.rev")).bind(ws),
      d().prepare("DELETE FROM ws_doc WHERE ws=? AND k='rewards'").bind(ws),
    ]);
  } catch (e) {
    if (!conflictError(e)) throw e;
  }
}

/* Toplu okuma (30 Aralık 2026). Bulutta her sorgu ağdan bir gidiş geliştir: ekrandan yazılan bir yorum 25 kez sırayla
 * bekliyordu (canlıda ~1 sn). Birlikte okunabilenler tek batch'te gider; D1 batch'i tek işlemdir, okunanlar aynı ana aittir.
 * Gidiş geliş sayısını tests/sorgu-butcesi.integration.cjs sınırlar.
 * İlk satır başlıktır: n > 0 ise kayıt eski tek JSON biçimindedir, bölünüp yeniden okunur. */
const baslikSorgusu = (ws: string) => d().prepare("SELECT version, length(data) AS n FROM workspace WHERE id=?").bind(ws);
async function topluOku(ws: string, sorgular: () => D1PreparedStatement[]) {
  const oku = async () => (await d().batch([baslikSorgusu(ws), ...sorgular()])).map((x: any) => rows(x));
  let sonuc = await oku();
  if (sonuc[0][0]?.n) {
    await splitLegacy(ws);
    sonuc = await oku();
  }
  return { head: sonuc[0][0] as { version: number; n: number } | undefined, r: sonuc.slice(1) };
}

export type Snapshot = {
  version: number;
  p: Map<string, { rev: number; data: string }>;
  d: Map<string, { rev: number; data: string }>;
  /** Okunan ödül satırları. Süzülerek okunduysa yalnız onlar: okunmayan ödül silinmiş sayılmaz. */
  r: Map<string, { rev: number; data: string }>;
  auditLen: number;
  maxOrd: number;
  maxSeq: number;
};

/** Çalışma alanını bütün olarak kurar. snap, sonradan yalnız değişen satırları yazmak için okunduğu anın izidir.
 * Her öneriye satır sürümü (rev) ve sırası (ord) eklenir: işlem yolu "bu öneri senin gördüğünden sonra değişti mi"
 * sorusunu rev ile cevaplar, istemci kısmi yenilemede sırayı ord ile korur. Kayıt yoksa null döner. */
/** audit: false yalnız okuyan yollar içindir (yönetici dışındakilere geçmiş gitmez). Böyle yüklenen durum kaydedilmez:
 * yazma yolu geçmişin uzunluğunu snap.auditLen'den alır. */
export async function loadState(
  ws: string,
  opts: { audit?: boolean; kisi?: string; oneriler?: boolean; odulKisi?: string; oduller?: boolean; odulAcik?: boolean; secim?: Kosul; yalniz?: { ids: string[]; bolumdekiler?: boolean } | null } = {},
): Promise<{ state: State; version: number; snap: Snapshot } | null> {
  await ensureStore();
  // Hepsi tek batch: başlık ile satırlar aynı ana aittir. Okunmayacak parça için sorgu hiç gönderilmez.
  // kisi: yalnız kimliği kaydın içinde geçen öneriler okunur (çalışanın görebileceği her öneride kimliği yazar:
  // öneren, ortak, sorumlu, değerlendirici, aksiyon, destek, geçmiş). Kesin karar yine canSee'de verilir.
  // Bin kişilik kurumda çalışan her girişte ~3 000 önerinin tamamını çözümlüyordu (14 Aralık 2026 yük testi).
  // oneriler: false → hiç öneri okunmaz (yeni öneri yazmak var olan önerilerin hiçbirine dokunmaz). Anlık görüntü de
  // boş kalır; kaydetme yalnız yeni satırı ekler, okunmamış satırları silinmiş saymaz.
  // secim: SQL koşuluyla seçilenler (lib/veri/arsiv.ts; yalnız kurumun kendi alanı). audit: true denmedikçe geçmiş okunmaz ama
  // yalniz'daki gibi eklenebilir.
  // yalniz: yalnız bu öneriler (işlem yolu, IVM-04). Geçmiş de okunmaz ama eklenebilir: eklenen satır sıra numarasını
  // veritabanından alır, eski geçmişe bakılmaz.
  const oneriSorgusu = () => opts.oneriler === false
    ? null
    : opts.yalniz
    ? d()
        .prepare(
          `SELECT id,ord,rev,data FROM ws_proposal WHERE ws=? AND (id IN (SELECT value FROM json_each(?))${
            opts.yalniz.bolumdekiler
              ? ws === "main"
                ? " OR id IN (SELECT id FROM ws_liste WHERE bolum=(SELECT bolum FROM ws_liste WHERE ?='main' AND id=?))"
                : " OR json_extract(data,'$.operation')=(SELECT json_extract(data,'$.operation') FROM ws_proposal WHERE ws=? AND id=?)"
              : ""
          }) ORDER BY ord DESC`,
        )
        .bind(ws, JSON.stringify(opts.yalniz.ids), ...(opts.yalniz.bolumdekiler ? [ws, opts.yalniz.ids[0]] : []))
    : opts.secim
    ? d()
        .prepare(`SELECT id,ord,rev,data FROM ws_proposal WHERE ws='main' AND id IN (SELECT id FROM ws_liste WHERE ${opts.secim.sql}) ORDER BY ord DESC`)
        .bind(...opts.secim.args)
    : opts.kisi
    ? d()
        .prepare("SELECT id,ord,rev,data FROM ws_proposal WHERE ws=? AND instr(data, ?) > 0 ORDER BY ord DESC")
        .bind(ws, JSON.stringify(opts.kisi))
    : d().prepare("SELECT id,ord,rev,data FROM ws_proposal WHERE ws=? ORDER BY ord DESC").bind(ws);
  // Ödüller: işlem yolunda yalnız dokunulan önerinin ödülleri, ekranda yalnız kişinin göreceği (odulKisi) okunur.
  // oduller: false → ödüle bakmayan yollar (yeni öneri, benzer öneri, tanınma ekranı).
  const odulSorgusu = () =>
    opts.oduller === false || opts.oneriler === false
      ? null
      : opts.yalniz
      ? d()
          .prepare(`SELECT id,rev,data FROM ws_reward WHERE ws=? AND pid IN (SELECT value FROM json_each(?)) ORDER BY ord`)
          .bind(ws, JSON.stringify(opts.yalniz.ids))
      : opts.odulAcik
      ? d().prepare(`SELECT id,rev,data FROM ws_reward WHERE ${ACIK_ODUL} ORDER BY ord`)
      : opts.odulKisi
      ? d()
          .prepare("SELECT id,rev,data FROM ws_reward WHERE ws=? AND instr(data, ?) > 0 ORDER BY ord")
          .bind(ws, JSON.stringify(opts.odulKisi))
      : d().prepare("SELECT id,rev,data FROM ws_reward WHERE ws=? ORDER BY ord").bind(ws);
  // Geçmiş her işlemde büyür; çalışan her yenilemede onu okuyup atıyordu (14 Aralık 2026 kurum yük testi).
  const gecmisSorgusu = () =>
    opts.audit === false || opts.yalniz || (opts.secim && !opts.audit)
      ? null
      : d().prepare("SELECT seq,data FROM ws_audit WHERE ws=? ORDER BY seq DESC").bind(ws);
  const oku = async () => {
    const parca = {
      ps: oneriSorgusu(),
      ds: d().prepare("SELECT k,rev,data FROM ws_doc WHERE ws=?").bind(ws),
      os: odulSorgusu(),
      au: gecmisSorgusu(),
      // Öneriler okunmadan yeni öneri eklenecekse sıranın sonu gerekir.
      sira: opts.oneriler === false ? d().prepare("SELECT COALESCE(MAX(ord),0) AS m FROM ws_proposal WHERE ws=?").bind(ws) : null,
    };
    const adlar = (Object.keys(parca) as (keyof typeof parca)[]).filter((k) => parca[k]);
    const t = await topluOku(ws, () => adlar.map((k) => parca[k]!));
    const al = (k: keyof typeof parca) => (adlar.includes(k) ? t.r[adlar.indexOf(k)] : []);
    return { head: t.head, ps: al("ps"), ds: al("ds"), os: al("os"), au: al("au"), sira: al("sira") };
  };
  let o = await oku();
  if (o.ds.some((r) => r.k === "rewards")) {
    await splitRewards(ws);
    o = await oku();
  }
  const { head, ps, ds, os, au } = o;
  if (!head) return null;
  const snap: Snapshot = { version: head.version, p: new Map(), d: new Map(), r: new Map(), auditLen: 0, maxOrd: 0, maxSeq: 0 };
  const state: any = {};
  for (const r of ds) {
    state[r.k] = JSON.parse(r.data);
    snap.d.set(r.k, { rev: r.rev, data: r.data });
  }
  state.proposals = ps.map((r: any) => {
    snap.p.set(r.id, { rev: r.rev, data: r.data });
    snap.maxOrd = Math.max(snap.maxOrd, r.ord);
    return { ...JSON.parse(r.data), rev: r.rev, ord: r.ord };
  });
  state.rewards = os.map((r: any) => {
    snap.r.set(r.id, { rev: r.rev, data: r.data });
    return JSON.parse(r.data);
  });
  state.audit = au.map((r: any) => {
    snap.maxSeq = Math.max(snap.maxSeq, r.seq);
    return JSON.parse(r.data);
  });
  snap.auditLen = state.audit.length;
  if (opts.oneriler === false) {
    snap.maxOrd = Number(o.sira[0]?.m || 0);
  }
  if (opts.audit === false) {
    // Geçmiş okunmadıysa sayısı da yok: yeni geçmiş satırı ekleyen işlem bu yolla yüklenmemeli.
    (snap as any).auditPartial = true;
  }
  return { state, version: head.version, snap };
}

/** Öneri numaralarının en büyüğü (yalnız kimlikler okunur; bütün öneriler çözümlenmez). */
export async function maxOneriNo(ws: string) {
  const r = await d().prepare("SELECT id FROM ws_proposal WHERE ws=?").bind(ws).all();
  return rows(r).reduce((n: number, x: any) => Math.max(n, Number(String(x.id).split("-").at(-1)) || 0), 0);
}

/** Anonim önerilerin kimliği ve önereni (ödül kayıtlarında kimliği gizlemek için; bütün öneriyi çözümlemeden). */
export async function anonimOnerenler(ws: string) {
  const r = await d()
    .prepare(
      ws === "main"
        ? "SELECT id, yazar AS author FROM ws_liste WHERE ?='main' AND anonim=1"
        : "SELECT id, json_extract(data,'$.author') AS author FROM ws_proposal WHERE ws=? AND json_extract(data,'$.anonymous') IN (1, 'true')",
    )
    .bind(ws)
    .all();
  return rows(r).map((x: any) => ({ id: x.id, author: x.author, anonymous: true }));
}

/** Bir önerinin ödülleri (eski kaydın ayrıntısı). */
export async function onerininOdulleri(ws: string, pid: string) {
  return rows(await d().prepare("SELECT data FROM ws_reward WHERE ws=? AND pid=? ORDER BY ord").bind(ws, pid).all()).map((r: any) => JSON.parse(r.data));
}

/** Ödülün önerisi (ödül kararı yalnız o öneriyi ve onun ödüllerini okusun diye). */
export async function odulunOnerisi(ws: string, odulId: string): Promise<string | null> {
  await ensureStore();
  const r = await d().prepare("SELECT pid FROM ws_reward WHERE ws=? AND id=?").bind(ws, odulId).first<any>();
  return r?.pid || null;
}

/** Tek öneri (ek dosya indirme gibi bütün alanı gerektirmeyen yollar için). */
export async function loadProposal(ws: string, id: string) {
  await ensureStore();
  const [r] = (await topluOku(ws, () => [d().prepare("SELECT ord,rev,data FROM ws_proposal WHERE ws=? AND id=?").bind(ws, id)])).r[0];
  return r ? { ...JSON.parse(r.data), rev: r.rev, ord: r.ord } : null;
}

/** Yalnız tek bir parça (ör. settings, matrix): görünürlük ve ayar okumak için bütün alanı kurmaya gerek yok. */
export async function loadDocs(ws: string, keys: string[]) {
  await ensureStore();
  return belgeler((await topluOku(ws, () => [belgeSorgusu(ws, keys)])).r[0]);
}
const belgeSorgusu = (ws: string, keys: string[]) =>
  d().prepare("SELECT k,data FROM ws_doc WHERE ws=? AND k IN (SELECT value FROM json_each(?))").bind(ws, JSON.stringify(keys));
const belgeler = (r: any[]) => Object.fromEntries(r.map((x) => [x.k, JSON.parse(x.data)])) as any;

export async function headVersion(ws: string): Promise<number | null> {
  await ensureStore();
  const r = await d().prepare("SELECT version FROM workspace WHERE id=?").bind(ws).first<any>();
  return r ? r.version : null;
}

/** known sürümünden bu yana yalnız öneriler ve geçmiş değiştiyse kısmi yenileme için değişenleri döner.
 * Öneri dışı bir parça (ayar, matris, devir …) değiştiyse null: çağıran bütün durumu gönderir, çünkü
 * görünürlük ve yan kayıtlar bunlara bağlıdır. Ödül değiştiyse yalnız o ödülü görene null döner (odulKisi: yalnız
 * kendi ödülünü gören kişi; verilmezse hepsini görür). */
export async function loadChanges(ws: string, known: number, odulKisi?: string, docKeys: string[] = []) {
  await ensureStore();
  const { head, r } = await topluOku(ws, () => [
    d().prepare(
      `SELECT (SELECT COUNT(*) FROM ws_doc WHERE ws=? AND rev>?) + (SELECT COUNT(*) FROM ws_reward WHERE ws=? AND rev>?${odulKisi ? " AND instr(data, ?) > 0" : ""})
        + (SELECT COUNT(*) FROM ws_gone WHERE ws=? AND rev>? AND id LIKE 'odul:%') AS n`,
    )
    .bind(ws, known, ws, known, ...(odulKisi ? [JSON.stringify(odulKisi)] : []), ws, known),
    d().prepare("SELECT id,ord,rev,data FROM ws_proposal WHERE ws=? AND rev>? ORDER BY ord DESC").bind(ws, known),
    d().prepare("SELECT id FROM ws_gone WHERE ws=? AND rev>?").bind(ws, known),
    d().prepare("SELECT data FROM ws_audit WHERE ws=? AND rev>? ORDER BY seq DESC").bind(ws, known),
    belgeSorgusu(ws, docKeys),
  ]);
  const [docs, ps, gone, au, belge] = r;
  if (!head || docs[0]?.n) return null;
  return {
    /** Değişenlerle aynı anda okunan sürüm: istemciye başka bir anın sürümü verilirse arada yazılanı hiç görmez. */
    version: head.version,
    docs: belgeler(belge),
    proposals: ps.map((r: any) => ({ ...JSON.parse(r.data), rev: r.rev, ord: r.ord })),
    gone: gone.map((r: any) => r.id as string),
    audit: au.map((r: any) => JSON.parse(r.data)),
  };
}

/** Okunduğu andan (snap) bu yana değişen satırları yazar. Dönüş:
 *  { ok: true, version }  yazıldı (version: yeni başlık sürümü; hiçbir şey değişmediyse eskisi)
 *  { ok: false }          bir satır bu sırada başkası tarafından değiştirildi; çağıran yeniden okuyup dener */
export type Gonderim = { kisi: string; anahtar: string; id: string };
const GONDERIM_OMRU = 7 * 86400000;

/** İstemcinin gönderim kimliği; biçimi tutmayan değer yok sayılır (eski istemci göndermez). */
export const gonderimAnahtari = (v: unknown) => (typeof v === "string" && /^[\w-]{16,64}$/.test(v) ? v : "");

/** Bu kişinin aynı kimlikle daha önce açtığı önerinin numarası; yoksa null. Kimlik kişiye bağlıdır. */
export async function gonderilmis(ws: string, kisi: string, anahtar: string): Promise<string | null> {
  await ensureStore();
  const r = await d().prepare("SELECT id FROM ws_gonderim WHERE ws=? AND kisi=? AND anahtar=?").bind(ws, kisi, anahtar).first<any>();
  return r?.id || null;
}

/** gonderim: yeni önerinin kimliği aynı toplu yazmada kaydedilir. Aynı anda gelen ikinci istek birincil anahtara takılır
 * (ok: false), çağıran yeniden denerken ilk kaydı bulur. */
export async function saveChanges(ws: string, snap: Snapshot, state: any, gonderim?: Gonderim) {
  const stmts: D1PreparedStatement[] = [];
  const rev = "(SELECT version FROM workspace WHERE id=?)";
  const guard = (sql: string, ...args: any[]) =>
    stmts.push(d().prepare(`INSERT INTO ws_guard (ok) SELECT 0 WHERE ${sql}`).bind(...args));
  const writes: D1PreparedStatement[] = [];

  // Öneriler: değişen, yeni, silinen.
  const ps: any[] = state.proposals || [];
  const fresh = ps.filter((p) => !snap.p.has(p.id));
  let freshIdx = 0;
  const seen = new Set<string>();
  for (const p of ps) {
    seen.add(p.id);
    const data = canon(p);
    const old = snap.p.get(p.id);
    if (!old) {
      // Yeni öneriler listenin başına eklenir (unshift): ilk yeni en büyük sırayı alır.
      const ord = snap.maxOrd + (fresh.length - freshIdx++);
      // Aynı kimlik bu sırada başkası tarafından eklendiyse (ör. aynı sıra numarası) birincil anahtar hatası → yeniden dene.
      writes.push(
        d().prepare(`INSERT INTO ws_proposal (ws,id,ord,rev,data) VALUES (?,?,?,${rev},?)`).bind(ws, p.id, ord, ws, data),
      );
    } else if (old.data !== data) {
      guard("NOT EXISTS (SELECT 1 FROM ws_proposal WHERE ws=? AND id=? AND rev=?)", ws, p.id, old.rev);
      writes.push(d().prepare(`UPDATE ws_proposal SET data=?, rev=${rev} WHERE ws=? AND id=?`).bind(data, ws, ws, p.id));
    }
  }
  for (const [id, old] of snap.p)
    if (!seen.has(id)) {
      guard("NOT EXISTS (SELECT 1 FROM ws_proposal WHERE ws=? AND id=? AND rev=?)", ws, id, old.rev);
      writes.push(d().prepare("DELETE FROM ws_proposal WHERE ws=? AND id=?").bind(ws, id));
      writes.push(
        d()
          .prepare(`INSERT INTO ws_gone (ws,id,rev) VALUES (?,?,${rev}) ON CONFLICT(ws,id) DO UPDATE SET rev=excluded.rev`)
          .bind(ws, id, ws),
      );
    }

  // Ödüller: satır başına kilit; yeni ödül sona eklenir. Silinen ödülün izi kalır (açık sekme bütün durumu yeniler).
  const rs = new Set<string>();
  for (const o of state.rewards || []) {
    rs.add(o.id);
    const data = JSON.stringify(o);
    const old = snap.r.get(o.id);
    if (!old)
      writes.push(
        d()
          .prepare(`INSERT INTO ws_reward (ws,id,pid,ord,rev,data) VALUES (?,?,?,(SELECT COALESCE(MAX(ord),0)+1 FROM ws_reward WHERE ws=?),${rev},?)`)
          .bind(ws, o.id, o.proposalId || "", ws, ws, data),
      );
    else if (old.data !== data) {
      guard("NOT EXISTS (SELECT 1 FROM ws_reward WHERE ws=? AND id=? AND rev=?)", ws, o.id, old.rev);
      writes.push(d().prepare(`UPDATE ws_reward SET data=?, rev=${rev} WHERE ws=? AND id=?`).bind(data, ws, ws, o.id));
    }
  }
  for (const [id, old] of snap.r)
    if (!rs.has(id)) {
      guard("NOT EXISTS (SELECT 1 FROM ws_reward WHERE ws=? AND id=? AND rev=?)", ws, id, old.rev);
      writes.push(d().prepare("DELETE FROM ws_reward WHERE ws=? AND id=?").bind(ws, id));
      writes.push(
        d()
          .prepare(`INSERT INTO ws_gone (ws,id,rev) VALUES (?,?,${rev}) ON CONFLICT(ws,id) DO UPDATE SET rev=excluded.rev`)
          .bind(ws, "odul:" + id, ws),
      );
    }

  // Öneri dışı parçalar.
  const keys = new Set(docKeys(state));
  for (const k of keys) {
    const data = JSON.stringify(state[k]);
    const old = snap.d.get(k);
    if (old && old.data === data) continue;
    if (old) guard("NOT EXISTS (SELECT 1 FROM ws_doc WHERE ws=? AND k=? AND rev=?)", ws, k, old.rev);
    else guard("EXISTS (SELECT 1 FROM ws_doc WHERE ws=? AND k=?)", ws, k);
    writes.push(
      d()
        .prepare(`INSERT INTO ws_doc (ws,k,rev,data) VALUES (?,?,${rev},?) ON CONFLICT(ws,k) DO UPDATE SET data=excluded.data, rev=excluded.rev`)
        .bind(ws, k, ws, data),
    );
  }
  for (const [k, old] of snap.d)
    if (!keys.has(k)) {
      guard("NOT EXISTS (SELECT 1 FROM ws_doc WHERE ws=? AND k=? AND rev=?)", ws, k, old.rev);
      writes.push(d().prepare("DELETE FROM ws_doc WHERE ws=? AND k=?").bind(ws, k));
    }

  // Geçmiş yalnız başa eklenir (unshift); eklenenler yazılır, kilit gerekmez.
  const au: any[] = state.audit || [];
  const added = Math.max(0, au.length - snap.auditLen);
  if (added && (snap as any).auditPartial) throw Error("saveChanges: audit not loaded"); // geçmiş okunmadan yüklenen durum geçmiş ekleyemez
  for (let i = 0; i < added; i++)
    writes.push(
      d()
        .prepare(
          `INSERT INTO ws_audit (ws,seq,rev,data) VALUES (?,(SELECT COALESCE(MAX(seq),0)+1 FROM ws_audit WHERE ws=?),${rev},?)`,
        )
        .bind(ws, ws, ws, JSON.stringify(au[added - 1 - i])),
    );

  if (!writes.length) return { ok: true as const, version: snap.version, changed: false };
  if (gonderim) {
    const simdi = Date.now();
    writes.push(
      d()
        .prepare("INSERT INTO ws_gonderim (ws,kisi,anahtar,id,at) VALUES (?,?,?,?,?)")
        .bind(ws, gonderim.kisi, gonderim.anahtar, gonderim.id, simdi),
      d().prepare("DELETE FROM ws_gonderim WHERE at<?").bind(simdi - GONDERIM_OMRU),
    );
  }
  try {
    // Yeni sürüm aynı işlemde okunur: ayrı okunsaydı arada yazan başka birinin sürümü dönebilirdi.
    const sonuc = await d().batch([
      ...stmts,
      d().prepare("UPDATE workspace SET version=version+1 WHERE id=?").bind(ws),
      ...writes,
      d().prepare("SELECT version FROM workspace WHERE id=?").bind(ws),
    ]);
    return { ok: true as const, version: Number(rows(sonuc.at(-1))[0]?.version ?? snap.version + 1), changed: true };
  } catch (e) {
    if (conflictError(e)) return { ok: false as const };
    throw e;
  }
}

/** Yeni öneri için sıra numarası ayırır (atomik). Bin kişi aynı anda öneri yazarken hepsi aynı "en büyük + 1"i hesaplayıp
 * birincil anahtarda çakışıyordu: 30 eşzamanlı öneriden 26'sı "sistem yoğun" aldı (yerel ölçüm, Aralık 2026).
 * Sayaç kv tablosunda; mevcut en büyük numaranın gerisinde kalmışsa (aktarım, eski veri) ona yetişir.
 * Doğrulamada reddedilen öneri numarasını harcar: numaralarda boşluk olabilir. */
export async function reserveNumber(ws: string, nextFromData: number) {
  const r = await d()
    .prepare(
      "INSERT INTO kv (k,v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = MAX(CAST(kv.v AS INTEGER), ?2 - 1) + 1 RETURNING v",
    )
    .bind("oneri_no:" + ws, String(nextFromData))
    .first<any>();
  return Number(r?.v) || nextFromData;
}

/** Bütün çalışma alanının ve onun yan tablolarının silinmesi (vitrin gece sıfırlaması). */
export function deleteAllStatements() {
  return ["workspace", "ws_proposal", "ws_doc", "ws_reward", "ws_audit", "ws_gone", "ws_gonderim", "ws_rapor"].map((t) => d().prepare(`DELETE FROM ${t}`));
}

/** Ziyaretçi alanı sayısı (yalnız başlık satırları). */
export async function countWorkspaces(prefix: string) {
  await ensureStore();
  const r = await d().prepare("SELECT COUNT(*) AS n FROM workspace WHERE id LIKE ?").bind(prefix + "%").first<any>();
  return Number(r?.n || 0);
}

function rows(r: any) {
  return (r?.results || []) as any[];
}

export function conflictError(e: any) {
  return /constraint|UNIQUE|CHECK/i.test(String(e?.message || e));
}

/** Kişinin kaydettiği raporlar (en çok 20, eskiden yeniye). Rapor ayarı yalnız sahibine döner. */
const RAPOR_SINIRI = 20;
export async function raporlar(ws: string, kisi: string): Promise<any[]> {
  await ensureStore();
  const r = await d().prepare("SELECT veri FROM ws_rapor WHERE ws=? AND kisi=? ORDER BY at, ad").bind(ws, kisi).all();
  return rows(r).map((x: any) => JSON.parse(x.veri));
}
export async function raporYaz(ws: string, kisi: string, liste: any[]) {
  await ensureStore();
  const simdi = Date.now();
  await d().batch([
    ...liste.map((x, i) =>
      d()
        .prepare("INSERT INTO ws_rapor (ws,kisi,ad,veri,at) VALUES (?,?,?,?,?) ON CONFLICT(ws,kisi,ad) DO UPDATE SET veri=excluded.veri, at=excluded.at")
        .bind(ws, kisi, x.name, JSON.stringify(x), simdi + i),
    ),
    d()
      .prepare("DELETE FROM ws_rapor WHERE ws=? AND kisi=? AND ad NOT IN (SELECT ad FROM ws_rapor WHERE ws=? AND kisi=? ORDER BY at DESC, ad DESC LIMIT ?)")
      .bind(ws, kisi, ws, kisi, RAPOR_SINIRI),
  ]);
}
export async function raporSil(ws: string, kisi: string, ad: string) {
  await ensureStore();
  await d().prepare("DELETE FROM ws_rapor WHERE ws=? AND kisi=? AND ad=?").bind(ws, kisi, ad).run();
}
