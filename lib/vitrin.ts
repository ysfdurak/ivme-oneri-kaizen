// Canlı vitrin demosu (ivme.ysfdurak.com). Örnek veri lib/vitrin/*.json dosyalarındadır; üretmek için:
//   IVME_OLCEK=0.4 IVME_CIKTI=lib/vitrin npx tsx scripts/test-verisi/uret.ts
// Sıfırlamada tüm tarihler bugüne kaydırılır (veri hep "güncel" görünür), kullanıcılar ve oturumlar yeniden yazılır.
// Vitrin kullanıcılarının şifresi yoktur: giriş yalnız rol düğmesiyle yapılır.
import { sinirAnahtari } from "./ag-anahtari";
import { env } from "cloudflare:workers";
import { db, ensureBaseSchema } from "./server";
import { ensureSchema } from "./outbox";
import { ensureTokenSchema } from "./tokens";
import { conflictError, countWorkspaces, deleteAllStatements, ensureStore, loadState, writeFullStatements } from "./store";
import { getLocale } from "./i18n";
import demoState from "./vitrin/state.json";
import demoUsers from "./vitrin/users.json";
// İngilizce demo (IVME_LANG=en): aynı yapıda, İngilizce metinli örnek veri.
//   IVME_DIL=en IVME_OLCEK=0.4 IVME_CIKTI=lib/vitrin/en npx tsx scripts/test-verisi/uret.ts
import demoStateEn from "./vitrin/en/state.json";
import demoUsersEn from "./vitrin/en/users.json";
/** Kurulumun diline göre vitrin verisi. */
export const showcaseData = () =>
  getLocale() === "en"
    ? { state: demoStateEn as any, users: demoUsersEn as any[] }
    : { state: demoState as any, users: demoUsers as any[] };

export const SHOWCASE_ROLES: {
  username: string;
  label: string;
  hint: string;
}[] = [
  {
    username: "calisan",
    label: "Çalışan",
    hint: "Öneri ver, durumunu izle, teşekkür al",
  },
  {
    username: "ekip.lideri",
    label: "Ekip lideri",
    hint: "Bilgisayarı olmayan ekip arkadaşın adına öneri gir",
  },
  {
    username: "on.lojistik",
    label: "Ön değerlendirme",
    hint: "Gelen önerileri kabul et, yönlendir ya da reddet",
  },
  {
    username: "op.lojistik",
    label: "Bölüm sorumlusu",
    hint: "Değerlendir, aksiyon planla, uygula",
  },
  {
    username: "mudur.lojistik",
    label: "Müdür",
    hint: "Kazanç onayı, ekibin gecikmeleri, pano",
  },
  {
    // Akışın son halkası (19 Aralık 2026 kararı): örnekte 4 öneri Puanlama aşamasında bu kişide bekler.
    username: "k16",
    label: "Puanlama sorumlusu",
    hint: "Kazancı onaylanmış öneriyi puanla",
  },
  {
    username: "ik",
    label: "İK · ödül",
    hint: "Ödül önerilerini onayla, ödendi işaretle",
  },
  {
    username: "admin",
    label: "Sistem yöneticisi",
    hint: "Tanımlar, raporlar, eski öneri aktarımı",
  },
];
export const SHOWCASE_USERNAMES = new Set(
  SHOWCASE_ROLES.map((r) => r.username),
);

const DAY = 86400000;
/** JSON metnindeki tüm tarihleri tam gün sayısı kadar ileri kaydırır (ISO zaman ve YYYY-AA-GG biçimleri).
 * Tam gün: saatler korunur. Kör test 18.12.2026: kayma milisaniye olunca örnek kayıtların saati sıfırlamanın yapıldığı
 * saate göre kayıyor, mesai içindeki işler gece yarısına düşüyordu. Aşağı yuvarlanır: hiçbir kayıt gelecekte kalmaz. */
export function rebase(raw: string, from: string, now = Date.now()) {
  const days = Math.floor((now - Date.parse(from)) / DAY);
  const delta = days * DAY;
  return raw.replace(
    /"(\d{4}-\d\d-\d\d)(T\d\d:\d\d:\d\d(?:\.\d+)?Z)?"/g,
    (_m, d: string, t?: string) =>
      t
        ? '"' + new Date(Date.parse(d + t) + delta).toISOString() + '"'
        : '"' +
          new Date(Date.parse(d + "T12:00:00Z") + days * DAY)
            .toISOString()
            .slice(0, 10) +
          '"',
  );
}

