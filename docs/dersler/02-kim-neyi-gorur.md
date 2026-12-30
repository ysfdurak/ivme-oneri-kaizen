# Ders 2 · Kim neyi görür? Görünürlük ve anonimlik

> **Süre:** 40 dakika · **Ön bilgi:** [Ders 1](01-bir-komutun-yolculugu.md) · **Bu dersten sonra şunu anlatabilirsin:** Bir kişinin hangi önerileri gördüğüne nerede, nasıl karar verildiğini; anonim önerinin sahibinin adının neden hiçbir ekrandan sızmadığını ve bunun nasıl kanıtlandığını.

---

## 1. Neden var?

Öneri sistemlerinin ölmesinin bir nedeni **güvensizlik**: "Ustabaşını eleştiren bir öneri verirsem adım çıkar mı?" Bu yüzden İvme'de iki kural var:

1. **Herkes her şeyi görmez.** Çalışan kendi önerilerini, değerlendirici önündeki işleri, müdür kendi kapsamını görür.
2. **Anonim öneri gerçekten anonimdir.** Önerenin adı değerlendiriciye, sistem yöneticisine, raporlara, devir kayıtlarına, hiçbir yere gitmez. Tek istisna: ödülü ödeyebilmesi için İK (ödül sorumlusu) ödül alıcısını görür. Bu istisna form açıklamasında ve KVKK bilgilendirmesinde yazıyor.

Bu kurallar arayüzde uygulansaydı ne olurdu? Sunucu bütün veriyi tarayıcıya gönderir, arayüz bazılarını "göstermezdi". Ama F12 → Ağ sekmesini açan herkes **tam veriyi** okurdu. **Gizlenmesi gereken veri tarayıcıya hiç gitmemeli.**

## 2. Kavram: "süz, sonra gizle"

**Benzetme:** Depodaki sevkiyat dosyası. Şoför yalnız kendi aracının irsaliyelerini alır (**süzme**). Bazı irsaliyelerde müşteri adı karartılmış gelir, çünkü şoförün bilmesine gerek yok (**gizleme**, İngilizcesi *redaction*). İkisi ayrı işlemlerdir: biri "hangi belgeler", diğeri "belgenin hangi satırları".

İvme'de bu iki işlem iki fonksiyondur ve ikisi de `lib/model.ts` içindedir:

| İşlem | Fonksiyon | Soru |
|---|---|---|
| Süzme | `canSee(öneri, kullanıcı, bağlam)` | Bu kişi bu öneriyi görebilir mi? (evet/hayır) |
| Gizleme | `redactProposal(öneri, görüntüleyenId, önerenAdı)` | Görebiliyorsa, hangi alanlar karartılmalı? |
| Yan kayıt gizleme | `redactSideRecords(durum, görüntüleyen)` | Ödül ve devir kayıtlarında kimlik nasıl gizlenir? |

```mermaid
flowchart LR
    A[(workspace<br/>tüm öneriler<br/>gerçek kimliklerle)] --> B{canSee?}
    B -- hayır --> X[listeye girmez]
    B -- evet --> C[redactProposal<br/>anonimse önereni 'anonim' yap]
    C --> D[endorseView<br/>eski destek listesi silinir]
    D --> E[ek dosya: içerik değil<br/>yalnız ad ve boyut]
    E --> F[Tarayıcıya giden kopya]
    A --> G[redactSideRecords<br/>ödül + devir kayıtları]
    G --> F
```

**Sıra önemli:** Önce gerçek veriyle **yetki** hesaplanır, sonra gizlenir. Tersini yapsaydık (önce gizle, sonra yetki hesapla), anonim önerinin sahibi kendi önerisini göremezdi, çünkü `author` alanı artık "anonim" olurdu.

## 3. İçeride ne oluyor?

### `canSee`: tek kural, her yerde aynı — `lib/model.ts`

