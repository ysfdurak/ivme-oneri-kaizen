// Sağlık denetimi: konteyner (HEALTHCHECK), ters vekil ve izleme araçları için. Veritabanına basit bir sorgu atar.
// Sürüm ya da ayar bilgisi dönmez (dışarıdan bakan biri kurulu sürümü öğrenmesin).
import { db, json } from "../../../lib/server";

export async function GET() {
  try {
    await db().prepare("SELECT 1").first();
    return json({ ok: true });
  } catch {
    return json({ ok: false }, 503);
  }
}
