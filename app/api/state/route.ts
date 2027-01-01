import { arkada, json, baskaHesap, oturum, usersAt } from "../../../lib/server";
import { CLOSED, MANAGER_ROLES, canSee, redactSideRecords, sunulan, type Proposal, type User } from "../../../lib/model";
import { migrateState } from "../../../lib/migrate";
import { tick } from "../../../lib/outbox";
import { runSystem } from "../../../lib/system-command";
import { anonimOnerenler, loadChanges, loadDocs, loadState } from "../../../lib/store";
import { acilis, arsivOzeti, arsivSiniri, gorur, isBekleyen, kisaKayit, ve } from "../../../lib/veri/arsiv";
import { dizinGerek, dizinle } from "../../../lib/veri/benzer-dizin";
import { env } from "cloudflare:workers";
/** Çalışma alanını kullanıcının görme yetkisine göre süzerek döner.
 * - Ek dosyaların içeriği gönderilmez; yalnızca adı ve boyutu gider (içerik /api/attachment ile istenir).
 * - İstemci elindeki sürümü (?v=) gönderirse ve değişiklik yoksa kayıtlar tekrar gönderilmez.
 * - Arada yalnız öneriler ve geçmiş değiştiyse yalnız değişen öneriler gider (kısmi yenileme: delta).
 *   Bin kişi 30 sn'de bir sorarken her soruda bütün alanı okuyup göndermek belleği ve süreyi tüketiyordu (Aralık 2026). */
export async function GET(req: Request) {
  const on = await oturum(req);
  return baskaHesap(req, on.u) ?? durumYaniti(req, on);
}
/** on: isteğin sahibi, alanı ve sürümleri. İşlem (command) kaydettikten sonra aynı yanıtı bununla kurar; oturumu ve kullanıcı
 * listesini yeniden sormaz. islemSonrasi: günlük iş ve dizin ekranın 30 sn'lik yenilemesine bırakılır. */
