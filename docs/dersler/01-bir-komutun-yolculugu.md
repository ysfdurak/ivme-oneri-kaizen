# Ders 1 · Bir tıklamanın yolculuğu: "Kabul et" düğmesine basınca ne olur?

> **Süre:** 45–60 dakika · **Ön bilgi:** yok · **Bu dersten sonra şunu anlatabilirsin:** İvme'de bir işlemin telefondan veritabanına kadar hangi adımlardan geçtiğini, yetkinin nerede denetlendiğini ve iki kişi aynı anda aynı öneriye dokunursa neden veri bozulmadığını.

İvme'deki bütün işlemler (öneri vermek, kabul, ret, devir, kazanç girişi, puan…) **aynı yoldan** geçer. Bu yüzden tek bir örneği baştan sona izlersen projenin %80'ini anlamış olursun. Örneğimiz: Ön değerlendirici Zeynep, `KZ-2026-0013` numaralı öneride **Kabul et** düğmesine basıyor.

---

## 1. Neden var? (Bu yapı hangi sorunu çözüyor?)

Bir öneri sisteminde üç şey asla bozulmamalı:

1. **Yetkisiz işlem olmamalı.** Çalışan kendi önerisini kendisi kabul edememeli.
2. **Süreç atlanamamalı.** "Kazanç onayı" aşamasındaki öneriye "kabul" verilememeli.
3. **Aynı anda iki işlem birbirini ezmemeli.** Zeynep kabul ederken müdür aynı öneriyi iptal ederse, sonuç ikisinden biri olmalı; yarısı kabul yarısı iptal bir kayıt olmamalı.

Bu yapı olmasaydı ne olurdu? Kuralları arayüze (düğmeyi gizleyerek) koysaydık, tarayıcının geliştirici araçlarını bilen herkes düğmeyi göstermeden doğrudan istek atıp kuralı aşardı. **Düğmeyi gizlemek güvenlik değildir, kolaylıktır. Asıl kural sunucuda olmalı.** İvme'nin bütün tasarımı bu cümleye dayanır.

## 2. Kavram: "komut" fikri

**Benzetme (depodan):** Depoda bir forkliftçi rafı kendi kafasına göre değiştirmez; WMS'e bir **hareket emri** gelir ("A-12'den B-04'e 3 palet taşı"). Sistem önce kontrol eder: o palet orada mı, bu kişinin yetkisi var mı, hedef raf boş mu? Hepsi uygunsa hareket stoğa işlenir ve **hareket geçmişine** bir satır yazılır.

İvme'de arayüz de veriyi doğrudan değiştirmez. Sunucuya bir **komut** (hareket emri) gönderir:

```json
{ "action": "accept", "id": "KZ-2026-0013", "note": "Pilot alan Mal Kabul olsun", "version": 41 }
```

| Alan | Anlamı | Depo karşılığı |
|---|---|---|
| `action` | Ne yapılmak isteniyor | Hareket türü (transfer, sayım…) |
| `id` | Hangi kayıt | Palet/lokasyon numarası |
| `note` | İşleme özgü bilgi | Hareket açıklaması |
| `version` | "Ben ekranı açtığımda veri bu sürümdeydi" | Sayım belgesindeki stok anlık görüntüsünün saati |

Sunucu bu komutu **tek bir fonksiyona** verir: `applyCommand`. Yetki, aşama kuralı, geçmiş kaydı hepsi orada. Web arayüzü de, toplu aktarım da, testler de aynı fonksiyonu çağırır.

```mermaid
sequenceDiagram
    autonumber
    participant T as Telefon (app/uygulama.tsx)
    participant W as Worker (worker/index.ts)
    participant R as Komut ucu (app/api/command/route.ts)
    participant C as Çekirdek (lib/workflow.ts → applyCommand)
    participant D as Veritabanı (workspace tablosu)
    T->>W: POST /api/command {action:"accept", id, version:41}
    W->>R: isteği ilet (+ güvenlik başlıkları yanıta eklenecek)
    R->>R: aynı site mi? oturum var mı? boyut makul mü?
    R->>D: SELECT * FROM workspace (data JSON + version)
    R->>R: sürüm 41 hâlâ geçerli mi? (çakışma denetimi)
    R->>C: applyCommand(durum, komut, Zeynep, kullanıcılar)
    C->>C: yetki + aşama kuralı (assert), aşama değiştir, geçmişe yaz
    R->>D: UPDATE workspace SET data=?, version=42 WHERE version=41
    D-->>R: 1 satır değişti ✔
    R-->>T: {ok:true, version:42}
    T->>R: GET /api/state?v=42 (ekranı tazele)
```

