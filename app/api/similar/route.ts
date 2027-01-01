import { baskaHesap, current, db, json, users, sameOrigin, wsId } from "../../../lib/server";
import { loadState } from "../../../lib/store";
import { dizinGerek, dizindenBul, dizinle } from "../../../lib/veri/benzer-dizin";
import { STAGES, canSee } from "../../../lib/model";
import { migrateState } from "../../../lib/migrate";
import { findSimilarSafe } from "../../../lib/similarity";
import { possibleDuplicates, type SimilarHit } from "../../../lib/similar";
/** Benzer öneriler.
 * GET  /api/similar?id=KZ-...   → kayıtlı bir önerinin benzerleri (öneriyi görebilen herkes).
 * POST /api/similar {title, problem, solution, operation, category} → gönderim öncesi uyarı.
 * Benzer kayıtlardan yalnızca özet bilgi döner (numara, başlık, bölüm, durum, eşleşme nedeni);
 * detayı açabilme bilgisi (canOpen) kullanıcının görme yetkisine göre verilir. */
const kisalt = (t: string) => {
  const m = String(t || "").replace(/\s+/g, " ").trim();
  return m.length > 160 ? m.slice(0, 157).replace(/\s+\S*$/, "") + "…" : m;
};
async function run(req: Request, input: any) {
  const u = await current(req);
  const baska = baskaHesap(req, u);
  if (baska) return baska;
  if (!u) return json({ error: "Oturum açın." }, 401);
  if (u.must_change) return json({ error: "Önce şifrenizi değiştirin." }, 403);
  const ws = wsId(req);
  // Büyük kurumda bütün metinler okunmaz: benzerler kelime dizininden bulunur (lib/veri/benzer-dizin.ts), yalnız önerinin
  // kendisi, bölümündekiler (kabulü durduran çok benzerler için) ve bulunanlar yüklenir.
  const dizinden = await dizinGerek(ws);
  const oku = (ids: string[], bolumdekiler = false) =>
    loadState(ws, { audit: false, oduller: false, yalniz: { ids, bolumdekiler } });
  const loaded = dizinden
    ? await oku([String(input.id || "")], !!input.id)
    : await loadState(ws, { audit: false, oduller: false });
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
  const esAnlam = state.settings?.synonyms || [];
  let hits: Pick<SimilarHit, "proposal" | "score" | "shared" | "sameOperation">[];
  // Dizin ilk kez kuruluyorsa sonuç eksik olabilir; ekran bunu söyler.
  let hazirlaniyor = false;
  if (dizinden) {
    hazirlaniyor = !(await dizinle(esAnlam));
    const bulunan = await dizindenBul(target, esAnlam);
    const kayit = migrateState((await oku(bulunan.map((x) => x.id)))!.state, allUsers);
    const byId = new Map(kayit.proposals.map((p) => [p.id, p]));
    hits = bulunan.flatMap((x) => (byId.has(x.id) ? [{ ...x, proposal: byId.get(x.id)! }] : []));
  } else hits = (await findSimilarSafe(target, state.proposals, esAnlam)).hits;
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
    ...(hazirlaniyor ? { hazirlaniyor } : {}),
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
        : { ozet: kisalt(h.proposal.problem) }),
      canOpen: canSee(h.proposal, u, ctx),
    })),
  });
}
export async function GET(req: Request) {
  return run(req, { id: new URL(req.url).searchParams.get("id") });
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "Geçersiz istek." }, 403);
  const b: any = (await req.json().catch(() => null)) ?? {}; // gövde "null" da boş sayılır
  return run(req, {
    title: String(b.title || "").slice(0, 200),
    problem: String(b.problem || "").slice(0, 3000),
    solution: String(b.solution || "").slice(0, 3000),
    operation: String(b.operation || ""),
    category: String(b.category || ""),
  });
}
