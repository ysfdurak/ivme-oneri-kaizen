# Ders 6 · MCP katmanı: yapay zekâ asistanı İvme'yi nasıl, ne kadar görebiliyor?

> **Süre:** 45 dakika · **Ön bilgi:** [Ders 1](01-bir-komutun-yolculugu.md), [Ders 2](02-kim-neyi-gorur.md) · **Bu dersten sonra şunu anlatabilirsin:** MCP'nin ne olduğunu; bir şirketin kendi yapay zekâ asistanının İvme'den neyi okuyup neyi okuyamadığını; "yapay zekâ benim web'de göremediğimi görebilir mi?" sorusunun neden "hayır" olduğunu ve bunun kanıtını.

---

## 1. Neden var?

Bir müdür sabah asistanına şunu sormak ister: "Bende bekleyen öneriler hangileri, hangisi gecikmiş?" Ya da "Bu öneriye benzer daha önce ne gelmişti?" Bu soruların cevabı İvme'de var. Ama asistan İvme'ye nasıl erişecek?

Senin bu konudaki kararın çok net (Kasım 2026): **Öneri içeriği hiçbir dış yapay zekâya gitmez, maskeli bile.** MCP yalnız **kurumun kendi** yapay zekâsına bağlanabilir. Kurum istemezse hiç açılmaz.

Yani bu katman iki zıt ihtiyacı dengeliyor: **erişim kolaylığı** ve **veri sınırı**.

## 2. Kavram: MCP nedir?

**MCP (Model Context Protocol):** Yapay zekâ asistanlarının dış uygulamaların **araçlarını** kullanmasını sağlayan ortak bir dil. Uygulama "bende şu araçlar var, şu girdileri alır" diye bir liste sunar; asistan gerekince bir aracı çağırır, sonucu okur ve kullanıcıya cevap verir.

**Benzetme:** Depoda bir danışma masası. Dışarıdan gelen biri (asistan) depoya giremez, raflara dokunamaz. Masadaki görevliye (MCP ucu) **belirli soruları** sorabilir: "Bende bekleyen iş var mı?", "Şu numaralı öneri ne durumda?" Görevli her soruyu, **soranın kartının yetkisi** çerçevesinde cevaplar. Masada sadece **soru-cevap** var: "şu paleti taşı" gibi bir emir veremezsin.

İvme'de bu masanın beş sorusu (aracı) var, hepsi **salt okuma**:

| Araç | Ne döner |
|---|---|
| `bekleyen_islerim` | Kişinin sorumlu olduğu açık öneriler ve aksiyonlar |
| `oneri_detayi` | Bir önerinin ayrıntısı (görme yetkisi varsa) |
| `benzer_oneriler` | Benzer öneriler ([Ders 7](07-benzer-oneri.md) algoritmasıyla) |
| `gecikenler` | Hedef süresini aşanlar |
| `kazanc_ozeti` | Kazanç toplamları |

Kabul, ret, devir gibi **kararlar MCP'de yok**. Bilinçli bir sınır: Karar web'de, insanın elinde kalıyor.

## 3. İçeride ne oluyor?

```mermaid
sequenceDiagram
    participant A as Kurumun asistanı
    participant M as /api/mcp (app/api/mcp/route.ts)
    participant T as lib/tokens.ts
    participant P as lib/mcp-protocol.ts
    participant R as lib/mcp-tools.ts
    A->>M: POST {jsonrpc, method:"tools/call", name:"oneri_detayi"}<br/>Authorization: Bearer ivme_…
    M->>M: ① BT kilidi (IVME_EDITION=surec) var mı? varsa 404
    M->>M: ② başka siteden mi? ise 403
    M->>M: ③ yönetici MCP'yi açmış mı? değilse 404
    M->>T: ④ anahtar geçerli mi? (özet, süre, kişi aktif)
    T-->>M: kullanıcı (anahtar sahibi)
    M->>P: handleRpc(mesaj)
    P->>R: runTool(ad, girdiler, durum, kullanıcılar, SAHİP)
    R->>R: ⑤ canSee + redactProposal (web ile aynı)
    R-->>A: sonuç (JSON)
```

### Dört kapı — `app/api/mcp/route.ts`

