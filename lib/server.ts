import { env } from "cloudflare:workers";
import * as calisma from "cloudflare:workers";
import { DEMO_USERS, initialState } from "./seed";
import { editionFrom } from "./edition";
import { conflictError, ensureStore, writeFullStatements } from "./store";
/** Yanıtı bekletmeyen iş (e-posta gönderimi, günlük iş): yanıt gittikten sonra sürer. Ortamda waitUntil yoksa beklenir. */
export async function arkada(is: () => Promise<unknown>) {
  const calistir = () => is().catch((err) => console.error("Arka plan işi hatası", err));
  const surdur = (calisma as any).waitUntil as undefined | ((p: Promise<unknown>) => void);
  if (typeof surdur !== "function") return void (await calistir());
  surdur(calistir());
}
/** Kurulu ürün paketi (lib/edition.ts). */
export const edition = () => editionFrom((env as any).IVME_EDITION);
export const db = () => {
  if (!env.DB) throw new Error("Veri tabanı bağlantısı bulunamadı.");
  return env.DB;
};
const enc = new TextEncoder();
export async function hash(s: string) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))),
  )
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
/** Tek kullanımlık geçici şifre: karışmayan harf ve rakamlardan 6 karakter + tire + 3 rakam (ör. "k7pm2x-418").
 * Kişi ilk girişte kendi şifresini belirlemek zorundadır (must_change=1). Şifre yalnızca bir kez, yöneticiye gösterilir. */
export function tempPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const head = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => chars[x % chars.length]).join("");
  return head + "-" + (100 + (crypto.getRandomValues(new Uint16Array(1))[0] % 900));
}
export async function password(s: string, salt = crypto.randomUUID()) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(s),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: enc.encode(salt),
      iterations: 100000,
      hash: "SHA-256",
    },
    key,
    256,
  );
  return (
    salt +
    ":" +
    Array.from(new Uint8Array(bits))
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
  );
}
/** Şirket kurulumunda ilk yönetici şifresi (IVME_ILK_SIFRE) tanımlanmamış. */
export class SetupError extends Error {
  constructor() {
    super(
      "Kurulum tamamlanmamış: şirket kurulumunda (IVME_DEMO=0) ilk yönetici şifresi gerekir. Cloudflare'de en az 12 karakterlik IVME_ILK_SIFRE gizli değerini tanımlayın (npx wrangler secret put IVME_ILK_SIFRE), sonra sayfayı yenileyin.",
    );
  }
}
let baseReady = false;
/** Boş bir D1 veritabanında temel tabloları kurar (drizzle/0000 göçüyle aynı yapı).
 * Böylece ilk yayında ayrıca "migrations apply" çalıştırmak gerekmez. */
