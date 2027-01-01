import { durumYaniti } from "../state/route";
import {
  baskaHesap,
  db,
  json,
  oturum,
  users,
  usersAt,
  password,
  tempPassword,
  sameOrigin,
  edition, showcase } from "../../../lib/server";
import { hesabiAc } from "../../../lib/giris-siniri";
import { applyCommand, okunacakOneriler } from "../../../lib/workflow";
import { runSystem } from "../../../lib/system-command";
import { isSampleKey, planImport } from "../../../lib/proposal-import";
import { getLocale, localeFrom } from "../../../lib/i18n";
import { gonderilmis, gonderimAnahtari, loadDocs, loadState, maxOneriNo, odulunOnerisi, reserveNumber, saveChanges } from "../../../lib/store";
import { migrateState } from "../../../lib/migrate";
import { ROLES, gorunen } from "../../../lib/model";
import { ensureTokenSchema } from "../../../lib/tokens";
import { ensureSchema, notifyEvents } from "../../../lib/outbox";
import { env } from "cloudflare:workers";
import { adAnahtari } from "../../../lib/ortak-metin.mjs";
import { epostaMi } from "../../../lib/eposta";
const appUrl = (req: Request) =>
  String((env as any).APP_URL || new URL(req.url).origin).replace(/\/$/, "");
/** Ödül kararı yalnız ödülün önerisini ve o önerinin ödüllerini okur. */
async function odulOnerisi(ws: string, b: any) {
  if (b.action !== "rewardDecide" && b.action !== "rewardPaid") return null;
  const pid = await odulunOnerisi(ws, String(b.rewardId || ""));
  return pid ? { ids: [pid] } : null;
}
/** Düzenle formundaki alanlar ve ekrandaki adları. Müdürlük de karşılaştırılır: direktör ve genel müdürde departmandan gelmez, ayrı seçilir. */
const KISI_ALANLARI = { username: "Kullanıcı adı", name: "Ad soyad", department: "Departman", directorate: "Müdürlük / direktörlük", role: "Rol", manager: "Yöneticisi", active: "Hesap aktif", email: "E-posta" };
/** Form, açıldığı andaki kaydı (gorulen) da gönderir. Yöneticinin dokunmadığı alan formdan değil güncel kayıttan yazılır:
 * açık kalmış eski form, bu arada pasife alınan kişiyi yeniden aktif edemez, rolünü ya da yöneticisini geri çeviremez.
 * Dokunduğu alanı başkası da değiştirdiyse alanın adı döner. gorulen göndermeyen eski sekme eskisi gibi kaydeder. */
