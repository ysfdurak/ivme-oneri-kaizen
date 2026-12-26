# İvme · yük testi

İvme'nin canlı demosu Cloudflare Workers'ta çalışır: orada sunucu kendiliğinden ölçeklenir, tek darboğaz D1 veritabanıdır.
Şirket kurulumu ise tek konteynerdir (workerd + yerel SQLite, `kurulum/Dockerfile`). Yük testi bu ikinci durumu ölçer:
bin çalışanın aynı anda girdiği an (vardiya başı, öneri kampanyası duyurusu).

## Nasıl çalışır

- Senaryo: `tools/yuk-testi/senaryo.js` (k6). Sanal kullanıcı rol düğmesiyle girer (rol karışımı: %70 çalışan, gerisi
  ön değerlendirici, bölüm sorumlusu, müdür, İK, yönetici), listeyi okur, çalışan bir öneri yazar, sekme açıkken arayüz
  gibi 30 saniyede bir değişiklik sorar (`/api/state?v=`).
- Sunucu: `docker build --build-arg YUK_TESTI=1 -f kurulum/Dockerfile .` Bu değer imajı canlı demonun ayarlarıyla
  (vitrin, ziyaretçi alanı) derler. Yayın imajı (`surum.yml`) bu değeri vermez ve kurum denetiminden geçer.
- Ortak yük testi (ysfdurak.com → `sablonlar/kurum-paketi/yuk/ortak`, kayıt `ivme`) bunu GitHub Actions'ta çalıştırır:
  Actions → Ortak yük testi → hedefler `ivme`. Proje VPS'te olmadığından komşu kipinde açılmaz (`yalniz_hedef`).

## Sonuç (8 Aralık 2026, yerel workerd, tek süreç)

| Ölçü | Değer |
|---|---|
| Eşzamanlı kullanıcı | 1000 (60 sn artış, 120 sn tepe) |
| Toplam istek | 10 707, sunucu hatası 0 |
| Giriş p95 / p99 | 86 ms / 157 ms |
| Liste yenileme p95 / p99 / en kötü | 336 ms / 627 ms / 1,4 sn |
| Öneri kaydı p95 / p99 | 100 ms / 188 ms |
| "Demo çok yoğun" (iş kuralı) | 3 467 deneme |

Okuma: sunucu bin kişiyi rahat taşıyor; yavaşlayan tek uç liste yenilemesi (tüm çalışma alanı JSON olarak okunuyor).
Asıl sınır kod değil iş kuralı: vitrin günde en çok 600 ziyaretçi alanı açar (`lib/vitrin.ts`,
`MAX_VISITOR_SPACES_DAY`); 600'den sonraki ziyaretçi "Canlı demo şu an çok yoğun" görür. Karar (8 Aralık 2026): sınır ayara bağlandı (`IVME_DEMO_GUNLUK_ALAN`, wrangler.jsonc) ve 1500'e çıkarıldı;
alan başına ~45 öneri tutulup gece sıfırlandığından D1'de birkaç on MB eder.

## Bellek: gece ortak testinde OOM (9-10 Aralık 2026)

Ortak gece testi (GitHub Actions, 768m kap) 1000 kişide kabı **OOM ile öldürdü**: istekler 20 ms'de dönüyordu, sorun hız
değil bellekti. 8 Aralık ölçümü belleğe bakmamıştı.

*İçeride ne oluyor?* Kurum kabı `wrangler dev` ile iki süreç çalıştırır: wrangler'ın Node süreci (~230-320 MB, sabit) ve
workerd (uygulama + yerel D1). Yerelde aynı imaj derlemesi, 400 kullanıcı 4 kat hızlı senaryoyla 5 dakika:

| An | workerd toplam | Not |
|---|---|---|
| Boşta | ~230 MB | + wrangler Node ~320 MB |
| 1. dk | 600-775 MB | ziyaretçi alanları açılıyor |
| 3-5. dk | 1,2-1,5 GB | yük bitince geri vermedi |

