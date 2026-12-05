# Ders 5 · Bildirimler: bir işlemden e-postaya giden yol ve giden kutusu

> **Süre:** 40 dakika · **Ön bilgi:** [Ders 1](01-bir-komutun-yolculugu.md) · **Bu dersten sonra şunu anlatabilirsin:** Bir işlemden sonra kime, neden e-posta gittiğini; e-posta servisi çökünce neden hiçbir işlemin bozulmadığını; günlük gecikme e-postasının bir zamanlayıcı olmadan nasıl çalıştığını.

---

## 1. Neden var?

Öneri sistemlerinin ölüm nedenlerinden biri: **"Öneri birinin masasında bekler, kimse fark etmez."** Bildirimler bunun ilacı. Ama yanlış kurulursa iki yeni sorun doğar:

1. **E-posta yağmuru:** Bir toplu devirde bir kişiye 40 e-posta gider. Kişi bütün İvme e-postalarını çöp kutusuna yönlendirir, sistem sağırlaşır.
2. **E-posta servisi işi durdurur:** Outlook servisi yavaşladığında "Kabul et" düğmesi de dakikalarca döner ya da hata verir.

İvme'nin bildirim tasarımı bu ikisini önlemek üzerine kurulu.

## 2. Kavram: olay → kural → mesaj → giden kutusu → gönderim

```mermaid
flowchart LR
    A["applyCommand<br/>emit(olay)"] -->|yazma başarılıysa| B["buildMessages<br/>kural tablosu: kime?"]
    B --> C["enqueue<br/>outbox tablosuna yaz"]
    C --> D{kişinin tercihi}
    D -- anında --> E["processOutbox<br/>gönder, 5 kez dene"]
    D -- günlük özet --> F["digest: bekler"]
    G["tick<br/>günde bir, 07:00 sonrası"] --> H["gecikme hatırlatması<br/>kişi başına tek tablo"]
    G --> F2["bekleyen özetleri<br/>tek e-postada birleştir"]
    F --> F2
    H --> E
    F2 --> E
    E --> S["Microsoft Graph<br/>ya da web kancası"]
```

**Depo benzetmesi:** Sevkiyat. Sipariş onaylanınca (olay) hangi müşteriye ne gideceği belirlenir (kural). Yük rampadaki **bekleme alanına** konur (giden kutusu). Araç gelince yüklenir (gönderim). Araç gelmezse yük kaybolmaz, rampada bekler ve sonraki araca yüklenir. Bazı müşteriler günlük tek sevkiyat ister: onlarınki gün sonunda birleştirilir (özet).

**Neden araya bir giden kutusu koyduk?** Doğrudan gönderseydik, e-posta servisi o an cevap vermediğinde mesaj kaybolurdu. Giden kutusu bir **tampon stok**: üretim (işlemler) ile sevkiyatı (e-posta servisi) birbirinden ayırır. Biri durduğunda öteki çalışmaya devam eder.

## 3. İçeride ne oluyor?

### Adım 1 · Olay üret, ama gönderme — `lib/workflow.ts`

```ts
const emit = (e) => {
  ((s as any)._events ||= []).push({ ...e, actor: u.id });   // olay listesine ekle, yapan kişiyi işaretle
};
```

`setStage` her aşama değişikliğinde `emit({ type: "stage", proposalId, from, to })` çağırır. Ret, revizyon, yorum, devir, aksiyon ataması kendi olaylarını üretir. Ders 1'de gördüğümüz gibi bu olaylar **veritabanına yazma başarılı olursa** işlenir.

### Adım 2 · Kural tablosu — `lib/notify.ts → NOTIFY_RULES`

| Olay | Kime gider |
|---|---|
| Öneri gönderildi | Öneren (alındı bilgisi) ve ön değerlendirici |
| Kabul / aşama değişti | Öneren, birlikte önerenler ve yeni sorumlu |
| Revizyon istendi / reddedildi / uygulanamadı | Öneren ve birlikte önerenler (gerekçeyle) |
| Tamamlandı | Öneren ve birlikte önerenler |
| Yorum | Öneriyle ilgili diğer kişiler |
| Devir / yönlendirme | Eski ve yeni sorumlu |
| Aksiyon atandı | Aksiyon sorumlusu |
| Ödül kararı | İK (yeni ödül); öneren (onay, ödeme, ret) |
| Hedef süre aşıldı | Sorumluya her sabah **tek tablo**; belirlenen gün kadar daha geçerse müdürüne de |

Bu tablo kodun içinde ama **yönetici her satırı Tanımlar → "E-posta bildirimleri" bölümünden kapatabilir** (`settings.notify.disabled`). Bu tablo, öneri sisteminin iletişim politikası. Mülakatta "kime ne zaman haber gidiyor?" sorusunun cevabı tam olarak bu.