```ts
export async function POST(req: Request) {
  if (edition() !== "ai") return json({ error: "Bulunamadı." }, 404);             // ① BT kilidi kapısı
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin)
    return json({ error: "Geçersiz kaynak." }, 403);                             // ② köken kapısı
  const { state, all } = await workspace();
  if (!state.settings?.ai?.mcp) return json({ error: "Bulunamadı." }, 404);       // ③ yönetici anahtarı
  const u = await userFromToken(req);
  if (!u) return json({ error: "Geçerli bir erişim anahtarı gerekli." }, 401, …);  // ④ kişisel anahtar
```

- **①** Tek paket kullanıldığı için bu kapı normalde açıktır. Yalnız kurum `IVME_EDITION=surec` verirse (BT kilidi) kapanır; o zaman yönetici bile Tanımlar'dan MCP'yi açamaz.
- **① ve ③ neden 404, 403 değil?** Kapalıyken uç **yokmuş gibi** davranıyor. Dışarıdan tarayan biri "burada kilitli bir kapı var" bilgisini bile alamıyor. Ders 2'deki `similar` ucunun 404 dönmesiyle aynı mantık.
- **③** BT kilidi yoksa bile MCP **varsayılan kapalı**. Sistem yöneticisi Tanımlar'dan açmalı (`aiSettings` komutu). Açma/kapama denetim izine yazılıyor: "Yapay zekâ (MCP) erişimi açıldı."

### Kişisel anahtar — `lib/tokens.ts`

```ts
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));        // 256 bit rastgele
  return "ivme_" + btoa(String.fromCharCode(...bytes))...;         // önek: sızarsa tanınsın
}
...
await db().prepare("INSERT INTO api_tokens (id,user_id,hash,name,created_at,expires_at) VALUES (?,?,?,?,?,?)")
  .bind(id, userId, await hash(token), ...,  now + TOKEN_DAYS * 86400000)   // özet saklanır, 90 gün
```

```ts
"SELECT users.*, api_tokens.id AS token_id FROM api_tokens JOIN users ON users.id=api_tokens.user_id
 WHERE api_tokens.hash=? AND api_tokens.expires_at>? AND users.active=1 AND users.must_change=0"
```

