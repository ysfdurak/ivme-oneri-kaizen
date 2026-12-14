// Çalışma alanı kaydının sürüme bağlı önbelleği (yalnız şirket kurulumu: tek kayıt, "main").
//
// Neden (14 Aralık 2026, docs/YUK_TESTI.md → "Kurum kipinde OOM"): bütün öneriler tek JSON kaydındadır. Bin kişilik
// kurumda kayıt 1-2 MB'tır ve her liste yenilemesi onu veritabanından okuyup (D1 sonucunu çözmek işlemcinin beşte biri)
// yeniden ayrıştırıyordu. Sürüm değişmedikçe kayıt aynıdır: ham metin ve ayrıştırılmış hâli bir kez tutulur.
//
// Kurallar:
// - Önbellekteki durum (state) PAYLAŞILIR, değiştirilmez: okuyan kod kopya üretir (app/api/state/route.ts).
// - Yazan kod ham metni yeniden ayrıştırıp kendi kopyasını değiştirir; yazma başarılıysa yeni metni buraya bildirir.
// - Sürüm her istekte veritabanından okunur; önbellek yalnız aynı sürümün içeriğini verir, eski veri dönmez.
// - Vitrinde (her ziyaretçinin ayrı kaydı) önbellek kullanılmaz.
import { db, showcase } from "./server";
import { migrateState } from "./migrate";
import { setCurrency, type State } from "./model";
import { applyTargetDays } from "./definitions";

type Kayit = { ws: string; version: number; data: string; state?: State; usersRev?: string | null };
let son: Kayit | null = null;
const onbellekli = (ws: string) => ws === "main" && !showcase();

/** Kaydın ham metni ve sürümü (yazma yolu). Kayıt yoksa null. */
export async function alanHam(ws: string): Promise<{ version: number; data: string } | null> {
  if (onbellekli(ws) && son?.ws === ws) {
    const h = await db().prepare("SELECT version FROM workspace WHERE id=?").bind(ws).first<any>();
    if (!h) return null;
    if (h.version === son.version) return son;
  }
  const row = await db().prepare("SELECT data,version FROM workspace WHERE id=?").bind(ws).first<any>();
  if (!row) return null;
  if (onbellekli(ws)) son = { ws, version: row.version, data: row.data };
  return { version: row.version, data: row.data };
}

/** Başarılı yazmadan sonra: yeni sürümün metni (veritabanına yazılanın aynısı). */
export function alanYazildi(ws: string, version: number, data: string) {
  if (onbellekli(ws)) son = { ws, version, data };
}

/** Okuma yolu: göç uygulanmış durum. Dönen nesne paylaşılır; DEĞİŞTİRİLMEZ. */
export async function alanDurumu(
  ws: string,
  users: { department: string; directorate: string; role?: string }[],
  usersRev: string | null,
): Promise<{ version: number; state: State } | null> {
  const k = await alanHam(ws);
  if (!k) return null;
  const kayit = son && son.ws === ws && son.version === k.version ? son : null;
  // Göç, kurumun tanımı yoksa kullanıcılardan bölüm listesi çıkarır: kullanıcı listesi değişince yeniden hesaplanır.
  if (kayit?.state && usersRev && kayit.usersRev === usersRev) {
    // Göçün süreç geneli yan etkileri (para birimi, hedef süreler) önbellekten okununca da uygulanır.
    setCurrency(kayit.state.settings?.currency);
    applyTargetDays(kayit.state);
    return { version: k.version, state: kayit.state };
  }
  const state = migrateState(JSON.parse(k.data), users);
  if (kayit) {
    kayit.state = state;
    kayit.usersRev = usersRev;
  }
  return { version: k.version, state };
}

/** Testler için: önbelleği boşaltır. */
export function alanOnbelleginiBosalt() {
  son = null;
}
