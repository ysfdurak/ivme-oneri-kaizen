// Giriş denemesi sınırı (19 Aralık 2026 kullanıcı kararı "artan bekleme + IP başına sınır", B+C).
// Eski kural: 5 hatalı denemede hesap 5 dakika kilitleniyordu. Kullanıcı adını bilen herkes yöneticiyi kilitli
// tutabiliyor, 4'er denemeyle bütün hesaplara parola püskürtülebiliyordu (Tur 2 bulgusu).
// Yeni kural:
// - Hesap (kullanıcı adı) başına ilk 3 hatalı deneme beklemesiz. Sonraki her hata bir sonraki deneme için 1, 2, 4…
//   saniye bekletir, en çok 1 dakika. Kilit yok; beklemede gelen istek değerlendirilmeden 429 alır.
// - Ağ (istemci IP) başına 15 dakikada 100 hatalı deneme. Sınır aşılınca o ağdan gelen denemelerde beklemesiz hak
//   kalmaz (ilk hatadan bekleme başlar). Doğru şifre ağ sınırında da geçer (genel karar "kişi başı kilit"): kurumda
//   bir ağ = bir kişi değildir.
// - Bekleme var olmayan kullanıcı adına da uygulanır: yanıt hesabın varlığını ele vermez.
// - Değerlendirme sürerken aynı hesaba gelen ikinci deneme bekler (kapı). Aynı anda gönderilen onlarca deneme ilk 3
//   hakkı yarışla aşamaz (hata defteri 420).
import { sinirAnahtari } from "./ag-anahtari";
import { db } from "./server";

export const PENCERE = 15 * 60_000;
export const SERBEST = 3;
export const TAVAN = 60_000;
export const IP_SINIRI = 100;
const TUTMA = 5_000;

let hazir = false;
async function tablo() {
  if (hazir) return;
  await db()
    .prepare("CREATE TABLE IF NOT EXISTS giris_siniri (k TEXT PRIMARY KEY NOT NULL, n INTEGER NOT NULL DEFAULT 0, until INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0)")
    .run();
  hazir = true;
}

/** Hatalı deneme sayısına göre bir sonraki deneme için bekleme (ms). */
export function bekleme(n: number, serbest = SERBEST) {
  return n <= serbest ? 0 : Math.min(TAVAN, 1000 * 2 ** Math.min(20, n - serbest - 1));
}

/**
 * İstemcinin ağ adresi. Cloudflare'de `cf-connecting-ip`. Kendi sunucusunda (workerd, Caddy arkasında) bu başlık
 * yerel adres olur; o zaman ters vekilin eklediği `X-Forwarded-For`'un son değeri (vekilin gördüğü adres) alınır.
 */
export function istemciIp(req: Request) {
  const cf = (req.headers.get("cf-connecting-ip") || "").trim();
  const xff = (req.headers.get("x-forwarded-for") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const yerel = !cf || /^(127\.|::1$|::ffff:127\.)/.test(cf);
  return ((yerel && xff.length ? xff[xff.length - 1] : cf) || "bilinmiyor").slice(0, 64);
}

const hesapAnahtari = (ad: string) => "u:" + ad.slice(0, 200);
const ipAnahtari = (ip: string) => "ip:" + sinirAnahtari(ip);

/** Hesaba deneme hakkı ister. Hak yoksa kaç saniye bekleneceğini döner. */
export async function kapiyiAl(ad: string, now = Date.now()): Promise<{ ok: true } | { ok: false; kalan: number }> {
  await tablo();
  const k = hesapAnahtari(ad);
  await db().prepare("INSERT OR IGNORE INTO giris_siniri (k,n,until,last) VALUES (?,0,0,?)").bind(k, now).run();
  // Son denemeden 15 dakika geçtiyse sayaç sıfırdan başlar
  await db().prepare("UPDATE giris_siniri SET n=0 WHERE k=? AND last<? AND until<=?").bind(k, now - PENCERE, now).run();
  const r = await db().prepare("UPDATE giris_siniri SET until=?, last=? WHERE k=? AND until<=?").bind(now + TUTMA, now, k, now).run();
  if (r.meta.changes) return { ok: true };
  const row = await db().prepare("SELECT until FROM giris_siniri WHERE k=?").bind(k).first<any>();
  return { ok: false, kalan: Math.max(1, Math.ceil(((row?.until || now) - now) / 1000)) };
}

/** Hatalı deneme: hesap ve ağ sayacı artar, hesabın kapısı bekleme süresi kadar kapalı kalır. */
export async function hataliDeneme(ad: string, ip: string, now = Date.now()) {
  await tablo();
  const ipRow = await db()
    .prepare(
      "INSERT INTO giris_siniri (k,n,until,last) VALUES (?,1,0,?) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN last<? THEN 1 ELSE n+1 END, last=? RETURNING n",
    )
    .bind(ipAnahtari(ip), now, now - PENCERE, now)
    .first<any>();
  const agAsildi = (ipRow?.n || 0) > IP_SINIRI;
  const k = hesapAnahtari(ad);
  const row = await db().prepare("UPDATE giris_siniri SET n=n+1, last=? WHERE k=? RETURNING n").bind(now, k).first<any>();
  const n = row?.n || 1;
  const ms = bekleme(n, agAsildi ? 0 : SERBEST);
  await db().prepare("UPDATE giris_siniri SET until=? WHERE k=?").bind(now + ms, k).run();
  // Eski satırlar birikmesin (var olmayan kullanıcı adları da yazılır)
  await db().prepare("DELETE FROM giris_siniri WHERE last<? AND until<?").bind(now - PENCERE, now).run();
  return { agAsildi, kalan: Math.ceil(ms / 1000) };
}

/** Başarılı giriş ya da yöneticinin şifre sıfırlaması: hesabın sayacı ve beklemesi kalkar. */
export async function hesabiAc(ad: string) {
  await (await hesabiAcKomutu(ad)).run();
}
/** hesabiAc'ın yazması, çağıranın toplu yazmasına (batch) eklenmek üzere: girişte oturumla aynı işlemde yazılır. */
export async function hesabiAcKomutu(ad: string) {
  await tablo();
  return db().prepare("DELETE FROM giris_siniri WHERE k=?").bind(hesapAnahtari(ad));
}
