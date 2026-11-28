// Kurulum bildirimi ve sürüm kontrolü (lib/kurulum.ts). Yalnız sistem yöneticisi, yalnız kurum kurulumunda.
// GET → durum (açıksa günlük sürüm kontrolünü de yapar). POST {action: "bildir" | "reddet" | "surumKontrol" | "simdiKontrol" | "adim"}.
// "adim": ilk kurulum kontrol listesinde elle işaretlenen adım ({anahtar, tamam}).
import { current, json, sameOrigin, showcase } from "../../../lib/server";
import { adimAyarla, bildir, durum, reddet, surumKontrolAyarla, surumKontrolEt } from "../../../lib/kurulum";

async function yonetici(req: Request) {
  if (showcase()) return null;
  const u = await current(req);
  return u && u.role === "admin" && !u.must_change ? u : null;
}

export async function GET(req: Request) {
  if (showcase()) return json({ vitrin: true });
  if (!(await yonetici(req))) return json({ error: "Yalnız sistem yöneticisi." }, 403);
  await surumKontrolEt();
  return json(await durum());
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Geçersiz istek." }, 403);
  if (!(await yonetici(req))) return json({ error: "Yalnız sistem yöneticisi." }, 403);
  const b: any = await req.json().catch(() => ({}));
  try {
    if (b.action === "bildir") await bildir(b);
    else if (b.action === "reddet") await reddet();
    else if (b.action === "surumKontrol") {
      await surumKontrolAyarla(!!b.acik);
      if (b.acik) await surumKontrolEt(true);
    } else if (b.action === "simdiKontrol") await surumKontrolEt(true);
    else if (b.action === "adim") await adimAyarla(b.anahtar, b.tamam);
    else return json({ error: "İşlem tanınmadı." }, 400);
  } catch (e: any) {
    return json({ error: e.message || "İşlem yapılamadı." }, 400);
  }
  return json(await durum());
}