## 3. İçeride ne oluyor? (Adım adım, gerçek kodla)

### Adım 1 · Tarayıcı komutu gönderir — `app/uygulama.tsx` (≈757. satır)

```ts
async function command(data: any, close = true, success?: ...) {
  setBusy(true);                                   // (a) düğmeler kilitlenir: çift tıklama engeli
  setError("");
  try {
    const r = await fetch("/api/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, version }), // (b) ekrandaki sürüm her komuta eklenir
      }),
      b: any = await r.json();
    if (!r.ok) {
      if (r.status === 409) await refresh(true);   // (c) çakışma: listeyi tazele
      throw Error(b.error);                         // (d) sunucunun Türkçe mesajı ekranda görünür
    }
    if (typeof data?.action === "string") olc("olay", "islem:" + data.action); // (e) ölçüm: yalnız işlem adı
    await refresh();                                // (f) yeni durumu çek
    ...
```

- **(a)** `setBusy(true)` iken düğmeler pasif. Zeynep iki kez basarsa ikinci istek gitmez.
- **(b)** `version` arayüzün en son çektiği veri sürümü. Sunucu bunu "bu kişi eski bir ekrana mı bakıyor?" sorusu için kullanacak.
- **(c)** 409 = "Conflict". Biri senden önce aynı kaydı değiştirmiş demek. Arayüz listeyi kendiliğinden yeniler, kullanıcı güncel hâli görüp tekrar dener.
- **(d)** Hata mesajı sunucudan gelir. Arayüzde ayrıca kural yazılmaz. Kural tek yerde kalır.
- **(e)** Ölçüme öneri metni değil, yalnız `islem:accept` gibi bir etiket gider (gizlilik kararı).

Dikkat: Arayüz `"accept"` diyor ama **kabul edip edemeyeceğine karar vermiyor**. Karar sunucuda.

### Adım 2 · Worker isteği karşılar — `worker/index.ts`

Cloudflare'de (ya da Docker'daki workerd'de) gelen her istek önce `fetch` fonksiyonuna düşer:

```ts
async fetch(request, env, ctx) {
  return guvenlikBasliklari(await uygulama(request, env, ctx), env);
},
```

Bu satır şunu söylüyor: "İsteği uygulamaya ver, **dönen yanıtın üstüne güvenlik başlıklarını ekle**." Yani hangi uç cevap verirse versin (komut, durum, hata sayfası), yanıt `Content-Security-Policy`, `X-Frame-Options: DENY` gibi başlıklarla çıkar. Güvenlik başlığını her uca ayrı ayrı yazmak yerine kapıya tek bir kontrol noktası koymak, **depo çıkış kapısındaki tek kontrol noktası** gibidir. Hiçbir palet kapıyı atlayıp çıkamaz.

`uygulama(...)` isteği Next.js tarzı dosya yapısına göre `app/api/command/route.ts` içindeki `POST` fonksiyonuna yönlendirir.

### Adım 3 · Kapı kontrolleri — `app/api/command/route.ts` (19–31. satırlar)

```ts
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) return json({ error: "Geçersiz istek." }, 403);   // ①
    const u = await current(req);                                           // ②
    if (!u) return json({ error: "Oturum açın." }, 401);
    if (u.must_change) return json({ error: "Şifrenizi değiştirin." }, 403); // ③
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 2300000)                      // ④
      return json({ error: "Dosya boyutu sınırı aşıldı." }, 400);
    const b = JSON.parse(raw);
```

| # | Kontrol | Neyi engelliyor | Benzetme |
|---|---|---|---|
| ① | `sameOrigin`: istek İvme'nin kendi sayfasından mı geliyor? | Başka bir sitenin, senin açık oturumunu kullanarak arka planda İvme'ye komut göndermesini (CSRF) | Sevk irsaliyesinin bizim firmanın matbu formunda olması |
| ② | `current`: çerezdeki oturum geçerli mi, kullanıcı aktif mi? | Oturumsuz ya da pasife alınmış kişinin işlem yapmasını | Personel kartı okutma |
| ③ | `must_change`: geçici şifreyle giren kişi şifresini değiştirdi mi? | Yöneticinin verdiği geçici şifreyle iş yapılmasını | İşe girişte İSG eğitimi olmadan sahaya çıkılmaması |
| ④ | Boyut sınırı (bayt olarak) | Devasa isteklerle sunucunun boğulmasını | Rampaya kapasite üstü araç alınmaması |