### Adım 3 · Olayı mesaja çevir — `buildMessages`

```ts
const add = (userId, ev, p, title, lines, self = false) => {
  const u = who(userId);
  if (!u || !u.email || u.active === 0 || u.notify === "off" ||   // ① e-postası yok, pasif ya da kapatmış
      (userId === ev.actor && !self))                              // ② işlemi yapan kendine e-posta almaz
    return;
  const key = userId + "|" + p.id + "|" + ev.type;
  if (seen.has(key)) return;                                       // ③ aynı kişiye aynı olay için tek e-posta
  seen.add(key);
  ...
  out.push({ userId: u.id, email: u.email, subject: "[İvme] " + p.id + " · " + tr(title), ... });
};
```

- **②** Zeynep bir öneriyi kabul ettiyse "öneri kabul edildi" e-postası Zeynep'e gitmez. Zaten biliyor. Tek istisna `self = true`: Öneren kendi önerisini gönderdiğinde "Önerin alındı" e-postası alır, çünkü bu bir **alındı belgesi**.
- **③** Aynı işlemde aynı kişi birden çok yoldan alıcı olabilir (ör. hem öneren hem yeni sorumlu). Tek e-posta.
- Anonim öneride ön değerlendiriciye giden e-postada `Öneren: Anonim (adı gizli)` yazar. Ders 2'deki anonimlik e-postada da korunuyor.

### Adım 4 · Giden kutusuna yaz ve yağmuru önle — `lib/outbox.ts → notifyEvents`

```ts
const msgs = buildMessages(events, state.proposals, await recipients(), { disabled: ..., appUrl });
const byUser = new Map();
for (const m of msgs) byUser.set(m.userId, (byUser.get(m.userId) || 0) + 1);
const many = msgs.filter((m) => (byUser.get(m.userId) || 0) > 3);   // aynı kişiye 3'ten fazla
const few  = msgs.filter((m) => (byUser.get(m.userId) || 0) <= 3);
await enqueue([...few, ...combine(many, "Toplu güncelleme", appUrl)]); // fazlası tek e-postada birleşir
await processOutbox(10);                                              // hemen göndermeyi dene
```

Toplu devirde bir kişiye 40 mesaj düşerse, bu 40 mesaj **tek bir "Toplu güncelleme (40)" e-postasına** dönüşür. Yağmur önlendi.

`enqueue` her mesajı `outbox` tablosuna yazar. Kişinin tercihi "günlük özet" ise durum `digest`, değilse `pending`.

### Adım 5 · Gönder ve tekrar dene — `processOutbox`

```ts
if (!providerInfo().ready) return { sent: 0, failed: 0 };    // ① sağlayıcı ayarlı değilse dokunma, kayıtlar bekler
const rows = ... "SELECT * FROM outbox WHERE status IN ('pending','retry') AND attempts < 5 ORDER BY created_at LIMIT ?"
for (const r of rows) {
  try {
    await sendMail({ to: r.email, ... });
    ... "UPDATE outbox SET status='sent', sent_at=?, attempts=attempts+1, last_error=NULL WHERE id=?"
  } catch (err) {
    ... "UPDATE outbox SET status=CASE WHEN attempts+1>=5 THEN 'failed' ELSE 'retry' END, attempts=attempts+1, last_error=? ..."
  }
}
```

Bir mesajın yaşam döngüsü:

```mermaid
stateDiagram-v2
    [*] --> pending: anında tercih
    [*] --> digest: günlük özet tercihi
    pending --> sent: gönderildi
    pending --> retry: hata
    retry --> sent: sonraki denemede gitti
    retry --> failed: 5. deneme de başarısız
    digest --> merged: sabah özetine katıldı
    failed --> retry: yönetici yeniden dene
    sent --> [*]
```

- **①** `EMAIL_PROVIDER=log` (demo ve varsayılan kurum ayarı) iken `ready` yanlıştır. Mesajlar giden kutusunda **bekler**, hiçbir yere gitmez. Yönetici sağlayıcıyı ayarladığı gün birikmiş olanlar gönderilir.
- Hata metni `last_error` sütununa yazılır. Tanımlar → "E-posta bildirimleri" bölümündeki "Giden kutusu" tablosunda görünür. [SORUN_GIDERME](../SORUN_GIDERME.md)'deki "E-posta gitmiyor" maddesinin ilk bakılacak yeri burası.

### Adım 6 · Zamanlayıcısız günlük iş — `tick`

Gecikme hatırlatması her sabah bir kez gitmeli. Normalde bunun için bir zamanlayıcı (cron) gerekir. İvme'de ise `GET /api/state` (yani **biri uygulamayı açtığında**) şunu çağırır:

