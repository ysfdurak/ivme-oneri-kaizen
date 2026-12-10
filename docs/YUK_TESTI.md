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

## Sırada

- Kurum kipinde (şifreli giriş, tek çalışma alanı, 3 aylık veri) ayrı ölçüm: bin kişinin aynı çalışma alanına yazdığı
  durumda sürüm çakışması (409) oranı. Bu senaryo vitrin ziyaretçi alanlarında görünmez.
