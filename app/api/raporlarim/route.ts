import { baskaHesap, current, json, sameOrigin, users, wsId } from "../../../lib/server";
import { raporSil, raporYaz, raporlar } from "../../../lib/store";
import { raporGorur } from "../../../lib/model";
/** Kişinin kaydettiği rapor ayarları. Eskiden yalnız o tarayıcıda duruyordu; başka bilgisayarda bulunmuyordu (29 Aralık 2026).
 * GET → { raporlar } · POST { ekle: [ayar] } ya da { sil: ad } → güncel liste. Raporlar'ı görmeyen kullanamaz. */
async function kisi(req: Request) {
  const u = await current(req);
  const baska = baskaHesap(req, u);
  if (baska) return { hata: baska };
  if (!u) return { hata: json({ error: "Oturum açın." }, 401) };
  if (u.must_change) return { hata: json({ error: "Önce şifrenizi değiştirin." }, 403) };
  if (!raporGorur(u as any)) return { hata: json({ error: "Yetkiniz yok." }, 403) };
  return { id: u.id as string };
}
export async function GET(req: Request) {
  const k = await kisi(req);
  if (k.hata) return k.hata;
  return json({ raporlar: await raporlar(wsId(req), k.id) });
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Geçersiz istek." }, 403);
  const k = await kisi(req);
  if (k.hata) return k.hata;
  const b: any = (await req.json().catch(() => null)) ?? {}; // gövde "null" da boş sayılır
  const ws = wsId(req);
  if (typeof b.sil === "string") await raporSil(ws, k.id, b.sil);
  else {
    const liste = Array.isArray(b.ekle) ? b.ekle.slice(0, 20) : [];
    if (!liste.length || !liste.every((x: any) => x && typeof x === "object" && typeof x.name === "string" && x.name.trim() && x.name.length <= 50 && JSON.stringify(x).length < 5000))
      return json({ error: "Rapor kaydedilemedi: adını kontrol edin." }, 400);
    await raporYaz(ws, k.id, liste);
  }
  return json({ raporlar: await raporlar(ws, k.id) });
}