function bayatFormuBirlestir(b: any, simdi: any): string[] {
  const oku = (k: string, x: any) => (k === "active" ? !!x.active : String(x[k] ?? "").trim());
  const cakisan: string[] = [];
  for (const [k, ad] of Object.entries(KISI_ALANLARI)) {
    const ilk = oku(k, b.gorulen),
      istenen = oku(k, b),
      guncel = oku(k, simdi);
    if (istenen === ilk) {
      b[k] = guncel;
    } else if (guncel !== ilk && guncel !== istenen) cakisan.push(ad);
  }
  return cakisan;
}

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) return json({ error: "Geçersiz istek." }, 403);
    const on = await oturum(req);
    const { u, ws } = on;
    const baska = baskaHesap(req, u);
    if (baska) return baska;
    if (!u) return json({ error: "Oturum açın." }, 401);
    if (u.must_change) return json({ error: "Şifrenizi değiştirin." }, 403);
    const raw = await req.text();
    // Karakter değil bayt: Türkçe harfler UTF-8'de 2 bayttır.
    if (new TextEncoder().encode(raw).length > 2300000)
      return json({ error: "Dosya boyutu sınırı aşıldı." }, 400);
    let b: any;
    try {
      b = JSON.parse(raw);
    } catch {
      b = null;
    }
    // Bozuk gövde istemci hatasıdır (400), 500 değil (gece ajanı, 14 Aralık 2026).
    if (!b || typeof b !== "object" || Array.isArray(b)) return json({ error: "Geçersiz istek." }, 400);
    await ensureSchema();
    // Liste sürümü oturumla birlikte okundu; değişmediyse bellekten gelir. İşlem kendi kopyasında çalışır.
    const us = (await usersAt(on.rev)).map((x: any) => ({ ...x }));
    // Vitrin: kullanıcı tabloları bütün ziyaretçiler için ortaktır; kişi ekleme, düzenleme, aktarım, şifre ve
    // bildirim tercihi gibi kullanıcı kaydını değiştiren işlemler demoda kapalıdır (yazılan ad başkasına görünmesin).
    if (
      showcase() &&
      ["myPrefs", "importUsers", "importProposals", "resetPassword", "user", "deleteImported"].includes(b.action)
    )
      return json(
        { error: "Canlı demoda kullanıcı tanımları ve aktarım kapalı. Kendi kurulumunda kullanılabilir." },
        400,
      );
    if (b.action === "myPrefs") {
      // Kişinin kendi bildirim tercihi: anında, günlük özet veya kapalı.
      if (!["instant", "digest", "off"].includes(b.notify))
        return json({ error: "Geçersiz tercih." }, 400);
      await db()
        .prepare("UPDATE users SET notify=? WHERE id=?")
        .bind(b.notify, u.id)
        .run();
      return json({ ok: true });
    }
    if (b.action === "importUsers") return await importUsers(b, u, us);
    if (b.action === "importProposals") return await importProposals(b, u, us);
    if (b.action === "aiSettings" && edition() !== "ai")
      return json(
        {
          error:
            "Bu kurulumda yapay zekâ (MCP) erişimi BT tarafından kilitlendi.",
        },
        400,
      );
    if (b.action === "resetPassword") {
      // Yönetici, şifresini unutan kişiye yeni geçici şifre verir; kişi ilk girişte yenisini belirler, kilit kalkar.
      if (u.role !== "admin") return json({ error: "Yetkiniz yok." }, 403);
      const t = us.find((x) => x.id === b.userId);
      if (!t) return json({ error: "Kullanıcı bulunamadı." }, 404);
      if (t.id === u.id)
        return json({ error: "Kendi şifreni sıfırlayamazsın; başka bir yönetici sıfırlayabilir." }, 400);
      if (!t.active) return json({ error: "Pasif kullanıcının şifresi sıfırlanamaz." }, 400);
      const temp = tempPassword();
      await db().batch([
        db()
          .prepare("UPDATE users SET password=?,must_change=1,failures=0,locked_until=0 WHERE id=?")
          .bind(await password(temp), t.id),
        db().prepare("DELETE FROM sessions WHERE user_id=?").bind(t.id),
      ]);
      // Şifre sıfırlama giriş beklemesini de kaldırır (yönetici "kilidi açar"; 19 Aralık 2026 kararı)
      await hesabiAc(String(t.username || "").toLowerCase());
      return json({ ok: true, temp: { name: t.name, username: t.username, password: temp } });
    }
    if (b.action === "user") {
      if (u.role !== "admin") return json({ error: "Yetkiniz yok." }, 403);
      const eskiKayit = b.userId ? us.find((x) => x.id === b.userId) : null;
      if (eskiKayit && b.gorulen && typeof b.gorulen === "object") {
        const cakisan = bayatFormuBirlestir(b, eskiKayit);
        if (cakisan.length)
          return json(
            { error: `Bu kişiyi sen formu açtıktan sonra başkası değiştirdi (${cakisan.join(" · ")}). Hiçbir şey kaydedilmedi; pencereyi kapatıp Düzenle'yi yeniden aç.` },
            409,
          );
      }
      if (
        !/^[a-z0-9._-]{3,40}$/.test(b.username) ||
        !gorunen(b.name) ||
        !gorunen(b.department) ||
        !gorunen(b.directorate) ||
        !ROLES[b.role]
      )
        return json({ error: "Kullanıcı bilgilerini tamamlayın." }, 400);
      b.email = String(b.email || "")
        .trim()
        .toLowerCase();
      if (b.email && b.email !== eskiKayit?.email && !epostaMi(b.email))
        return json({ error: "Geçerli bir e-posta adresi yazın." }, 400);
      if (
        b.email &&
        us.some((x: any) => x.email === b.email && x.id !== b.userId)
      )
        return json(
          { error: "Bu e-posta başka bir kullanıcıda kayıtlı." },
          400,
        );
      // Departman/birim Tanımlar'daki listeden seçilmeli; müdürlük departmandan otomatik gelir.
      // Pasife alma serbesttir: açık işler kişide kalır, Kullanıcılar sayfasından istenince devredilir.
      {
        const org = migrateState({ ...(await loadDocs(ws, ["settings"])), proposals: [] } as any, us).settings!.org!;
        if (b.role === "director") {
          if (
            !org.levels.division ||
            !org.divisions.some((d) => d.name === b.directorate)
          )
            return json(
              { error: "Direktör için tanımlı bir direktörlük seçin." },
              400,
            );
        } else if (b.role === "gm") {
          if (!org.levels.group || !org.groups.includes(b.directorate))
            return json(
              { error: "Genel müdür için tanımlı bir genel müdürlük seçin." },
              400,
            );
        } else {
          const dept = org.departments.find((d) => d.name === b.department);
          if (!dept)
            return json(
              { error: "Departmanı Tanımlar'daki listeden seçin." },
              400,
            );
          b.directorate = dept.directorate;
        }
      }
      if (b.manager && !us.some((x) => x.id === b.manager && x.active))
        return json({ error: "Geçerli yönetici seçin." }, 400);
      if (us.some((x) => x.username === b.username && x.id !== b.userId))
        return json({ error: "Kullanıcı adı kullanımda." }, 400);
      if (b.userId) {
        const old = us.find((x) => x.id === b.userId);
        if (!old) return json({ error: "Kullanıcı bulunamadı." }, 404);
        if (b.manager === b.userId)
          return json({ error: "Kişi kendi yöneticisi olamaz." }, 400);
        if (b.userId === u.id && (b.role !== "admin" || b.active === false))
          return json(
            { error: "Kendi yönetici yetkinizi kaldıramazsınız." },
            400,
          );
        // Son koşul: okunduğu andan beri kayıt değişmediyse yaz (aynı anda gelen iki kayıt birbirini ezmesin).
        const yazma = await db()
          .prepare(
            "UPDATE users SET username=?,name=?,department=?,directorate=?,role=?,manager=?,active=?,email=? WHERE id=? AND username=? AND name=? AND department=? AND directorate=? AND role=? AND COALESCE(manager,'')=? AND active=? AND COALESCE(email,'')=?",
          )
          .bind(
            b.username,
            b.name,
            b.department,
            b.directorate,
            b.role,
            b.manager || "",
            b.active === false ? 0 : 1,
            b.email || null,
            b.userId,
            old.username,
            old.name,
            old.department,
            old.directorate,
            old.role,
            old.manager || "",
            old.active,
            old.email,
          )
          .run();
        if (!yazma.meta.changes)
          return json({ error: "Bu kişiyi az önce başkası değiştirdi. Hiçbir şey kaydedilmedi; pencereyi kapatıp Düzenle'yi yeniden aç." }, 409);
        if (b.active === false) {
          // Pasife alma oturumları ve kişisel MCP anahtarlarını siler (Tur 2, 19 Aralık 2026): yalnız askıya alınıyorlardı,
          // kişi yeniden aktif edilince eski (belki çalınmış cihazdaki) oturum kendiliğinden geri geliyordu.
          await db().prepare("DELETE FROM sessions WHERE user_id=?").bind(b.userId).run();
          await ensureTokenSchema();
          await db().prepare("DELETE FROM api_tokens WHERE user_id=?").bind(b.userId).run();
        }
        const ayniAdli = us
          .filter((x) => x.active && x.id !== old.id && [old.name, b.name].some((ad) => adAnahtari(ad) === adAnahtari(x.name)))
          .map((x) => x.username);
        if (old.active && b.active === false)
          return json({
            ok: true,
            // Yazılamazsa null: hesap yine pasiftir, Kullanıcılar sayfasındaki "açık iş var" uyarısı kalır.
            released: await runSystem(ws, { action: "releaseUser", from: b.userId }, u, appUrl(req)),
            // Kişinin ikinci hesabı olabilir: kapatılmaz, yöneticiye söylenir (adı aynı başka biri de olabilir).
            ...(ayniAdli.length ? { ayniAdli } : {}),
          });
      } else {
        // Yeni hesap: tek kullanımlık geçici şifre. Yalnız bu yanıtta yöneticiye döner, hiçbir yerde saklanmaz (yalnız özeti).
        const temp = tempPassword();
        await db()
          .prepare(
            "INSERT INTO users (id,username,name,department,directorate,role,manager,password,must_change,active,failures,locked_until,email) VALUES (?,?,?,?,?,?,?,?,1,1,0,0,?)",
          )
          .bind(
            crypto.randomUUID(),
            b.username,
            b.name,
            b.department,
            b.directorate,
            b.role,
            b.manager || "",
            await password(temp),
            b.email || null,
          )
          .run();
        return json({ ok: true, temp: { name: b.name, username: b.username, password: temp } });
      }
      return json({ ok: true });
    }
    // Eşzamanlılık: Kullanıcının gördüğü sürümden sonra yalnızca BAŞKA öneriler değiştiyse işlem
    // güncel veri üzerine uygulanır. İşlem yapılan önerinin kendisi değiştiyse 409 döner.
    // Öneri dışı işlemler (tanımlar, matris, birim, toplu devir) yalnız öneri dışı parçalar (ayar, matris, ödül,
    // devir …) kullanıcının gördüğünden sonra değiştiyse eskidir: bin kişi öneri yazarken yönetici tanım
    // kaydedebilsin (Aralık 2026, satır bazlı depolama). Yazma satır başına kilitlidir (lib/store.ts).
    const conflict = {
      error:
        "Başka bir kullanıcı bu kaydı güncelledi. Liste yenilendi; işleminizi tekrar yapın.",
    };
    const yenile = typeof b.yenile === "string" ? b.yenile : null;
    delete b.yenile;
    delete b._no; // sıra numarasını yalnız sunucu verir
    const anahtar = b.action === "create" ? gonderimAnahtari(b.gonderim) : "";
    delete b.gonderim;
    for (let attempt = 0; attempt < 3; attempt++) {
      // Yeni öneri var olan önerilerin hiçbirine dokunmaz: öneriler okunmaz, yalnız tanımlar (bölüm, sınıf, kampanya).
      // Önceden her yeni öneri bütün önerileri okuyup çözümlüyor ve yeniden yazıp karşılaştırıyordu: 3 000 öneride
      // ~180 ms, tek iş parçacıklı kurum kurulumunda kuyruğun asıl nedeni (14 Aralık 2026 yük testi).
      const yeni = b.action === "create";
      // Yanıtı yolda kaybolan gönderim yinelenince aynı öneri ikinci kez açılmaz.
      // Tek öneriye dokunan işlem yalnız o öneriyi okur (IVM-04): bellek ve süre öneri sayısıyla büyümesin.
      const [onceki, loaded, enBuyukNo] = await Promise.all([
        anahtar ? gonderilmis(ws, u.id, anahtar) : null,
        yeni
          ? loadState(ws, { oneriler: false, audit: false })
          : odulOnerisi(ws, b).then((odul) => loadState(ws, { yalniz: odul ?? okunacakOneriler(b) })),
        yeni && !b._no ? maxOneriNo(ws) : 0,
      ]);
      if (onceki) return json({ ok: true, id: onceki, tekrar: true });
      if (!loaded) return json({ error: "Çalışma alanı bulunamadı." }, 404);
      const s = migrateState(loaded.state, us);
      if (yeni && !b._no) b._no = await reserveNumber(ws, enBuyukNo + 1);
      if (b.version !== loaded.version) {
        const target = b.id
          ? s.proposals.find((p: any) => p.id === b.id)
          : null;
        // Yeni öneri var olan hiçbir kaydı değiştirmez; arada başka öneriler değişmiş olması onu eskitmez.
        // Ödül kararında kararın verildiği ödül de eskimiş olabilir; başka önerinin ödülü değiştiyse eskimez.
        const odulKarari = b.action === "rewardDecide" || b.action === "rewardPaid";
        const docsChanged =
          [...loaded.snap.d.values()].some((x) => x.rev > b.version) ||
          (odulKarari && (loaded.snap.r.get(String(b.rewardId))?.rev || 0) > b.version);
        const stale =
          b.action === "create"
            ? false
            : b.id
              ? !target || (target.rev || 0) > b.version
              : docsChanged;
        if (stale || typeof b.version !== "number") return json(conflict, 409);
      }
      const id = applyCommand(s, b, { ...u, mustChange: u.must_change }, us);
      // Bildirim olayları kayda yazılmaz; yazma başarılı olursa e-postaya çevrilir.
      const events = (s as any)._events || [];
      delete (s as any)._events;
      // Yalnız değişen satırlar yazılır; okunduğundan beri aynı satırı başkası değiştirdiyse ok=false → yeniden dene.
      const r = await saveChanges(
        ws,
        loaded.snap,
        s,
        anahtar && typeof id === "string" ? { kisi: u.id, anahtar, id } : undefined,
      );
      if (r.ok) {
        // Departmanın bağlı olduğu müdürlük değiştiyse kullanıcı kayıtları da güncellenir.
        // Geri alınan aktarımın açtığı pasif kullanıcılar, başka hiçbir kayıtta geçmiyorsa silinir.
        if (b.action === "deleteImported") {
          // Paket kaydının kendisi hariç: öneriler, ödüller, matris ve devirlerde geçiyor mu?
          const data = JSON.stringify([
            s.proposals,
            s.rewards,
            s.matrix,
            s.transfers,
          ]);
          for (const uid of (id as any)?.userCandidates || [])
            if (!data.includes('"' + uid + '"'))
              await db()
                .prepare("DELETE FROM users WHERE id=? AND active=0")
                .bind(uid)
                .run();
        }
        if (b.action === "defineOrg" && !showcase())
          for (const d of s.settings?.org?.departments || [])
            await db()
              .prepare(
                "UPDATE users SET directorate=? WHERE department=? AND role NOT IN ('director','gm')",
              )
              .bind(d.directorate, d.name)
              .run();
        try {
          await notifyEvents(events, s, appUrl(req), us as any);
        } catch (err) {
          console.error("Bildirim hatası", err); // E-posta sorunu işlemi asla bozmaz.
        }
        // Ekranın hemen ardından soracağı durum aynı yanıtta gider. Okunamazsa işlem yine başarılıdır, ekran kendisi sorar.
        let durum: any;
        if (yenile !== null)
          try {
            // Kullanıcı kayıtlarını değiştiren işlemden sonra liste sürümü yeniden okunur.
            const kisiDegisti = b.action === "defineOrg" || b.action === "deleteImported";
            const d = await durumYaniti(
              new Request(new URL("/api/state?" + yenile, req.url), { headers: req.headers }),
              kisiDegisti ? await oturum(req) : { ...on, head: r.version },
              true,
            );
            if (d.ok) durum = await d.json();
          } catch (err) {
            console.error("İşlem sonrası durum okunamadı", err);
          }
        // Yeni öneride işin kime gittiği söylenir: matristeki kişi öneren ya da izinliyse iş başkasına geçer.
        const sahip = yeni ? s.proposals.find((p: any) => p.id === id)?.owner : undefined;
        return json({ ok: true, id, version: r.version, ...(sahip ? { sahip } : {}), ...(durum ? { durum } : {}) });
      }
      // Arada başka bir yazma oldu: güncel veriyle tekrar dene.
    }
    return json(
      { error: "Sistem şu an yoğun. Birkaç saniye sonra tekrar deneyin." },
      409,
    );
  } catch (e: any) {
    // Yetki hatası 403, kural ya da biçim hatası 400 (lib/workflow.ts › assert işaretler).
    return json({ error: e.message || "İşlem tamamlanamadı." }, e.status === 403 ? 403 : 400);
  }
}