- `MINIFLARE_WORKERD_V8_FLAGS="--max-old-space-size=256"` bir şey değiştirmedi: büyüyen V8 yığını değil, workerd'in
  yerel belleği (D1/SQLite ve istek tamponları).
- Aynı 214 MB'lık veritabanıyla yeniden açılınca workerd 137 MB'ta: büyüme veri boyutundan değil yükten geliyor.
- Hata sayısı 0; yalnız vitrin sınırı (503 "çok yoğun", iş kuralı).

Karar: kurum `compose.yml` bellek sınırı 768m → **2g**, `KURULUM.md` gereksinimi 2 GB (birkaç yüz kişide 1 GB).
Ortak testteki `ivme` kaydı da 2g'ye çekildi; ilk gece koşusu bunu doğrular.

**Bu ölçüm kurum gerçeğini tam yansıtmıyor:** senaryo vitrin derlemesiyle çalışıyor, her sanal kullanıcı kendi ziyaretçi
alanını açıyor. Kurumda tek çalışma alanı var. Kurum kipinde ölçüm (aşağıda) bellek ihtiyacını büyük olasılıkla düşürür.
Daha kalıcı çözüm: kurum kabında `wrangler dev` yerine workerd'i doğrudan çalıştırmak (Node süreci ve geliştirme
araçları kalkar, ~300 MB kazanç).

## Kurum kipi: bin kişi tek çalışma alanında (10 Aralık 2026, yerel ölçüm)

Kurum kurulumu (`CLOUDFLARE_ENV=kurum`, vitrin kapalı) `tools/yuk-kurum-tohum.mjs` ile bin hesaplı bir kurum gibi
hazırlandı (7 bölüm, 1000 kullanıcı; %85 çalışan; her biri ilk girişte şifresini değiştirdi: 65 sn). Sonra 1000 sanal
kullanıcı aynı çalışma alanında girdi, listeyi okudu, %70'i öneri yazdı, 30 sn'de bir değişiklik sordu (2 kat hızlı, 5 dk).

