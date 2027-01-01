import { kurulumGunu } from "../../../lib/saat-dilimi.mjs";
import { baskaHesap, current, db, json, users, wsId } from "../../../lib/server";
import { loadDocs, loadState } from "../../../lib/store";
import { taninmaKosulu } from "../../../lib/veri/arsiv";
import { canSee } from "../../../lib/model";
import { migrateState } from "../../../lib/migrate";
import { RECOGNITION_WINDOWS, buildRecognition } from "../../../lib/recognition";
/** Tanınma ekranı: GET /api/recognition?gun=30|90|365
 * Herkes tamamlanmış iyileştirmeleri ve departman katılımını görür; kişisel özet yalnız kişinin kendisine döner.
 * Tanımlar'dan kapatıldıysa { enabled: false } döner. */
export async function GET(req: Request) {
  const u = await current(req);
  const baska = baskaHesap(req, u);
  if (baska) return baska;
  if (!u) return json({ error: "Oturum açın." }, 401);
  if (u.must_change) return json({ error: "Önce şifrenizi değiştirin." }, 403);
  const ws = wsId(req);
  const istenen = Number(new URL(req.url).searchParams.get("gun")) || 90;
  const days = RECOGNITION_WINDOWS.includes(istenen) ? istenen : 90;
  const today = new Date();
  // Bütün öneriler değil, yalnız hesabın baktıkları okunur: dönem, süren kampanyalar ve kişinin kendisininkiler.
  const from = new Date(today.getTime() - days * 86400000).toISOString();
  const secim =
    ws === "main"
      ? taninmaKosulu(
          from,
          u.id,
          ((await loadDocs(ws, ["settings"])).settings?.campaigns || []).filter((c: any) => c.end >= kurulumGunu(Date.parse(from))).map((c: any) => c.id),
        )
      : undefined;
  const loaded = await loadState(ws, { audit: false, oduller: false, secim });
  if (!loaded) return json({ error: "Çalışma alanı bulunamadı." }, 404);
  const allUsers = await users();
  const state = migrateState(loaded.state, allUsers);
  if (state.settings?.recognition === false) return json({ enabled: false });
  const r = buildRecognition(state, allUsers as any, u.id, today, days);
  const ctx = {
    users: allUsers,
    matrix: state.matrix,
    org: state.settings?.org,
  };
  const byId = new Map(state.proposals.map((p) => [p.id, p]));
  return json({
    enabled: true,
    ...r,
    highlights: r.highlights.map((h) => ({
      ...h,
      canOpen: canSee(byId.get(h.id)!, u, ctx),
    })),
  });
}