export async function durumYaniti(req: Request, on: Awaited<ReturnType<typeof oturum>>, islemSonrasi = false) {
  const { u, ws, head, rev } = on;
  if (!u) return json({ error: "Oturum açın." }, 401);
  if (u.must_change) return json({ error: "Önce şifrenizi değiştirin." }, 403);
  const known = Number(new URL(req.url).searchParams.get("v"));
  // Kullanıcı listesi her yenilemede (30 sn'de bir) okunup gönderiliyordu: bin kişilik kurumda yanıt başına ~220 KB.
  // Artık listenin sürümü (uv) gönderilir; istemcinin elindeki sürüm aynıysa liste ne okunur ne gönderilir.
  // Görünen liste kişinin rolüne de bağlıdır; rol değişince de sürüm artar (10-14 Aralık 2026 kurum yük testi).
  const uv = String(rev);
  const listeGuncel = new URL(req.url).searchParams.get("uv") === uv;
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
  // Günlük işler (hatırlatma, izin geçişi) yalnız iş bekleyen önerilere bakar; kurumun alanında kapanmışlar okunmaz.
  const fullState = async () => {
    const secim = ws === "main" ? isBekleyen((await loadDocs(ws, ["settings"])).settings) : undefined;
    return migrateState((await loadState(ws, { secim, audit: secim ? false : undefined }))!.state, allUsers);
  };
  // Günlük işler yanıtı bekletmez: sonuçları zaten bir sonraki yenilemede görünür.
  // İzni bugün başlayanların işleri (kurum "müdürüne geçsin" dediyse) günde bir kez, aynı anda taşınır.
  const yanIsler = async (settings: any) => {
    if (islemSonrasi) return;
    await arkada(async () => {
      try {
        if ((await tick(fullState, appUrl)).ran) await runSystem(ws, { action: "applyLeaves" }, null, appUrl);
      } catch (err) {
        console.error("Günlük bildirim hatası", err);
      }
      await dizinIsle(ws, settings);
    });
  };
  const present = (p: any) => sunulan(p, u.id, allUsers);

  // Bütün ödülleri yalnız ödül sorumlusu (İK) ve yönetici görür; ötekiler için yalnız kendi ödülleri okunur.
  const odulKisi = ["admin", "reward"].includes(u.role) ? undefined : u.id;
  // Kısmi yenileme: istemcinin sürümünden sonra yalnız öneri ve geçmiş satırları değiştiyse.
  if (known && known < head) {
    const ch = await loadChanges(ws, known, odulKisi, ["settings", "matrix"]);
    if (ch) {
      const docs = ch.docs;
      const part = migrateState({ ...docs, matrix: docs.matrix || [], proposals: ch.proposals, audit: [] } as any, allUsers);
      const ctx = { users: allUsers, matrix: part.matrix, org: part.settings?.org };
      const visible: Proposal[] = [],
        hidden: string[] = [...ch.gone];
      for (const p of part.proposals)
        if (canSee(p, u as User, ctx)) visible.push(p);
        else hidden.push(p.id);
      // Elinde arşiv özeti olan istemci (s): eski bir kayıt değiştiyse özet de yenilenir.
      const sinir = new URL(req.url).searchParams.get("s");
      const ozet =
        sinir && ws === "main" && (ch.gone.length || part.proposals.some((p) => p.created < sinir))
          ? await arsivOzeti(sinir, gorur(u as User, { users: allUsers, matrix: part.matrix, settings: part.settings }), u.id, !odulKisi)
          : null;
      await yanIsler(docs.settings);
      return json({
        ...(ozet ? { arsiv: ozet } : {}),
        delta: true,
        version: ch.version,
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
  // Büyük kurum: kişinin gördüğü kapanmış öneri çoksa yalnız açık işler ve son dönem gelir; eskiler sayfa sayfa istenir
  // (/api/arsiv) ve sayıları özetten okunur (27 Aralık 2026).
  const g = ws === "main" ? await gorurKosulu(ws, u as User, allUsers) : null;
  const sinir = ws === "main" ? await arsivSiniri(g) : null;
  const loaded = await loadState(ws, {
    audit: u.role === "admin",
    odulKisi,
    odulAcik: !!sinir && !odulKisi,
    ...(sinir
      ? { secim: ve(acilis(sinir, (await loadDocs(ws, ["settings"])).settings, !odulKisi), g) }
      : g
        ? { secim: g }
        : { kisi: calisan ? u.id : undefined }),
  });
  if (!loaded) return json({ error: "Çalışma alanı bulunamadı." }, 404);
  // Bütün öneriler elde değil: önerenler ve günlük işin önerileri ayrıca okunur.
  const dar = calisan || !!g || !!sinir;
  const state = migrateState(loaded.state, allUsers);
  // Yan kayıtlar (ödül, devir) gizlemeden önce, tüm öneriler elimizdeyken hesaplanır (GH-009).
  // Süzülerek yüklenen durumda anonim önerilerin listesi ayrıca okunur (ödül kaydındaki önereni gizlemek için).
  const side = redactSideRecords(
    dar ? { ...state, proposals: (await anonimOnerenler(ws)) as any } : state,
    u,
  );
  // Günlük bildirim işleri (gecikme hatırlatması, özet) uygulama kullanıldıkça kendiliğinden çalışır.
  // Yanıt kurulurken durum süzülür: günlük iş çalışacaksa bütün alanı kendisi kurar.
  await yanIsler(state.settings);
  state.proposals = state.proposals
    .filter((p: any) =>
      canSee(p, u, {
        users: allUsers,
        matrix: state.matrix,
        org: state.settings?.org,
      }),
    )
    .map((p: any) => (sinir && CLOSED.includes(p.status) ? kisaKayit(present(p), u.id) : present(p)));
  if (sinir) state.arsiv = await arsivOzeti(sinir, g, u.id, !odulKisi);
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

const gorurKosulu = async (ws: string, u: User, users: any[]) => {
  if (u.role === "admin") return null;
  const docs = await loadDocs(ws, ["settings", "matrix"]);
  const s = migrateState({ ...docs, matrix: docs.matrix || [], proposals: [], audit: [] } as any, users);
  return gorur(u, { users, matrix: s.matrix, settings: s.settings });
};

/** Benzer öneri dizini kullanım sırasında azar azar ilerler: ilk kurulumda arama isteği beklemesin. */
async function dizinIsle(ws: string, settings: any) {
  try {
    if (await dizinGerek(ws)) await dizinle(settings?.synonyms || [], 0);
  } catch (err) {
    console.error("Benzer öneri dizini hatası", err); // Dizin sorunu ekranı bozmaz.
  }
}