| Özellik | Neden |
|---|---|
| Anahtar yalnız oluşturulduğu an **bir kez** gösterilir, veritabanında **özeti** durur | Veritabanı sızsa bile anahtarlar kullanılamaz (oturum çereziyle aynı mantık, Ders 1) |
| `ivme_` öneki | Anahtar yanlışlıkla bir yere yapıştırılırsa (ör. GitHub'a) gizli değer tarayıcıları tanır |
| 90 gün süre, kişi başı en fazla 3 | Unutulan anahtar sonsuza kadar açık kalmaz |
| `users.active=1 AND users.must_change=0` | Kişi pasife alınırsa anahtarları da **aynı anda** ölür; ayrıca iptal etmeye gerek yok |
| Her anahtar **bir kişiye** ait | Asistan, anahtar sahibinin gözüyle görür; "sistem hesabı" diye her şeyi gören bir anahtar yok |

### Görünürlük: web ile birebir aynı — `lib/mcp-tools.ts`

```ts
const visible = state.proposals
  .filter((p) => canSee(p, viewer, ctx))                                              // Ders 2'deki kural
  .map((p) => endorseView(redactProposal(p, viewer.id, authorName), viewer.id));        // Ders 2'deki gizleme
```

Dosyanın başındaki yorum projenin ilkesini yazıyor: **"Kural kopyalanmaz."** MCP için ayrı bir görünürlük kuralı yazılsaydı, bir gün web kuralı değişip MCP kuralı unutulurdu ve asistan, sahibinin web'de göremediğini görürdü. Aynı fonksiyonu kullanmak bunu **imkânsız** kılıyor.

Ek sınırlar: Ekler (fotoğraf, PDF) modele gönderilmez, yalnız adları ve türleri gider. Araçların hepsi `readOnlyHint: true` ile işaretli: İstemci uygulama kullanıcıya "bu araç bir şey değiştirmez" diye gösterebilir.

### Protokol — `lib/mcp-protocol.ts`

MCP, JSON-RPC 2.0 denen basit bir mesaj biçimi kullanır: `{ "jsonrpc": "2.0", "id": 1, "method": "...", "params": {...} }`. Bu dosya **saf**: Kimlik doğrulama yapmaz, veritabanına dokunmaz, yalnız mesajı yorumlar ve araç çalıştıran fonksiyonu çağırır. Desteklenen yöntemler: `initialize`, `ping`, `tools/list`, `tools/call`, bildirimler.

Ayrıntı: Araç içinde yetki hatası olursa (ör. görülemeyen öneri) bu **protokol hatası değil, okunabilir bir sonuç** olarak döner (`isError: true`). Böylece asistan kullanıcıya "Bu öneriyi görme yetkin yok" diyebilir; bağlantı kopmuş gibi davranmaz.

## 4. Karar ve sonucu

| Karar | Kazanç | Bedel |
|---|---|---|
| Salt okuma | Asistan yanlış anlayıp bir öneriyi reddedemez; karar insanda | "Asistanla kabul et" gibi kolaylıklar yok |
| Kişisel anahtar, sahibinin yetkisiyle | Yetki modeli tek; denetlemesi kolay | Her kullanıcının kendi anahtarını alması gerekir |
| Varsayılan kapalı, yönetici açar | BT'nin bilgisi dışında açılamaz | Kurulumda bir adım daha |
| Tek paket, MCP ayarla açılır, varsayılan kapalı; isteyen kurum için BT kilidi | Tek zip, tek test matrisi; kurum ihtiyacına göre üç durum: kapalı (varsayılan), açık, kilitli | MCP kodu her pakette fiziksel olarak var; "kod bile olmasın" talebi artık yalnız kilitle karşılanıyor |

**✅ Karar ve uygulama (4.12.2026):** Aralık 2026 standardın ("MCP'li projelerde ayrı sürüm yapılmasın; tek paket, MCP bir ayarla açılsın, kurumda varsayılan kapalı") İvme'ye uygulandı. Neler değişti:
- `lib/edition.ts`: Boş ya da `ai` → MCP ayarı kullanılabilir (yine de kapalı başlar). Yalnız `surec` BT kilididir.
- `wrangler.jsonc` → `kurum` ortamı artık `IVME_EDITION: "ai"`; `kurulum/.env.ornek`'te kilit satırı yorum olarak duruyor.
- `scripts/paketle.mjs` tek paket üretiyor; `surum.yml` tek kaynak zip'i (`ivme-<sürüm>-kaynak.zip`) yayınlıyor.
- `tests/mcp.integration.cjs`: Senaryo artık `IVME_EDITION` verilmeden (kurum varsayılanı) başlıyor ve "kapalı başlar" kontrolüyle açılıyor; sonda BT kilidi deneniyor.

**Yaşanan küçük tuzak:** `surum.yml`'deki 50 MB boyut kontrolü `*-kaynak-*.zip` desenini arıyordu. Yeni ad (`ivme-<sürüm>-kaynak.zip`) bu desene uymuyor. Desen `*-kaynak*.zip` yapıldı ve paketleme adımı yerelde denendi (3,4 MB, kontrol geçti). Desen düzeltilmeseydi bir sonraki sürüm etiketinde iş akışı durabilirdi. Ders: **Bir dosyanın adını değiştirdiğinde, o adı arayan her şeyi ara** (`grep -rn "kaynak-" .github`).

## 5. Yanlış / doğru

**❌ Uygun olmayan: Asistana "her şeyi gören" bir servis hesabı vermek**

```ts
// MCP için ayrı bir anahtar: bütün öneriler, bütün kişiler
const visible = state.proposals;     // kim soruyor fark etmez
```

Çalışan Elif kendi asistanına "geçen ay reddedilen önerileri ve önerenlerini listele" der; asistan anonim önerilerin sahiplerini de söyler. Web'de imkânsız olan, asistan üzerinden mümkün olur.

**✅ Doğrusu:** Anahtar bir kişiye ait; araçlar `canSee` ve `redactProposal`'ı kullanır.

**❌ Uygun olmayan: Anahtarı düz metin saklamak**

```sql
INSERT INTO api_tokens (user_id, token) VALUES (?, 'ivme_Xa9…')
```

**✅ Doğrusu:** `hash` sütunu. Test bunu açıkça sınıyor: Veritabanının bütün içeriğinde anahtarın kendisi aranıyor ve bulunmaması bekleniyor.

## 6. Kendin dene

**A) Uçtan uca testi oku ve çalıştır (15 dk)**

