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

## Gece ajanı vitrinde girememişti (9-13 Aralık 2026)

Ortak ajan (`tests/yuk/senaryo.py`) `ivme` hedefinde üç gece bütün personalarda `wait_for_selector("main h1, main h2")`
ile 30 sn bekleyip düştü (0 geçen deneme). Yerelde yüksüz koşuda senaryo giriyordu; günlük ziyaretçi alanı sınırı
doldurulunca (1500 alan) hata birebir tekrarlandı.

- **Kök neden:** vitrin k6 senaryosu her turda bütün çerezleri siliyordu, aynı sanal ziyaretçi her turda yeni ziyaretçi
  alanı açıyordu. 1000 sanal kişi günlük 1500 alan sınırını dakikalar içinde doldurdu (gece: 18 902 "çok yoğun" reddi;
  konteyner günlüğünün sonu `POST /api/auth 503`). Ajan yük tepedeyken geldiğinde rol düğmesi "Canlı demo şu an çok
  yoğun" döndü, giriş ekranında kaldı. Senaryo bunu göremedi: giriş ekranında da `main h1` var, Playwright ilk eşleşeni
  (telefonda gizli tanıtım başlığı) bekledi ve adsız bir zaman aşımı yazdı.
- **Düzeltme:**
  - k6 senaryosu vitrinde ziyaretçi alanı çerezini (`ivme_alan`) turlar arasında tutar (gerçek tarayıcı gibi; yeni tur
    yeni oturumdur). Kurum kipindeki oturum koruması (2.0.0) olduğu gibi.
  - Ajan senaryosu girişten sonra `main.main` içindeki görünen başlığı ya da giriş uyarısını bekler, uyarı varsa onu yazar;
    menüden önce açık ayrıntı panelini kapatır (açık panel menüyü `inert` yapıyordu, form personasında "merkez" takılıyordu);
    telefonda ekran dışındaki çekmece bağlantısına değil önce "Menüyü aç"a basar; sabit beklemeler koşulla değişti.
  - Ajan içeri girince bulduğu üç uygulama hatası: bozuk JSON gövdesiyle `/api/auth` 500 dönüyordu (artık 400,
    `/api/command` da); bağlantı kopunca ekranda ham "Failed to fetch" çıkıyordu (`lib/hata-metni.ts` → Türkçe ileti);
    veriler hiç yüklenemediyse menüye basmak hata ve "Tekrar dene"yi silip ekranı sonsuz "Veriler yükleniyor…" bırakıyordu.
- **Doğrulama (yerel, 2.0.0 üzerinde):** vitrin derlemesi 2 GB sınırda, 1000 sanal ziyaretçi (120 sn artış + 420 sn tepe,
  alan korunarak), ajan yük tepedeyken: 26 583 istek, 0 hata, 0 "çok yoğun", liste p95 39 ms, en çok 1604 MB; ajan 20 geçen deneme, 0 "adım tamamlanamadı", 1 düşük bulgu
  (telefonda müdürün öneri listesinde 32 px altı dokunma alanları; açık).
- **Koruma:** `tests/yuk-senaryo.test.ts` (k6 senaryosu sahte k6 modülleriyle çalıştırılır: ikinci tur aynı alana döner,
  değişiklik sorusu `uv=` gönderir; düzeltmeden önce kırmızı), `tests/bozuk-govde.integration.cjs` (düzeltmeden önce
  kırmızı), `tests/hata-metni.test.ts` ve gece ajanı.

## Kurum kipi 2.0.0 üzerinde yeniden ölçüm (14 Aralık 2026)

Aynı düzenek (kurum derlemesi, 2 GB cgroup, tohumla 1000 hesap, k6 senaryosunun Node eşdeğeriyle 1000 kişi, 300 sn artış
+ 300 sn tepe, gece hızı; oturum turlar arasında korunur): 22 329 istek, 0 hata, 0 OOM, liste p95 64 ms, giriş p95 52 ms,
öneri p95 70 ms, 2 627 öneri, en çok 1357 MB / 2048 MB. 1.2.1'de aynı düzenekte 26 OOM ve %48 hata vardı.

## Sırada

- Kurum kipinde (şifreli giriş, tek çalışma alanı, 3 aylık veri) ayrı ölçüm: bin kişinin aynı çalışma alanına yazdığı
  durumda sürüm çakışması (409) oranı. Bu senaryo vitrin ziyaretçi alanlarında görünmez.