export async function ensureBaseSchema() {
  if (baseReady) return;
  await db().batch([
    db().prepare(
      "CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, expires INTEGER NOT NULL)",
    ),
    db().prepare(
      "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY NOT NULL, username TEXT NOT NULL, name TEXT NOT NULL, department TEXT NOT NULL, directorate TEXT NOT NULL, role TEXT NOT NULL, manager TEXT, password TEXT NOT NULL, must_change INTEGER DEFAULT 1 NOT NULL, active INTEGER DEFAULT 1 NOT NULL, failures INTEGER DEFAULT 0 NOT NULL, locked_until INTEGER DEFAULT 0 NOT NULL, email TEXT, notify TEXT DEFAULT 'instant' NOT NULL)",
    ),
    db().prepare(
      "CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (username)",
    ),
    // Her girişte süresi geçmiş oturumlar silinir (DELETE … WHERE expires<?): dizinsiz her girişte tablo baştan sona
    // taranıyordu (Kalkan gece yük testi, 19-20 Aralık 2026; drizzle/0002, tests/oturum-dizin.integration.cjs).
    // IF NOT EXISTS: göç uygulanmamış eski veritabanında da ilk istekte kurulur.
    db().prepare("CREATE INDEX IF NOT EXISTS sessions_expires ON sessions (expires)"),
    db().prepare(
      "CREATE TABLE IF NOT EXISTS workspace (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL, version INTEGER DEFAULT 1 NOT NULL)",
    ),
  ]);
  baseReady = true;
}
export async function seed() {
  await ensureBaseSchema();
  await ensureStore();
  const found = await db()
    .prepare("SELECT id FROM workspace WHERE id=?")
    .bind("main")
    .first();
  if (found) return;
  if (showcase()) {
    const { resetShowcase } = await import("./vitrin");
    return void (await resetShowcase());
  }
  // Şirket kurulumunda (IVME_DEMO=0) herkesçe bilinen başlangıç şifresi kullanılmaz: yönetici şifresi
  // Cloudflare gizli değeri IVME_ILK_SIFRE'den gelir (ilk girişte yine değiştirilir), örnek kişiler
  // hiçbir şifreyle girilemeyen bir değerle kilitli oluşur; yönetici gerekirse Kullanıcılar ekranından sıfırlar.
  const company = !demoMode();
  const first = String((env as any).IVME_ILK_SIFRE ?? "");
  if (company && (first.length < 12 || first === "Kaizen123!")) throw new SetupError();
  const pass = company ? await password(first) : await password("Kaizen123!");
  // Kurum kurulumu boş başlar (kurulum/KURULUM.md → "İlk giriş", docs/ILK_KURULUM.md): yalnız yönetici; öneri, bölüm,
  // destek birimi ve atama yok. Eklenen her bölümün sorumlusu önce yönetici olur (workflow → "operation").
  const state = initialState();
  const en = String((env as any).IVME_LANG ?? "tr") === "en";
  const adminName = en ? "System administrator" : "Sistem Yöneticisi";
  const adminUnit = en ? "Management" : "Yönetim";
  const users = company
    ? DEMO_USERS.filter((u) => u.id === "admin").map((u) => ({ ...u, name: adminName, department: adminUnit, manager: null as string | null }))
    : DEMO_USERS.map((u) => ({ ...u, manager: u.manager as string | null }));
  if (company) {
    state.proposals = [];
    // Kuruma özgü tanımlar boş: bölümler, destek birimleri ve atama matrisi kurumun kendisi tarafından girilir.
    // (Öneri sınıfları, ret nedenleri, kazanç türleri ve puan kriterleri yöntem listeleridir; düzenlenebilir başlangıç olarak kalır.)
    state.operations = [];
    state.units = [];
    state.matrix = [];
  }
  // Aynı anda iki ilk istek gelirse ikincisi bekçiye takılır: alan zaten kuruldu (eskiden INSERT OR IGNORE).
  const guard = db()
    .prepare("INSERT INTO ws_guard (ok) SELECT 0 WHERE EXISTS (SELECT 1 FROM workspace WHERE id='main')");
  try {
  await db().batch([
    guard,
    ...users.map((u) =>
      db()
        .prepare(
          "INSERT OR IGNORE INTO users (id,username,name,department,directorate,role,manager,password,must_change,active,failures,locked_until) VALUES (?,?,?,?,?,?,?,?,1,1,0,0)",
        )
        .bind(u.id, u.username, u.name, u.department, company ? adminUnit : "Lojistik Müdürlüğü", u.role, u.manager, pass),
    ),
    ...writeFullStatements("main", state, 1),
  ]);
  } catch (e) {
    if (!conflictError(e)) throw e;
  }
}
export function publicUser(u: any) {
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    department: u.department,
    directorate: u.directorate,
    role: u.role,
    manager: u.manager,
    mustChange: u.must_change,
    active: u.active,
    email: u.email || "",
    notify: u.notify || "instant",
  };
}
// Vitrin: her ziyaretçinin kendi çalışma alanı var. Alan kimliği ayrı bir çerezde (ivme_alan) rastgele bir UUID'dir;
// çalışma alanı kaydı "v:<uuid>" adıyla tutulur. Şirket kurulumunda tek kayıt vardır: "main".
const SCOPE_RE = /(?:^|;\s*)ivme_alan=([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})(?:;|$)/;
export function visitorScope(req: Request) {
  return req.headers.get("cookie")?.match(SCOPE_RE)?.[1] || null;
}
/** Bu isteğin çalışma alanı kaydı. Vitrinde alan çerezi yoksa hiçbir kayıtla eşleşmeyen bir ad döner. */
export function wsId(req: Request) {
  if (!showcase()) return "main";
  const scope = visitorScope(req);
  return scope ? "v:" + scope : "v:yok";
}
export function scopeCookie(scope: string, age = 43200) {
  return `ivme_alan=${scope}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${age}`;
}
export async function current(req: Request) {
  const sorgu = await oturumSorgusu(req);
  if (!sorgu) return null;
  // Vitrinde oturum, ziyaretçinin kendi çalışma alanı varken geçerlidir (gece sıfırlamasında ikisi birlikte silinir).
  if (!showcase()) return sorgu.first<any>();
  const [alan, kisi] = await db().batch<any>([db().prepare("SELECT id FROM workspace WHERE id=?").bind(wsId(req)), sorgu]);
  return (alan.results?.length && kisi.results?.[0]) || null;
}
async function oturumSorgusu(req: Request) {
  const token = req.headers.get("cookie")?.match(/(?:^|; )ivme_session=([^;]+)/)?.[1];
  if (!token) return null;
  return db()
    .prepare(
      "SELECT users.* FROM users JOIN sessions ON users.id=sessions.user_id WHERE sessions.token=? AND sessions.expires>? AND users.active=1",
    )
    .bind(await hash(token), Date.now());
}
/** Sık çağrılan uçların başlangıcı tek gidiş gelişte: oturumdaki kişi, çalışma alanının sürümü (yoksa null) ve kullanıcı
 * listesinin sürümü (usersAt ile liste bellekten gelir). Geçerlilik kuralı current ile aynıdır. */