```ts
export const canSee = (p, u, ctx) =>
  u.role === "admin" ||                                   // sistem yöneticisi her şeyi görür
  managesProposal(p, u, ctx) ||                           // müdür/direktör/GM: kapsamındaki öneriler
  p.author === u.id ||                                    // öneren
  (p.coAuthors || []).includes(u.id) ||                   // birlikte önerenler
  p.owner === u.id ||                                     // şu an topun kimde olduğu
  p.evaluator === u.id ||                                 // değerlendirici (sonraki aşamalarda da görür)
  p.actions.some((a) => a.owner === u.id) ||              // aksiyon sorumlusu
  p.support.some((a) => a.owner === u.id) ||              // destek birimi (IT, Teknik İşler…)
  (u.role !== "pre" && p.history.some((h) => h.actor === u.id)) || // işlem yapmış herkes, ön değerlendirici hariç
  (u.role === "reward" && p.status === "Tamamlandı");     // İK: ödül kararı için yalnız tamamlananlar
```

Bu satırları bir **iş kuralı listesi** gibi oku. Her satır bir sorunun cevabı: "Ön değerlendirici öneriyi kabul edip devrettikten sonra onu görmeye devam etmeli mi?" Aralık 2026'da önce "evet" dedin, kör testten sonra "hayır"a çevirdin: `u.role !== "pre"` koşulu bu yüzden var. Sen bu soruların cevabını verdin, kod onları sıraladı.

**Bu fonksiyon nerelerde kullanılıyor?** (depoda `grep -rn "canSee" app/api lib` ile kendin bak)

| Uç | Dosya | Ne yapıyor |
|---|---|---|
| Liste | `app/api/state/route.ts` | Görülemeyen öneriler listeye girmez |
| Ek dosya | `app/api/attachment/route.ts` | Görülemeyen önerinin fotoğrafı indirilemez |
| Benzer öneriler | `app/api/similar/route.ts` | Benzer bulunsa bile görülemeyen açılamaz |
| Tanınma ekranı | `app/api/recognition/route.ts` | "Aç" bağlantısı yalnız görülebilenlerde |
| Yapay zekâ (MCP) | `lib/mcp-tools.ts` | Yapay zekâ, anahtar sahibinin gördüğünden fazlasını göremez |

**Ders:** Görünürlük kuralı değişirse **tek bir yeri** değiştirirsin. Kural beş uçta ayrı ayrı yazılsaydı, birini unuttuğun gün açık doğardı. Gerçek hayatta en sık güvenlik açığı tam olarak budur: "listede gizledik ama ek dosya adresini unuttuk."

> **İnce ayrıntı (mülakatta fark yaratır):** `similar` ucu yetkisiz kişiye 403 değil **404 "Öneri bulunamadı."** döner. 403 dönseydi, saldırgan numaraları tek tek deneyerek "KZ-2026-0040 var ama ben göremiyorum" bilgisini toplardı. 404 ile var olup olmadığı da sızmaz.

### `redactProposal`: kimliği karartmak — `lib/model.ts`

```ts
export function redactProposal(p, viewerId, authorName?) {
  if (!p.anonymous || p.author === viewerId) return p;   // ① anonim değilse ya da bakan önerenin kendisiyse dokunma
  const a = p.author;
  const r = (id) => (id === a ? ANON : id);              // ② önerenin kimliği geçen her yere "anonim"
  const scrub = (t) => authorName && typeof t === "string" ? scrubName(t, authorName) : t; // ③ metin içindeki ad
  return {
    ...p,                                                // ④ orijinal nesneyi değiştirmez, kopya döner
    author: ANON,
    owner: r(p.owner),                                   // revizyondaki öneride sahibi önerendir
    history: (p.history || []).map((h) => ({ ...h, actor: r(h.actor), text: scrub(h.text) })),
    comments: p.comments?.map((c) => ({ ...c, actor: r(c.actor) })),
    actions: (p.actions || []).map((x) => ({ ...x, owner: r(x.owner) })),
    support: (p.support || []).map((x) => ({ ...x, owner: r(x.owner) })),
  };
}
```

- **②** Sadece `author` alanını gizlemek yetmez. Öneren aksiyon sorumlusuysa, yorum yazdıysa, geçmişte bir işlem yaptıysa kimliği o alanlardan da okunur. Bu yüzden **önerenin kimliği geçebilecek her alan** taranıyor.
- **③** Kimlik numarası değil, **ad metin içinde** de geçebilir: "Kullanıcı devri: Zerrin Gizlioğlu → Değer Lendirici". `scrubName` bu adı "Öneren (anonim)" ile değiştirir.
- **④** `{ ...p }` yeni bir nesne. Veritabanındaki kayıt değişmiyor, yalnız tarayıcıya giden kopya değişiyor. Yetki kontrolleri hep gerçek kayıt üzerinde.

