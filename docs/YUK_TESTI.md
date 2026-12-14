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
- **Asıl sınır mimari:** bütün çalışma alanı tek bir JSON kaydında (bkz. KURULUM.md, ~800 öneri sınırı). Her liste
  yenilemesi bütün kaydı okur, her yazma bütün kaydı yeniden yazar ve aynı anda yazan herkes çakışır. Bin kişinin aynı
  anda kullandığı bir kurumda bu yapı yetmez. Çözüm verinin tablolara ayrılması (öneri, yorum, aksiyon ayrı satırlar;
  yalnız değişen satır yazılır) ve kurum kurulumunda PostgreSQL. Bu bir mimari karar; kullanıcıyla konuşulacak.
- **workerd'i doğrudan çalıştırmak** (wrangler'sız) değerlendirildi: yerel D1'i Miniflare (Node) sağlıyor, workerd tek
  başına D1 sunmuyor. Kazanç en çok wrangler'ın ~230 MB'ı; asıl büyüyen workerd. Yapılmadı.

Gece ortak testine `ivme-kurum` kaydı eklendi: kurum derlemesi, tohum (`kurum_tohum`), k6 senaryosu kurum kipini
kendisi anlar (vitrin girişi 403 dönünce `yk0001…` hesaplarıyla girer).

## Kurum kipinde OOM: kök neden ve düzeltme (14 Aralık 2026)

12 ve 13 Aralık gecelerinde `ivme-kurum` hem tek hem komşu kipte **OOM ile öldü** (tek kip: p95 30 sn, hata %52, en çok
1625 MB / 2g; konteyner günlüğünde "The Workers runtime crashed unexpectedly … crash #36"). Aynı imaj vitrin kipinde ayaktaydı.

**Ölçüm (yerel, tahmin değil):** kurum derlemesi `wrangler dev` ile 2 GB'lık bir cgroup içinde (gece kabıyla aynı sınır),
`tools/yuk-kurum-tohum.mjs` ile 1000 hesap, k6 senaryosunun Node eşdeğeriyle 1000 sanal kişi (300 sn artış + 300 sn tepe):

| | Düzeltmeden önce | Sonra |
|---|---|---|
| OOM ile ölme (cgroup `oom_kill`) | 26 | 0 |
| İstek / hata | 21 872 / 10 456 (%48; 3 262 zaman aşımı) | 25 058 / 0 |
| Öneri kaydında 409 (yeniden denemeden sonra) | 212 | 0 |
| Kaydedilen öneri | 1 169 | 2 625 |
| Liste yenileme p95 | 17,9 sn | 189 ms |
| Giriş p95 | 8,1 sn | 151 ms |
| En çok bellek (sınır 2048 MB) | 2048 (OOM) | 1330 |

İki kat hızlı kısa profilde (150 + 150 sn; 5 dakikada 2 400 öneri): önce 17 OOM, %53 hata; sonra 0 OOM, 0 hata, liste p95 3,2 sn,
en çok 1791 MB (%87). Gecikme ve belleğin kalanı kaydın büyümesinden: müdür ve değerlendiriciler her sürüm değişiminde
2 MB'lık listenin tamamını alıyor (aşağıda "Kalan sınır").

**Kök neden:** büyüyen V8 yığını değil (denetçiden okunan yığın 43 MB / 113 MB; `--max-old-space-size` workerd'yi zaten
sınırlamıyor ve sınırlasa da yetmezdi). Bellek, aynı anda işlenen istek sayısıyla büyüyordu:

1. Bütün çalışma alanı tek JSON kaydında (1000 öneride ~1 MB, test sonunda ~2 MB). Her liste yenilemesi kaydı D1'den
   okuyup (işlemci profilinde D1 sonucunu çözmek tek başına %26) ayrıştırıyor, her yazma da okuyup yeniden yazıyordu.
   Tek iş parçacıklı workerd doyunca istekler veritabanı beklerken birikti; her bekleyen istek kendi kopyasını tuttu.
2. Aynı anda gelen yazmalar aynı sürümü okuyup birbirini eziyordu (409): kaybeden yeniden okuyup yeniden yazdı (iş üç katına
   çıktı), üçüncü denemede de olmazsa "Sistem şu an yoğun" aldı.
3. Her 30 sn'lik "değişiklik var mı?" sorusu bin kişilik kullanıcı listesini (~220 KB) yeniden gönderiyordu; bir çalışanın
   tam yanıtının %98'i bu listeydi (222 KB'ın 218 KB'ı). Liste her istekte 1000 satır olarak D1'den de okunuyordu.

Sonuç: işlemci doydu, kuyruk uzadı, bekleyen kopyalar 2 GB'ı aştı, çekirdek workerd'yi öldürdü, wrangler yeniden başlattı.

**Düzeltme (kod):**
- `lib/sira.ts`: bu süreçte yazmalar tek tek (okuma-değiştirme-yazma arasına başka yazma girmez), tam liste okuması aynı
  anda en çok 4. Bekleyen istek yalnız küçük bir söz tutar. Sürüm denetimi (`WHERE version=?`) Cloudflare'deki birden
  çok isolate için son güvence olarak kaldı.