`sameOrigin` sadece iki satır (`lib/server.ts`):

```ts
export function sameOrigin(req: Request) {
  const o = req.headers.get("origin");          // tarayıcının yazdığı "bu istek hangi siteden" bilgisi
  return !o || o === new URL(req.url).origin;   // başlık yoksa (ör. test aracı) ya da aynı siteyse geç
}
```

`current` ise çerezdeki belirteci **özetleyip** (SHA-256) veritabanında arar:

```ts
.prepare("SELECT users.* FROM users JOIN sessions ON users.id=sessions.user_id
          WHERE sessions.token=? AND sessions.expires>? AND users.active=1")
.bind(await hash(token), Date.now())
```

Neden özet? Veritabanı bir gün sızsa bile içindeki değerler çerez olarak kullanılamaz. Çünkü özetten belirteç geri üretilemez. Kural şifrelerle aynıdır.

> **Sorgunun içinde `users.active=1` var:** Pasife alınan kişinin açık oturumu varsa bile bir sonraki isteğinde düşer. Ayrıca bir "oturumları kapat" işi yazmaya gerek kalmaz.

### Adım 4 · Veriyi oku ve "eski ekran" kontrolü yap (189–212. satırlar)

```ts
for (let attempt = 0; attempt < 3; attempt++) {
  const row = await db().prepare("SELECT * FROM workspace WHERE id=?").bind(ws).first<any>();
  const s = migrateState(JSON.parse(row.data), us);          // JSON'u nesneye çevir, eski biçimleri güncelle
  if (b.version !== row.version) {                           // arada biri bir şey değiştirmiş
    const target = b.id ? s.proposals.find((p: any) => p.id === b.id) : null;
    const stale = b.action === "create" ? false
                : !b.id || !target || (target.rev || 0) > b.version;
    if (stale || typeof b.version !== "number") return json(conflict, 409);
  }
```

Burası projenin en "akıllı" kısmı. Satır satır:

- `workspace` tablosunda **tek satır** var: bütün öneriler, matris, ayarlar tek bir JSON (`data`) içinde, yanında bir sayaç (`version`). (Neden böyle? → Ders 3.)
- Her başarılı yazmada `version` 1 artar. Zeynep ekranı açtığında sürüm 41'di.
- Komut geldiğinde sürüm hâlâ 41 ise sorun yok.
- Sürüm 43'e çıkmışsa **kaba** çözüm "reddet" olurdu. Ama o zaman 200 kişinin çalıştığı bir şirkette herkes sürekli "kayıt değişti" uyarısı alırdı, çünkü **başka** öneriler sürekli değişiyor.
- Bu yüzden ikinci bir sayaç var: **her önerinin kendi `rev` değeri** (en son hangi sürümde değiştiği). Zeynep'in dokunduğu öneri 41'den sonra değişmediyse (`rev <= 41`) işlem güncel veri üzerine uygulanır. Değiştiyse 409.
- Yeni öneri (`create`) hiçbir mevcut kaydı değiştirmediği için hiç eskimez.

**Depo benzetmesi:** Sayım yaparken bütün depoyu kilitlemek yerine sadece sayılan lokasyonu kilitlersin. Başka koridorda hareket olması senin sayımını bozmaz. Ama **senin saydığın rafa** biri mal koyduysa sayım geçersizdir.

### Adım 5 · Çekirdek: `applyCommand` — `lib/workflow.ts`

Önce ortak hazırlık (1116–1123. satırlar):

```ts
const p = s.proposals.find((p) => p.id === b.id);
assert(p, "Öneri bulunamadı.");
const admin = u.role === "admin",
  manager = managesProposal(p, u, ctx);
const responsible = admin || p.owner === u.id;   // "şu an top kimde?" — sorumlu ya sistem yöneticisi ya da önerinin sahibi
```

Sonra `accept` kuralı (1383–1397. satırlar):

