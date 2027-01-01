# İvme · Proje rehberi (hâkimiyet dokümanı)

Bu belge projenin "her şeyi tek yerde" kopyasıdır: ne yaptık, neden böyle yaptık, kod nerede ne iş görüyor, nasıl yayınlanıyor, nasıl test ediliyor, mülakatta ne sorulur. Kodu yapay zekâ (Claude) yazdı; ürün kararları senin. Bu belgenin amacı, yardım almadan projeyi anlatıp savunabilmen.

- **Ortak altyapı** (GitHub iş akışı, Cloudflare, VPS, güvenlik, lisans) ayrı bir el kitabında anlatılır; burada yalnız İvme'ye özgü kısımlar var.
- **[doğrulanacak]** işaretli satırlar depodan ya da sohbetlerden kesinleştirilemedi. Kontrol edince işareti kaldır.
- Ayrıntılı tarihçe: [IYILESTIRME_NOTLARI.md](IYILESTIRME_NOTLARI.md) · kısa mülakat kartı: [MULAKAT.md](MULAKAT.md) · ilk pilot kararları: [KABUL_VE_KARAR_NOTLARI.md](KABUL_VE_KARAR_NOTLARI.md)

---

## 0. Nasıl okunur? (3 katman)

Bu rehber bir **eğitim dokümanı**: Okuyup geçmek için değil, sonunda projeyi yardımsız anlatıp savunabilmen için. Üç katmanda okunur:

| Katman | Süre | Ne oku | Sonunda ne yapabilirsin |
|---|---|---|---|
| **1. Özet** | 15 dk | Bu dosyanın 1, 2 ve 3. bölümleri + [MULAKAT.md](MULAKAT.md) | Projeyi 2 dakikada anlatırsın |
| **2. Tur** | 1 saat | Bu dosyanın tamamı + [ZOR_SORULAR.md](ZOR_SORULAR.md) | Teknik sorulara üst düzeyde cevap verirsin |
| **3. Derin dersler** | Her biri 40–60 dk | Aşağıdaki dersler + laboratuvar | Kodu açıp gösterir, bozup düzeltirsin |

**Dersler** (her biri aynı 7 adımlı kalıpla: neden var → kavram → içeride ne oluyor → karar ve sonucu → yanlış/doğru → kendin dene → kontrol soruları):