| Ölçü | Değer |
|---|---|
| Sunucu hatası (5xx) | 0 |
| Sürüm çakışması (409) | 2 192 (yazmaların büyük kısmı en az bir kez çakıştı; arayüz yeniden okuyup bir kez dener) |
| Kaydedilen öneri | 385 |
| Giriş / liste / öneri p95 | 17 sn / 26 sn / 21 sn |
| workerd belleği | 1,3–2,4 GB (iki süreç toplamı; yük bitince ~1,8 GB'ta kaldı) + wrangler 230 MB |

Ölçüm 2 çekirdekli makinede, yük üreticisi de aynı makinedeyken yapıldı; süreler gerçekte daha iyi olur, ama yön açık:

- **Bellek:** kurum kipinde bile 2 GB sınır yetmiyor (vitrin kipinde 1,4 GB'tı). Gece testi bunu 4 çekirdekli makinede
  doğrulayacak (`ivme-kurum` kaydı).
- **Asıl sınır mimari (2.0.0 öncesi):** bütün çalışma alanı tek bir JSON kaydındaydı (~800 öneri sınırı). Her liste
  yenilemesi bütün kaydı okur, her yazma bütün kaydı yeniden yazar ve aynı anda yazan herkes çakışır. Bin kişinin aynı
  anda kullandığı bir kurumda bu yapı yetmez. Çözüm verinin tablolara ayrılması (öneri, yorum, aksiyon ayrı satırlar;
  yalnız değişen satır yazılır) ve kurum kurulumunda PostgreSQL. Bu bir mimari karar; kullanıcıyla konuşulacak.
- **workerd'i doğrudan çalıştırmak** (wrangler'sız) değerlendirildi: yerel D1'i Miniflare (Node) sağlıyor, workerd tek
  başına D1 sunmuyor. Kazanç en çok wrangler'ın ~230 MB'ı; asıl büyüyen workerd. Yapılmadı.

Gece ortak testine `ivme-kurum` kaydı eklendi: kurum derlemesi, tohum (`kurum_tohum`), k6 senaryosu kurum kipini
kendisi anlar (vitrin girişi 403 dönünce `yk0001…` hesaplarıyla girer).

## 2.0.0: satır bazlı depolama ve okuma yolları (10-14 Aralık 2026, yerel ölçüm)

Aynı kurum hazırlığı (1000 hesap, ~2 900 öneri), aynı 2 çekirdekli makine, yük üreticisi de aynı makinede.

**1. adım, satır bazlı depolama (10 Aralık):** çakışma bitti, süre ve bellek düzelmedi. Node üreticisiyle, 2 kat hızla, 5 dk:

| Ölçü | Eski tek kayıt | Satır depolama |
|---|---|---|
| Sürüm çakışması (409) | 2 192 | 0 |
| Kaydedilen öneri | 385 | 1 513 |
| Giriş / liste / öneri p95 | 17 / 26 / 21 sn | 15,9 / 24,2 / 18,5 sn |

**Neden hâlâ yavaştı (14 Aralık profili):** kurum kabı tek iş parçacıklı workerd'dir, bir istekteki her milisaniye kuyruğa
eklenir. Tek tek ölçünce:

| İstek | Önce | Sonra | Ne değişti |
|---|---|---|---|
| Yeni öneri | ~180 ms | ~40 ms | Bütün öneriler okunup çözümlenip yeniden karşılaştırılıyordu; yeni öneri hiçbir öneriye dokunmaz, artık hiç okunmuyor (numara yalnız kimliklerden). |
| Çalışanın tam durumu | ~65 ms | ~36 ms | 2 900 önerinin hepsi çözümlenip 5'i gösteriliyordu; artık yalnız kimliğinin geçtiği satırlar okunuyor (`instr`), kesin karar yine `canSee`. Yönetici dışına geçmiş zaten gitmiyordu, artık okunmuyor da. |
| 30 sn yoklaması (değişiklik yok) | ~18 ms, 218 KB | ~9 ms, <100 bayt | Kullanıcı listesi (1001 kişi) her yoklamada okunup gönderiliyordu. Artık liste sürümüyle (`uv`) gidiyor; sürüm tetikleyiciyle artar, giriş sayacı ve kilit artırmaz. Liste bellekte sürüme bağlı tutulur. |

Ayrıca k6 senaryosu kurum kipinde gerçeğe yaklaştırıldı: çalışan vardiya başında bir kez girer (oturum 12 saat),
sonraki ziyaretlerde sayfa ve durum yeniden yüklenir ama şifreyle giriş tekrarlanmaz. Önceki senaryo bin kişiyi iki
dakikada bir yeniden şifreyle sokuyordu (PBKDF2, 100 000 tur).

**k6, 1000 kişi, 60 sn artış + 180 sn (gece testinin kurum ayarı), aynı makine:**

| Ölçü | Satır depolama (14 Ara sabah) | + okuma yolları |
|---|---|---|
| Hata (5xx, zaman aşımı) | 3 034 | 82 |
| Başarısız istek | %18 | %0,37 |
| Giriş p95 | 6,9 sn | 1,27 sn (eşik 1,5 sn: geçti) |
| Öneri p95 | 30 sn (zaman aşımı) | 0,66 sn (geçti) |
| Liste p95 | 30 sn | 16 sn (medyan 0,15 sn; eşik 1 sn: geçmedi) |
| workerd belleği (tepe) | 4,4 GB | 1,65 GB (2g sınırın altında) |

Liste p95'i hâlâ eşiğin üstünde; medyan 0,15 sn olduğu için kuyruk artış dakikasında birikiyor (bin giriş + bin tam
durum aynı dakikada). Yük üreticisi aynı 2 çekirdeği kullandığı için kesin hüküm gece testinin (4 çekirdek, üretici
ayrı süreç) `ivme-kurum` sonucunda. Sırada, gerekirse: tam durumdaki kullanıcı listesinin küçültülmesi (çalışana
yalnız seçim listesinin gerektirdiği alanlar) ve tarayıcının listeyi sürümüyle saklaması.