### `scrubName`: neden basit "bul-değiştir" değil?

```ts
export function scrubName(text, name) {
  if (!name) return text;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");          // addaki özel karakterleri etkisizleştir
  return text.replace(
    new RegExp("(?<![\\p{L}\\p{N}])" + esc + "(?![\\p{L}\\p{N}])", "gu"),  // önünde/arkasında harf yoksa
    () => ANON_LABEL);
}
```

İki tuzak var:

1. **"Ali Kaya" gizlenirken "Ali Kayalı" bozulmamalı.** Bu yüzden adın önünde ve arkasında harf/rakam olmaması aranıyor (`(?<!...)` ve `(?!...)`: "öncesinde şu olmasın", "sonrasında şu olmasın").
2. **Klasik `\b` (kelime sınırı) Türkçe harfleri tanımıyor.** `\b` için "ö", "ş", "ı" harf değil. "Gizlioğlu" adı `\b` ile aranınca yanlış yerlerden bölünürdü. Bu yüzden Unicode harf sınıfı `\p{L}` kullanılıyor ve sonda `u` bayrağı var. Bu, Türkçe yazılımda çok sık yapılan bir hatadır. Mülakatta anlatmaya değer.

### `redactSideRecords`: unutulan yüzeyler

Öneri kopyasını gizlemek yetmedi. Denetim sırasında (kayıt GH-009) iki sızıntı bulundu:

- **Ödül kayıtları:** Alıcı listesinde önerenin kimliği vardı. Sistem yöneticisi bunu görebiliyordu.
- **Devir kayıtları:** "Zerrin'in işleri Değer'e devredildi" kaydı, revizyondaki anonim önerinin sahibini ele veriyordu.

Çözüm: Bu kayıtlar da görüntüleyene göre süzülüyor. Ödülde alıcıyı yalnız İK ve önerenin kendisi görüyor. Devir kayıtları yalnız yöneticiye gidiyor, anonim önerinin değişikliği ondan da çıkarılıyor.

**Bu nasıl kanıtlanıyor?** `tests/anonimlik.test.ts` bir "süpürme" testi: Sahte bir anonim öneri kurup **bütün yüzeylerden** (öneri kopyası, ödül, devir, durum panosu, rapor oluşturucu, tanınma ekranı) dönen veriyi metne çeviriyor ve içinde önerenin kimliği ya da adı geçiyor mu diye bakıyor:

```ts
const sizdi = (v) => { const t = JSON.stringify(v); return t.includes("u-yazar") || t.includes(AD); };
for (const v of ["u-deg", "u-yon", "u-ik", "u-diger"])
  assert.ok(!sizdi(redactProposal(p, v, AD)), `öneri kopyası sızdı: ${v}`);
```

Bu yaklaşım güçlü, çünkü alan alan kontrol etmiyor: **çıktının tamamında** adı arıyor. Yarın biri öneriye yeni bir alan eklese ve oraya önerenin kimliğini koysa, test kendiliğinden yakalar.

## 4. Karar ve sonucu

| Karar | Kazanç | Bedel / sınır |
|---|---|---|
| Görünürlük tek fonksiyonda (`canSee`) | Beş uç ve MCP aynı kuralı kullanıyor; değişiklik tek yerde | Fonksiyon her istekte bütün öneriler için çalışıyor. Öneri sayısı arttıkça maliyet artar (Ders 3) |
| Gizleme sunucuda, kopya üzerinde | Tarayıcıya gizli veri hiç gitmiyor | Arayüz "anonim" değerini her yerde doğru göstermeli (ör. ad yerine "Öneren (anonim)") |
| İK'nın ödül alıcısını görmesi | Ödül ödenebiliyor | Anonimlik "mutlak" değil, "İK hariç". Bu, kullanıcıya formda açıkça söyleniyor. Dürüstlük kararı |
| Küçük ekipte içerikten tahmin engellenemez | — | Arayüzde açıkça yazıyor. Teknik çözümü olmayan bir sınırı **saklamak yerine söylemek** de bir karar |

## 5. Yanlış / doğru

**❌ Uygun olmayan yapı: gizlemeyi arayüzde yapmak**

