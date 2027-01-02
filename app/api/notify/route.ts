import { translate as tr } from "../../../lib/i18n";
import { loadDocs, loadState } from "../../../lib/store";
import { isBekleyen } from "../../../lib/veri/arsiv";
import { baskaHesap, current, db, json, sameOrigin, showcase, users } from "../../../lib/server";
import { migrateState } from "../../../lib/migrate";
import { graphOturumunuUnut, providerInfo } from "../../../lib/mailer";
import { epostaGorunum, epostaKaydet } from "../../../lib/kurulum";
import { enqueue, processOutbox, recentOutbox, tick, ensureSchema } from "../../../lib/outbox";
import { renderEmail } from "../../../lib/notify";
import { runSystem } from "../../../lib/system-command";
import { env } from "cloudflare:workers";
/** E-posta bildirim yönetimi.
 * GET  (yönetici): sağlayıcı durumu ve son e-postalar (giden kutusu).
 * POST {action:"test"} (yönetici): yöneticinin kendi adresine test e-postası.
 * POST {action:"run"}: günlük işleri hemen çalıştırır. Yönetici oturumu ya da X-Ivme-Cron başlığında
 *      NOTIFY_CRON_SECRET ile dış zamanlayıcıdan (cron, Power Automate) çağrılabilir.
 * POST {action:"retry"} (yönetici): başarısız e-postaları yeniden kuyruğa alır.
 * POST {action:"ayar", provider, …} (yönetici, vitrin dışı): uygulamadan e-posta ayarı (lib/kurulum.ts → epostaKaydet).
 *      Sunucu ayarı (EMAIL_PROVIDER) varsa o geçerlidir; gizli değerler yanıtta hiç dönmez. */
const appUrl = (req: Request) => String((env as any).APP_URL || new URL(req.url).origin).replace(/\/$/, "");
export async function GET(req: Request) {
  const u = await current(req);
  const baska = baskaHesap(req, u);
  if (baska) return baska;
  if (!u || u.role !== "admin") return json({ error: "Yetkiniz yok." }, 403);
  const provider = await providerInfo();
  return json({
    provider,
    // Uygulamadan ayar: vitrinde ve sunucu ayarı varken yok.
    ayar: !showcase() && provider.kaynak !== "sunucu" ? await epostaGorunum() : null,
    ...(await recentOutbox(40)),
    cron: !!(env as any).NOTIFY_CRON_SECRET,
  });
}
export async function POST(req: Request) {
  const b: any = (await req.json().catch(() => null)) ?? {}; // gövde "null" da boş sayılır
  const secret = (env as any).NOTIFY_CRON_SECRET;
  const viaCron = b.action === "run" && secret && req.headers.get("x-ivme-cron") === secret;
  const u = viaCron ? null : await current(req);
  const baska = baskaHesap(req, u);
  if (baska) return baska;
  if (!viaCron && (!sameOrigin(req) || !u || u.role !== "admin")) return json({ error: "Yetkiniz yok." }, 403);
  await ensureSchema();
  if (b.action === "test") {
    const me: any = await db().prepare("SELECT id,email FROM users WHERE id=?").bind(u.id).first();
    if (!me?.email) return json({ error: "Önce Kullanıcılar sayfasından kendi e-posta adresini gir." }, 400);
    const { html, text } = renderEmail("Test e-postası", ["İvme e-posta bildirimleri çalışıyor.", "Sağlayıcı: " + (await providerInfo()).detail], { url: appUrl(req), label: "İvme'yi aç" });
    await enqueue([{ userId: me.id, email: me.email, subject: tr("[İvme] Test e-postası"), html, text, eventKey: "test" }]);
    const r = await processOutbox(5);
    return json({ ok: true, ...r, provider: await providerInfo() });
  }
  if (b.action === "ayar") {
    if (viaCron || showcase()) return json({ error: "Yetkiniz yok." }, 403);
    if ((await providerInfo()).kaynak === "sunucu") return json({ error: "E-posta ayarı sunucudan (EMAIL_PROVIDER) geliyor; değiştirmek için sunucu ayarını düzenleyin." }, 400);
    try {
      await epostaKaydet(b);
    } catch (err: any) {
      return json({ error: err.message || "Kaydedilemedi." }, 400);
    }
    graphOturumunuUnut();
    return json({ ok: true, provider: await providerInfo(), ayar: await epostaGorunum() });
  }
  if (b.action === "retry") {
    await db().prepare("UPDATE outbox SET status='retry', attempts=0 WHERE status='failed'").run();
    return json({ ok: true, ...(await processOutbox(30)) });
  }
  if (b.action === "run") {
    // İzni bugün başlayanların işleri burada da taşınır. Günlük iş bugünü "yapıldı" diye işaretler; ekran açılışındaki
    // taşıma (app/api/state) o günü atlar, sabah görevi kurulu kurumda iş izindeki kişide kalırdı (kör test, 29 Aralık 2026).
    // Hatırlatmalardan önce: gecikme e-postası izindekine değil işi devralana gitsin.
    await runSystem("main", { action: "applyLeaves" }, null, appUrl(req));
    const loaded = await loadState("main", { secim: isBekleyen((await loadDocs("main", ["settings"])).settings), audit: false });
    if (!loaded) return json({ error: "Çalışma alanı bulunamadı." }, 404);
    const state = migrateState(loaded.state, await users());
    return json({ ok: true, ...(await tick(state, appUrl(req), true)) });
  }
  return json({ error: "Geçersiz işlem." }, 400);
}