### #61'den alınanlar (14 Aralık 2026)

Aynı gün başka bir oturum eski tek-kayıt mimarisi üzerinde aynı soruna çözüm açmıştı (#61). 2.0.0 birleştiği için o PR
kapatıldı; mimariden bağımsız parçaları alındı: k6 vitrin turlarında ziyaretçi alanı çerezi korunur (günlük 1500 alan
sınırı dolmaz, gece ajanı girebilir), ajan senaryosu görünen başlığı ve giriş uyarısını bekler, bozuk JSON gövdesi 400,
bağlantı kopunca ham "Failed to fetch" yerine Türkçe ileti. #61'deki istek sırası (yazmalar tek tek, tam okuma en çok
4) satır depolamanın üstünde denendi: bellek tepesi değişmedi (1,66 GB), öneri p95 0,66 → 4,9 sn kötüleşti; alınmadı.

## Sırada

- Kurum kipinde (şifreli giriş, tek çalışma alanı, 3 aylık veri) ayrı ölçüm: bin kişinin aynı çalışma alanına yazdığı
  durumda sürüm çakışması (409) oranı. Bu senaryo vitrin ziyaretçi alanlarında görünmez.

## 10.000 öneri (24 Aralık 2026, IVM-04)

Yeni öneri dışındaki her işlem bütün önerileri ve geçmişi okuyordu. Artık `okunacakOneriler` (lib/workflow.ts) işlemin hangi
önerilere baktığını söyler, `loadState({ yalniz })` yalnız onları okur. Listede olmayan işlem bütününü okumaya devam eder.

| Kurum derlemesi, 10.003 öneri (24 MB) | Önce | Sonra |
|---|---|---|
| Tek yorum | 2-4 sn | 0,3 sn |
| 6 kişi aynı anda | 1,6 GB | 0,46 GB |
| 20 kişi aynı anda | 19 istek 500, makinenin belleği doldu | 0,3 sn, sunucu hatası yok |

**Kalan:** yönetici ve müdür ilk girişte bütün listeyi (23 MB) indirir; sonrası kısmi yenilemedir. Kapanmış öneriler için arşiv
panoların ve raporların sayısını değiştireceği için ayrı karar ister.

## 100.000 öneri denemesi (26 Aralık 2026, yerel kurum kipi, 2.4.0)

10 tesisli, 2.053 kişilik kurum; öneriler iş akışından çıkmış 300 örneğin 5 yıla yayılmış kopyası (öneri başına ~3 KB, %3'ü
açık). 2 çekirdek, bellek sınırı konmadı. Betikler: `tools/yuk-testi/buyuk-veri/`. Satır süreleri tek kişi, sistem boşken.

| Ölçü | 10.000 | 20.000 | 30.000 | 60.000 | 100.000 |
|---|---|---|---|---|---|
| Yeni öneri | 0,1 sn | 0,1 sn | 0,1 sn | 0,2 sn | 0,8 sn |
| Yorum | 0,1 sn | 0,1 sn | 0,1 sn | 0,1 sn | 0,1 sn |
| Çalışanın ekranı | 0,2 sn | 0,3 sn | 0,4 sn | 0,8 sn | 1,4 sn |
| Müdürün ekranı | 1,0 sn | 1,8 sn | 2,4 sn | 4,8 sn | 8,5 sn |
| Yöneticinin ekranı | 1,9 sn / 35 MB | 4,6 sn / 66 MB | 5,8 sn / 98 MB | 12 sn / 193 MB | 21 sn / 320 MB |
| Benzer öneri uyarısı | 1,0 sn | 1,9 sn | 2,8 sn | 5,5 sn | 6 sn sonra hata; tekrarında 16 sn |
| 10 müdür aynı anda | 10 sn, 2,3 GB | 8'i hata, çalışma zamanı düştü | 8'i hata, düştü | denenmedi | denenmedi |