/** Excel/CSV'den toplu kullanıcı yükleme (yalnız yönetici).
 * Satır: ad, kullanıcı adı, e-posta, departman, rol, yönetici kullanıcı adı. Kullanıcı adı varsa güncellenir.
 * Yeni kişilere tek kullanımlık rastgele şifre verilir; ilk girişte değiştirmeleri istenir. */
async function importUsers(b: any, u: any, us: any[]) {
  if (u.role !== "admin") return json({ error: "Yetkiniz yok." }, 403);
  const rows: any[] = Array.isArray(b.rows) ? b.rows : [];
  if (!rows.length) return json({ error: "Yüklenecek satır yok." }, 400);
  // Fazla satır sessizce atılmaz (hata defteri "Söylenmeden atılan veri"): dosya bölünsün diye söylenir.
  if (rows.length > 2000)
    return json({ error: "Tek seferde en fazla 2000 kişi yüklenir; dosyada " + rows.length + " satır var. Dosyayı bölün." }, 400);
  const loaded = await loadState("main");
  if (!loaded) return json({ error: "Çalışma alanı bulunamadı." }, 404);
  const state = migrateState(loaded.state, us);
  const org = state.settings!.org!;
  // İsteğe bağlı: Tanımlar'da olmayan departmanları (ve müdürlükleri) aktarımla birlikte ekle.
  // Boş başlayan kurum kurulumunda ilk aktarımın takılmaması için (docs/ILK_KURULUM.md → 4. adım).
  const addDepts = !!b.addDepts;
  const newDepts: { name: string; directorate: string }[] = [];
  const roleByLabel = new Map(
    Object.entries(ROLES).flatMap(([k, v]) => [
      [k, k],
      [adAnahtari(v), k],
    ]),
  );
  const errors: string[] = [];
  const plan: any[] = [];
  const seenUser = new Set<string>(),
    seenMail = new Set<string>();
  rows.forEach((r, i) => {
    const line = "Satır " + (i + 2) + ": ";
    const username = String(r.username || "")
      .trim()
      .toLowerCase();
    const email = String(r.email || "")
      .trim()
      .toLowerCase();
    // Boş rol "Çalışan" demek değildir (denetim, 23 Aralık 2026): dosyada rol sütunu yoksa var olan kişi rolünü korur,
    // yalnız yeni kişi Çalışan olur. Önceden herkes, yönetici dahil, uyarısız Çalışan oluyordu.
    const roleText = String(r.role || "").trim();
    const current = us.find((x: any) => x.username === username);
    const role = roleText
      ? roleByLabel.get(adAnahtari(roleText)) || roleByLabel.get(roleText)
      : current?.role || "employee";
    // Direktör ve genel müdür dosyayla atanmaz; rolü boş bırakılan mevcut direktör olduğu gibi kalır.
    const ustRol = !!role && ["director", "gm"].includes(role);
    const deptName = String(r.department || "").trim().slice(0, 80);
    const same = (d: { name: string }) =>
      adAnahtari(d.name) === adAnahtari(deptName);
    let dept = org.departments.find(same) || newDepts.find(same);
    if (!dept && addDepts && deptName.length >= 2) {
      dept = {
        name: deptName,
        directorate: String(r.directorate || "").trim().slice(0, 80) || deptName,
      };
      newDepts.push(dept);
    }
    if (isSampleKey(username))
      return errors.push(line + "şablonun örnek satırı; yüklemeden önce silin");
    if (!gorunen(String(r.name || ""))) return errors.push(line + "ad boş");
    if (!/^[a-z0-9._-]{3,40}$/.test(username))
      return errors.push(line + "kullanıcı adı geçersiz (" + username + ")");
    if (seenUser.has(username))
      return errors.push(line + "kullanıcı adı dosyada iki kez var");
    if (email && email !== current?.email && !epostaMi(email))
      return errors.push(line + "e-posta geçersiz");
    if (email && seenMail.has(email))
      return errors.push(line + "e-posta dosyada iki kez var");
    if (!role || (ustRol && roleText))
      return errors.push(line + "rol tanınmadı (" + r.role + ")");
    if (current?.id === u.id && role !== "admin")
      return errors.push(line + "kendi yönetici yetkinizi dosyayla kaldıramazsınız; rolü boş bırakın");
    if (!dept && !ustRol)
      return errors.push(
        line + "departman Tanımlar'da yok (" + r.department + ")",
      );
    seenUser.add(username);
    if (email) seenMail.add(email);
    plan.push({
      username,
      email,
      name: String(r.name).trim(),
      role,
      // Direktörün müdürlük alanı bağlı olduğu direktörlüktür; departmandan türetilip ezilmesin.
      dept: ustRol ? { name: current.department, directorate: current.directorate } : dept,
      managerName: String(r.manager || "")
        .trim()
        .toLowerCase(),
    });
  });
  const known = new Set([
    ...us.map((x: any) => x.username),
    ...plan.map((p) => p.username),
  ]);
  plan.forEach((p) => {
    if (p.managerName && !known.has(p.managerName))
      errors.push(
        p.username +
          ": yönetici kullanıcı adı bulunamadı (" +
          p.managerName +
          ")",
      );
    // Formdaki kural dosyada da geçerli: kendi yöneticisi olan değerlendirici, kazancın iki onayını tek başına verirdi.
    if (p.managerName === p.username)
      errors.push(p.username + ": kişi kendi yöneticisi olamaz. Öneri değerlendiriyorsa başka bir kullanıcıyı yazın (kazancın ikinci onayını o verir); değerlendirmiyorsa hücreyi boş bırakın");
    const other = us.find(
      (x: any) => x.email === p.email && x.username !== p.username,
    );
    if (p.email && other)
      errors.push(p.username + ": e-posta başka kullanıcıda kayıtlı");
  });
  if (errors.length)
    return json(
      {
        error: "Dosyada düzeltilmesi gereken satırlar var.",
        errors: errors.slice(0, 50),
      },
      400,
    );
  // Rolü değişecek kişiler önizlemede adıyla görünür ve ayrıca onaylanır: rol yetkidir, sessizce değişmez.
  const roleChanges = plan.flatMap((p) => {
    const x = us.find((y: any) => y.username === p.username);
    return x && x.role !== p.role
      ? [{ name: x.name, username: p.username, from: ROLES[x.role] || x.role, to: ROLES[p.role] || p.role }]
      : [];
  });
  if (b.dryRun) {
    const updates = plan.filter((p) =>
      us.some((x: any) => x.username === p.username),
    ).length;
    return json({
      ok: true,
      preview: {
        create: plan.length - updates,
        update: updates,
        ...(newDepts.length ? { newDepts: newDepts.map((d) => d.name) } : {}),
        ...(roleChanges.length ? { roleChanges } : {}),
      },
    });
  }
  if (roleChanges.length && b.confirmRoles !== true)
    return json(
      { error: roleChanges.length + " kişinin rolü değişecek. Önizlemedeki listeyi kontrol edip rol değişikliğini onaylayın.", roleChanges },
      400,
    );
  // Yeni departmanlar önce Tanımlar'a yazılır (iyimser kilitle); kullanıcılar sonra eklenir.
  if (newDepts.length) {
    org.departments.push(...newDepts);
    for (const d of newDepts)
      if (!org.directorates.some((x) => x.name === d.directorate))
        org.directorates.push({ name: d.directorate, division: "" });
    const w = await saveChanges("main", loaded.snap, state);
    if (!w.ok)
      return json(
        { error: "Bu sırada başka bir değişiklik kaydedildi. Lütfen yeniden deneyin." },
        409,
      );
  }
  const ids = new Map(us.map((x: any) => [x.username, x.id]));
  for (const p of plan)
    if (!ids.has(p.username)) ids.set(p.username, crypto.randomUUID());
  const created: { name: string; username: string; password: string }[] = [];
  const stmts: any[] = [];
  for (const p of plan) {
    const id = ids.get(p.username)!;
    const existing: any = us.find((x: any) => x.username === p.username);
    // Mevcut kişide boş bırakılan e-posta ve yönetici hücresi eski değeri korur (dosya eksik sütunla gelebilir).
    const manager = p.managerName
      ? ids.get(p.managerName) || ""
      : existing?.manager || "";
    if (existing)
      stmts.push(
        db()
          .prepare(
            "UPDATE users SET name=?,email=?,department=?,directorate=?,role=?,manager=? WHERE id=?",
          )
          .bind(
            p.name,
            p.email || existing.email || null,
            p.dept.name,
            p.dept.directorate,
            p.role,
            manager,
            id,
          ),
      );
    else {
      const temp = tempPassword();
      created.push({ name: p.name, username: p.username, password: temp });
      stmts.push(
        db()
          .prepare(
            "INSERT INTO users (id,username,name,department,directorate,role,manager,password,must_change,active,failures,locked_until,email) VALUES (?,?,?,?,?,?,?,?,1,1,0,0,?)",
          )
          .bind(
            id,
            p.username,
            p.name,
            p.dept.name,
            p.dept.directorate,
            p.role,
            manager,
            await password(temp),
            p.email || null,
          ),
      );
    }
  }
  await db().batch(stmts);
  return json({ ok: true, created, updated: plan.length - created.length });
}

