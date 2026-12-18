import {
  current,
  db,
  seed,
  password,
  hash,
  publicUser,
  json,
  cookie,
  sameOrigin,
  demoMode,
  edition,
  showcase,
  visitorScope,
  SetupError,
  scopeCookie,
} from "../../../lib/server";
import { SHOWCASE_ROLES, SHOWCASE_USERNAMES, ensureShowcaseUsers, ensureVisitorWorkspace } from "../../../lib/vitrin";
import { env } from "cloudflare:workers";
import { localeFrom } from "../../../lib/i18n";
/** Vitrinde öteki dildeki demoya bağlantı (IVME_ALT_DEMO_URL). Bağlantı metni o demonun dilindedir. */
function altDemo() {
  const url = String((env as any).IVME_ALT_DEMO_URL || "").trim();
  if (!/^https:\/\//.test(url)) return null;
  const lang = localeFrom((env as any).IVME_LANG) === "en" ? "tr" : "en";
  return { url, lang, label: lang === "en" ? "English demo with English sample data →" : "Türkçe örnek veriyle Türkçe demo →" };
}
/** Vitrin demosunda ortak ölçüm servisi (OLCUM_URL, OLCUM_PROJE). Şirket kurulumunda hiç gönderilmez. */
function olcum() {
  const url = String((env as any).OLCUM_URL || "").trim();
  const proje = String((env as any).OLCUM_PROJE || "").trim();
  return /^https:\/\/[a-z0-9.-]+$/i.test(url) && /^[a-z0-9-]{1,40}$/.test(proje) ? { url, proje } : null;
}
/**
 * Vitrin dışında (kurum kurulumu) ağ isteği göndermeyen "Geri bildirim ver" (public/geri-bildirim.js,
 * ysfdurak.com/sablonlar/geri-bildirim). IVME_GERI_BILDIRIM_ADRES kurumun adresine yönlendirir (GitHub ve geliştirici
 * adresi gizlenir), IVME_GERI_BILDIRIM=kapali düğmeyi kaldırır (null). Adres yalnız [A-Za-z0-9.@_+-] karakterleriyle.
 */
function geriBildirim() {
  if (String((env as any).IVME_GERI_BILDIRIM || "").trim() === "kapali") return null;
  const adres = String((env as any).IVME_GERI_BILDIRIM_ADRES || "").trim().replace(/[^A-Za-z0-9.@_+-]/g, "");
  return adres ? { adres } : {};
}
// Kullanıcı adının var olup olmadığı veya hesabın kilitli olduğu dışarıdan anlaşılmasın diye tek mesaj kullanılır.
const LOGIN_FAILED =
  "Kullanıcı adı veya şifre yanlış. Art arda 5 hatalı denemede hesap 5 dakika kilitlenir.";
export async function GET(req: Request) {
  try {
    await seed();
    const user = await current(req);
    return json({
      user: user ? publicUser(user) : null,
      demo: demoMode(),
      edition: edition(),
      ...(showcase() ? { showcase: SHOWCASE_ROLES, altDemo: altDemo(), olcum: olcum() } : { geriBildirim: geriBildirim() }),
    });
  } catch (e) {
    if (e instanceof SetupError) return json({ error: e.message }, 503);
    return json({ error: "Veri tabanına erişilemiyor." }, 503);
  }
}
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) return json({ error: "Geçersiz istek." }, 403);
    await seed();
    // Bozuk ya da nesne olmayan gövde istemci hatasıdır (400), sunucu hatası değil (gece ajanı, 14 Aralık 2026).
    const b: any = await req.json().catch(() => null);
    if (!b || typeof b !== "object" || Array.isArray(b)) return json({ error: "Geçersiz istek." }, 400);
    if (b.action === "logout") {
      const token = req.headers
        .get("cookie")
        ?.match(/(?:^|; )ivme_session=([^;]+)/)?.[1];
      if (token)
        await db()
          .prepare("DELETE FROM sessions WHERE token=?")
          .bind(await hash(token))
          .run();
      return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
    }
    if (b.action === "showcase") {
      // Vitrin demosu: rol düğmesiyle şifresiz giriş. Yalnız tanımlı örnek kullanıcılar.
      if (!showcase()) return json({ error: "Geçersiz istek." }, 403);
      const name = String(b.username || "");
      if (!SHOWCASE_USERNAMES.has(name))
        return json({ error: "Bu rol demoda yok." }, 400);
      await db()
        .prepare("UPDATE users SET active=1, must_change=0 WHERE username=?")
        .bind(name)
        .run();
      let u = await db()
        .prepare("SELECT * FROM users WHERE username=?")
        .bind(name)
        .first<any>();
      if (!u) {
        // Yayından sonra eklenen örnek kişi: gece sıfırlamasını beklemeden eklenir.
        await ensureShowcaseUsers();
        u = await db().prepare("SELECT * FROM users WHERE username=?").bind(name).first<any>();
      }
      if (!u)
        return json(
          {
            error:
              "Demo verisi hazırlanıyor, birkaç saniye sonra tekrar deneyin.",
          },
          503,
        );
      // Ziyaretçinin kendi çalışma alanı: aynı tarayıcı rol değiştirince aynı alanda kalır.
      const scope = visitorScope(req) || crypto.randomUUID();
      const space = await ensureVisitorWorkspace(scope, req.headers.get("cf-connecting-ip") || "");
      if (space === "full")
        return json({ error: "Canlı demo şu an çok yoğun; yeni deneme alanı açılamıyor. Biraz sonra tekrar deneyin." }, 503);
      const token = crypto.randomUUID() + crypto.randomUUID();
      await db()
        .prepare("INSERT INTO sessions (token,user_id,expires) VALUES (?,?,?)")
        .bind(await hash(token), u.id, Date.now() + 43200000)
        .run();
      const headers = new Headers({ "Cache-Control": "no-store" });
      headers.append("Set-Cookie", cookie(token));
      headers.append("Set-Cookie", scopeCookie(scope));
      return Response.json({ user: publicUser(u) }, { status: 200, headers });
    }
    if (b.action === "password") {
      if (showcase())
        return json({ error: "Demoda şifre değiştirilemez." }, 400);
      const u = await current(req);
      if (!u) return json({ error: "Oturum açın." }, 401);
      if (!b.password || b.password.length < 10 || b.password === "Kaizen123!")
        return json(
          {
            error:
              "Başlangıç şifresinden farklı, en az 10 karakterlik şifre belirleyin.",
          },
          400,
        );
      if (
        (await password(
          String(b.oldPassword || ""),
          u.password.split(":")[0],
        )) !== u.password
      )
        return json({ error: "Mevcut şifre yanlış." }, 400);
      const p = await password(b.password);
      await db().batch([
        db()
          .prepare("UPDATE users SET password=?, must_change=0 WHERE id=?")
          .bind(p, u.id),
        db().prepare("DELETE FROM sessions WHERE user_id=?").bind(u.id),
      ]);
      const token = crypto.randomUUID() + crypto.randomUUID();
      await db()
        .prepare("INSERT INTO sessions (token,user_id,expires) VALUES (?,?,?)")
        .bind(await hash(token), u.id, Date.now() + 43200000)
        .run();
      return json({ user: publicUser({ ...u, must_change: 0 }) }, 200, {
        "Set-Cookie": cookie(token),
      });
    }
    const u = await db()
      .prepare("SELECT * FROM users WHERE username=? AND active=1")
      .bind(String(b.username || "").toLowerCase())
      .first<any>();
    // Kullanıcı yoksa ya da kilitliyse de aynı süre harcanır: yanıt süresi hesabın varlığını ele vermesin.
    const usable = u && u.locked_until <= Date.now();
    const computed = await password(String(b.password || ""), usable ? u.password.split(":")[0] : "yok");
    if (!usable) return json({ error: LOGIN_FAILED }, 401);
    if (computed !== u.password) {
      // Sayaç veritabanında tek adımda artar. Okunan değere 1 ekleyip yazmak, aynı anda gönderilen onlarca denemeyi tek
      // deneme sayıyordu (güvenlik turu, 17 Aralık 2026). Süresi dolmuş kilitten sonra sayaç 1'den başlar.
      const now = Date.now();
      const next = "CASE WHEN locked_until>0 AND locked_until<=? THEN 1 ELSE failures+1 END";
      await db()
        .prepare(`UPDATE users SET failures=${next}, locked_until=CASE WHEN ${next}>=5 THEN ? ELSE 0 END WHERE id=?`)
        .bind(now, now, now + 300000, u.id)
        .run();
      return json({ error: LOGIN_FAILED }, 401);
    }
    // Doğru şifre de yalnız hesap o an kilitli değilse geçer (şifre hesaplanırken eşzamanlı denemeler kilitlemiş olabilir).
    const opened = await db()
      .prepare("UPDATE users SET failures=0,locked_until=0 WHERE id=? AND locked_until<=?")
      .bind(u.id, Date.now())
      .run();
    if (!opened.meta.changes) return json({ error: LOGIN_FAILED }, 401);
    // Süresi dolmuş oturum satırları birikmesin (şirket kurulumunda gece sıfırlaması yok).
    await db().prepare("DELETE FROM sessions WHERE expires<?").bind(Date.now()).run();
    const token = crypto.randomUUID() + crypto.randomUUID();
    await db()
      .prepare("INSERT INTO sessions (token,user_id,expires) VALUES (?,?,?)")
      .bind(await hash(token), u.id, Date.now() + 43200000)
      .run();
    return json({ user: publicUser(u) }, 200, { "Set-Cookie": cookie(token) });
  } catch (e) {
    if (e instanceof SetupError) return json({ error: e.message }, 503);
    return json({ error: "İşlem tamamlanamadı. Tekrar deneyin." }, 500);
  }
}