1. [Bir tıklamanın yolculuğu: "Kabul et"e basınca ne olur?](dersler/01-bir-komutun-yolculugu.md) · komut, yetki, eşzamanlılık
2. [Kim neyi görür? Görünürlük ve anonimlik](dersler/02-kim-neyi-gorur.md) · `canSee`, `redactProposal`, süpürme testi
3. [Veri modeli: tek JSON neden, sınırı ne?](dersler/03-veri-modeli.md) · tablolar, kapasite rakamları, kurum ölçeğinde doğru model
4. [Yayın ve kurulum kiti: kod GitHub'dan çalışan uygulamaya nasıl gidiyor?](dersler/04-yayin-ve-kurulum-kiti.md) · CI, Workers Builds, sürüm paketi, Docker imajı, sertleştirme, duman testi, yedek
5. [Bildirimler ve giden kutusu](dersler/05-bildirimler-ve-giden-kutusu.md) · olay → kural → mesaj, yağmur önleme, 5 deneme, zamanlayıcısız günlük iş
6. [MCP katmanı: yapay zekâ asistanı ne kadar görebiliyor?](dersler/06-mcp-katmani.md) · dört kapı, kişisel anahtar, web ile aynı görünürlük
7. [Benzer öneri: yapay zekâsız "bu daha önce önerildi mi?"](dersler/07-benzer-oneri.md) · kelime ağırlığı (TF-IDF), Türkçe kökleme ve hataları, değiştirilebilir sağlayıcı

**Uygulamalı:** [Bozarak öğren laboratuvarı](LAB_BOZARAK_OGREN.md) · [Sorun giderme kitabı](SORUN_GIDERME.md) · [Zor sorular ve senaryolar](ZOR_SORULAR.md) · [Soru bankası](SORU_BANKASI.md)

### İlerleme tablosu

İşaretlemek için `☐`'yi `☑` yap. "Kendi cümlemle anlattım" adımında konuyu Claude'a yazılı ya da sesli anlatırsın; eksik ve yanlışlar işaretlenip buraya not düşülür.

| Konu | Okudum | Kendi cümlemle anlattım | Bozup düzelttim | Not |
|---|---|---|---|---|
| Ders 1 · Komutun yolculuğu | ☐ | ☐ | ☐ Lab 1, ☐ Lab 3 | |
| Ders 2 · Görünürlük ve anonimlik | ☐ | ☐ | ☐ Lab 2 | |
| Ders 3 · Veri modeli | ☐ | ☐ | ☐ "Kendin dene A" | |
| Güvenlik kapısı (sameOrigin, çerez) | ☐ | ☐ | ☐ Lab 4 | |
| Ders 4 · Yayın ve kurulum kiti | ☐ | ☐ | ☐ "Kendin dene B" (mühür) | |
| Ders 5 · Bildirimler | ☐ | ☐ | ☐ `bildirim-dene.ts` | |
| Ders 6 · MCP | ☐ | ☐ | ☐ "Kendin dene B" | |
| Ders 7 · Benzer öneri | ☐ | ☐ | ☐ `benzerlik-dene.ts` | |
| Kendi kuralını ekle | — | — | ☐ Lab 5 | |
| Zor sorular (9 soru) | ☐ | ☐ sesli cevap | — | |

---

## 1. Bir bakışta

| | |
|---|---|
| **Ne** | Çalışan önerisi ve kaizen yönetimi: öneriden ödüle tek akış |
| **Kimin için** | Öneren çalışan (telefon), değerlendirici ve müdür (masaüstü), İK (ödül), sistem yöneticisi |
| **Canlı demo** | [ivme.ysfdurak.com](https://ivme.ysfdurak.com) (TR) · [ivme-en.ysfdurak.com](https://ivme-en.ysfdurak.com) (EN). Rol seçerek şifresiz giriş, her gece sıfırlanır |
| **Depo** | github.com/ysfdurak/ivme-oneri-kaizen (herkese açık, PolyForm Shield 1.0.0) |
| **Durum** | Tamamlandı (15 Kasım 2026), İngilizce sürüm 16 Kasım 2026. Yalnız portföyde; pilot bir şirket isterse |
| **İlk commit** | 12 Kasım 2026 · Kasım sonu itibarıyla 45 commit, 19 PR |

## 2. Sorun ve senin kararların

**Sorun:** Öneri sistemleri genelde şu yüzden ölür: öneren ne olduğunu göremez, öneri birinin masasında bekler, kazanç ölçülmez, geri bildirim gelmez. Şirketindeki mevcut sistemin sorunlarını gördün ve "bir öneri sistemi nasıl olmalı" sorusuna genel bir ürünle cevap verdin. İçinde şirketine ait hiçbir şey yok.

**Senin koyduğun kurallar** (mülakatta "bunu ben belirledim" diyebileceğin yerler):
- "Bölüm" kişinin organizasyondaki departmanı değil, önerinin gittiği iş alanıdır (Mal Kabul, Depolama…). Her bölümün tek sorumlusu var.
- Devir geri alınabilir olmalı. Kullanıcıyı pasife almak için yerine birini göstermek zorunlu olmamalı.
- Vardiya alanı yok; yerine Lokasyon (panolarda da).
- Organizasyon: müdürlük → direktörlük → genel müdürlük; üst seviyeler isteğe bağlı açılır.
- Uygulamanın ayrı "başlat / bitir" düğmesi ve aksiyonun ara durumu yok (17.12.2026): aksiyon yazılır, yapıldı / yapılamadı diye kapatılır, son açık aksiyon kapanınca öneri kazanç girişine geçer. Uygulanamayan öneri kazanç adımına gitmez, ayrı durumda kapanır.
- Öneri içeriği hiçbir dış yapay zekâya gitmez, maskeli bile. MCP yalnız kurumun kendi yapay zekâsına bağlanır.
- Tek paket (Aralık 2026 standardı, 4.12.2026'da uygulandı): MCP ayarla açılır, kurumda varsayılan kapalı; isteyen kurum için BT kilidi (`IVME_EDITION=surec`). Kasım'daki "iki sürüm" kararının yerini aldı.
- Mağaza uygulaması yok; telefonda web yeterli.
- Kuruma özgü listeler (öneri sınıfı, ret nedeni, kazanç türü, puan tablosu, gün sayımı, para birimi) Tanımlar ekranından yönetilir. Varsayılan para birimi TL.
- Canlı demoda şifresiz rol seçimi, örnek veri, gece sıfırlama.
- İngilizce sürüm için ayrı bir İngilizce demo şirketi ve her şeyin (e-postalar dahil) çevirisi.

## 3. Mimari ve veri akışı

```
Telefon / tarayıcı (React arayüzü, app/uygulama.tsx)
        │  fetch  /api/state  /api/command  /api/attachment ...
        ▼
Cloudflare Worker (worker/index.ts)
   ├─ güvenlik başlıkları (CSP, HSTS...), ?lang= yönlendirmesi
   ├─ API uçları (app/api/*/route.ts)
   │     oturum + origin denetimi (lib/server.ts)
   │     ▼
   │   ÇEKİRDEK: lib/workflow.ts → applyCommand(durum, komut, kullanıcı, kullanıcılar)
   │             lib/model.ts    → canSee, redactProposal (görünürlük, anonimlik)
   │     ▼
   │   D1 (SQLite): users · sessions · workspace(data JSON, version) · outbox · kv
   ├─ /api/mcp  → lib/mcp-protocol.ts → lib/mcp-tools.ts (salt okuma, aynı çekirdek)
   └─ scheduled (her gece 00:00 UTC): vitrin verisini sıfırla
```

**Akıştaki en önemli fikir:** Arayüz bir "komut" gönderir (`{action: "accept", id: "KZ-2026-0013", version: 41}`). Sunucu çalışma alanını okur, `applyCommand` ile kuralları uygular, sürüm tutuyorsa yazar. Bütün yetki ve durum geçişleri tek bir saf fonksiyonda; bu yüzden sunucuya ve arayüze dokunmadan test edilebiliyor.

**Aşamalar** (`lib/model.ts → STAGES`): Ön değerlendirme → Bölüm değerlendirmesi → Aksiyon planlama → Uygulamada → Kazanç girişi → Kazanç onayı → Puanlama → Tamamlandı. Kapanış durumları: Tamamlandı, Reddedildi, İptal edildi, Uygulanamadı.

**Derinlemesine:** Bir komutun bu şemadaki her kutudan gerçek kodla geçişi [Ders 1](dersler/01-bir-komutun-yolculugu.md)'de.

## 3a. Veri modeli

Kısaca: Kullanıcılar ve oturumlar tabloda; süreç verisi 2.0.0'dan beri **satırlarda** (`lib/store.ts`): öneri başına bir satır (`ws_proposal`), ödül başına bir satır (`ws_reward`), öneri dışı parçalar (`ws_doc`: ayarlar, matris, devir …), yalnız eklenen işlem geçmişi (`ws_audit`) silinen öneri izi (`ws_gone`) ve yeni önerinin gönderim kimliği (`ws_gonderim`; yanıtı kaybolan gönderim yinelenince ikinci öneri açılmaz, 7 gün tutulur). Süzme, sayım ve yetki öneri metnini okumadan dar tablolardan cevaplanır: `ws_liste` (durum, bölüm, tarih …) ve `ws_kisi` (öneride kimlerin adı geçiyor); ikisini veritabanı tetikleyicileri üretir (`lib/veri/arsiv.ts`). Büyük kurumda eski kapanmış öneriler sayfa sayfa gelir (`app/api/arsiv`, `app/use-arsiv.tsx`), benzer öneri kelime dizininden bulunur (`lib/veri/benzer-dizin.ts`). `workspace` yalnız başlık: her yazmada artan sürüm. Kurum kaydı `main`, demo ziyaretçisi `v:<uuid>`. İlk tasarım (tek JSON) ve neden değişti: [Ders 3](dersler/03-veri-modeli.md).

## 4. Teknoloji seçimleri: ne, neden, alternatif

| Seçim | Neden | Elenen alternatif ve nedeni |
|---|---|---|
| **Cloudflare Workers + D1** | Ücretsiz katmanda çalışır, sunucu yönetimi yok, alan adı zaten Cloudflare'de, GitHub'a gönderince kendiliğinden yayınlanır | VPS + PostgreSQL: gerçek şirket kullanımı için önerilen yol (README'de yazıyor), ama demo için gereksiz yük |
| **React + Vinext** (Next.js uyumlu, Vite tabanlı) | Next.js tarzı `app/api/.../route.ts` yapısını Workers üzerinde çalıştırır | Saf Next.js: Workers'ta çalıştırmak daha zahmetli |
| **TypeScript** | Kural kodunda tür hataları erken yakalanır | — |
| **Tek kayıtta çalışma alanı** (workspace.data JSON) | Pilotu hızlı kurmak, geri alma ve geçmişi kolay tutmak | Tablolara ayrılmış model: doğru olan bu, ama baştan yapılmadı (bkz. 8. bölüm) |
| **PBKDF2 şifre** (Web Crypto, 100.000 tur) | Workers'ta ek kütüphane gerekmeden çalışır | bcrypt/argon2: Workers'ta yerel destek yok |
| **Anahtar kelime benzerliği** (ağırlıklı, TF-IDF) | Ücretli yapay zekâ yok, öneri içeriği dışarı çıkmaz | Gömme (embedding) modelleri: içerik dış servise gider; kuralına aykırı |
| **Giden kutusu (outbox) ile e-posta** | E-posta sağlayıcısı çökse de bildirim kaybolmaz, tekrar denenir | Doğrudan gönderim: hata olursa bildirim kaybolur |

## 5. Kod turu (kritik dosyalar)

Bu tablo bir **harita**: hangi dosya ne iş görüyor. Asıl öğrenme derslerde. Orada kritik dosyalar gerçek kod parçalarıyla satır satır açıklanıyor ([Ders 1](dersler/01-bir-komutun-yolculugu.md): `page.tsx → command`, `worker/index.ts`, `command/route.ts`, `workflow.ts`; [Ders 2](dersler/02-kim-neyi-gorur.md): `model.ts → canSee, redactProposal, scrubName`, `state/route.ts`).

| Dosya | Ne yapar | Bilmen gereken |
|---|---|---|
| `lib/workflow.ts` (≈1800 satır) | `applyCommand`: 50'ye yakın komut (accept, reject, transfer, undoTransfer, gain, gainApprove, score, rollback, endorse…) | Her komut önce yetki ve aşama kontrol eder (`assert`), sonra durumu değiştirir ve geçmişe yazar (`log`). Anonim öneride geçmiş metninden önerenin adı çıkarılır (`anonText`) |
| `lib/model.ts` | Veri türleri, aşamalar, `canSee` (kim neyi görür), `redactProposal` (anonimi gizle), gecikme hesabı | Görünürlük kuralı **tek yerde**: web, ek dosyaları, yorumlar ve MCP hepsi `canSee` kullanır |
| `app/api/command/route.ts` | Komut ucu: oturum, origin, boyut sınırı, demo kısıtları, sürüm denetimi, yazma | **İyimser eşzamanlılık:** `UPDATE ... WHERE version=?`. İki kişi aynı öneride aynı anda işlem yaparsa ikincisi 409 alır; farklı önerilerde çakışma olmaz (kayıt bazlı `rev`) |
| `lib/server.ts` | Veritabanı, şifre özeti, oturum çerezi, `sameOrigin`, vitrin/demo bayrakları, tablo kurulumu | Oturum çerezi HttpOnly + Secure + SameSite=Strict. Oturum belirteci veritabanında özetlenmiş (SHA-256) tutulur |
| `lib/istek.ts` | İstemcinin istek kapısı: her istek sekmenin açıldığı hesabı `X-Ivme-Hesap` başlığıyla taşır | Çerez sekmeler arasında ortaktır. Uyuşmazsa `baskaHesap` (`lib/server.ts`) 409 döner, yazma olmaz; başlıksız istemci (eski sekme, MCP) etkilenmez |
| `worker/index.ts` | Worker giriş noktası: güvenlik başlıkları, dil yönlendirmesi, gece görevi | CSP yalnız kendi adresine izin verir; vitrinde ölçüm servisi için tek istisna açılır. `?lang=` yönlendirmesinde açık yönlendirme açığı kapatıldı |
| `lib/vitrin.ts` | Canlı demo: ziyaretçiye özel alan (`v:<uuid>`), 45 öneri, günde 600 / IP başına saatte 20 alan sınırı, gece sıfırlama | Ziyaretçiler birbirinin verisini göremez; kullanıcı tablosu ortak olduğu için kişi ekleme demoda kapalı |
| `lib/similar.ts` | Benzer öneri: küçük harf → dolgu kelimeleri at → çekim eklerini ayır → eş anlamlılar (`lib/benzer/sozcukler.ts` + kurumun listesi) → az geçen kelimeye çok ağırlık → ağırlıklı benzerlik; başlık daha ağır | Ölçüm: `tests/benzer/` (100 örnek) |
| `lib/veri/arsiv.ts` · `lib/veri/benzer-dizin.ts` | Büyük veri: dar tablo ve tetikleyiciler, `canSee`'nin SQL karşılığı, eski kayıt sayfaları, özet sayılar; kelime dizini | Görme kuralı değişirse `gorur` ve `KISI_*` de değişir; `tests/buyuk-veri.integration.cjs` farkı kırmızı verir |
| `lib/outbox.ts`, `lib/notify.ts`, `lib/mailer.ts` | Bildirimler önce giden kutusuna yazılır, sonra gönderilir (Microsoft Graph ya da webhook) | Günlük tek gecikme e-postası; kişi "anında / günlük / kapalı" seçer |
| `lib/rewards.ts` | Puandan ve kazançtan ödül önerisi; İK onayı | Uyan kurallardan **en yüksek kademe** seçilir, yazılış sırası sonucu değiştirmez (`pickRule`); editör çakışan kuralı uyarır (`rewardRuleWarnings`). Maaş bilgisi tutulmaz ("0,5 maaş" gibi kural yazılır). Paylar tam kuruşa yuvarlanır, toplam onaylanan tutara eşit |
| `lib/proposal-import.ts` | Eski önerileri Excel/CSV ile aktarma: önce kontrol, sonra onay, sonradan geri alma | CSV formül enjeksiyonuna karşı `csvSafe` |
| `lib/mcp-tools.ts`, `app/api/mcp/route.ts` | 5 salt okuma MCP aracı: bekleyen_islerim, oneri_detayi, benzer_oneriler, gecikenler, kazanc_ozeti | Kişisel erişim anahtarı (özetli saklanır, iptal edilebilir). Model, anahtar sahibinin web'de gördüğünden fazlasını göremez |
| `lib/i18n.ts`, `lib/i18n/en.json`, `lib/i18n/demo-en.json` | TR/EN metinler; ikincisi yalnız demodaki bölüm ve birim adları | Yeni metin ekleme kuralı: [DIL_DESTEGI.md](DIL_DESTEGI.md) |
| `app/uygulama.tsx` (≈7.350 satır) | Arayüzün büyük kısmı | Fazla büyük; bkz. 8. bölüm |

## 5a. "Şunu değiştirmek istersem" haritası

Yaygın değişiklikler için hangi dosyalara, hangi sırayla dokunulur. Sıra her zaman aynı mantıkta: **kural → arayüz → metin → test**.

| İstek | Dokunulacak yerler (sırayla) | Dikkat |
|---|---|---|
| **Bir aşamaya yeni bir kural** (ör. "kabulde not zorunlu olsun") | `lib/workflow.ts` ilgili `b.action` bloğuna `assert(...)` → `app/uygulama.tsx` ilgili penceredeki form doğrulaması → `tests/workflow.test.ts`'e hem başarılı hem hatalı durum | Kural yalnız arayüze yazılırsa güvenlik değildir ([Ders 1](dersler/01-bir-komutun-yolculugu.md), bölüm 5). Örnek: [Laboratuvar 5](LAB_BOZARAK_OGREN.md#laboratuvar-5-serbest-kendi-kuralını-ekle-kendi-testini-yaz) |
| **Öneriye yeni bir alan** (ör. "tahmini maliyet") | `lib/model.ts` → `Proposal` türü → `lib/workflow.ts` → `create` (ve düzenleme) doğrulaması → `app/uygulama.tsx` öneri formu ve detay → rapor/pano gerekiyorsa `lib/dashboard.ts`, `lib/report-builder.ts` → `lib/i18n/en.json` → test | Anonim öneride kişi kimliği taşıyan bir alansa `redactProposal`'a da eklenmeli; `tests/anonimlik.test.ts` yakalar |
| **Yeni bir öneri sınıfı / ret nedeni** | Kod değişmez: **Tanımlar** ekranından eklenir (`settings.lists`) | `lib/model.ts → CATEGORY_LIST` yalnız yeni kurulumun varsayılanı; mevcut kurulumu etkilemez |
| **Kim neyi görür kuralı** | Yalnız `lib/model.ts → canSee` (ve yönetici kapsamı için `managesProposal`) | Web, ek dosya, benzer öneri, tanınma ve MCP otomatik uyar. Test: `tests/anonimlik.test.ts`, `tests/mcp.integration.cjs` |
| **Yeni bir e-posta bildirimi** | `lib/workflow.ts` içinde `emit({...})` → `lib/notify.ts` → `NOTIFY_RULES` ve mesaj metni → Tanımlar → "E-posta bildirimleri" bölümünde görünür | E-posta yalnız yazma başarılı olunca gider ([Ders 1](dersler/01-bir-komutun-yolculugu.md), Adım 6) |
| **Yeni bir metin / çeviri** | `lib/i18n/en.json` | Kural: [DIL_DESTEGI.md](DIL_DESTEGI.md); `tests/i18n.test.ts` çevrilmemiş sabitleri ve yer tutucu farklarını yakalar |
| **Güvenlik başlığı / CSP** | `worker/index.ts → GUVENLIK_BASLIKLARI` ve statik dosyalar için `public/_headers` | İkisi aynı kalmalı |
| **Demo ayarı** (alan sınırı, öneri sayısı) | `lib/vitrin.ts` → `MAX_VISITOR_SPACES_DAY`, `VISITOR_PROPOSALS` | `tests/vitrin.integration.cjs` |
| **Sürüm çıkarmak** | `package.json` + `lib/surum.ts` + `CHANGELOG.md` (üçü aynı) → `git tag vX.Y.Z` | `surum.yml` ve `tests/kurulum.integration.cjs` uyumsuzluğu yakalar |

## 5b. Hesap kuralları ve kaynakları (2.1.0, yöntem uygunluğu denetimi)

17 Aralık 2026'daki yöntem uygunluğu denetimi, ekranda yazanla hesaplananın ayrıldığı ya da sonucun kural sırasına bağlı kaldığı dört yer buldu. Her birinde "neydi, neden yanlıştı, şimdi ne" aşağıda. Testleri: `tests/yontem-uygunlugu.test.ts`.

| Konu | Eskiden | Şimdi | Dayanak |
|---|---|---|---|
| **Ödül kuralı seçimi** (`lib/rewards.ts`) | Kurallar puan eşiğine göre dizilip ilk uyan alınıyordu. (60 puan + 500.000 ₺ → 1 maaş) ile (85 puan → 5.000 ₺) yazılınca 90 puanlık öneri 5.000 ₺, 80 puanlık öneri 1 maaş alıyordu | Uyan kurallar arasından en yüksek kademe: önce tür (maaş katı > tutar > hediye/belge), sonra değer. 90 ve 80 puan, ikisi de 1 maaş. Hiç uygulanamayacak kural ve maaş/tutar karşılaştırması editörde uyarı olarak çıkar | Kaynaklardaki iki modelde de ödül puan ya da tasarruf arttıkça azalmaz: JHRA örneğinde ödül puan seviyesine bağlı (*Kaizen Teian 2*, JHRA, s. 47, aktaran Obara, Lean Construction Institute 2018), CalHR'de net tasarrufun %20'si (CalHR, *Employee Suggestion Program Evaluator's Handbook*, Mart 2019) |
| **Ana sayfa kazanç kutusu** (`approvedGainTotals`) | "Yıllık onaylı kazanç" yalnız "Yıllık" dönemle girilen tutarı topluyordu: aylık 10.000 + tek seferlik 120.000 + yıllık 120.000 için kutu 120.000, rapor oluşturucu 360.000 | "İlk yıl onaylı kazanç": aylık × 12 + yıllık + tek seferlik, rapor oluşturucunun "İlk yıl kazanç" ölçüsüyle aynı fonksiyon (`gainFigures`) ve aynı süzgeç (`hasApprovedGain`) | Tasarruf uygulamadan sonraki 12 ay üzerinden hesaplanır (CalHR 2019) |
| **"Uygulandı" sayımı** (`IN_IMPLEMENTATION`, `IMPLEMENTATION_DONE`) | "Uygulamaya alınan" ve "Hayata geçti" rozeti "Uygulamada" bekleyen öneriyi de sayıyordu; demoda 61/117 (%52) | "Uygulaması süren" (Uygulamada) ve "Uygulaması biten" (kazanç girişi ve sonrası) ayrı. Demoda biten 39/117 (%33), süren 22. Rozet uygulama bitince verilir | "No rewards for: partial implementation" (JHRA örneği, aynı kaynak) |
| **Net kazanç toplamı** (rapor oluşturucu, Raporlar tablosu) | Parasal olmayan iyileştirmenin tutarı 0, maliyeti nete eksi giriyordu: 20.000 ₺'lik iş güvenliği önlemi toplam neti 20.000 düşürüyordu | Net yalnız parasal kazançlardan; parasal olmayanın maliyeti "Uygulama maliyeti" sütununda görünür. Öneri detayı zaten neti yalnız parasal kazançta gösteriyordu | CalHR (2019) ölçülemeyen ve güvenlik önerilerini tasarruf hesabının dışında, ayrı puan ölçeğiyle değerlendirir |
| **Gecikme** (`lateLabel`, Tanımlar) | "3 gün" yazıyordu, takvim günü olduğu yazmıyordu | "hedef 3 takvim günü"; Tanımlar'da "hafta sonu ve tatil de sayılır, varsayılanlar uygulamanın başlangıç önerisi" | Hedef süreler için yayımlanmış norm bulunamadı; iş günü seçeneği kurum kararı |

**Neden "en yüksek kademe" de "eşiğe göre sırala" değil?** Eşiğe göre sıralamak iki boyutlu şartta (puan ve net) tanımsız kalır: (60 + 500.000) ile (85 + şart yok) kuralından hangisinin "daha yüksek eşik" olduğu söylenemez. Ödülün büyüklüğü ise tek boyutludur; uyan kurallar kümesi puan ve net arttıkça yalnız büyüdüğü için, kümenin en büyüğü de hiç küçülmez. Bunun bedeli: maaş katı ile tutar İvme'de karşılaştırılamaz (maaş tutulmaz), o yüzden maaş katı her zaman üst kademe sayılır ve editör bunu yazar.

**Kayıtlı veriye etkisi:** Verilmiş ödül kayıtları (kural kopyasıyla birlikte, GH-010) değişmez. Yeni kural seçimi yalnız bundan sonra tamamlanan önerilere uygulanır; varsayılan kurallarla sonuç eskisiyle aynıdır. Rozetler ve sayılar saklanmaz, her açılışta hesaplanır; "Uygulamada" bekleyen önerisi olan çalışanın "Hayata geçti" rozeti uygulama bitene kadar görünmez.

## 5c. Puan tablosu, hızlı kaizen, kazanç dönemi ve iş günü (2.2.0, kullanıcı kararları)

17 Aralık 2026'da yöntem uygunluğu denetiminin kullanıcıya bırakılan dört maddesi karara bağlandı (karar dosyası K1–K4)
ve MCP'deki bir toplama hatası düzeltildi. Testleri: `tests/yontem-kararlari.test.ts` (her bölüm eski kodda kırmızı).

| Konu | Eskiden | Şimdi | Dayanak |
|---|---|---|---|
| **Puanlama** (`lib/definitions.ts`) | Tek ölçek (1–5) ve ağırlık: puan = Σ(değer/ölçek × ağırlık)/Σağırlık × 100. En kötü öneri 20 alıyordu (ölçek 3'te 33); 4-4-4 = 80, 3-3-3 = 60 | **Puan tablosu:** her ölçütün tavan puanı var (varsayılan etki 40, kalıcılık 40, yaygınlık 20; toplam 100 olmak zorunda), her basamak bir puana karşılık gelir (en düşük 0). Toplam puan **sınıfı** belirler (A ≥ 85, B ≥ 70, C ≥ 50, D ≥ 30, E). 1-1-1 = 0, 4-4-4 = 75 (B), 3-3-3 = 50 (C), 5-5-5 = 100 | Tavanlar: Obara / LCI 2018 "Kaizen Evaluation Metrics" (tasarruf ×2, etkinlik ×2, yaygınlaştırma ×1; kaynak: *Kaizen Teian 2*, JHRA); Neagoe & Klein 2009 (RECENT 10(3), s. 364: Effect 40, Originality 25, Effort 20, Possibility 15). Sınıf sınırları: KalDer Ankara Kalite Çemberi ve Kaizen Ödülleri 2025 (100 üzerinden; 70 saha ziyareti, 85 ödül, s. 5). Toyota'da puan → ödül: LEI, "Practical Tips for Re-engaging People with a Suggestion System" (2018). Basamak puanları İvme'nin önerisi |
| **Ödül eşikleri** (`lib/rewards.ts`) | En az puan (85 / 70 / 50 / 0) | Varsayılan kurallar sınıfa bağlı (A + 100.000 ₺ net → yarım maaş, B → 5.000 ₺, C → 1.500 ₺, hepsi → belge); kural istenirse puana da bağlanır. Sınıfı kullanılan sınıf tablodan silinemez | Toplam puanın sınıfı belirleyip ödülün sınıfa bağlanması JHRA örneğindeki yapıdır (A = 300 $ … E = 5 $) |
| **Rozet** "Örnek iyileştirme" | Sabit 80 puan | Tanımlar'da seçilen sınıf ve üstü (varsayılan B: eski 4-4-4 = 80 yeni tabloda 75 = B) | — |
| **Eski puanlar** | — | Saklanan puan değişmez. `table: 2` taşımayan puan "eski tablo": ekranda "Eski tablo · sınıfsız" etiketi, raporda "Puan sınıfı" kırılımında ayrı satır, "Ortalama puan" yalnız yeni tablodan, eski tablo ayrı sütunda ("Ortalama puan (eski tablo)"), sınıf şartlı ödül kuralına uymaz, rozet için eski kural (80) geçerli | Saklı veriye sessiz değişiklik yok (ortak kural) |
| **Hızlı kaizen** (`lib/workflow.ts` accept) | Çalışanın zaten uyguladığı küçük iyileştirme de 8 aşamadan geçiyordu (hedef toplamı 56 gün) | Öneri formunda "Zaten uyguladım". Bölüm sorumlusu kabulde "yerinde gördüm" derse aksiyon planlama ve uygulama atlanır (6 aşama); kazanç girişi, müdür onayı ve puanlama yine zorunlu. Raporda "Hızlı kaizen" ölçüsü ve "Akış" kırılımı | Strategos "Quick & Easy Kaizen" (fikir önce uygulanır); JHRA panosu ("Kaizen approval – same day"); Imai 1986 |
| **Kazanç dönemi şartı** (ödül kuralı) | Tek seferlik 120.000 ₺ ile her yıl 120.000 ₺ aynı ödülü alıyordu | Kurala "Kazanç dönemi: Hepsi / Yalnız yinelenen". Varsayılan "Hepsi" (mevcut kurallar aynı davranır). "Yalnız yinelenen" kural tek seferlik kazanca uygulanmaz | CalHR 2019: tek seferlik tasarrufa %5, yinelenen net tasarrufa %20 |
| **Gün sayımı** (`lib/model.ts` `daysBetween`) | Takvim günü (Cuma 17:00 → Salı 17:00 = 4 gün, hedef 3 → 1 gün gecikti) | Tanımlar'da "Takvim günü / İş günü" ve tatil listesi; iş gününde aynı örnek 2 gün, gecikme yok. Varsayılan takvim günü. Sabit resmî tatiller düğmeyle eklenir; dini bayramlar kurumca Diyanet takviminden girilir (`kurulum/TATILLER.md`) | 2429 sayılı Kanun (sabit tatiller) |
| **MCP `kazanc_ozeti`** | `bolume_gore` ve `ture_gore` aylık, yıllık ve tek seferlik ham tutarı topluyordu (aylık 10.000 + yıllık 120.000 + tek seferlik 120.000 = 250.000) | Bu kırılımlarda `ilk_yil_tl` (aylık × 12 + yıllık + tek seferlik = 360.000; `gainFigures`, ana sayfa kutusuyla aynı); `doneme_gore` ham `tutar_tl` ve `ilk_yil_tl` taşır; `toplam_ilk_yil_tl` eklendi | Aynı büyüklük tek fonksiyondan (hata defteri kuralı) |

**Neden eski formülle verilmiş puanları yeni tabloya çevirmedik?** Eski puan 1–5 değeriyle saklı, yeni tabloya taşımak
mümkün (aynı basamak) ama bu, verilmiş bir kararın puanını ve sınıfını sessizce değiştirmek olurdu; ödül kayıtları da eski
puana dayanıyor. Bu yüzden eski puan olduğu gibi kalır ve "eski tablo" diye ayrı sayılır. Demo verisinde (yalnız örnek veri)
en eski 4 puan eski tabloda bırakıldı, diğerleri aynı basamaklarla taşındı (`scripts/test-verisi/puan-tablosu-gecisi.ts`):
demoda C 11, B 6, D 3, eski tablo 4; bütün puanların ortalaması 65,6 → 60,2.

**Kayıtlı ayara etkisi:** Kurum eski biçimde (ölçek + ağırlık) puan tanımı kaydettiyse tanım silinmez; ekranda tavan =
ağırlık payı, basamaklar eşit aralıklı bir tabloya çevrilmiş olarak görünür ve "gözden geçirip kaydedin" uyarısı çıkar.
Kendi ödül kurallarını yazmış kurumda kurallar puan eşiğiyle çalışmaya devam eder; sınıfa bağlamak istenirse "En az sınıf"
sütunu kullanılır.

**Şöyle daha iyi olur:** Basamak puanları için kaynakta yayımlanmış değer bulunamadı (Neagoe & Klein tablosunun basamak
puanları PDF'ten ayrıştırılamadı). Kurum kendi seviye tanımlarını yazınca bir pilot dönemde puan dağılımına bakılmalı:
sınıfların hepsi dolu mu, A çok mu nadir?

## 5d. Kazanç kontrolü (kullanıcı kararı, 22–23 Aralık 2026)

**Soru:** Onaylanan kazanç üç ay sonra hâlâ var mı? Öneri kapanınca kimse geri dönüp bakmıyordu.

| Karar | Neden |
|---|---|
| Kurum parametresi, varsayılan kapalı | Her kurum bu takibi istemez; açan kurum Tanımlar'dan süreyi (30, 60, 90 gün) ve en az tutarı seçer |
| Yalnız aylık ve yıllık parasal kazanç | Tek seferlik kazanç zaten sürmez; parasal olmayanın karşılaştırılacak tutarı yok |
| Açılmadan önce onaylananlar girmez | Açıldığı gün eski bütün kayıtlar iş olarak yağmasın |
| İş kazancı girene düşer | Ölçümü o yapmıştı. Ayrıldıysa ya da öneri kendisininse değerlendirene, sonra onaylayana, sonra yöneticiye geçer; bu kişiler kaydı zaten görür, yetki genişlemez |
| Onaylı kazanç, puan ve ödül değişmez | Kontrol öğrenmek içindir; geriye dönük ceza olursa kimse "azaldı" yazmaz |

Sonuç `p.gain.check` alanındadır. Öneri geri alınırsa sonuç önceki kazanç kaydında kalır, yeniden onaylanınca yeniden ölçülür. Puanlama'ya geri alınan öneride kazanç onayı geçerli kalır; araya iptal girdiyse de (`tests/iptal-geri-al.integration.cjs`). Kod: `lib/gain-check.ts` (kim, ne zaman), `lib/workflow.ts` › `gainCheck` ve `gainCheckSettings`, `app/gain-check-settings.tsx`. Test: `tests/kazanc-kontrolu.test.ts`.

## 5e. Önerini geri çek ve düzelt (24 Aralık 2026, denetim IVM-05)

**Neydi:** Öneri gönderildiği an önerenin elinden çıkıyordu. İki kez girilen ya da yanlış yazılan öneriyi yalnız yönetici ve müdür iptal edebiliyordu; metni düzeltmek için değerlendiricinin revizyon istemesi gerekiyordu. Yanlış kayıt böylece ön değerlendiriciye iş çıkarıyordu.

**Şimdi:** Değerlendirme başlamadıysa öneren öneri ayrıntısında "Düzelt" ve "Geri çek" düğmelerini görür. Ekip arkadaşı adına giren kişi de aynısını yapabilir. Kural tek fonksiyonda, sunucu ve ekran ondan okur:

```ts
export const ownerCanChange = (p: Proposal, userId: string) =>
  p.status === STAGES[0] &&
  (p.author === userId || p.enteredBy === userId) &&
  !p.forwards &&
  !p.stageLog?.length &&
  !(p.comments || []).some(
    (c) => c.actor !== p.author && c.actor !== p.enteredBy && !(p.coAuthors || []).includes(c.actor),
  );
```

| Satır | Ne demek |
|---|---|
| `status === STAGES[0]` | Öneri hâlâ ön değerlendirmede. Acil risk (İSG) önerisi bu durumda değildir, geri çekilemez |
| `!p.forwards` | Değerlendirici öneriyi başkasına yönlendirmedi |
| `!p.stageLog?.length` | Öneri bu aşamaya sonradan dönmedi (revizyondan ya da geri almadan) |
| `!comments.some(…)` | Öneren ve ortakları dışında kimse yorum yazmadı |

**Kararlar ve bedelleri:** Kayıt silinmez, "İptal edildi" olur ve geçmişte kimin ne zaman geri çektiği görünür; yönetici geri alabilir. Neden yazmak isteğe bağlıdır: iki kez basan kişiden açıklama istemek, geri çekmek yerine bırakmasına yol açar. Düzeltmede eski metin geçmişe yazılır ("Önceki başlık: …"), değişmeyen alan yazılmaz. Bölüm değiştirilemez; o yönlendirmedir ve sorumluyu değiştirir. Toplu devir ve izin geçişi değerlendirme sayılmaz.

**Açık soru:** "İncelemeye aldım" düğmesi yok; değerlendirici öneriyi okumuş ama hiçbir şey yazmamışsa öneren yine düzeltebilir.

**Test:** `tests/geri-cek.test.ts` (yetki, geçmiş kaydı, dört başlama biçimi, anonim öneride ad sızmaması, İngilizce geçmiş).

## 5f. Kör test kararları (29 Aralık 2026)

Uygulama bütün rollerle elle denendi; çıkan kararların kuralı `lib/workflow.ts` ve `lib/model.ts`'te, testleri `tests/kararlar-29-aralik.test.ts` (kural) ve `tests/ekran/kararlar_testi.py` (ekran, masaüstü ve telefon). Bu bölüm daha önceki belgelerle çelişirse burası geçerlidir.

| Konu | Eskiden | Şimdi | Neden ve bedeli |
|---|---|---|---|
| **Raporlar** (`raporGorur`) | Ekip lideri görüyordu | Ekip lideri de görmez | Kişi kırılımı yönetim görünümüdür. Ekip lideri kendi ekibinin önerilerini listeden izler |
| **Adına öneri** (`canEnterFor`) | Aynı departmandan herkes | Yalnız ekip lideri, yöneticisi olduğu kişi için | Kimin adına yazıldığı belirsiz kalıyordu |
| **Birlikte öneren** | Onay isteniyordu | Haber gider, kişi kendini çıkarabilir | Onay bekleyen kayıt akışa bir şey katmıyordu |
| **Yanlış bölüm** (`correct`) | Yönlendirme hakkından düşüyordu | Bölüm ve alan doğrudan düzeltilir | Yanlış seçim ile iş devri aynı şey değildir |
| **Öneri tipi** (`proposalType`) | Yoktu | Bölüm sorumlusu kabulde seçer | Çalışana formda bir soru daha sormamak için değerlendirene bırakıldı |
| **Kazanç** (`kazancOku`) | Zaman kazancında da tutar ve maliyet soruluyordu | Parasal değilse yalnız açıklama; parasalsa dört maliyet kalemi, toplam hesaplanır | Uydurma tutar yazılmasın. Bedeli: parasal olmayan iyileştirmenin maliyeti artık izlenmez |
| **Müdür kazancı değiştirir** (`gainEdit`) | Yalnız geri gönderebiliyordu | Gerekçeyle değiştirir; giren kişiye haber gider, eski tutar `gain.previous`'ta kalır | `gain.by` değişmez, çünkü "giren onaylayamaz" kuralı ona bakar |
| **Yaygınlaştırma** (`spread`) | Puanlayan kişi tahmin ediyordu | Bölüm sorumlusu uygulanan bölümleri yazar | Puanlama ölçütlerinden biri yaygınlık; verisi yoktu |
| **Anonim öneri** (`redactProposal`) | Ad gizli, departman açıktı | Departman da gizli; 1 Ocak 2027: müdürlük, Tanınma'daki bölüm sayısı ve yöneticinin gördüğü e-posta listesindeki alıcı da | Küçük departmanda departman kişiyi ele verir |
| **Yeni bölüm** | Sorumlular girilmeden açılamıyordu | Sorumlusuz açılır; öneri havuzda (`owner: ""`) bekler, matris kaydedilince geçer (`havuzdan`) | Öneri kaybolmasın, yanlış kişiye de gitmesin |
| **Tanımlar** (`app/otomatik-kayit.tsx`) | Her bölümde ayrı Kaydet, geri alma yok | Listeler alandan çıkınca kaydedilir ve geri alınır; puan, ödül ve organizasyon "Uygula" ister | Puan tablosu yarım kaydedilirse o sırada puanlanan öneri yanlış puan alır |
| **Dosyalar** (`lib/xlsx.ts`) | CSV | Gerçek .xlsx, tutar ve tarih kendi türünde | Yazıcı pakete bağımlı değildir (zip ve XML elle yazılır); biçimlendirme temel düzeydedir |
| **Raporlarım** (`ws_rapor`) | Tarayıcıda | Hesapta | Başka cihazdan açılmıyordu |

**İşlem hızı:** Ekran önce işlemi gönderiyor, sonra durumu ayrıca istiyordu. 29 Aralık'ta yanıt yeni durumu birlikte getirmeye başladı, ama canlıda kazanç küçük kaldı (aynı koşuda 1.020 → 966 ms): istek birleşmişti, sunucu aynı sorguları yine sırayla yapıyordu. Bulutta (D1) her sorgu ağdan bir gidiş geliştir; süreyi sorgu sayısından çok **sırayla kaç kez beklendiği** belirler. 30 Aralık'ta birlikte okunabilenler toplandı:

| İstek | Sıralı bekleme, önce | Sonra |
|---|---|---|
| Ekrandan yorum (işlem + yeni durum) | 25 | 6 |
| Yeni öneri | 12 | 6 |
| Açılış (bütün durum) | 14 | 6 |
| 30 sn'lik yenileme, değişiklik yok | 3 | 1 |

Canlıda, aynı ölçüm noktasından (30 Aralık 2026, `tests/ekran/canli_hiz.py`): kullanıcının bir işlemde beklediği süre 802 ms'den 172 ms'ye indi; başka bir noktadan 347 ms. Kendi sunucusuna kurulan sürümde veritabanı aynı makinededir, fark küçük kalır.

- **Toplu okuma** (`lib/store.ts` › `topluOku`): başlık ve satırlar tek D1 `batch`'inde, aynı andan okunur. Aynı anda ayrı ayrı göndermek (`Promise.all`) da beklemeyi kısaltırdı, ama başlık satırlardan sonraki bir ana ait olabilir ve ekran arada yazılanı hiç görmezdi.
- **Oturum** (`lib/server.ts` › `oturum`): kişi, alanın sürümü ve kullanıcı listesinin sürümü birlikte okunur. İşlemden sonraki durum bunları yeniden sormaz.
- **Arkada süren iş** (`arkada`): e-posta gönderimi ve günlük işler `waitUntil` ile yanıttan sonra sürer. E-posta önce kuyruğa yazılır, sonra yanıt gider. Bedeli: aynı anda iki gönderim başlayabilirdi; `processOutbox` süren varken yenisini başlatmaz.
- Sınır: `tests/sorgu-butcesi.integration.cjs` › `GIDIS_BUTCESI`. Yeni bir sıralı sorgu eklenirse test kırmızı olur.

| **Ön değerlendiricinin listesi** (`canSee`, 30 Aralık) | Karar verdiği önerileri de görüyordu | Karardan sonra öneri listesinden çıkar; kendi önerilerini ve ona iş düşenleri görür | Tek adımı yapan rol yalnız bekleyen işini görür. Bedeli: verdiği kararın sonucunu izleyemez |

**Değişmeyenler (kullanıcı kararı, 30 Aralık):** Yönlendirme ve devir listesinde bütün müdürlüklerden kişiler çıkar, çünkü geçici olarak vekâlet eden biri başka müdürlükten olabilir. Birlikte öneren aramasında aktif herkes çıkar.

**Açık kalanlar:** Bölüm ile lokasyon uyumu, ana sayfa ile Öneriler sayılarının farkı.

## 6. Yayın: GitHub → Cloudflare

> ✅ **Doğrulandı (4.12.2026):** Canlı demo Cloudflare Workers + D1'de. Cloudflare DNS'te `ivme` kaydı **Worker** türünde ve **turuncu bulut** (proxy açık). `DURUM.md`'deki eski "VPS, Docker Compose + Caddy" satırı 28.11.2026 kurulum kiti denemesinden kalmıştı; düzeltildi. VPS/Docker yolu yalnız **kurum kurulumu** için geçerli.

**Akış:** Değişiklik ayrı dalda yapılır → PR açılır → GitHub Actions testleri çalıştırır (`.github/workflows/test.yml`) → testler yeşil değilse birleştirilemez (dal koruması) → `main`'e birleşince Cloudflare Workers Builds derler ve yayınlar.

- **Cloudflare Workers projesi:** `ivme` (TR) ve `ivme-en` (EN). Aynı depo, iki Worker, iki ayrı D1 veritabanı (`ivme-db`, `ivme-en-db`). EN Worker'da derleme değişkeni `CLOUDFLARE_ENV = en`.
- **Ayarlar:** `wrangler.jsonc`. Önemli değişkenler: `IVME_VITRIN` (1 = herkese açık demo), `IVME_DEMO`, `IVME_EDITION` (boş = tek paket, MCP Tanımlar'dan açılana kadar kapalı; `surec` = BT kilidi), `EMAIL_PROVIDER` (`log` = gönderme), `IVME_LANG`, `OLCUM_URL`/`OLCUM_PROJE`.
- **Alan adı:** ivme.ysfdurak.com Worker'a özel alan adı olarak bağlandı (Cloudflare panelinden).
- **Veritabanı:** İlk yayında kendiliğinden oluşur; tablolar ilk açılışta kurulur (`ensureBaseSchema`), ayrıca migration çalıştırmaya gerek yok.
- **Gece görevi:** `triggers.crons: "0 0 * * *"` (TR saatiyle 03:00) vitrin verisini siler.
- **Ölçüm:** Yalnız vitrinde, VPS'teki ortak servis olcum.ysfdurak.com'a ekran adı ve süre gider; öneri metni ve kişi adı gitmez.
- **Bağımlılık güncellemeleri:** Dependabot haftalık PR açar; testler yeşilse birleştirilir.
- **Şirkete kurulum:** artık ayrı bir bölüm var: aşağıda **6a. Kurulum kiti**. Kısaca: `wrangler.jsonc` → `env.kurum` ortamı ya da Docker imajı, ayrıntılar `kurulum/KURULUM.md`.
- **Turuncu bulut:** `ivme` kaydı proxy açık (4.12.2026'da DNS'ten bakıldı). Yani tarayıcı Cloudflare'in sertifikasını görür; istek Cloudflare'in ağından Worker'a gider, arada bir sunucu yok. `ivme-en` için de aynı satıra bakılabilir.

## 6a. Kurulum kiti: İvme bir şirkete nasıl kurulur? (28.11.2026)

**Neden yaptık:** Portföydeki projelerin "şirkette kurulabilir" durumda olması istendi. Paket GitHub'da durur, site vitrin olur. Kurumlar kullanırsa haberimiz olsun, ama yalnız onların onayıyla.

```
                      ┌──────────────── GitHub ────────────────┐
  git tag v1.0.0 ───▶ │ Sürüm paketi iş akışı (surum.yml)       │
                      │  testler → docker build → duman testi   │
                      │  → ghcr.io imajı + Release dosyaları:   │
                      │    imaj arşivi, kaynak zip'leri, kit,   │
                      │    SHA256SUMS.txt                        │
                      └───────────────┬────────────────────────┘
                                      │ indirir
            ┌─────────────────────────┴──────────────────────────┐
     Yol A: kurumun Cloudflare hesabı           Yol B: kurumun sunucusu (Docker)
     CLOUDFLARE_ENV=kurum → wrangler deploy     compose.yml + .env → workerd + SQLite (/veri)
            │                                                    │
            └──── isteğe bağlı, yönetici onaylarsa ─────────────┘
                          │ POST bildir (bir kez) / GET sürüm (günde ≤1, varsayılan kapalı)
                          ▼
                 olcum.ysfdurak.com/kurulum/v1/…  →  /yonetim "Kurum kurulumları"
```

**İçeride gerçekte ne oluyor:**

| Parça | Dosya | Ne yapıyor, neden |
|---|---|---|
| Kurum ortamı | `wrangler.jsonc` → `env.kurum` | Vitrin, demo, ölçüm, gece sıfırlaması kapalı. Derlerken `CLOUDFLARE_ENV=kurum` verilir. Yanlışlıkla demo ayarıyla kurulamaz: Dockerfile derlemeden sonra bunu denetler |
| Boş başlangıç | `lib/server.ts` → `seed()` | Kurum kipinde yalnız yönetici ("Sistem Yöneticisi", departman "Yönetim"); öneri, kişi, bölüm, destek birimi ve atama yok. Eklenen bölümün sorumlusu yönetici (`workflow` → `operation`). Gelişim: 1.0.0-1.0.1'de örnek kişiler girişe kapalı kalıyordu, 1.0.2'de kaldırıldı; 1.0.2'de depo örneği bölümler ve birimler hâlâ geliyordu, VPS denemesinde "hazır veri" diye görüldü ve 1.0.3'te boşaltıldı |
| Açık pencere ve yenilenen kayıt | `lib/pencere.ts`, `app/uygulama.tsx` → `open`, `pencereyiHazirla`; `app/otomatik-kayit.tsx`; `lib/taslak.ts` | Ekran 30 saniyede bir ve sekmeye dönünce yenilenir. Pencere açıldığı andaki sürümü ve kaydı taşır: dokunulmayan alan güncel kayıttan gelir, çakışan alan söylenir. Kazancın türü, tutarı, dönemi ve maliyeti tek alan sayılır. Tanımlar üç yönlü birleşir (`ucluBirlestir`). Kendi kaydımız kabul edilince sunucudaki esas alınır, başkasının değişikliği sayılmaz (`kayittanSonra`; `tests/ekran/tanimlar_testi.py`). Yeni öneri taslağı sekme başına durur; sayfa yenilenince beklemeden gelir, öteki sekmelere sormak sonraya kalır (`tests/ekran/taslak_testi.py`). Dolu gelen yeni pencere `pencereKaydi`'na eklenir (`tests/ekran/iki_sekme_testi.py`) |
| Kullanıcı düzenleme | `app/uygulama.tsx` → Düzenle, `app/api/command` → `user` | Form açıldığı andaki kaydı (`gorulen`) da gönderir; sunucu yalnız dokunulan alanı yazar. Direktörlük ve genel müdürlük departmandan gelmediği için ayrı karşılaştırılır. Aynı alanı başkası değiştirdiyse 409 ve alanın adı döner. Eski sekme pasif kişiyi yeniden aktif edemez (`tests/kullanici-iki-sekme.integration.cjs`) |
| Kişi aktarma kaynakları | `app/user-import.tsx`, `lib/rehber.ts` + `app/api/rehber`, `lib/eposta-kalibi.ts`, `app/api/command` → `importUsers` | Üç kaynak (dosya, Microsoft 365 rehberi, e-posta kalıbı) aynı akışa girer: satırlar → sunucuda deneme (`dryRun`) → onay. Boş rol mevcut rolü korur; rolü değişecek kişiler `roleChanges` ile adıyla listelenir ve `confirmRoles` olmadan aktarım yapılmaz (23.12.2026: rol sütunu olmayan liste herkesi Çalışan yapıyordu). Rehber yalnız okur, hiçbir şey saklamaz; sayfaları `@odata.nextLink` ile izler, en çok 2.000 kişi döndürür. Eksik departmanlar onayla birlikte `settings.org`'a iyimser kilitle (`version`) yazılır; arada başka yazma olduysa 409 ve "yeniden deneyin". **Burada bir test daha yapalım:** gerçek bir Microsoft 365 kiracısında (deneme kiracısı olur) rehberden getirme |
| E-posta ayarı | `lib/mailer.ts` → `mailConfig()`, `lib/kurulum.ts` → `epostaKaydet()`, `app/eposta-ayar.tsx` | Öncelik: sunucu ayarı (`EMAIL_PROVIDER`) → uygulamada kaydedilen → kapalı. Gizli değerler `kurulum_ayar.eposta`'da durur, API yanıtına hiç girmez (yalnız "kayıtlı mı"). **Şöyle daha iyi olur:** sırları bir anahtarla şifreleyip saklamak; şimdilik veritabanına erişen sırrı görür, bu yüzden isteyen BT sunucu ayarını kullanır |
| İlk kurulum listesi | `app/ilk-kurulum.tsx`, `docs/ILK_KURULUM.md` | 10 adım. Çoğu veriden hesaplanır (en az bir bölüm ve destek birimi, kişi sayısı > 1, matriste yönetici dışı sorumlu, sorumluların müdürü geçerli, e-posta ayarı tam, en az bir öneri). Veriden anlaşılamayanlar (listeler, e-postasız devam, duyuru) `kurulum_ayar.adimlar`'da tutulur |
| Konteyner başlatıcı | `kurulum/baslat.sh` | `.env`'den yalnız izinli adları dosyaya yazar (`--env-file`). Ayrıca wrangler'ın geliştirme özelliklerini kapatır (aşağıdaki "Dikkat") |
| Docker imajı | `kurulum/Dockerfile` | İki aşama: derleme (pnpm + vinext) ve çalışma (yalnız gerekenler, `USER node`, HEALTHCHECK `/api/saglik`) |
| Sertleştirme | `kurulum/compose.yml` | Salt okunur dosya sistemi, yazılabilir yerler tmpfs ve `/veri`; `cap_drop: ALL`, `no-new-privileges`, bellek ve süreç sınırı; port yalnız `127.0.0.1` |
| Yedek | `kurulum/yedek.mjs` | SQLite `VACUUM INTO`: uygulama çalışırken tutarlı kopya. `dogrula` öneri ve kişi sayısını, bütünlüğü gösterir. `geri-yukle` eskisini `.eski` olarak saklar |
| Duman testi | `kurulum/duman-testi.sh` | İmajı **ağsız** (`--network none`) ve salt okunur başlatır: sağlık, giriş, şifre değişimi, kapalı geliştirme uçları, yedek, yeniden başlatmada veri kalıcılığı |
| Haberleşme | `lib/kurulum.ts`, `app/api/kurulum/route.ts`, `app/kurulum-ayar.tsx` | Tanımlar → "Kurulum ve sürüm". Yalnız yönetici, yalnız kurum kipi. İstek sunucudan gider, tarayıcının CSP'si `'self'` kalır |
| Sürüm | `lib/surum.ts`, `package.json`, `CHANGELOG.md` | Üçü aynı olmalı. `tests/kurulum.integration.cjs` ve `surum.yml` denetler |

**Hangi karar neye yol açtı:**
- *Gizli telemetri yerine onaylı bildirim.* Bedeli: her kurulumu göremeyiz. Kazancı: BT'ye "varsayılan hâlde dışarıya hiçbir şey göndermez" denebilir, KVKK açısından açık rıza var.
- *Sürüm kontrolü zamanlayıcıyla değil, yönetici Tanımlar'ı açınca.* Arka planda istek yok, ne zaman gittiği belli. Bedeli: yönetici hiç girmezse kontrol yapılmaz.
- *Docker'da workerd (wrangler yerel kipi).* Kod hiç değişmeden çalışır. Bedeli: Cloudflare bunu sunucu ürünü olarak desteklemez. Bu yüzden rehberde "pilot ve birkaç yüz kullanıcı" sınırı yazıyor. Uygun olmayan yapı: kurum genelinde, yüksek erişilebilirlik isteyen kullanım. **Şöyle daha iyi olur:** veriyi tablolara ayırıp Node + PostgreSQL sürümü yapmak (8. bölümdeki ölçek sınırıyla aynı iş).

**Dikkat (wrangler'ı sunucu gibi kullanırken öğrendiklerimiz):**
- `wrangler dev`, `/cdn-cgi/local/explorer` adresinde **veritabanını okuyup yazmaya açık** bir geliştirme gezgini sunar. Yalnız `localhost` Host başlığıyla açılır, ama yine de tehlikelidir. `X_LOCAL_EXPLORER=false` ile kapattık. Caddy örneği de `/cdn-cgi/*` yolunu kapatır. Duman testi bu adresin açılmadığını her sürümde denetler.
- Açılışta kendiliğinden yapılan dış istekler: `workers.cloudflare.com/cf.json` (`CLOUDFLARE_CF_FETCH_ENABLED=false`), wrangler'ın güncelleme sorusu (`npm_config_registry` yerel, kapalı bir adrese) ve kullanım istatistiği (`WRANGLER_SEND_METRICS=false`). Hepsi kapalı. Yerelde bir "izleyen vekil" ile doğrulandı: hiçbir dış istek gitmedi.
- `.env` dosyasında `$AD` biçimi değişken sayılıp açılıyor (dotenv-expand). Bu yüzden `baslat.sh` `$` işaretini kaçışlıyor. `Ilk"Si#fre\2026$HOME x` gibi bir şifreyle denendi, doğru çalıştı.

**Örneklem testi kaydı (kurulum kiti)**

| Tarih | Adım | Beklenen | Gözlenen | Durum |
|---|---|---|---|---|
| 28.11.2026 | `./scripts/test.sh` | yeni 2 grup dahil hepsi geçer | 30/30 geçti | ✔ |
| 28.11.2026 | `baslat.sh` yerelde, kurum derlemesi | demo kapalı, ilk şifreyle giriş, gezgin 404 | öyle | ✔ |
| 28.11.2026 | Dış istek izleme (izleyen vekil) | hiçbir istek yok | hiçbir istek yok | ✔ |
| 28.11.2026 | Tanımlar → Kurulum ve sürüm ekranı | kart görünür, "Bildirmeyeceğim" sonrası bir daha sorulmaz | öyle | ✔ |
| 28.11.2026 | `yedek.mjs al` + `dogrula` | bütünlük ok | ok | ✔ |
| 28.11.2026 | Docker imajı ve duman testi (CI, ağsız) | yeşil | yeşil: sağlık, kurum kipi, kapalı geliştirme uçları, yedek, yeniden başlatmada veri kalıcı | ✔ |
| 28.11.2026 | VPS'te bir kurum gibi: kit indir → `sha256sum -c` → `.env` → `docker compose up -d` (ghcr.io 1.0.1) | healthy, `{"ok":true}`, `demo:false`, yedek bütünlüğü ok | hepsi beklendiği gibi (imaj 54 sn'de indi, 45 sn'de healthy). Yedekte Node'un "SQLite deneysel" uyarısı görünüyordu, susturuldu | ✔ |
| — | HTTPS ters vekil (Caddy) arkasında giriş | çerez Secure, giriş çalışır | Canlı demo aynı Caddy düzeniyle çalıştığı için ayrıca denenmedi. **Burada bir test daha yapalım:** ilk gerçek kurum kurulumunda | bekliyor |

## 7. Testler

**Otomatik testler:** `./scripts/test.sh` 40 birim testi (`tests/*.test.ts`) ve 15 entegrasyon testi (`tests/*.integration.cjs`) çalıştırır; toplam 55 grup (24.12.2026 sayımı). Betik önce kendi listesini denetler: `tests/` altındaki bir dosya listede yoksa kırmızı biter. `tests/tek-oneri.test.ts` yazılmış ama listeye eklenmemişti, hiçbir yerde koşmuyordu. CI tür denetimini (`tsc --noEmit`) ve lint'i (`pnpm lint --quiet`: hata kırmızı, uyarı değil) de koşar. CI'da ayrıca `docker` işi imajı derleyip ağsız duman testini çalıştırır. Entegrasyon testleri API uçlarını gerçek bir SQLite üzerinde çağırır.

Neyi sınıyorlar (örnekler):
- Süreç kuralları ve yetkiler (`workflow.test.ts`, `round*.test.ts`)
- Denetim izi: tanımlar sonradan değişse de eski kazanç ve puan kararı yeniden kurulabiliyor (`audit.test.ts`)
- Anonimlik: devir ve yönlendirme geçmişinde ad sızmıyor (eski kodda başarısız olan test)
- MCP: sürüm kapısı, anahtar, origin, web ile aynı görünürlük (`mcp.integration.cjs`)
- Vitrin: ziyaretçi alanları birbirinden ayrı, IP sınırı, gece sıfırlama (`vitrin.integration.cjs`)
- Aktarım: kuru çalıştırma, satır hataları, tekrar yüklemede çift kayıt yok, geri alma

**Elle yapılan testler** (geliştirme sırasında): Ekranlar axe ile erişilebilirlik taramasından geçti (734 kontrast ihlali → 0). 11,8 MB'lık telefon fotoğrafı tarayıcıda 407 KB'a küçültüldü. Ekran görüntüleri: `docs/ekranlar/`.

**Örneklem testi kaydı**

| Tarih | Adım | Beklenen | Gözlenen | Durum |
|---|---|---|---|---|
| 24.11.2026 | `./scripts/test.sh` (temiz kurulum, `pnpm install --frozen-lockfile`) | 27 grup geçer | 27 grup geçti | ✔ |
| 24.11.2026 | Canlı demo ana sayfası açılıyor mu (sunucu tarafı HTML) | Sayfa yanıt verir | Yanıt veriyor; içerik tarayıcıda JavaScript ile çiziliyor, ham HTML'de yalnız "İvme açılıyor…" var | ✔ (not: 8. bölüm) |
| — | Telefonda öneri ver → ön değerlendiricide gör → kabul et | Öneri sıradaki kişiye geçer | Senin yapman gerekiyor | bekliyor |
| — | Hatalı form: bölüm seçmeden ilerlemeye çalış | 2. adıma geçmez | Senin yapman gerekiyor | bekliyor |

## 7a. Ölçülmüş sayılar

Mülakatta "hızlı", "güvenli" yerine rakam söyle. Ölçülmemiş olanlar açıkça işaretli.

| Ölçü | Değer | Ne zaman, nasıl |
|---|---|---|
| Otomatik test | 57 grup (41 birim + 16 entegrasyon), hepsi geçiyor | 24.12.2026, `bash scripts/test.sh` |
| Süreç çekirdeği testi | 34 komutla bütün yaşam döngüsü ≈1,3 sn | 3.12.2026, `tests/workflow.test.ts` |
| Öneri başına veri | ≈2,4 KB (fotoğraf hariç) | 3.12.2026, demo şablonu (120 öneri) |
| Kapasite | Öneri ve ödülde tek-kayıt sınırı yok. 10.000 öneride tek kişi rahat, 10 müdür aynı anda 10 sn bekliyor; 100.000 öneride yönetici ekranı 21 sn | 26.12.2026, yerel ([YUK_TESTI.md](YUK_TESTI.md)) |
| Demo ziyaretçi alanı | ≈161 KB (45 öneri) | 3.12.2026, yerel deneme |
| Erişilebilirlik | 734 kontrast ihlali → 0 | Geliştirme sırasında, axe |
| Fotoğraf küçültme | 11,8 MB → 407 KB | Geliştirme sırasında |
| Docker imajı açılış | İndirme 54 sn, sağlıklı 45 sn | 28.11.2026, VPS |
| Eş zamanlı kullanıcı, demo kipi | 1000 kişi, sunucu hatası 0; öneri kaydı p95 100 ms | 8.12.2026, yerel ([YUK_TESTI.md](YUK_TESTI.md)) |
| Eş zamanlı kullanıcı, tek kurum alanı | 1000 kişi: başarısız istek %0,37; öneri p95 0,66 sn; liste p95 16 sn (eşik 1 sn, **geçmedi**) | 14.12.2026, yerel ([YUK_TESTI.md](YUK_TESTI.md)) |
| 10.000 öneride tek yorum | 0,3 sn (önce 2–4 sn) | 24.12.2026, kurum derlemesi |

## 7b. Sorun giderme

Belirti → olası neden → bakılacak yer → komut biçiminde, 12 durum: [SORUN_GIDERME.md](SORUN_GIDERME.md).

## 7c. "Ya şöyle olsaydı" senaryoları

Veri 10 kat, sunucu çökerse, e-posta servisi çökerse, sorumlu işten ayrılırsa…: [ZOR_SORULAR.md → C](ZOR_SORULAR.md#c-ya-şöyle-olsaydı-senaryoları).

## 8. Bilinen sınırlar ve sonraki adımlar

- **Ölçek:** 2.0.0'da veri satırlara ayrıldı ([Ders 3](dersler/03-veri-modeli.md) bölüm 6). Okuma yolu yalnız değişeni gönderir; tek öneriye dokunan işlemler 24 Aralık 2026'dan beri yalnız o öneriyi okur (`TEK_ONERI`), ötekiler hâlâ bütün alanı bellekte kurar. Kurumdaki bin kişilik ölçüm: [YUK_TESTI.md](YUK_TESTI.md). Sonraki adım: kurum kabında `wrangler dev` yerine üretim çalışma zamanı.
- **`app/uygulama.tsx` çok büyük** (≈7.350 satır). Ekranlara bölünmesi bakımı kolaylaştırır. Raporlar sayfası ayrıldı; diğerleri sırada.
- **Arama motoru görünürlüğü:** Sayfa içeriği tarayıcıda çiziliyor. Meta etiketleri var, ama ham HTML'de içerik yok.
- **Anonimlik sınırı:** Küçük ekipte içerikten tahmin engellenemez; arayüzde bu açıkça yazıyor.
- **KVKK:** Cloudflare yurt dışında veri işleyebilir; kurum karar vermeli. KVKK şablonu hukukçu onayı bekliyor.

## 9. Mülakat soruları

Kısa cevaplı 10 soru: [MULAKAT.md](MULAKAT.md). Zayıf noktaya giden zor sorular ("Kodu yapay zekâ yazdıysa sen ne yaptın?", "1000 kişi aynı anda girerse?", "Testlerin neyi kanıtlamıyor?"): [ZOR_SORULAR.md](ZOR_SORULAR.md). Ek olarak teknik derinlik soruları:

1. **"İki kişi aynı anda aynı öneriyi kabul ederse ne olur?"** Komut, okuduğu sürüm numarasıyla gelir. Yazma `WHERE version=?` ile yapılır; sürüm değişmişse ikinci kişi "kayıt değişti, yenileyin" uyarısı (409) alır. Farklı öneriler üzerinde çalışanlar birbirini engellemez, çünkü her önerinin kendi `rev` değeri var.
2. **"Yetki kuralı değişirse kaç yeri değiştirirsin?"** Bir yeri: `canSee` ve `applyCommand`. Web, ek dosyaları ve MCP aynı fonksiyonları kullanır.
3. **"Benzer öneriyi nasıl buluyorsun, neden yapay zekâ kullanmadın?"** Ağırlıklı kelime benzerliği (TF-IDF): az geçen kelime çok, her yerde geçen az puan alır; Türkçe çekim ekleri ayrılır, eş anlamlılar birleşir. İlk sürüm her kelimeyi eşit sayıyordu (Jaccard); kör testte ilgisiz öneriler çıkınca 100 örneklik bir setle ölçüp değiştirdim. Yapay zekâ kullansaydım öneri içeriği dış servise giderdi; bu benim koyduğum kurala aykırı. Uyarı gönderimi durdurmaz, karar insanda.
4. **"Şifreleri nasıl saklıyorsun?"** PBKDF2, SHA-256, kişiye özel tuz, 100.000 tur. Beş hatalı girişte geçici kilit. Yeni hesaba tek kullanımlık geçici şifre; ilk girişte değiştirmek zorunlu.
5. **"Canlı demoda biri zararlı içerik yüklerse?"** Her ziyaretçinin alanı ayrı, başkası göremez; gece silinir; günlük ve IP başına alan sınırı var. Fotoğrafların konum bilgisi yüklemeden önce silinir.
6. **"Bu projeyi baştan yapsan neyi değiştirirdin?"** Veriyi baştan tablolara ayırırdım ve arayüzü ekranlara bölerdim.
7. **"Kazanç ve ödül nasıl denetlenir?"** Kazanç beklenen → gerçekleşen → onaylı zinciriyle ilerler. Onay anındaki para birimi ve not saklanır; puan, verildiği andaki puan tablosuyla (basamak adı, puanı, tavanı ve sınıfı) saklanır. Tanımlar sonradan değişse de eski karar yeniden kurulabilir; 2.2.0 öncesi formülle verilen puan "eski tablo" diye ayrı görünür.
8. **"CI'da ne çalışıyor?"** Her PR'da ve main'e gönderimde tür denetimi, lint, 55 test grubu, ekran testleri ve Docker duman testi (ağsız). Dal koruması yüzünden testler geçmeden birleştirme yapılamıyor.

## 10. Kendini test et

Cevapları yukarıda; önce kendin cevapla, sonra kontrol et.

1. Uygulanamayan bir öneri neden kazanç adımına gitmiyor ve hangi durumda kapanıyor?
2. `applyCommand` neden "saf" bir fonksiyon olarak yazıldı? Bunun test açısından faydası ne?
3. Vitrin demosunda bir ziyaretçinin verisi diğerinden nasıl ayrılıyor? Hangi çerez ve hangi kayıt adı?
4. Tek paket yapısında MCP nasıl açılıyor, BT kilidi (`IVME_EDITION=surec`) neyi kapatıyor, eski iki paket yapısından neden vazgeçildi?
5. Şirkete kurarken uygulama hangi ayar yoksa açılmaz? Docker kurulumunda veri nerede durur, nasıl yedeklenir?
6. Ölçüm servisine hangi veriler gidiyor, hangileri gitmiyor?
7. Kelimelere neden eşit değil, geçtiği öneri sayısına göre ağırlık veriliyor?
8. CSP nedir, İvme'de neye izin veriyor?
9. Kurulum bildirimi ile sürüm kontrolü arasındaki fark ne? Hangisi varsayılan kapalı, sunucuda ne saklanıyor?
10. `wrangler dev`'i sunucuda kullanırken hangi geliştirme özelliğini kapatmak zorundaydık, neden?
11. E-posta ayarı hem sunucuda hem uygulamada olabiliyor; hangisi geçerli, gizli değerler nerede durur ve ekrana neden geri gelmez?
12. Microsoft 365'ten kişi getirirken hangi izin gerekir, hangi kayıtlar atlanır, neden kişiler doğrudan eklenmez de önizlemeye gelir?
9. Kurulum bildirimi ile sürüm kontrolü arasındaki fark ne? Hangisi varsayılan kapalı, sunucuda ne saklanıyor?
10. `wrangler dev`'i sunucuda kullanırken hangi geliştirme özelliğini kapatmak zorundaydık, neden?

Her dersin sonunda ayrıca cevabı gizli 3 kontrol sorusu var.

## 11. Elle yapılacak alıştırma

**Koda küçük bir değişiklik:** [Laboratuvar 5](LAB_BOZARAK_OGREN.md#laboratuvar-5-serbest-kendi-kuralını-ekle-kendi-testini-yaz): Kabul notu sınırını değiştir, kuralı kanıtlayan testi kendin yaz, testin kuralı gerçekten sınadığını göster. Bir dalda yap ve PR aç. Mülakatta "koda kendim de dokundum, testini de yazdım" diyebilmen için.

> Eski alıştırma (`CATEGORY_LIST`'e "Enerji" eklemek) kaldırıldı: Öneri sınıfları artık Tanımlar ekranından yönetiliyor, `CATEGORY_LIST` yalnız yeni kurulumun varsayılanı. Değişiklik mevcut demoda görünmezdi.

## 11a. Bozarak öğren laboratuvarı

Yetki kontrolünü, anonimlik süzmesini, eski ekran kontrolünü ve köken (origin) kapısını bilerek bozup testin nasıl düştüğünü gör, sonra düzelt. 6 laboratuvar, hepsi 3.12.2026'da denendi: [LAB_BOZARAK_OGREN.md](LAB_BOZARAK_OGREN.md).

## 11b. Kendi cümlenle anlat

Aşağıdaki konuları **koda bakmadan**, birine anlatır gibi yaz ya da sesli kaydet, sonra Claude'a gönder. Eksik ve yanlışlar işaretlenir, sonuç 0. bölümdeki ilerleme tablosuna yazılır.

1. Bir çalışan öneri verdiğinde, öneri ön değerlendiricinin ekranına nasıl gelir? (Atama matrisi, `owner`, `canSee`)
2. İki kişi aynı anda aynı öneriyi kabul ederse ne olur, neden veri bozulmaz?
3. Anonim önerinin sahibinin adı neden ekranlarda, Ağ sekmesinde ve raporlarda görünmez? Kim görebilir?
4. İvme'nin verisi nerede, hangi biçimde duruyor? Sınırı ne, aşınca ne yaparsın?
5. Bir şirket "verimiz dışarı çıkmasın" derse İvme'yi nasıl kurarsın?
6. Demo neden her ziyaretçiye ayrı alan açıyor, bunu ne sınıyor?

**5 dakikalık demo akışı:**
1. Giriş: "Rol seçerek giriyoruz; her ziyaretçiye kendi örnek alanı açılıyor." (30 sn)
2. Çalışan rolü, telefon görünümü: öneri ver, gönderim mesajında numarayı ve değerlendiriciyi göster. (1 dk)
3. Değerlendirici: çalışma merkezi, gecikme işareti, kabul penceresi ve not. (1 dk)
4. Aksiyon ve destek beklemesi: IT talep numarası, son aksiyon kapanınca aşamanın kendiliğinden ilerlemesi. (1 dk)
5. Kazanç → puan → ödül önerisi, İK onayı. (1 dk)
6. Durum panosu ve rapor oluşturucu; "Bu sayılar nasıl hesaplanır?" (30 sn)

## 12. Kavram sözlüğü

| Terim | Sade anlamı | Depodan benzetme | İvme'de nerede |
|---|---|---|---|
| **Komut** | Arayüzün sunucuya "şunu yap" isteği; veriyi doğrudan değiştirmez | WMS'e giden hareket emri | `/api/command`, `applyCommand` |
| **Saf fonksiyon** | Aynı girdiye hep aynı çıktıyı veren, veritabanına, ağa, saate dokunmayan fonksiyon | Sabit bir hesap tablosu formülü | `applyCommand` (neredeyse saf: saati tek yerden alır) |
| **İyimser eşzamanlılık** | Kilitlemeden çalış; yazarken "benden sonra değişti mi?" diye bak | Sayım belgesindeki stok anlık görüntüsü saati | `WHERE version=?`, `rev` |
| **409 Conflict** | "Sen bakarken kayıt değişti" yanıtı | Sayım sırasında rafa mal girmiş | `command/route.ts` |
| **Oturum çerezi** | Tarayıcının her istekte gönderdiği "giriş yaptım" kartı | Personel kartı | `ivme_session` (HttpOnly, Secure, SameSite=Strict) |
| **Özet (hash)** | Geri çevrilemeyen parmak izi | Mühürlü zarfın mührü | Şifreler (PBKDF2), oturum belirteci (SHA-256) |
| **CSRF** | Başka sitenin senin açık oturumunla arka planda istek göndermesi | Sahte irsaliyeyle mal çıkarmak | `sameOrigin`, SameSite çerez |
| **CSP** | Tarayıcıya "bu sayfa yalnız şu adreslerden betik yükleyebilir" talimatı | Depoya yalnız tanımlı tedarikçilerin aracı girebilir | `worker/index.ts` |
| **Süzme / gizleme (redaction)** | Hangi kayıtlar gider / kayıtların hangi alanları karartılır | Şoföre yalnız kendi irsaliyeleri, müşteri adı karartılmış | `canSee` / `redactProposal` |
| **Süpürme testi** | Çıktının tamamında yasak bilgiyi arayan test | Çıkış kapısında her kolinin taranması | `tests/anonimlik.test.ts` |
| **Giden kutusu (outbox)** | Gönderilecek e-postaların önce kaydedilip sonra gönderildiği tablo | Sevkiyat rampasında bekleyen yük listesi | `lib/outbox.ts` |
| **Ters vekil (reverse proxy)** | İnternetten gelen isteği karşılayıp içerideki uygulamaya ileten, HTTPS'i yöneten kapı | Depo giriş kapısı ve güvenlik | Caddy |
| **Konteyner** | Uygulamanın ihtiyaç duyduğu her şeyle paketlenip yalıtılmış çalıştığı kutu | Standart konteyner: içi ne olursa olsun her gemiye yüklenir | `kurulum/Dockerfile`, `compose.yml` |
| **Duman testi** | "Açılıyor mu, temel işler çalışıyor mu?" kısa testi | Forklifti çalıştırıp birkaç metre sürmek | `kurulum/duman-testi.sh` |
| **Dal koruması** | Testler geçmeden ana dala birleştirmeyi engelleyen GitHub ayarı | Kalite onayı olmadan sevk yok | GitHub → Settings → Branches |
| **MCP** | Yapay zekâ asistanının bir uygulamanın araçlarını kullanmasını sağlayan standart | — | `lib/mcp-tools.ts` (salt okuma) |

## 13. Soru bankası

Bu proje hakkında sorulan her soru cevabıyla birlikte: [SORU_BANKASI.md](SORU_BANKASI.md). İleride doküman chatbotu ve öğrenme uygulaması için kaynak.

## 14. Değişiklik günlüğü

| Tarih | Değişiklik |
|---|---|
| 22.12.2026 | Ortak çatının tarih, arama ve arayüz parçaları bağlandı. Bildirim ve kampanya günü Türkiye günüdür (önce gece 00.00–03.00 arası bir önceki gün sayılıyordu). |
| 22.12.2026 | Kullanıcı ve eski öneri aktarımında CSV/yapıştırma okuması ortak pakette (`lib/ice-aktarma.mjs`; kaynağı `ysfdurak.com/sablonlar/ice-aktarma`; kopya elle değişmez). Düzelen: metinde `12"` geçince iki kayıt birleşiyordu; başlığında çok virgül olan dosya yanlış bölünüyordu; Excel "Unicode metin" kaydı okunmuyordu |
| 12.11.2026 | İlk sürüm GitHub'a yüklendi |
| 15.11.2026 | Canlı demo, TR/EN arayüz |
| 16.11.2026 | İngilizce demo, geçici şifre ve şifre sıfırlama, para birimi ayarı, SEO etiketleri |
| 17.11.2026 | PolyForm Shield lisansı |
| 18.11.2026 | CI testleri, kazanç onay zinciri, yerel yazı tipleri |
| 19.11.2026 | Güvenlik turu (RSC açığı, açık yönlendirme, CSP, HSTS), ziyaretçiye özel demo alanı, KVKK belgesi, mülakat kartı |
| 20.11.2026 | Fikre destek, CSV formül koruması, ortak ölçüm ve geri bildirim |
| 22–23.11.2026 | Tablo taşma düzeltmesi, ödül paylarının kuruş hassasiyeti |
| 24.11.2026 | Bu rehber yazıldı; örneklem testi (27/27 geçti) |
| 28.11.2026 | Kurulum kiti (sürüm 1.0.0): Docker, kurum ortamı, boş başlangıç, yedek, onaylı kurulum bildirimi ve sürüm kontrolü, sürüm paketleri |
| 28.11.2026 | 1.0.1 kaynak paketi düzeltmesi; 1.0.2 yalnız yöneticiyle başlangıç ve İlk kurulum listesi + rehberi |
| 03.12.2026 | Rehber eğitim dokümanına çevrildi: 3 okuma katmanı ve ilerleme tablosu, 3 derin ders (`docs/dersler/`), 5 laboratuvar (hepsi denendi), sorun giderme kitabı, zor sorular ve senaryolar, soru bankası, "şunu değiştirmek istersem" haritası, ölçülmüş sayılar, kavram sözlüğü. Kapasite tahmini ≈600 → ≈800 öneri (ölçüm). Eski kategori alıştırması kaldırıldı. Demonun yayın yeri konusundaki çelişki [doğrulanacak] olarak işaretlendi |
| 03.12.2026 (2) | 4 yeni ders: yayın ve kurulum kiti, bildirimler, MCP, benzer öneri; 2 yeni deneme aracı (`bildirim-dene.ts`, `benzerlik-dene.ts`); sorun giderme kitabına "E-posta gitmiyor"; yayın yeri çelişkisine Workers Builds kanıtı eklendi; v1.0.2 kurulum kitinin SHA256 mührü doğrulandı |
| 10.12.2026 | 2.0.0: satır bazlı depolama (öneri başına satır, satır kilidi, kısmi yenileme, atomik öneri numarası); 1.x verisi ilk açılışta bölünür |
| 04.12.2026 | Yayın yeri doğrulandı: demo Cloudflare Workers'ta (DNS: Worker, turuncu bulut). `DURUM.md` ve ilgili "doğrulanacak" notları düzeltildi |
| 04.12.2026 (2) | Tek paket: MCP kodu her pakette, Tanımlar'dan açılana kadar kapalı; `IVME_EDITION=surec` BT kilidi. Paketleme, sürüm iş akışı (boyut kontrolü deseni dahil), testler, KURULUM, MCP_REHBERI, README ve Ders 4/6 güncellendi |
| 04.12.2026 (3) | Cloudflare PR önizlemeleri: `wrangler.jsonc`'ye `previews` bölümü (TR, EN, kurum; ayrı veritabanları, ölçüm kapalı). Dal derlemelerindeki "missing a previews block" hatası giderildi |
| 17.12.2026 | 2.2.0 kullanıcı kararları: puan tablosu (tavanlar, basamaklar, A–E sınıfı, sınıfa bağlı ödül ve rozet, eski puanlar "eski tablo"), hızlı kaizen, ödülde kazanç dönemi şartı, iş günü ve tatil listesi, MCP kazanç özetinde ilk yıl tutarı (bölüm 5c) |
| 17.12.2026 | 2.1.0 yöntem uygunluğu: ödül kuralı en yüksek kademe ve editör uyarısı, ana sayfada ilk yıl onaylı kazanç (aylık dahil), uygulaması süren / biten ayrımı, net kazançta parasal olmayan maliyet, gecikmede takvim günü (bölüm 5b) |
| 05.12.2026 | 1.2.0: tamamen boş başlangıç (bölüm/birim/atama yok), e-posta ayarı uygulamadan, liste 10 adım, kişileri Microsoft 365'ten getirme, e-posta kalıbı, aktarımda eksik departman ekleme (1.0.3 dalı, 1.1.0'dan sonra birleşti) |
| 29.12.2026 | Kör test kararları: öneri tipi, bölüm düzeltme, kazancı müdürün değiştirmesi, yaygınlaştırma, sorumlu bekleyen bölüm, Tanımlar'da otomatik kayıt, gerçek Excel dosyaları (bölüm 5f) |
| 24.12.2026 | Öneren, değerlendirme başlamadan önerisini düzeltir ya da geri çeker (bölüm 5e, IVM-05). Test betiği listesinde olmayan testi yakalar; CI'da tür denetimi ve lint (IVM-08). Ağ sınırı IPv6'da /64 bloğuyla sayılır. Test sayısı, yük ölçümü ve dosya boyu güncellendi |
| 24.12.2026 (2) | Öneri listesinde durum ve sorumlu tek sütunda, 1280 pikselde yana kaymaz; telefonda Durum panosu sayılarla açılır (IVM-06). Demo adları ayrı sözlükte (`lib/i18n/demo-en.json`): demoda eksiksiz çevrilir, kurumda bölüm adı hiç çevrilmez (IVM-07) |

## Saha kuralları (2.1.0, 17 Aralık 2026)

**Nereden çıktı:** Kural listesi koddan değil, "bir öneri sisteminde asla olmaması gereken ne?" sorusundan ve sahada olabilecek sekiz duruma verilen cevaplardan çıktı. Her cevap önce çalışan koda karşı denendi, açık bulunanlar düzeltildi. Hepsi `tests/saha-kurallari.test.ts` içindedir.

| Kural | Neden | Kodda nerede |
|---|---|---|
| Değerlendirme yalnız yetkili kişide; üçüncü yönlendirme üst sorumluya | Öneri yanlış kişide dolaşıp beklemesin | `lib/model.ts` › `canEvaluate`, `lib/workflow.ts` › `forward` |
| Öneren, ortağı ve giren kişi karar veremez | Görevler ayrılığı | `isMine`, `notOwnProposal` |
| Pasife alınanın açık işi aynı istekte müdürüne | Sahipsiz iş kalmasın, yerine kişi seçmek gerekmesin | `releaseUser`, `lib/system-command.ts` |
| Çok benzer öneri gerekçesiz kabul edilmez | Mükerrer ödül | `lib/similar.ts` › `possibleDuplicates` |
| Kazançta iki onay | Uygulayan kendi kazancını tek başına geçirmesin | `gain`, `gainApprove` |
| Acil risk öneri değildir | Güvenlik riski sırada beklemez | `SAFETY` durumu, `safety` olayı |
| İzinde iş bekler ya da müdüre geçer | Kurum kararı; varsayılan bekler | `leaveMode`, `applyLeaves` |

**Neden böyle, başka türlü değil:** Anonim öneride yazanı ele verecek hiçbir uyarı ya da yönlendirme kullanılmaz (ör. ayrılan anonim önerenin müdürüne değil bölüm sorumlusuna gidilir). Kuruma göre değişen kural (izin) ayar, değişmemesi gereken kural (kendi önerisine karar verememek) sabittir.

**Bir test daha:** Benzerlik kelimeye bakar; aynı fikrin bambaşka sözlerle yazıldığı gerçek örnekler toplanınca 0,40 eşiği yeniden ölçülmeli.

**Mülakat sorusu:** "Testlerin yeşilken neden hâlâ ciddi hata çıktı?" Çünkü iki eski test, yöneticinin kendi önerisini kabul etmesini doğru davranış sayıyordu. Test, kuralı bilmeyenin yazdığı beklentiyi de korur; kural sahadan gelmelidir.

## Bozma testi (31 Aralık 2026)

Testlerin yeşil olması, kuralın korunduğunu göstermez. Bozma testi `tests/bozma.json`'daki 50 iş kuralını kodda tek tek bilerek bozar; testler
kırmızı olmazsa o kural korumasızdır. İlk koşuda 10 kural korumasız çıktı, testleri `tests/kural-sinirlari.test.ts` dosyasında. Uygulama kodunda hata çıkmadı.

- Her hafta koşar (`.github/workflows/bozma.yml`); kural listesi değişince PR'da da koşar. Kod değişip listedeki satır uymaz olursa PR'da uyarır.
- Yeni bir iş kuralı eklenince listeye satırı da eklenir. Araç ve yazım: [araclar/bozma](https://github.com/ysfdurak/ysfdurak.com/blob/main/araclar/bozma/README.md).