/** Eski sistemden toplu öneri aktarımı (yalnız yönetici). Önce dryRun ile önizleme, sonra onay.
 * E-posta gönderilmez, ödül kaydı oluşmaz; sistemde olmayan önerenler pasif kullanıcı olarak açılır. */
async function importProposals(b: any, u: any, us: any[]) {
  if (u.role !== "admin") return json({ error: "Yetkiniz yok." }, 403);
  const rows: any[] = Array.isArray(b.rows) ? b.rows : [];
  if (!rows.length) return json({ error: "Aktarılacak satır yok." }, 400);
  for (let attempt = 0; attempt < 3; attempt++) {
    const loaded = await loadState("main");
    if (!loaded) return json({ error: "Çalışma alanı bulunamadı." }, 404);
    const s = migrateState(loaded.state, us);
    const { errors, plan, newUsers, summary } = planImport(rows, s, us, localeFrom(b.lang) ?? getLocale());
    if (errors.length)
      return json(
        {
          error: "Dosyada düzeltilmesi gereken satırlar var.",
          errors: errors.slice(0, 50),
          errorCount: errors.length,
          summary,
        },
        400,
      );
    // Yeni (pasif) kullanıcılar önce bellekte eklenir; boyut kontrolü geçmeden veritabanına yazılmaz.
    const fresh = newUsers.map((n) => ({
      id: crypto.randomUUID(),
      ...n,
      role: "employee",
      manager: "",
      active: 0,
    }));
    const all = [...us, ...fresh];
    const count = applyCommand(
      s,
      { action: "importProposals", plan, newUserIds: fresh.map((x) => x.id) },
      u,
      all,
    );
    delete (s as any)._events; // Aktarım bildirim üretmez.
    // Bilgi amaçlı toplam boyut (önizlemede gösterilir). Satır bazlı depolamada tek kayıt sınırı yoktur;
    // her öneri kendi satırındadır (eskiden bütün alan 2 MB'lık tek satırdı ve büyük aktarım reddediliyordu).
    const bytes = new TextEncoder().encode(JSON.stringify(s.proposals)).length;
    if (b.dryRun)
      return json({
        ok: true,
        preview: {
          ...summary,
          bytes,
          newUsers: newUsers.map((n) => n.username),
        },
      });
    if (fresh.length)
      await db().batch(
        await Promise.all(
          fresh.map(async (n) =>
            db()
              .prepare(
                "INSERT INTO users (id,username,name,department,directorate,role,manager,password,must_change,active,failures,locked_until,email) VALUES (?,?,?,?,?,?,?,?,1,0,0,0,NULL)",
              )
              .bind(
                n.id,
                n.username,
                n.name,
                n.department,
                n.directorate,
                "employee",
                "",
                await password(crypto.randomUUID()),
              ),
          ),
        ),
      );
    const r = await saveChanges("main", loaded.snap, s);
    if (r.ok)
      return json({
        ok: true,
        imported: count,
        newUsers: fresh.length,
        version: r.version,
      });
    us = await users(); // Arada yazma oldu: yeni açılan kullanıcılar artık mevcut; tekrar planla.
  }
  return json(
    { error: "Sistem şu an yoğun. Birkaç saniye sonra tekrar deneyin." },
    409,
  );
}