```ts
export async function tick(state, appUrl, force = false) {
  const today = trDate();                                        // Türkiye tarihi (UTC+3)
  const last = await db().prepare("SELECT v FROM kv WHERE k='daily'").first();
  if (!force && (last?.v === today || trHour() < 7)) {            // bugün çalıştıysa ya da saat 07'den önceyse
    await processOutbox(10);                                      //   sadece bekleyenleri göndermeyi dene
    return { ran: false };
  }
  await db().prepare("INSERT INTO kv (k,v) VALUES ('daily',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(today).run();
  // gecikme hatırlatmaları + bekleyen özetleri birleştir + gönder
```

Sabah 07:00'den sonra uygulamayı **ilk açan kişi**, günlük işi tetikler. `kv` tablosuna bugünün tarihi yazılır, gün içinde bir daha çalışmaz. **Benzetme:** Depoyu sabah ilk açan kişi ışıkları ve klimayı açar. Sonra gelenler dokunmaz.

Kimse açmazsa ne olur? O gün hatırlatma gitmez. Bunun için iki dış tetik var:
- **Docker'da:** `NOTIFY_CRON_SECRET` tanımlıysa `baslat.sh` içindeki küçük zamanlayıcı her sabah 07:05'te `/api/notify` ucunu çağırır.
- **Her yerde:** Kurumun kendi zamanlayıcısı (cron, Power Automate) aynı ucu `X-Ivme-Cron` başlığındaki gizli değerle çağırabilir.

## 4. Karar ve sonucu

| Karar | Kazanç | Bedel |
|---|---|---|
| Giden kutusu (tampon) | E-posta servisi çökse de işlemler sürer, e-postalar kaybolmaz | Bir tablo, bir durum makinesi ve bir yönetim ekranı daha |
| İşlemi yapan kendine e-posta almaz | Gürültü azalır | — |
| Kişi başına 3'ten fazlası birleşir | Toplu işlemlerde yağmur yok | Birleşik e-postada ayrıntı az; kişi uygulamaya girip bakmalı |
| Gecikme hatırlatması kişi başına **tek tablo** | Her geciken öneri için ayrı e-posta yerine sabah tek liste | — |
| Zamanlayıcısız `tick` | Kurulumda ek parça yok | Kimse açmazsa o gün çalışmaz; çözüm dış tetik |
| Gönderim isteğin içinde (`processOutbox(10)` beklenerek) | E-postalar çoğu zaman saniyesinde gider | **Şöyle daha iyi olur:** Aşağıya bak |

**⚠️ Burada bir test daha yapalım (koddan çıkarım, ölçülmedi):** `notifyEvents` işlemden sonra `processOutbox(10)`'u **bekliyor**. `sendMail`'in zaman aşımı mesaj başına 8 saniye ve mesajlar sırayla gönderiliyor. E-posta servisi cevap vermeden asılı kalırsa (hata dönmeden), kullanıcının "Kabul et" isteği **en kötü durumda 10 × 8 = 80 saniye** bekleyebilir. İşlem veritabanına yazılmış olur ama kullanıcı dönen tekerleği görür, belki tekrar basar. Çözüm: Gönderimi yanıttan sonraya almak (Cloudflare'de `ctx.waitUntil`, Docker'da arka plan işi). Böylece kullanıcı hemen yanıt alır, e-posta arkada gider. Önce test: `EMAIL_PROVIDER=webhook` ve cevap vermeyen bir adresle kabul işleminin süresini ölç.

## 5. Yanlış / doğru

**❌ Uygun olmayan: Kural içinde e-posta göndermek**

```ts
if (b.action === "accept") {
  ...
  await sendMail({ to: author.email, subject: "Öneriniz kabul edildi" });   // yazmadan önce gönderildi
}
```

İki sorun: (1) Yazma sonra başarısız olursa (409) e-posta gitmiş ama işlem olmamış olur. (2) `applyCommand` artık ağa bağımlı. Testler gerçek e-posta göndermeye çalışır ya da sahte servis gerektirir, saf fonksiyon olmaktan çıkar.

**✅ Doğrusu:** Kural yalnız **olay** üretir (`emit`). Gönderim, yazma başarılı olduktan sonra, ayrı bir katmanda.

**❌ Uygun olmayan: Hata olursa sessizce vazgeçmek**

```ts
try { await sendMail(m); } catch {}    // gitmediyse gitmedi
```

**✅ Doğrusu:** Hata kaydedilir (`last_error`), 5 kez denenir, sonra `failed` olur ve yönetici giden kutusunda görüp "Gönderilemeyenleri yeniden dene" diyebilir. **Hata görünür olmalı.**

## 6. Kendin dene

**A) Bir işlemin hangi e-postalara dönüştüğünü gör (5 dk)**