```tsx
// Sunucu tüm öneriyi gönderiyor, arayüz adı göstermiyor
<td>{p.anonymous ? "Anonim" : userName(p.author)}</td>
```

Ekranda "Anonim" yazar ama Ağ sekmesindeki yanıtta `"author": "u-yazar"` durur. Kimlik bir tıkla bulunur.

**✅ Doğrusu:** Sunucu `author: "anonim"` gönderir (`redactProposal`). Arayüz istese de gerçek kimliği bilemez.

**❌ Uygun olmayan yapı: yetkiyi gizlenmiş kopya üzerinde hesaplamak**

```ts
const copy = redactProposal(p, u.id);
if (canSee(copy, u)) ...   // copy.author artık "anonim": öneren kendi önerisini göremez
```

**✅ Doğrusu:** `state/route.ts` içindeki sıra: önce `filter(p => canSee(p, ...))` (gerçek kayıt), sonra `map(p => redactProposal(p, ...))`.

**❌ Uygun olmayan yapı: Türkçe adı `\b` ile aramak**

```ts
text.replace(new RegExp("\\b" + name + "\\b", "g"), "Öneren (anonim)")
```

"Ş", "ö", "ı" ile başlayan ya da biten adlarda eşleşme kaçar ya da kelimenin ortasından bölünür. Ad sızar.

**✅ Doğrusu:** `\p{L}` sınıfı ve `u` bayrağı (`scrubName`).

## 6. Kendin dene

**A) Testi çalıştır**

```bash
TSX=$(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1)
node "$TSX" tests/anonimlik.test.ts
```

Beklenen: `Anonymity sweep passed: proposal copy, rewards (HR only), transfers (admin, anon changes removed), dashboard, report builder, recognition.`

**B) Canlı demoda gör**

1. [ivme.ysfdurak.com](https://ivme.ysfdurak.com) → **Çalışan** rolü → yeni öneri → formda **Adımı gizle (anonim öneri)** kutusunu işaretle → gönder.
2. Çıkış yap → **Ön değerlendirme** rolüyle gir → F12 → Ağ → `state` isteğinin **Response**'unda o öneriyi bul. `author` alanı `"anonim"` olmalı; geçmiş satırlarında çalışanın adı geçmemeli.
3. Aynı yanıtta başka bir anonim olmayan öneriyle karşılaştır: orada `author` bir kullanıcı kimliği.

**C) Sızıntıyı kendin yarat:** [LAB_BOZARAK_OGREN.md → Laboratuvar 2](../LAB_BOZARAK_OGREN.md#laboratuvar-2-anonimlik-sızıntısı).

## 7. Kontrol soruları

<details><summary>1. Ön değerlendirici bir öneriyi kabul edip bölüme devretti. Ertesi gün o öneriyi listesinde hâlâ görür mü? Hangi satır sayesinde?</summary>

Hayır (30 Aralık 2026 kararı). Öneride işlem yapan herkes onu görmeye devam eder, ama `canSee` içindeki `u.role !== "pre"` koşulu ön değerlendiriciyi ayırır: tek adımı yapan rol yalnız bekleyen işini görür. Öneri kendi önerisiyse ya da yeniden ona düşerse görür. Bölüm sorumlusu ise `evaluator` olduğu için hep görür.
</details>

<details><summary>2. Ekranda "Anonim" yazması neden yetmez? Gerçek koruma nerede?</summary>

Ekran tarayıcıya gelen verinin bir görüntüsü. Veri içinde kimlik varsa Ağ sekmesinden okunur. Gerçek koruma sunucuda: `redactProposal` tarayıcıya giden kopyada `author`, `owner`, geçmiş, yorum, aksiyon ve destek alanlarındaki kimliği "anonim" yapar, metin içindeki adı da siler.
</details>

<details><summary>3. Anonim önerinin sahibini sistem yöneticisi görebilir mi? Kim görebilir, neden?</summary>

Hayır, sistem yöneticisi de göremez (öneri kopyasında ve ödül alıcı listesinde "anonim" görür). Yalnız önerenin kendisi ve ödülü ödemek için İK (ödül sorumlusu) ödül kaydında alıcıyı görür. Bu istisna formda ve KVKK metninde yazılı.
</details>

---
**İlerleme:** ☐ Okudum · ☐ Kendi cümlemle anlattım · ☐ Laboratuvar 2'yi yaptım