export async function oturum(req: Request): Promise<{ u: any; ws: string; head: number | null; rev: number }> {
  const ws = wsId(req);
  const sorgu = await oturumSorgusu(req);
  if (!sorgu) return { u: null, ws, head: null, rev: 0 };
  await ensureStore();
  await revHazirla();
  const [alan, kisi, rev] = await db().batch<any>([
    db().prepare("SELECT version FROM workspace WHERE id=?").bind(ws),
    sorgu,
    db().prepare(REV_SORGUSU),
  ]);
  const head = alan.results?.length ? Number(alan.results[0].version) : null;
  const u = kisi.results?.[0] || null;
  return { u: showcase() && head === null ? null : u, ws, head, rev: Number(rev.results?.[0]?.v || 0) };
}
/** Kullanıcı listesinin sürümü: görünen alanlardan biri değişince tetikleyiciyle bir artar.
 * Değişmedi sorusu 1000 satır okumadan cevaplanır (her 30 sn'deki yenilemede bütün liste okunup gönderiliyordu;
 * 10-14 Aralık 2026 kurum yük testi). Giriş denemesi sayacı, kilit ve şifre değişimi sürümü artırmaz. */
let revReady = false;
const REV_SORGUSU = "SELECT v FROM ivme_rev WHERE k='users'";
async function revHazirla() {
  if (!revReady) {
    const cols = "username, name, department, directorate, role, manager, must_change, active, email, notify";
    await db().batch([
      db().prepare("CREATE TABLE IF NOT EXISTS ivme_rev (k TEXT PRIMARY KEY NOT NULL, v INTEGER NOT NULL)"),
      db().prepare("INSERT OR IGNORE INTO ivme_rev (k, v) VALUES ('users', 1)"),
      ...["INSERT", "DELETE", `UPDATE OF ${cols}`].map((ev) =>
        db().prepare(
          `CREATE TRIGGER IF NOT EXISTS ivme_rev_users_${ev.split(" ")[0].toLowerCase()} AFTER ${ev} ON users BEGIN UPDATE ivme_rev SET v = v + 1 WHERE k = 'users'; END`,
        ),
      ),
    ]);
    revReady = true;
  }
}
export async function usersRev(): Promise<number> {
  await revHazirla();
  const r = await db().prepare(REV_SORGUSU).first<any>();
  return Number(r?.v || 0);
}
/** Kullanıcı listesi, sürümü (usersRev) değişmedikçe bellekten verilir. Anahtar veritabanındaki sürüm olduğu için
 * birden çok kopya (isolate) çalışsa da eski liste dönmez: liste değişince sürüm de değişir. */
let usersCache: { rev: number; list: any[] } | null = null;
export async function usersAt(rev: number) {
  if (usersCache && usersCache.rev === rev) return usersCache.list;
  const list = await users();
  usersCache = { rev, list };
  return list;
}
export async function users() {
  return (await db().prepare("SELECT * FROM users").all()).results.map(
    publicUser,
  );
}
/** Sekme, sayfayı açan hesabı taşır (lib/istek.ts). Bu arada başka sekmede başka hesapla girildiyse istek yeni kişi adına
 * işlenmez. Başlık yoksa (eski sekme, e-postadaki bağlantı, resim) ya da oturum kapalıysa null döner, istek sürer. */
export function baskaHesap(req: Request, u: { id: string } | null | undefined): Response | null {
  let sekme = "";
  try {
    sekme = decodeURIComponent(req.headers.get("x-ivme-hesap") || "");
  } catch {
    /* bozuk başlık yok sayılır */
  }
  if (!u || !sekme || sekme === u.id) return null;
  return json({ error: "Bu tarayıcıda başka bir hesapla giriş yapıldı. Sayfayı yenile.", hesapDegisti: true }, 409);
}
export function json(v: any, status = 200, extra: any = {}) {
  return Response.json(v, {
    status,
    headers: { "Cache-Control": "no-store", ...extra },
  });
}
export function sameOrigin(req: Request) {
  const o = req.headers.get("origin");
  return !o || o === new URL(req.url).origin;
}
export function cookie(token: string, age = 43200) {
  return `ivme_session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${age}`;
}

/** Demo modu: giriş ekranında örnek roller ve başlangıç şifresi gösterilir.
 * Şirket kurulumunda ortam değişkeni IVME_DEMO=0 yapılarak kapatılır. */
/** Canlı vitrin (portföy) demosu: rol düğmesiyle şifresiz giriş, örnek veri, her gece sıfırlama, e-posta yok.
 * Yalnız herkese açık tanıtım kurulumunda IVME_VITRIN=1 yapılır; şirket kurulumunda asla açılmaz. */
export function showcase() {
  return String((env as any).IVME_VITRIN ?? "0") === "1";
}
export function demoMode() {
  if (showcase()) return false;
  return String((env as any).IVME_DEMO ?? "1") !== "0";
}