```bash
bash scripts/test.sh                 # bir kez: sunucu kodunu test için derler
node tests/mcp.integration.cjs
```

Beklenen: `MCP integration passed: single package (off by default), IT lock, admin switch, personal tokens (hashed, revocable), auth/origin checks, protocol flow, web-equal visibility, anonymity.`

Sonra `tests/mcp.integration.cjs` dosyasını aç. Testin kendisi bir **senaryo** gibi okunuyor: Yönetici MCP'yi açar → çalışan anonim öneri verir ve anahtar alır → anahtarsız, yanlış anahtarlı ve başka siteden gelen istekler reddedilir → ön değerlendirici kendi anahtarıyla öneriyi görür ama önerenin adı "Anonim çalışan" → IT kullanıcısı öneriyi web'de göremediği için MCP'de de göremez → anahtar iptal edilince çalışmaz → yönetici MCP'yi kapatınca hiçbir anahtar çalışmaz → BT kilidinde (`IVME_EDITION=surec`) uç hiç yok ve ayar açılamıyor.

Her `assert` satırının yanına bu dersten hangi kurala karşılık geldiğini not al (①②③④, `canSee`, özet saklama). 10 satır yazınca konuyu bitirmişsin demektir.

**B) Bozarak öğren:** `lib/mcp-tools.ts` içindeki (≈140. satır) `.filter((p) => canSee(p, viewer as any, ctx))` satırını `.filter(() => true)` yap ve birim testini çalıştır:

```bash
TSX=$(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1)
node "$TSX" tests/mcp.test.ts
```

Gerçek çıktı (3.12.2026):

```
AssertionError [ERR_ASSERTION]: Missing expected rejection (ToolError).
    at async <anonymous> (.../tests/mcp.test.ts:62:3)
```

Okuması: Test, öneriyi göremeyen birinin (`outsider`) `oneri_detayi` aracını çağırınca hata almasını bekliyordu; filtre kalkınca araç öneriyi verdi. Asistan, sahibinin web'de göremediği bir öneriyi okudu.

> **Dikkat, gerçek bir tuzak:** Bu denemede önce yalnız `node tests/mcp.integration.cjs` çalıştırdım ve test **geçti**. Çünkü entegrasyon testleri `scripts/test.sh`'in derlediği kopyayı (`/tmp/kaizen-server-tests`) kullanıyor; `test.sh` ise birim testi düştüğü için derleme adımına hiç gelmemişti ve eski (doğru) kod test edildi. Ders: **Bir testin geçmesi, değiştirdiğin kodu test ettiği anlamına gelmez.** Değişikliği gerçekten sınayan testi düşürerek görmeden emin olma.

Geri al: `git checkout -- lib/mcp-tools.ts`

## 7. Kontrol soruları

<details><summary>1. Bir çalışan MCP anahtarıyla asistanına "bütün önerileri listele" derse ne görür?</summary>

Yalnız web'de görebildiklerini: kendi önerileri, birlikte önerdikleri, sorumlu olduğu ya da işlem yaptığı öneriler. Araçlar web ile aynı `canSee` fonksiyonunu kullanır. Anonim önerilerde önerenin adı "Anonim çalışan" olarak döner.
</details>

<details><summary>2. Bir çalışan işten ayrıldı ve pasife alındı. Asistanına verdiği anahtarı ayrıca iptal etmek gerekir mi?</summary>

Hayır. Anahtar doğrulama sorgusu `users.active=1` koşulunu içeriyor; kişi pasife alındığı an anahtarları da çalışmaz. (İptal etmek yine de iyi bir alışkanlık; kişi yeniden aktif edilirse anahtar canlanır. Süre 90 gün.)
</details>

<details><summary>3. MCP kapalıyken uç neden 403 değil de 404 dönüyor?</summary>

403 "burada bir şey var ama sana yasak" demektir; tarama yapan biri MCP'nin kurulu olduğunu öğrenir. 404 ile uç yokmuş gibi görünür. Gereksiz bilgi verilmez.
</details>

---
**İlerleme:** ☐ Okudum · ☐ Kendi cümlemle anlattım · ☐ "Kendin dene A ve B"yi yaptım
