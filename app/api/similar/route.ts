import { current, db, json, users, sameOrigin, wsId } from "../../../lib/server";
import { loadState } from "../../../lib/store";
import { STAGES, canEndorse, canSee } from "../../../lib/model";
import { migrateState } from "../../../lib/migrate";
import { findSimilarSafe } from "../../../lib/similarity";
import { possibleDuplicates } from "../../../lib/similar";
/** Benzer öneriler.
 * GET  /api/similar?id=KZ-...   → kayıtlı bir önerinin benzerleri (öneriyi görebilen herkes).
 * POST /api/similar {title, problem, solution, operation, category} → gönderim öncesi uyarı.
 * Benzer kayıtlardan yalnızca özet bilgi döner (numara, başlık, bölüm, durum, eşleşme nedeni);
 * detayı açabilme bilgisi (canOpen) kullanıcının görme yetkisine göre verilir. */
async function run(req: Request, input: any) {
  const u = await current(req);
  if (!u) return json({ error: "Oturum açın." }, 401);
  if (u.must_change) return json({ error: "Önce şifrenizi değiştirin." }, 403);
  const loaded = await loadState(wsId(req));
  if (!loaded) return json({ error: "Çalışma alanı bulunamadı." }, 404);
  const allUsers = await users();
  const state = migrateState(loaded.state, allUsers);
  const ctx = { users: allUsers, matrix: state.matrix, org: state.settings?.org };
  let target = input;
  // Karar veren kişi (değerlendirme aşamasındaki sorumlu) benzer önerinin metnini de okur: mükerrer kararı başlıkla verilmez.
  let decider = false;
  if (input.id) {
    const p = state.proposals.find((x: any) => x.id === input.id);
    if (!p || !canSee(p, u, ctx)) return json({ error: "Öneri bulunamadı." }, 404);
    target = p;
    decider =
      u.role === "admin" ||
      (p.owner === u.id && [STAGES[0], STAGES[1]].includes(p.status));
  }
  if (!target?.title) return json({ items: [] });
  const { hits } = await findSimilarSafe(target, state.proposals, state.settings?.synonyms || []);
  // Kabulü durduran çok benzer öneriler (lib/workflow.ts › accept aynı kuralı uygular).
  const blocking = input.id
    ? possibleDuplicates(target, state.proposals, state.settings?.synonyms || []).map((h) => ({
        id: h.proposal.id,
        title: h.proposal.title,
        status: h.proposal.status,
      }))
    : [];
  return json({
    blocking,
    items: hits.map((h) => ({
      id: h.proposal.id,
      title: h.proposal.title,
      operation: h.proposal.operation,
      status: h.proposal.status,
      created: h.proposal.created,
      score: h.score,
      shared: h.shared,
      sameOperation: h.sameOperation,
      ...(decider
        ? {
            problem: h.proposal.problem,
            solution: h.proposal.solution,
            rejectReason:
              h.proposal.status === "Reddedildi"
                ? h.proposal.rejectReason || ""
                : "",
          }
        : {}),
      canOpen: canSee(h.proposal, u, ctx),
      // Destek: kimlik değil, yalnızca sayı ve görüntüleyenin kendi durumu.
      endorseCount: (h.proposal.endorsements || []).length,
      endorsedByMe: (h.proposal.endorsements || []).includes(u.id),
      canEndorse: canEndorse(h.proposal, u.id),
    })),
  });
}
export async function GET(req: Request) {
  return run(req, { id: new URL(req.url).searchParams.get("id") });
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Geçersiz istek." }, 403);
  const b: any = await req.json().catch(() => ({}));
  return run(req, {
    title: String(b.title || "").slice(0, 200),
    problem: String(b.problem || "").slice(0, 3000),
    solution: String(b.solution || "").slice(0, 3000),
    operation: String(b.operation || ""),
    category: String(b.category || ""),
  });
}