export async function resetShowcase(now = Date.now()) {
  await ensureBaseSchema();
  await ensureStore();
  await ensureSchema();
  await ensureTokenSchema();
  const demo = showcaseData();
  const { _builtAt, ...state } = demo.state;
  const data = rebase(JSON.stringify(state), _builtAt, now);
  const ins = (u: any) =>
    db()
      .prepare(
        "INSERT INTO users (id,username,name,department,directorate,role,manager,password,must_change,active,failures,locked_until,email,notify) VALUES (?,?,?,?,?,?,?,?,0,?,0,0,NULL,'instant')",
      )
      // "vitrin:" ile başlayan değer hiçbir şifreyle eşleşmez: giriş yalnız rol düğmesiyle.
      .bind(
        u.id,
        u.username,
        u.name,
        u.department,
        u.directorate,
        u.role,
        u.manager || "",
        "vitrin:yok",
        u.active ?? 1,
      );
  await db().batch([
    db().prepare("DELETE FROM sessions"),
    db().prepare("DELETE FROM users"),
    ...deleteAllStatements(),
    db().prepare("DELETE FROM outbox"),
    db().prepare("DELETE FROM api_tokens"),
    db().prepare("DELETE FROM kv"),
    ...demo.users.map(ins),
    ...writeFullStatements("main", JSON.parse(data), 1),
    db()
      .prepare("INSERT INTO kv (k,v) VALUES ('vitrin_sifirlama',?)")
      .bind(new Date(now).toISOString()),
    db().prepare("INSERT INTO kv (k,v) VALUES ('vitrin_veri',?)").bind(await veriSurumu()),
  ]);
}

/** Örnek verinin parmak izi. Yayınla örnek veri değişince (ör. 18.12.2026 geçmiş saatleri) gece sıfırlamasını beklemeden
 * ilk girişte demo yenilenir; yoksa düzeltme ziyaretçiye ancak ertesi gün görünürdü. */
let _veriSurumu: Promise<string> | null = null;
export function veriSurumu() {
  return (_veriSurumu ??= crypto.subtle
    .digest("SHA-256", new TextEncoder().encode(JSON.stringify(showcaseData().state) + JSON.stringify(showcaseData().users)))
    .then((b) => [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, "0")).join("")));
}

/** Örnek kişi listesine yeni kişi eklenip yayınlanınca (ör. 18.12.2026 "Ekip lideri") gece sıfırlamasını beklemeden
 * eksik kişiler eklenir; var olanlara dokunulmaz. Yoksa yeni rol düğmesi gece yarısına kadar "hazırlanıyor" derdi. */
export async function ensureShowcaseUsers() {
  const { users } = showcaseData();
  await db().batch(
    users.map((u: any) =>
      db()
        .prepare(
          "INSERT OR IGNORE INTO users (id,username,name,department,directorate,role,manager,password,must_change,active,failures,locked_until,email,notify) VALUES (?,?,?,?,?,?,?,?,0,?,0,0,NULL,'instant')",
        )
        .bind(u.id, u.username, u.name, u.department, u.directorate, u.role, u.manager || "", "vitrin:yok", u.active ?? 1),
    ),
  );
}
// ---- Ziyaretçiye özel çalışma alanı ----
// Ortak vitrinde bir ziyaretçinin yazdığı öneri ve eklediği fotoğraf başka ziyaretçiye görünüyordu. Artık her ziyaretçi
// kendi alanında çalışır: "main" kaydı yalnız şablondur; ziyaretçiye ondan küçültülmüş bir kopya (VISITOR_PROPOSALS öneri)
// "v:<uuid>" adıyla açılır. Kullanıcı tablosu ortak kalır; onu değiştiren işlemler vitrinde kapalıdır (api/command).
export const VISITOR_PROPOSALS = 45;
/** Günlük ziyaretçi alanı sınırı. Ayar: IVME_DEMO_GUNLUK_ALAN (wrangler.jsonc vars). Aralık 2026: 600 → 1500;
 * 1000 eşzamanlı ziyaretçili yük testinde 600'den sonraki herkes "çok yoğun" görüyordu (docs/YUK_TESTI.md).
 * Alan başına ~45 öneri tutulur ve gece sıfırlanır; 1500 alan D1'de birkaç on MB eder. */
