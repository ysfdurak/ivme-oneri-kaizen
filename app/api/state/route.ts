import { current, db, json, usersRev, usersWithRev, wsId } from "../../../lib/server";
import { canSee, endorseView, redactProposal, redactSideRecords } from "../../../lib/model";
import { alanDurumu } from "../../../lib/alan";
import { tick } from "../../../lib/outbox";
import { env } from "cloudflare:workers";
import { okumaSirasi } from "../../../lib/sira";
/** Çalışma alanını kullanıcının görme yetkisine göre süzerek döner.
 * - Ek dosyaların içeriği gönderilmez; yalnızca adı ve boyutu gider (içerik /api/attachment ile istenir).
 * - İstemci elindeki sürümü (?v=) gönderirse ve değişiklik yoksa kayıtlar tekrar gönderilmez.
 * - İstemci elindeki kullanıcı listesi sürümünü (?u=, yanıttaki usersRev) gönderirse ve liste değişmediyse liste de
 *   gönderilmez. Bin kişilik kurumda liste ~200 KB'tır ve her 30 sn'lik yenilemede gidiyordu (14 Aralık 2026). */
export async function GET(req: Request) {
  const u = await current(req);
  if (!u) return json({ error: "Oturum açın." }, 401);
  if (u.must_change) return json({ error: "Önce şifrenizi değiştirin." }, 403);
  const q = new URL(req.url).searchParams;
  const known = Number(q.get("v"));
  const knownUsers = q.get("u") || "";
  // En sık istek: "değişiklik var mı?" Kayıt ve liste aynıysa iki küçük sorguyla döner, sıraya girmez.
  if (known && knownUsers) {
    const head = await db().prepare("SELECT version FROM workspace WHERE id=?").bind(wsId(req)).first<any>();
    const rev = await usersRev();
    if (head && known === head.version && rev && rev === knownUsers)
      return json({ unchanged: true, version: head.version, usersRev: rev });
  }
  // Bütün çalışma alanını belleğe alan kısım sırayla (lib/sira.ts): bin kişi aynı anda yenilese de bellekte
  // en çok birkaç kopya olur (14 Aralık 2026, kurum kipinde 2 GB'ta OOM).
  return okumaSirasi.run(() => durum(req, u, known, knownUsers));
}

async function durum(req: Request, u: any, known: number, knownUsers: string) {
  const { rev, list: allUsers } = await usersWithRev();
  // İstemcinin listesi güncelse (aynı usersRev) liste yanıta konmaz; kayıt değişmiş olsa da.
  const listeGuncel = !!rev && rev === knownUsers;
  // Yönetici dışındaki roller kullanıcı adlarını görmez; seçim listeleri için ad ve rol yeterli.
  const visibleUsers = () =>
    u.role === "admin"
      ? allUsers
      : allUsers.map(({ username, mustChange, email, notify, ...rest }: any) =>
          rest.id === u.id
            ? { ...rest, email, notify }
            : // Ödül sorumlusu (İK) bordro listesi için kullanıcı adını (sicil) görür.
              u.role === "reward"
              ? { ...rest, username }
              : rest,
        );
  const usersOut = listeGuncel ? { usersRev: rev } : { users: visibleUsers(), ...(rev ? { usersRev: rev } : {}) };
  const head = await db()
    .prepare("SELECT version FROM workspace WHERE id=?")
    .bind(wsId(req))
    .first<any>();
  if (known && head && known === head.version)
    return json({
      unchanged: true,
      version: head.version,
      ...usersOut,
    });
  const ws = await alanDurumu(wsId(req), allUsers, rev);
  if (!ws) return json({ error: "Veri tabanına erişilemiyor." }, 503);
  // Önbellekteki durum paylaşılır (lib/alan.ts): burada hiçbir alanı değiştirilmez, yanıt yeni bir nesnedir.
  const state = ws.state;
  // Yan kayıtlar (ödül, devir) gizlemeden önce, tüm öneriler elimizdeyken hesaplanır (GH-009).
  const side = redactSideRecords(state, u);
  // Günlük bildirim işleri (gecikme hatırlatması, özet) uygulama kullanıldıkça kendiliğinden çalışır.
  try {
    await tick(
      state,
      String((env as any).APP_URL || new URL(req.url).origin).replace(
        /\/$/,
        "",
      ),
    );
  } catch (err) {
    console.error("Günlük bildirim hatası", err);
  }
  const proposals = state.proposals
    .filter((p: any) =>
      canSee(p, u, {
        users: allUsers,
        matrix: state.matrix,
        org: state.settings?.org,
      }),
    )
    .map((p: any) => ({
      // Anonim önerilerde önerenin kimliği yalnızca önerenin kendisine gider.
      ...endorseView(redactProposal(p, u.id, allUsers.find((x: any) => x.id === p.author)?.name), u.id),
      attachments: (p.attachments || []).map((a: any, i: number) => ({
        index: i,
        name: a.name,
        kind: a.kind || "",
        size: Math.round(((a.data || "").length * 3) / 4),
        type: (a.data || "").slice(5, (a.data || "").indexOf(";")),
      })),
    }));
  // Ödül kayıtları: ödül sorumlusu (İK) ve sistem yöneticisi hepsini, diğerleri yalnız kendilerine ait olanları görür.
  const rewards = ["admin", "reward"].includes(u.role)
    ? side.rewards
    : (side.rewards || []).filter((r) => r.recipients.some((x) => x.userId === u.id));
  const out = {
    ...state,
    proposals,
    audit: u.role === "admin" ? state.audit : [],
    rewards,
    transfers: side.transfers,
  };
  return json({ state: out, version: ws.version, ...usersOut });
}
