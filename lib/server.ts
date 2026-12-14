import { env } from "cloudflare:workers";
import { DEMO_USERS, initialState } from "./seed";
import { editionFrom } from "./edition";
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
    db().prepare(
      "CREATE TABLE IF NOT EXISTS workspace (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL, version INTEGER DEFAULT 1 NOT NULL)",
    ),
  ]);
  await ensureUsersRev();
  baseReady = true;
}

/** Kullanıcı listesinin sürümü (kv tablosunda "users_rev"). Listede görünen bir alan değişince (ekleme, silme,
 * ad, bölüm, rol, aktiflik, e-posta, bildirim tercihi, şifre değiştirme zorunluluğu) SQLite tetikleyicisi sayacı
 * artırır; hangi koddan yazıldığı önemli değildir. Başarılı girişte sıfırlanan hata sayacı ve şifre özeti listede
 * görünmez, sayacı artırmaz. Başlangıç değeri zamandır: sıfırlanan bir veritabanında eski bir sürüm numarası tekrar
 * gelip başka bir isolate'teki eski listeyi geçerli göstermesin. */
const USERS_REV_ALANLAR = ["username", "name", "department", "directorate", "role", "manager", "must_change", "active", "email", "notify"];
const USERS_REV_ARTIR = "UPDATE kv SET v=CAST(v AS INTEGER)+1 WHERE k='users_rev'";
/** Yeni başlangıç sürümü: zaman (µs) + rastgele; tamsayıdır, tetikleyici bir artırarak sürdürür. */
export const yeniUsersRev = () => String(Date.now() * 1000 + Math.floor(Math.random() * 1000));
export async function ensureUsersRev() {
  // Tetikleyici her alanı adıyla okur: eski kurulumda e-posta ve bildirim sütunları yoksa (lib/outbox.ts → ensureSchema
  // sonradan ekler) kullanıcıya yazan her sorgu "no such column" ile düşerdi. Önce sütunlar tamamlanır.
  for (const sql of [
    "ALTER TABLE users ADD COLUMN email TEXT",
    "ALTER TABLE users ADD COLUMN notify TEXT NOT NULL DEFAULT 'instant'",
  ])
    try {
      await db().prepare(sql).run();
    } catch {
      /* sütun zaten var */
    }
  const degisti = USERS_REV_ALANLAR.map((a) => `OLD.${a} IS NOT NEW.${a}`).join(" OR ");
  // Sürüm satırı tetikleyicilerle aynı işlemde ve en son yazılır: satır varsa tetikleyiciler de vardır
  // (satır yoksa usersRev() null döner ve liste önbelleğe alınmaz).
  await db().batch([
    db().prepare("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)"),
    db().prepare(`CREATE TRIGGER IF NOT EXISTS users_rev_ekle AFTER INSERT ON users BEGIN ${USERS_REV_ARTIR}; END`),
    db().prepare(`CREATE TRIGGER IF NOT EXISTS users_rev_sil AFTER DELETE ON users BEGIN ${USERS_REV_ARTIR}; END`),
    db().prepare(`CREATE TRIGGER IF NOT EXISTS users_rev_degis AFTER UPDATE ON users WHEN ${degisti} BEGIN ${USERS_REV_ARTIR}; END`),
    db().prepare("INSERT OR IGNORE INTO kv (k,v) VALUES ('users_rev',?)").bind(yeniUsersRev()),
  ]);
}
export async function seed() {
  await ensureBaseSchema();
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
  await db().batch([
    ...users.map((u) =>
      db()
        .prepare(
          "INSERT OR IGNORE INTO users (id,username,name,department,directorate,role,manager,password,must_change,active,failures,locked_until) VALUES (?,?,?,?,?,?,?,?,1,1,0,0)",
        )
        .bind(u.id, u.username, u.name, u.department, company ? adminUnit : "Lojistik Müdürlüğü", u.role, u.manager, pass),
    ),
    db()
      .prepare(
        "INSERT OR IGNORE INTO workspace (id,data,version) VALUES (?,?,1)",
      )
      .bind("main", JSON.stringify(state)),
  ]);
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
  const token = req.headers
    .get("cookie")
    ?.match(/(?:^|; )ivme_session=([^;]+)/)?.[1];
  if (!token) return null;
  // Vitrinde oturum, ziyaretçinin kendi çalışma alanı varken geçerlidir (gece sıfırlamasında ikisi birlikte silinir).
  if (showcase()) {
    const ws = await db().prepare("SELECT id FROM workspace WHERE id=?").bind(wsId(req)).first();
    if (!ws) return null;
  }
  return db()
    .prepare(
      "SELECT users.* FROM users JOIN sessions ON users.id=sessions.user_id WHERE sessions.token=? AND sessions.expires>? AND users.active=1",
    )
    .bind(await hash(token), Date.now())
    .first<any>();
}
// Kullanıcı listesi önbelleği (bu isolate): her liste yenilemesinde bin satırı veritabanından okuyup çözmek kurum
// kipinde işlemcinin üçte birini alıyordu (14 Aralık 2026 profili). Liste yalnız users_rev değişince yeniden okunur.
// Nesneler dondurulur: listeyi değiştirmeye çalışan kod hata verir, önbellek sessizce bozulmaz.
const USER_COLS = "id,username,name,department,directorate,role,manager,must_change,active,email,notify";
let usersCache: { rev: string; list: ReturnType<typeof publicUser>[] } | null = null;
export async function usersRev(): Promise<string | null> {
  try {
    const r = await db().prepare("SELECT v FROM kv WHERE k='users_rev'").first<any>();
    return r?.v != null ? String(r.v) : null;
  } catch {
    return null; // kv tablosu henüz yok (eski kurulum, ilk istek)
  }
}
/** Kullanıcı listesi ve sürümü. Sürüm yoksa (tetikleyici kurulmamış) önbellek kullanılmaz. */
export async function usersWithRev(): Promise<{ rev: string | null; list: ReturnType<typeof publicUser>[] }> {
  const rev = await usersRev();
  if (rev && usersCache?.rev === rev) return usersCache;
  const list = Object.freeze(
    (await db().prepare(`SELECT ${USER_COLS} FROM users`).all()).results.map((u) => Object.freeze(publicUser(u))),
  ) as ReturnType<typeof publicUser>[];
  if (!rev) return { rev: null, list };
  // Liste okunurken bir kullanıcı yazıldıysa sürüm değişmiştir: o liste önbelleğe alınmaz ve sürümsüz döner.
  if ((await usersRev()) !== rev) return { rev: null, list };
  usersCache = { rev, list };
  return usersCache;
}
export async function users() {
  return (await usersWithRev()).list;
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
