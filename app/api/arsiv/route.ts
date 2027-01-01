import { baskaHesap, current, json, users, wsId } from "../../../lib/server";
import { anonimOnerenler, loadDocs, loadProposal, loadState, onerininOdulleri } from "../../../lib/store";
import { CLOSED, canSee, redactSideRecords, sunulan } from "../../../lib/model";
import { migrateState } from "../../../lib/migrate";
import { arsivSayfasi, gorur, kisaKayit, odulSayfasi } from "../../../lib/veri/arsiv";
/** Eski kayıtlar (lib/veri/arsiv.ts).
 * GET /api/arsiv?id=KZ-…                         → tek önerinin tamamı (listede kısa duran kaydın ayrıntısı).
 * GET /api/arsiv?sinir=…&son=tarih|id&ara=…&…   → sınırdan eski kapanmış öneriler, yeniden eskiye, sayfa sayfa. */
export async function GET(req: Request) {
  const u = await current(req);
  const baska = baskaHesap(req, u);
  if (baska) return baska;
  if (!u) return json({ error: "Oturum açın." }, 401);
  if (u.must_change) return json({ error: "Önce şifrenizi değiştirin." }, 403);
  const ws = wsId(req);
  const q = new URL(req.url).searchParams;
  const al = (k: string) => (q.get(k) || "").slice(0, 300);
  const all = await users();
  const docs = await loadDocs(ws, ["settings", "matrix"]);
  const hazirla = (ps: any[]) =>
    migrateState({ ...docs, matrix: docs.matrix || [], proposals: ps, audit: [] } as any, all);
  // Bütün ödülleri yalnız ödül sorumlusu (İK) ve yönetici görür; ötekiler yalnız kendilerininkini (api/state ile aynı kural).
  const butunOduller = ["admin", "reward"].includes(u.role);
  const odulleri = (rewards: any[], proposals: any[]) =>
    (redactSideRecords({ proposals, rewards, transfers: [] }, u).rewards || []).filter(
      (r) => butunOduller || r.recipients.some((x) => x.userId === u.id),
    );
  const id = al("id");
  if (id) {
    const p = await loadProposal(ws, id);
    const s = hazirla(p ? [p] : []);
    if (!p || !canSee(s.proposals[0], u, { users: all, matrix: s.matrix, org: s.settings?.org }))
      return json({ error: "Öneri bulunamadı." }, 404);
    return json({ oneri: sunulan(s.proposals[0], u.id, all), oduller: odulleri(await onerininOdulleri(ws, id), s.proposals) });
  }
  // Ödüller ekranı: sonuçlanmış ödüller, önerilerinin kısa kaydıyla.
  const durum = al("odul");
  if (durum) {
    if (!butunOduller || ws !== "main") return json({ error: "Yetkiniz yok." }, 403);
    const [created, sonId] = al("son").split("|");
    const r = await odulSayfasi(durum, sonId ? { created, id: sonId } : null, Number(q.get("adet")));
    const l = await loadState(ws, { audit: false, oduller: false, yalniz: { ids: [...new Set(r.oduller.map((x) => x.proposalId as string))] } });
    const s = hazirla(l!.state.proposals);
    const ctx = { users: all, matrix: s.matrix, org: s.settings?.org };
    return json({
      bitti: r.bitti,
      oduller: odulleri(r.oduller, (await anonimOnerenler(ws)) as any),
      oneriler: s.proposals.filter((p) => canSee(p, u, ctx)).map((p) => (CLOSED.includes(p.status) ? kisaKayit(sunulan(p, u.id, all), u.id) : sunulan(p, u.id, all))),
    });
  }
  const sinir = al("sinir");
  // Arşiv yalnız kurumun kendi alanında var; vitrindeki ziyaretçi alanında istemci bunu hiç istemez.
  if (!sinir || ws !== "main") return json({ satirlar: [], toplam: 0, son: null });
  const s0 = hazirla([]);
  const [tarih, sonId] = al("son").split("|");
  const r = await arsivSayfasi({
    sinir,
    gorur: gorur(u, { users: all, matrix: s0.matrix, settings: s0.settings }),
    me: u.id,
    kisiler: all,
    son: tarih && sonId ? { tarih, id: sonId } : null,
    adet: Number(q.get("adet")) || undefined,
    suzgec: {
      ara: al("ara"), durum: al("durum"), bolum: al("bolum"), departman: al("departman"), mudurluk: al("mudurluk"),
      oneren: al("oneren"), alan: al("alan"), lokasyon: al("lokasyon"), bas: al("bas"), bit: al("bit"), kapsam: al("kapsam"),
    },
  });
  const s = hazirla(r.satirlar);
  const ctx = { users: all, matrix: s.matrix, org: s.settings?.org };
  return json({
    ...r,
    satirlar: s.proposals.filter((p) => canSee(p, u, ctx)).map((p) => kisaKayit(sunulan(p, u.id, all), u.id)),
  });
}