```ts
if (b.action === "accept") {
  assert(responsible, "Yetkiniz yok.");                              // ① top sende mi?
  assert([STAGES[0], STAGES[1]].includes(p.status),                  // ② kabul yalnız ilk iki aşamada
         "Bu aşamada kabul verilemez.");
  if (p.status === STAGES[1]) {                                      // ③ bölüm değerlendirmesindeysek
    p.evaluator = u.id;                                              //    kabul eden "değerlendirici" olur
    assert(validUser(u.manager), "Değerlendiricinin müdürü tanımlı değil. …");
  }
  setStage(p, p.status === STAGES[0] ? STAGES[1] : STAGES[2]);       // ④ bir sonraki aşamaya geç
  if (typeof b.note === "string" && b.note.trim())
    log(p, "Kabul notu: " + b.note.trim().slice(0, 1000));            // ⑤ not varsa geçmişe yaz (1000 karakter sınırı)
  return;
}
```

- **①** `assert` koşul yanlışsa hata fırlatır. Mesajında "yetki" geçerse hata 403 olarak işaretlenir (dosyanın başındaki `assert` tanımı). Böylece "yetkin yok" (403) ile "kuralı bozdun" (400) ayrı kodlarla döner.
- **③** Neden değerlendiricinin müdürü zorunlu? Çünkü ileride **Kazanç onayı** aşamasının sorumlusu "değerlendiricinin müdürü". Müdürü tanımsız birinin kabul etmesine izin verilseydi, öneri aylar sonra kazanç onayında sahipsiz kalırdı. **Sorun, ortaya çıktığı yerde değil, kaynağında yakalanıyor.** Bu, yalın düşüncedeki "hatayı kaynağında durdur" (jidoka) ilkesinin yazılımdaki karşılığı.
- **④** `setStage` aşamayı değiştirir ve yeni sorumluyu **atama matrisinden** bulur.

`setStage` içinde (148–171. satırlar) neler oluyor:

```ts
const setStage = (p, status) => {
  const old = p.status;
  p.stageLog = [...(p.stageLog || []), { stage: old, from: p.stageAt, to: now }]; // aşamada kalma süresi kaydı → raporlar
  p.owner = ownerFor(p, status);   // yeni aşamanın sorumlusu (matristen; pasifse müdürüne, o da yoksa yöneticiye)
  p.status = status;
  p.stageAt = now;
  emit({ type: "stage", proposalId: p.id, from: old, to: status }); // e-posta için olay (henüz gönderilmedi!)
  log(p, old + " → " + status + " · " + yeniSorumlununAdı);        // önerinin geçmişine satır
};
```

İki önemli ayrıntı:

- `emit` **e-posta göndermez**, sadece "gönderilecekler" listesine ekler. Gönderim, veritabanına yazma başarılı olduktan sonra yapılır (Adım 6). Yazma başarısız olursa "öneriniz kabul edildi" e-postası gitmiş ama kabul kaydedilmemiş olmaz.
- `ownerFor` sorumlu pasife alınmışsa işi durdurmaz: önce o kişinin müdürüne, o da yoksa sistem yöneticisine yönlendirir ve bunu geçmişe yazar. Bu, senin koyduğun "pasife alırken yerine birini göstermek zorunlu olmasın" kuralının kod karşılığı.

`log` ise (69–72. satırlar):

```ts
const log = (p, text) => {
  p.history.unshift({ at: now, actor: u.id, text: anonText(p, text) }); // anonim öneride önerenin adı metinden silinir
  (p as any)._touched = true;                                           // "bu kayıt değişti" işareti → rev güncellenecek
};
```

### Adım 6 · Yaz, ama yalnız sürüm hâlâ aynıysa (213–261. satırlar)

```ts
const id = applyCommand(s, b, { ...u, mustChange: u.must_change }, us);
const events = (s as any)._events || [];   delete (s as any)._events;   // e-posta olaylarını ayır, kayda yazma
for (const p of s.proposals as any[])
  if (p._touched) { p.rev = row.version + 1; delete p._touched; }       // dokunulan önerilerin rev'i = yeni sürüm
const r = await db()
  .prepare("UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?")
  .bind(JSON.stringify(s), ws, row.version)
  .run();
if (r.meta.changes) {
  try { await notifyEvents(events, s, appUrl(req)); }
  catch (err) { console.error("Bildirim hatası", err); }  // e-posta sorunu işlemi asla bozmaz
  return json({ ok: true, id, version: row.version + 1 });
}
// Arada başka bir yazma oldu: döngü başa döner, güncel veriyle tekrar dener (en fazla 3 kez)
```

En kritik satır: `WHERE id=? AND version=?`.