export const MAX_VISITOR_SPACES_DAY_DEFAULT = 1500;
export function maxVisitorSpacesDay() {
  const n = Number((env as any).IVME_DEMO_GUNLUK_ALAN);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : MAX_VISITOR_SPACES_DAY_DEFAULT;
}
/** Bir ağdan saatte açılabilen ziyaretçi alanı. Ayar: IVME_DEMO_SAATLIK_ALAN; yalnız ekran testleri büyütür (hepsi tek adresten
 * onlarca yeni ziyaretçi açar, sınır dolunca giriş 503 alıyordu). Canlıda yazılmaz. */
export const MAX_VISITOR_SPACES_IP_HOUR = 20;
const agdanSaatlik = () => {
  const n = Number((env as any).IVME_DEMO_SAATLIK_ALAN);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : MAX_VISITOR_SPACES_IP_HOUR;
};

/** Şablondan ziyaretçi alanı için küçük ama dolu bir örnek. Önce demo rollerinin (çalışan, değerlendirici, müdür, İK…)
 * önünde iş olan ya da yazdığı öneriler ve ödüllü öneriler alınır; kalan yer her durumdan sırayla doldurulur. */
export function trimState(state: any, roleIds: Set<string> = showcaseRoleIds(), n = VISITOR_PROPOSALS) {
  const all: any[] = state.proposals || [];
  const rewarded = new Set((state.rewards || []).map((r: any) => r.proposalId));
  const kept: any[] = [],
    ids = new Set<string>();
  const take = (p: any) => {
    if (kept.length < n && !ids.has(p.id)) {
      kept.push(p);
      ids.add(p.id);
    }
  };
  for (const p of all) if (roleIds.has(p.author) || roleIds.has(p.owner)) take(p);
  for (const p of all) if (rewarded.has(p.id)) take(p);
  const byStatus = new Map<string, any[]>();
  for (const p of all) byStatus.set(p.status, [...(byStatus.get(p.status) || []), p]);
  const groups = [...byStatus.values()];
  for (let i = 0; kept.length < n && groups.some((g) => g.length > i); i++) for (const g of groups) if (g[i]) take(g[i]);
  kept.sort((a, b) => String(a.created).localeCompare(String(b.created)));
  return {
    ...state,
    proposals: kept,
    rewards: (state.rewards || []).filter((r: any) => ids.has(r.proposalId)),
    _events: (state._events || []).filter((e: any) => !e.proposalId || ids.has(e.proposalId)),
  };
}
/** Rol düğmeleriyle girilen demo kullanıcılarının kimlikleri. */
export function showcaseRoleIds() {
  return new Set(showcaseData().users.filter((u: any) => SHOWCASE_USERNAMES.has(u.username)).map((u: any) => u.id));
}

async function ipKey(ip: string, now: number) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ivme-vitrin:" + sinirAnahtari(ip)));
  const h = Array.from(new Uint8Array(d).slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join("");
  return `vitrin_ip:${h}:${Math.floor(now / 3600000)}`;
}

/** Ziyaretçi alanını yoksa kurar. Dönüş: "ok" ya da "full" (kötüye kullanım sınırı doldu). */
export async function ensureVisitorWorkspace(scope: string, ip = "", now = Date.now()) {
  const id = "v:" + scope;
  await ensureStore();
  const kayitli = await db().prepare("SELECT v FROM kv WHERE k='vitrin_veri'").first<any>();
  if (kayitli?.v !== (await veriSurumu())) await resetShowcase(now);
  if (await db().prepare("SELECT id FROM workspace WHERE id=?").bind(id).first()) return "ok";
  if ((await countWorkspaces("v:")) >= maxVisitorSpacesDay()) return "full";
  if (ip) {
    const key = await ipKey(ip, now);
    const row = await db()
      .prepare("INSERT INTO kv (k,v) VALUES (?, '1') ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+1 RETURNING v")
      .bind(key)
      .first<any>();
    if (Number(row?.v) > agdanSaatlik()) return "full";
  }
  let tpl = await loadState("main");
  if (!tpl) {
    await resetShowcase(now);
    tpl = await loadState("main");
  }
  const visitor = trimState(tpl!.state);
  // Aynı ziyaretçinin iki isteği aynı anda alan açmaya kalkarsa ikincisi bekçiye takılır (alan zaten var).
  try {
    await db().batch([
      db().prepare("INSERT INTO ws_guard (ok) SELECT 0 WHERE EXISTS (SELECT 1 FROM workspace WHERE id=?)").bind(id),
      ...writeFullStatements(id, visitor, 1),
    ]);
  } catch (e) {
    if (!conflictError(e)) throw e;
  }
  return "ok";
}
