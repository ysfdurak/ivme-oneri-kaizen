import { current, json, usersAt, usersRev, wsId } from "../../../lib/server";
import { MANAGER_ROLES, canSee, endorseView, redactProposal, redactSideRecords, type Proposal, type User } from "../../../lib/model";
import { migrateState } from "../../../lib/migrate";
import { tick } from "../../../lib/outbox";
import { runSystem } from "../../../lib/system-command";
import { anonimOnerenler, headVersion, loadChanges, loadDocs, loadState } from "../../../lib/store";
import { env } from "cloudflare:workers";
/** Çalışma alanını kullanıcının görme yetkisine göre süzerek döner.
 * - Ek dosyaların içeriği gönderilmez; yalnızca adı ve boyutu gider (içerik /api/attachment ile istenir).
 * - İstemci elindeki sürümü (?v=) gönderirse ve değişiklik yoksa kayıtlar tekrar gönderilmez.
 * - Arada yalnız öneriler ve geçmiş değiştiyse yalnız değişen öneriler gider (kısmi yenileme: delta).
 *   Bin kişi 30 sn'de bir sorarken her soruda bütün alanı okuyup göndermek belleği ve süreyi tüketiyordu (Aralık 2026). */
export async function GET(req: Request) {
  const u = await current(req);
  if (!u) return json({ error: "Oturum açın." }, 401);
  if (u.must_change) return json({ error: "Önce şifrenizi değiştirin." }, 403);
  const ws = wsId(req);
  const known = Number(new URL(req.url).searchParams.get("v"));
  // Kullanıcı listesi her yenilemede (30 sn'de bir) okunup gönderiliyordu: bin kişilik kurumda yanıt başına ~220 KB.
  // Artık listenin sürümü (uv) gönderilir; istemcinin elindeki sürüm aynıysa liste ne okunur ne gönderilir.
  // Görünen liste kişinin rolüne de bağlıdır; rol değişince de sürüm artar (10-14 Aralık 2026 kurum yük testi).
  const rev = await usersRev();
  const uv = String(rev);
  const listeGuncel = new URL(req.url).searchParams.get("uv") === uv;
  const head = await headVersion(ws);
  if (head === null) return json({ error: "Çalışma alanı bulunamadı." }, 404);
  if (known && known === head && listeGuncel) return json({ unchanged: true, version: head, uv });
  const allUsers = await usersAt(rev);
  // Yönetici dışındaki roller kullanıcı adlarını görmez; seçim listeleri için ad ve rol yeterli.
  const visibleUsers =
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
  const kisiler = listeGuncel ? { uv } : { uv, users: visibleUsers };
  if (known && known === head)
    return json({
      unchanged: true,
      version: head,
      ...kisiler,
    });
  const appUrl = String((env as any).APP_URL || new URL(req.url).origin).replace(/\/$/, "");
  const fullState = async () => migrateState((await loadState(ws))!.state, allUsers);
  const present = (p: any) => ({
    // Anonim önerilerde önerenin kimliği yalnızca önerenin kendisine gider.
    ...endorseView(redactProposal(p, u.id, allUsers.find((x: any) => x.id === p.author)?.name), u.id),
    attachments: (p.attachments || []).map((a: any, i: number) => ({
      index: i,
      name: a.name,
      kind: a.kind || "",
      size: Math.round(((a.data || "").length * 3) / 4),
      type: (a.data || "").slice(5, (a.data || "").indexOf(";")),
    })),
  });

  // Bütün ödülleri yalnız ödül sorumlusu (İK) ve yönetici görür; ötekiler için yalnız kendi ödülleri okunur.
  const odulKisi = ["admin", "reward"].includes(u.role) ? undefined : u.id;
  // Kısmi yenileme: istemcinin sürümünden sonra yalnız öneri ve geçmiş satırları değiştiyse.
  if (known && known < head) {
    const ch = await loadChanges(ws, known, odulKisi);
    if (ch) {
      const docs = await loadDocs(ws, ["settings", "matrix"]);
      const part = migrateState({ ...docs, matrix: docs.matrix || [], proposals: ch.proposals, audit: [] } as any, allUsers);
      const ctx = { users: allUsers, matrix: part.matrix, org: part.settings?.org };
      const visible: Proposal[] = [],
        hidden: string[] = [...ch.gone];
      for (const p of part.proposals)
        if (canSee(p, u as User, ctx)) visible.push(p);
        else hidden.push(p.id);
      try {
        if ((await tick(fullState, appUrl)).ran) await runSystem(ws, { action: "applyLeaves" }, null, appUrl);
      } catch (err) {
        console.error("Günlük bildirim hatası", err);
      }
      return json({
        delta: true,
        version: head,
        ...kisiler,
        proposals: visible.map(present),
        // Silinen ya da artık görmediği öneriler istemcinin listesinden çıkar.
        removed: hidden,
        audit: u.role === "admin" ? ch.audit : [],
      });
    }
  }

  // Çalışan (yönetici, müdür, ödül sorumlusu değil) yalnız kimliğinin geçtiği önerileri görebilir: yalnız onlar okunur.
  const calisan = u.role !== "admin" && u.role !== "reward" && !MANAGER_ROLES.includes(u.role);
  const loaded = await loadState(ws, { audit: u.role === "admin", kisi: calisan ? u.id : undefined, odulKisi });
  if (!loaded) return json({ error: "Çalışma alanı bulunamadı." }, 404);
  const state = migrateState(loaded.state, allUsers);
  // Yan kayıtlar (ödül, devir) gizlemeden önce, tüm öneriler elimizdeyken hesaplanır (GH-009).
  // Süzülerek yüklenen durumda anonim önerilerin listesi ayrıca okunur (ödül kaydındaki önereni gizlemek için).
  const side = redactSideRecords(
    calisan ? { ...state, proposals: (await anonimOnerenler(ws)) as any } : state,
    u,
  );
  // Günlük bildirim işleri (gecikme hatırlatması, özet) uygulama kullanıldıkça kendiliğinden çalışır.
  // Süzülmüş durum bütün önerileri içermez: günlük iş çalışacaksa bütün alan ayrıca kurulur.
  try {
    // İzni bugün başlayanların işleri (kurum "müdürüne geçsin" dediyse) günde bir kez, aynı anda taşınır.
    if ((await tick(calisan ? fullState : state, appUrl)).ran) await runSystem(ws, { action: "applyLeaves" }, null, appUrl);
  } catch (err) {
    console.error("Günlük bildirim hatası", err);
  }
  state.proposals = state.proposals
    .filter((p: any) =>
      canSee(p, u, {
        users: allUsers,
        matrix: state.matrix,
        org: state.settings?.org,
      }),
    )
    .map(present);
  if (u.role !== "admin") state.audit = [];
  state.rewards = side.rewards;
  state.transfers = side.transfers;
  // Ödül kayıtları: ödül sorumlusu (İK) ve sistem yöneticisi hepsini, diğerleri yalnız kendilerine ait olanları görür.
  if (!["admin", "reward"].includes(u.role))
    state.rewards = (state.rewards || []).filter((r) =>
      r.recipients.some((x) => x.userId === u.id),
    );
  return json({ state, version: loaded.version, ...kisiler });
}