- Okuduğumuz an sürüm 41'di. Biz hesap yaparken müdür de bir işlem yaptıysa sürüm 42 olmuştur. Bizim `UPDATE ... WHERE version=41` hiçbir satırı bulamaz, `changes = 0` olur.
- Bu durumda **üzerine yazmıyoruz**. Döngü başa dönüyor, veriyi tekrar okuyor, Adım 4'teki kontrolü tekrar yapıyor. Müdür **aynı** öneriyi değiştirdiyse Zeynep 409 alıyor. Başka bir öneriyi değiştirdiyse Zeynep'in kabulü güncel verinin üzerine uygulanıyor.
- Bu tekniğin adı **iyimser eşzamanlılık** (optimistic concurrency). "Çakışma nadirdir, kilitlemeyelim; yazarken kontrol edelim" yaklaşımı.

### Adım 7 · Ekran tazelenir — `app/api/state/route.ts`

Arayüz `GET /api/state?v=42` çağırır. Sunucu tüm veriyi göndermez: önce **kullanıcının görebileceği** önerileri süzer (`canSee`), anonim önerilerde önereni gizler (`redactProposal`). Bu süzme Ders 2'nin konusu.

## 4. Karar ve sonucu

| Karar | Ne kazandırdı | Bedeli |
|---|---|---|
| **Bütün kurallar tek saf fonksiyonda** (`applyCommand` veritabanına, ağa, saate bağlı değil; sadece veri alıp veri değiştiriyor) | Sunucu açmadan saniyeler içinde test edilebiliyor: `tests/workflow.test.ts` 34 komutla bütün yaşam döngüsünü yaklaşık 1,3 saniyede sınıyor (3.12.2026 ölçümü, başlatma dahil). MCP ve toplu aktarım aynı kuralları bedavaya aldı | `workflow.ts` 1800 satıra çıktı. Tek dosyada 50 komut okunması zor |
| **Komut + sürüm** yaklaşımı | Kullanıcılar birbirinin işini sessizce ezmiyor | Her komutun `version` taşıması gerekiyor; unutulursa 409 |
| **Kayıt bazlı `rev`** | Farklı önerilerde çalışanlar birbirini engellemiyor | Her yazmada bütün JSON yeniden yazılıyor (Ders 3: ölçek sınırı) |
| **E-posta yazmadan sonra** | "Kaydedilmemiş işlem için e-posta" olmuyor; e-posta sağlayıcısı çökse işlem yine kaydediliyor | Yazma başarılı ama e-posta başarısızsa e-posta giden kutusunda (outbox) bekleyip tekrar deneniyor; anlık değil |
| **Hata türüne göre kod** (403/400/409) | Arayüz 409'da kendiliğinden tazeleyebiliyor | `assert` mesajında "yetki" kelimesine bakarak 403 vermek kırılgan bir kural (bkz. aşağıda) |

## 5. Yanlış / doğru

**❌ Uygun olmayan yapı: kuralı arayüzde tutmak**

```tsx
// Arayüzde: düğmeyi yalnız sorumluya göster
{p.owner === user.id && <button onClick={() => command({ action: "accept", id: p.id })}>Kabul et</button>}

// Sunucuda: gelen komutu sorgusuz uygula
if (b.action === "accept") { p.status = "Bölüm değerlendirmesi"; }
```

Neden uygun değil: Çalışan Elif tarayıcı konsoluna şunu yazar ve kendi önerisini kabul eder:

```js
fetch("/api/command", { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ action: "accept", id: "KZ-2026-0013", version: 41 }) })
```

**✅ İvme'deki doğru yapı:** Düğme gizleme **kolaylık** için arayüzde kalır, kural **güvenlik** için sunucuda tekrar edilir (`assert(responsible, "Yetkiniz yok.")`). Elif aynı isteği atarsa 403 alır. `tests/workflow.test.ts` 12. satır tam olarak bunu sınar: `assert.throws(() => call({ action: "accept", id }, employee))`.

**❌ Uygun olmayan yapı: kör yazma**

```ts
const s = JSON.parse(row.data); applyCommand(s, b, u, us);
await db().prepare("UPDATE workspace SET data=? WHERE id=?").bind(JSON.stringify(s), ws).run(); // sürüm kontrolü yok
```

Neden uygun değil: Zeynep ve müdür aynı saniyede işlem yaparsa, sonra yazan öncekinin işlemini **iz bırakmadan siler** ("kayıp güncelleme"). Kimse hata görmez, veri sessizce kaybolur.

**✅ Doğrusu:** `WHERE id=? AND version=?` ve `changes` kontrolü (Adım 6).