20.000 ve üstünde ödül sayısı 3.000'de tutuldu; ödülün o sürümde kendi sınırı vardı (aşağıda).

**Ödüller satırlara bölündü (26 Aralık 2026, 2.4.0 sonrası).** Bütün ödüller `ws_doc`'ta tek kayıttı. Dizi satır sınırına
gelince yazılamıyordu: yerelde 8 MB'ta (15.725 ödülle başlayıp 35 karar sonra) ödül kararı `SQLITE_TOOBIG` ile düştü;
ekranlar ve yeni öneri çalışmaya devam etti. Puanlama da aynı kayda yazdığı için aynı sınıra takılır. Cloudflare D1'de satır
sınırı 2 MB'tır, yani yaklaşık 3.700 ödül (bulutta denenmedi). Artık ödül başına bir satır (`ws_reward`) var:

| Ölçü (ödül sayısı kısılmadan) | 10.000 öneri, 5.291 ödül | 30.000 öneri, 15.862 ödül | 100.000 öneri, 52.870 ödül |
|---|---|---|---|
| Önceki sürüm | çalışıyor | bu veriyle açılmıyor | bu veriyle açılmıyor |
| Çalışanın ekranı | 0,2 sn | 0,6 sn | 1,2 sn |
| Müdürün ekranı | 0,7 sn | 2,4 sn | 8,6 sn |
| Yöneticinin ekranı | 1,9 sn | 6,5 sn | 22 sn |
| Ödül kararı | ölçülmedi | ölçülmedi | 0,03–0,12 sn |
| 10 müdür aynı anda | 9 sn, 2,2 GB | 8'i hata, çalışma zamanı düştü | denenmedi |

**Sütunlar, kelime dizini ve sayfa sayfa eski kayıtlar (27 Aralık 2026, 2.4.0 sonrası).** Süzme ve sayım öneri metnine
dokunmadan dar bir tablodan (`ws_liste`), yetki `ws_kisi` eşlemesinden okunur. Açılışta açık işler ve en yeni 1.000 kapanmış
öneri gelir; kişinin gördüğü kapanmış öneri 3.000'i geçmiyorsa her şey eskisi gibi tek seferdedir. Benzer öneri kelime
dizininden bulunur (`lib/veri/`). Aynı makine, aynı veri, tek kişi:

| Ölçü, 100.000 öneri ve 52.870 ödül | Önce | Sonra |
|---|---|---|
| Çalışanın ekranı | 1,2 sn | 0,1–0,2 sn |
| Müdürün ekranı | 8,6 sn | 0,5 sn |
| Yöneticinin ekranı | 22 sn, 320 MB | 0,9 sn, 10 MB |
| Benzer öneri uyarısı | 16 sn, çalışma zamanı düştü | 0,06 sn |
| Tanınma ekranı | ölçülmedi | 0,5–0,6 sn |
| Listede arama (tarayıcıda) | bütün liste inince | 0,5 sn |
| Raporlar ekranı (bütün kayıtlar iner) | açılıştaki 22 sn'nin içinde | 13 sn, ilerleme çubuğuyla |
| 10 müdür aynı anda | denenmedi (30.000'de 8'i hata) | 4 sn, hatasız, 0,75 GB |

10.000 öneride 10 müdür aynı anda: 9 sn ve 2,2 GB'tan 1,8 sn ve 0,65 GB'a indi. Yükseltmeden sonraki ilk istek tabloları doldurur:
100.000 öneride bir kez 8 sn. Kelime dizini kullanım sırasında azar azar kurulur (toplam ~11 sn iş).

**Kalan sınır:** toplu aktarım, bölüm birleştirme ve ad değiştirme gibi seyrek yönetici işlemleri ile (varsayılan kapalı) MCP hâlâ
bütün önerileri belleğe alır. Raporlar ve Tanımlar ekranı bütün kayıtları indirir (100.000'de ~116 MB); süreler aynı makinedeki
tarayıcıdan ölçüldü, yavaş bağlantıda uzar.