```bash
TSX=$(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1)
node "$TSX" docs/dersler/araclar/bildirim-dene.ts
```

Gerçek çıktıdan bir kesit (3.12.2026):

```
=== 2. Ön değerlendirici kabul ediyor ===
create (yapan: Elif Yılmaz) → olaylar: created
  ✉ Elif Yılmaz   [İvme] KZ-2026-0013 · Önerin alındı
  ✉ Zeynep Kaya   [İvme] KZ-2026-0013 · Değerlendirmeni bekleyen yeni öneri   [Öneren: Elif Yılmaz]
accept (yapan: Zeynep Kaya) → olaylar: stage → Bölüm değerlendirmesi
  ✉ Elif Yılmaz   [İvme] KZ-2026-0013 · Önerin bir sonraki aşamaya geçti
  ✉ Emre Demir    [İvme] KZ-2026-0013 · Sende bekleyen öneri: Bölüm değerlendirmesi

=== 3. Aynısı, öneri anonim ===
  ✉ Zeynep Kaya   [İvme] KZ-2026-0013 · Değerlendirmeni bekleyen yeni öneri   [Öneren: Anonim (adı gizli)]

=== 4. Aynısı, yönetici 'Kabul / aşama değişti' kuralını kapatmış ===
accept (yapan: Zeynep Kaya) → olaylar: stage → Bölüm değerlendirmesi
  (e-posta yok)
```

Okuması: Kabulü yapan Zeynep'e e-posta gitmedi (kural ②). Elif kendi önerisini gönderince "alındı" e-postasını aldı (istisna). Anonim öneride ad gizli. Kural kapatılınca olay yine üretildi ama e-postaya dönüşmedi.

**Değiştir ve gözle:** Dosyadaki bir kullanıcının `email` alanını boş yap ya da `notify: "off"` ver. O kişinin e-postaları kaybolmalı.

> **Bu aracı yazarken yaşanan küçük ders:** İlk sürümde iki komutun olaylarını sona biriktirip birlikte e-postaya çevirmiştim. "Değerlendirmeni bekleyen yeni öneri" e-postası yanlışlıkla Zeynep yerine Emre'ye gitti. Çünkü e-posta oluşturulurken öneri artık Emre'deydi. Gerçek sistem bu hatayı yapmıyor: Her komutun olayları **o komuttan hemen sonra** işleniyor (`command/route.ts`). Sıranın önemini gösteren iyi bir örnek.

**B) Canlı demoda giden kutusuna bak**

[ivme.ysfdurak.com](https://ivme.ysfdurak.com) → **Sistem yöneticisi** rolü → **Tanımlar** → **E-posta bildirimleri** bölümü. Sağlayıcı "Gönderim kapalı: e-postalar yalnızca giden kutusuna yazılır" görünmeli; kural listesinde yukarıdaki tablo var. **[doğrulanacak: demo kullanıcılarının e-postası olmadığı için giden kutusu boş görünebilir]**

## 7. Kontrol soruları

<details><summary>1. Outlook servisi 2 saat çalışmazsa İvme'de ne olur?</summary>

İşlemler normal devam eder. E-postalar giden kutusuna yazılır. Gönderim denemesi hata alınca `retry` durumuna geçer, sonraki işlemlerde ve günlük işte tekrar denenir. 5 denemede de gitmeyenler `failed` olur; yönetici servis düzelince giden kutusundaki "Gönderilemeyenleri yeniden dene" düğmesiyle gönderir. Hiçbir işlem e-posta yüzünden başarısız olmaz.
</details>

<details><summary>2. Toplu devirde bir sorumluya 25 öneri devredildi. Kaç e-posta alır?</summary>

Bir. Aynı işlemde aynı kişiye 3'ten fazla mesaj düşerse `combine` hepsini "Toplu güncelleme (25)" başlıklı tek e-postada birleştirir.
</details>

<details><summary>3. Gecikme hatırlatması hiçbir zamanlayıcı kurulmadan nasıl gidiyor, zayıf noktası ne?</summary>

Uygulamayı sabah 07:00'den sonra ilk açan kişinin `GET /api/state` isteği `tick`'i tetikler; `kv` tablosuna o günün tarihi yazılır ve gün içinde tekrar çalışmaz. Zayıf noktası: O gün kimse açmazsa hatırlatma gitmez. Çözüm: Docker'da `NOTIFY_CRON_SECRET` ile yerleşik sabah tetikleyicisi ya da kurumun kendi zamanlayıcısının `/api/notify` ucunu çağırması.
</details>

---
**İlerleme:** ☐ Okudum · ☐ Kendi cümlemle anlattım · ☐ "Kendin dene A"yı yaptım ve bir kullanıcıyı değiştirip sonucu gördüm