**⚠️ Bu projede iyileştirilebilecek bir nokta (şöyle daha iyi olur):** `assert` hatanın 403 mü 400 mü olduğuna mesaj metnine bakarak karar veriyor (`/yetki/i.test(m)`). İngilizce sürümde ya da mesaj değiştiğinde bu kural sessizce bozulabilir. Daha sağlam yol, yetki için ayrı bir fonksiyon kullanmak: `deny("Yetkiniz yok.")` gibi, hatayı açıkça 403 işaretleyen. [Karar senin; istersen ayrı bir PR'da yaparız.]

## 6. Kendin dene

**A) Testle izle (bilgisayarında, 5 dakika)**

```bash
git clone https://github.com/ysfdurak/ivme-oneri-kaizen.git
cd ivme-oneri-kaizen
corepack enable && pnpm install --frozen-lockfile
TSX=$(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1)
node "$TSX" tests/workflow.test.ts
```

Beklenen çıktı:

```
Workflow checks passed: 34 commands; full lifecycle, permissions, blocking work, matrix transfer, rollback, revisions and cancellation.
```

Farklı bir şey görürsen: `Cannot find module` → `pnpm install` çalışmamış. `AssertionError` → bir kural bozulmuş; mesajdaki satır numarası hangi testin düştüğünü söyler.

**B) Canlı demoda izle (tarayıcıda, 5 dakika)**

1. [ivme.ysfdurak.com](https://ivme.ysfdurak.com) → **Ön değerlendirme** rolüyle gir.
2. Bilgisayarda `F12` → **Network (Ağ)** sekmesi → filtreye `command` yaz.
3. Bekleyen bir öneriyi aç → **Kabul et** → not yaz → onayla.
4. Ağ sekmesinde `command` satırına tıkla. **Payload**'da `action`, `id`, `version`; **Response**'ta `{"ok":true,"version":…}` görürsün. **Headers**'da yanıt başlıkları arasında `content-security-policy` ve `x-frame-options: DENY` var mı, bak.
5. Hemen ardından `state?v=…` isteği gelir: ekran tazeleniyor.

**C) Çakışmayı kendin yarat (canlı demoda)**

1. Aynı tarayıcıda iki sekme aç, ikisinde de aynı öneriyi göster.
2. 1. sekmede **Kabul et**.
3. 2. sekmede (sayfayı yenilemeden) aynı öneride **Kabul et**.
4. Beklenen: 2. sekmede "Başka bir kullanıcı bu kaydı güncelledi. Liste yenilendi; işleminizi tekrar yapın." uyarısı ve liste tazelenir. Ağ sekmesinde yanıt kodu **409**.

## 7. Kontrol soruları

<details><summary>1. Çalışan, tarayıcı konsolundan kendi önerisine "accept" komutu gönderirse ne olur, hangi satır engeller?</summary>

403 "Yetkiniz yok." alır. `lib/workflow.ts` → `accept` bloğunun ilk satırı `assert(responsible, ...)`. `responsible` yalnız sistem yöneticisi ya da önerinin o anki sahibi (`p.owner`) için doğru. Düğmenin arayüzde gizli olması güvenlik değil; asıl engel bu satır.
</details>

<details><summary>2. Zeynep sürüm 41'de ekranı açtı; o sırada başka bir öneri değişti ve sürüm 43 oldu. Zeynep'in kabulü reddedilir mi?</summary>

Hayır. Sürüm farklı olduğu için sunucu Zeynep'in dokunduğu önerinin `rev` değerine bakar. O öneri 41'den sonra değişmediyse (`rev <= 41`) işlem güncel veri üzerine uygulanır. Sadece **aynı öneri** değiştiyse 409 döner.
</details>

<details><summary>3. "Öneriniz kabul edildi" e-postası neden veritabanına yazmadan önce değil de sonra gönderiliyor?</summary>

Yazma başarısız olabilir (çakışma, veritabanı hatası). Önce e-posta gitseydi, kişi "kabul edildi" e-postası alır ama sistemde öneri kabul edilmemiş görünürdü. `applyCommand` sadece olay listesi (`_events`) üretir; `notifyEvents` ancak `UPDATE` bir satırı değiştirdiyse çağrılır. E-posta hatası da `try/catch` ile yutulur, işlemi geri almaz.
</details>

---
**İlerleme:** ☐ Okudum · ☐ Kendi cümlemle anlattım · ☐ Laboratuvar 1 ve 3'ü yaptım ([LAB_BOZARAK_OGREN.md](../LAB_BOZARAK_OGREN.md))