- `lib/alan.ts`: kayıt sürüm değişmedikçe yeniden okunmaz ve ayrıştırılmaz (yalnız şirket kurulumu, tek kayıt "main").
  Önbellekteki durum paylaşılır, okuyan kod değiştirmez; yazan kod kendi kopyasını ayrıştırır.
- Kullanıcı listesi sürümü (`users_rev`): SQLite tetikleyicisi listede görünen bir alan değişince sayacı artırır; liste
  yalnız sayaç değişince yeniden okunur ve istemciye yalnız elindeki sürüm eskiyse gönderilir (`/api/state?v=…&u=…`).
  Başarılı girişte sıfırlanan hata sayacı listede görünmez, sayacı artırmaz.
- k6 senaryosu arayüz gibi `u=` gönderir (yoksa test gerçek istemciden fazla yük üretirdi).

Bellek sınırı değiştirilmedi (2g, kurulum `compose.yml` ile aynı). **Koruma:** `tests/yuk-kurum.integration.cjs`
(20 eşzamanlı yazma 409'suz; değişmeyen liste gönderilmiyor; liste değişince geliyor; ortak durum bir görünümle
bozulmuyor; düzeltmeden önce kırmızı) ve gece ortak yük testi (bellek %90 ya da OOM bulgu).

**Kalan sınır:** tek JSON kaydı mimarisi duruyor. Testte 10 dakikada 2 600 öneri yazıldı (gerçek bir kurumun yılı);
kayıt büyüdükçe her yazmanın maliyeti büyür. Kalıcı çözüm verinin tablolara ayrılması (yukarıda, kullanıcı kararı).

## Gece ajanı vitrinde girememişti (9-13 Aralık 2026)

Ortak ajan (`tests/yuk/senaryo.py`) `ivme` hedefinde üç gece bütün personalarda `wait_for_selector("main h1, main h2")`
ile 30 sn bekleyip düştü (0 geçen deneme). Yerelde yüksüz koşuda senaryo giriyordu; günlük ziyaretçi alanı sınırı
doldurulunca (1500 alan) hata birebir tekrarlandı.

- **Kök neden:** k6 senaryosu her turda bütün çerezleri siliyordu, aynı sanal ziyaretçi her turda yeni ziyaretçi alanı
  açıyordu. 1000 sanal kişi günlük 1500 alan sınırını dakikalar içinde doldurdu (gece: 18 902 "çok yoğun" reddi); ajan
  yük tepedeyken geldiğinde rol düğmesi "Canlı demo şu an çok yoğun" (503) döndü ve giriş ekranında kaldı. Senaryo bunu
  göremedi: giriş ekranında da `main h1` vardır, Playwright ilk eşleşeni (telefonda gizli tanıtım başlığı) bekledi ve adsız
  bir zaman aşımı yazdı.
- **Düzeltme:** k6 senaryosu ziyaretçi alanı çerezini (`ivme_alan`) turlar arasında tutar (gerçek tarayıcı gibi; yeni tur
  yeni oturumdur). Ajan senaryosu girişten sonra `main.main` içindeki görünen başlığı ya da giriş ekranındaki uyarıyı bekler,
  uyarı varsa onu yazar; ayrıntı paneli açıksa menüden önce kapatır (kullanıcı gibi; açık panel menüyü `inert` yapıyordu
  ve form personasında "merkez" adımı takılıyordu); sabit beklemeler koşulla değişti.
- Ajan içeri girince iki uygulama hatası buldu, düzeltildi: bozuk JSON gövdesiyle `/api/auth` 500 dönüyordu (artık 400);
  bağlantı kopunca ekranda ham "Failed to fetch" çıkıyordu (artık `lib/hata-metni.ts` → Türkçe ileti).
- **Doğrulama (yerel):** önce, sınır dolu vitrinde ajan: 0 geçen deneme, "main h1, main h2" zaman aşımı (gecenin aynısı).
  Sonra, vitrin derlemesi 2 GB sınırda, 1000 sanal ziyaretçi (120 sn artış + 420 sn tepe, alan korunarak) ve ajan yük
  tepedeyken: 26 554 istek, 0 hata, 0 "çok yoğun", liste p95 38 ms, en çok 1477 MB; ajan 20 geçen deneme, 0 "adım
  tamamlanamadı", 1 düşük bulgu (telefonda müdürün öneri listesinde 32 px altı dokunma alanları; açık).
- **Koruma:** `tests/yuk-senaryo.test.ts` (k6 senaryosu sahte k6 modülleriyle çalıştırılır: ikinci tur aynı alana döner,
  değişiklik sorusu `u=` gönderir; düzeltmeden önce kırmızı), `tests/hata-metni.test.ts`, `tests/yuk-kurum.integration.cjs`
  (bozuk gövde 400) ve gece ajanı.

## Sırada

- Kurum kipinde (şifreli giriş, tek çalışma alanı, 3 aylık veri) ayrı ölçüm: bin kişinin aynı çalışma alanına yazdığı
  durumda sürüm çakışması (409) oranı. Bu senaryo vitrin ziyaretçi alanlarında görünmez.
