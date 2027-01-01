// Microsoft 365 rehberinden kişi listesi (lib/rehber.ts). Yalnız sistem yöneticisi, vitrin dışında.
// Yalnız okur ve satırları döndürür; ekleme aktarım ekranındaki önizleme ve onayla yapılır.
import { baskaHesap, current, json, sameOrigin, showcase } from "../../../lib/server";
import { rehberdenGetir } from "../../../lib/rehber";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Geçersiz istek." }, 403);
  if (showcase()) return json({ error: "Vitrinde kapalı." }, 403);
  const u = await current(req);
  const baska = baskaHesap(req, u);
  if (baska) return baska;
  if (!u || u.role !== "admin" || u.must_change) return json({ error: "Yalnız sistem yöneticisi." }, 403);
  const b: any = (await req.json().catch(() => null)) ?? {}; // gövde "null" da boş sayılır
  try {
    return json(await rehberdenGetir({ departman: b.departman }));
  } catch (e: any) {
    return json({ error: e.message || "Rehber okunamadı." }, 400);
  }
}
