# İvme · Öneri ve Kaizen Merkezi

Çalışanın sahadan verdiği iyileştirme önerisini; değerlendirme, aksiyon, kazanç, puan ve ödüle kadar tek akışta yöneten web uygulaması. Telefondan öneri verilir, masaüstünden yönetilir.

**Canlı demo:** [ivme.ysfdurak.com](https://ivme.ysfdurak.com) (Türkçe) · [ivme-en.ysfdurak.com](https://ivme-en.ysfdurak.com) (English). Bir rol seçerek şifresiz girilir. Her ziyaretçiye örnek bir şirketin 45 önerisiyle sana özel bir alan açılır; başka ziyaretçiler yazdıklarını ve eklediklerini göremez. Kullanıcı tanımları ve aktarım demoda kapalıdır. Veriler her gece silinir, e-posta gönderilmez.

![Giriş: rol seçerek canlı demo](docs/ekranlar/01-giris.png)

| Çalışma merkezi | Durum panosu |
|---|---|
| ![Çalışma merkezi](docs/ekranlar/02-calisma-merkezi.png) | ![Durum panosu](docs/ekranlar/03-durum-panosu.png) |
| **Öneri detayı** | **Rapor oluşturucu** |
| ![Öneri detayı](docs/ekranlar/05-oneri-detayi.png) | ![Rapor oluşturucu](docs/ekranlar/04-rapor-olusturucu.png) |


**Kurumda kullanacaksan:** Çalışanların kişisel verisi işlenir. KVKK notları, çalışan duyurusu ve (video projelerinde) çekim öncesi onay şablonu: [docs/KVKK_VE_CALISAN_BILGILENDIRME.md](docs/KVKK_VE_CALISAN_BILGILENDIRME.md).


**Projeyi anlatırken:** Mülakatta sorulabilecek 10 soru, kısa cevaplar ve verilen kararlar (sorun → karar → bedel): [docs/MULAKAT.md](docs/MULAKAT.md).

## Ne çözer

Kâğıt formlarda ya da e-posta zincirlerinde yürüyen öneri sistemlerinde öneri kaybolur, kimde beklediği bilinmez, kazanç ölçülmez, öneren geri bildirim alamaz. İvme her öneriyi sahibi belli, hedef süresi olan bir iş olarak izler ve sonucunu ölçer.

## Öne çıkanlar

- **Uçtan uca akış:** ön değerlendirme → bölüm değerlendirmesi → aksiyon planlama → uygulama → kazanç girişi → müdür onayı → puanlama → tamamlandı. Uygulanamayan öneri ayrı bir durumda kapanır, kazanca gitmez.
- **Sorumluluk ve süre:** bölüm bazlı atama tablosu, aşama hedef süreleri, gecikme göstergeleri. Değerlendiricilere gecikmelerini listeleyen günlük tek e-posta gider.
- **Destek beklemesi:** IT ve Teknik İşler gibi birimlerde bekleyen işler talep numarasıyla izlenir.
- **Devir ve geri alma:** işler kişiden kişiye tek tek ya da toplu devredilir. Devir geri alınabilir. Pasif kullanıcının işleri ortada kalmaz.
- **Kazanç ve puan:** parasal ve parasal olmayan kazanç, uygulama maliyeti ve net kazanç tutulur. Puanlama Japon öneri sistemlerindeki gibi puan tablosuyla yapılır: her ölçütün tavan puanı ve basamakları vardır, tavanlar toplamı 100, toplam puan A–E sınıfını belirler, ödül sınıfa bağlanır. Çalışanın zaten uyguladığı iyileştirme "hızlı kaizen" olarak aksiyon ve uygulama aşamalarını atlar.
- **Ödül:** puanlamadan sonra kurallara göre ödül önerisi otomatik oluşur (ör. 0,5 maaş ya da sabit tutar). İK onaylar ve ödendi olarak işaretler. Maaş bilgisi tutulmaz.
- **Raporlar:** durum panosu, katılım istatistikleri (hiç öneri vermeyen, 5 ve üzeri öneri veren, en çok öneri veren ilk N kişi) ve yıl/ay filtreli, istenen ölçüyle rapor oluşturucu.
- **Katılımı artıranlar:** anonim öneri, kampanyalar, önce/sonra fotoğrafı, benzer öneri uyarısı, tanınma ekranı, QR ile doğrudan öneri.
- **Kuruma uyarlama:** öneri sınıfları, ret ve uygulanamama nedenleri, kazanç türleri, puan tablosu, hedef süreler (takvim ya da iş günü, tatil listesi), bildirim kuralları ve para birimi (varsayılan Türk lirası; avro, dolar, sterlin) Tanımlar ekranından yönetilir.
- **Geçiş:** kullanıcılar ve eski öneriler Excel ile aktarılır. Aktarım önce kontrol edilir; sonradan geri alınabilir.
- **Erişilebilirlik:** klavye ile kullanım ve ekran okuyucu etiketleri. Ekranlar axe ile taranmıştır.
- **Türkçe / English:** arayüz, e-postalar, raporlar ve dışa aktarımlar iki dilde. Kişi dilini TR/EN düğmesiyle seçer; kurulumun varsayılanı `IVME_LANG`. Ayrıntı: [docs/DIL_DESTEGI.md](docs/DIL_DESTEGI.md).

## Tek paket, yapay zekâ bağlantısı varsayılan kapalı

| Durum | Nasıl | MCP sunucusu (salt okuma, 5 araç, kişisel erişim anahtarı) |
|---|---|---|
| Varsayılan | Ek ayar yok | Kapalı; sistem yöneticisi Tanımlar'dan açabilir |
| Yönetici açtı | Tanımlar → Yapay zekâ erişimi (MCP) | Açık; herkes yalnız kendi web'de gördüğünü görür |
| BT kilidi | `IVME_EDITION=surec` | Her durumda kapalı; Tanımlar'da ayar görünmez |

Öneri içeriği hiçbir dış yapay zekâ servisine gönderilmez. MCP katmanı yalnız kurumun kendi içindeki yapay zekâsına bağlanmak üzere tasarlandı. Ayrıntı: [docs/MCP_REHBERI.md](docs/MCP_REHBERI.md). Kaynak paketi `node scripts/paketle.mjs` ile üretilir (1.0.2'ye kadar süreç ve yapay zekâ için iki ayrı paket vardı).

## Teknik yapı

- **Arayüz:** React, Vinext (Next.js uyumlu, Vite tabanlı), TypeScript
- **Sunucu:** Cloudflare Workers, D1 (SQLite)
- **Süreç kuralları:** `lib/workflow.ts`. Sunucudan ve arayüzden bağımsız, saf bir komut işleyici (`applyCommand`). Bütün yetki ve durum geçişleri burada tanımlı ve test ediliyor.
- **Veri:** kullanıcılar ve oturumlar ayrı tablolarda. Öneri verisi sürümlü tek bir çalışma alanı kaydında tutulur; kayıt bazlı eşzamanlılık denetimi vardır.
- **Bildirim:** önce giden kutusuna yazılır, sonra gönderilir. Microsoft Graph (Outlook) ya da webhook (Power Automate, n8n…) desteklenir.
- **Güvenlik:** PBKDF2 ile saklanan şifreler, yeni hesaplara tek kullanımlık geçici şifre ve yöneticinin şifre sıfırlaması, HttpOnly oturum çerezi, origin denetimi, 5 hatalı girişte geçici kilit, rol bazlı görünürlük, anonim önerenin kimliğinin gizlenmesi.

```
app/            ekranlar ve API uçları (app/api/*/route.ts)
lib/            süreç kuralları, model, raporlar, bildirim, aktarım, MCP
lib/vitrin/     canlı demonun örnek verisi
tests/          birim ve entegrasyon testleri
docs/           geliştirme notları, rehberler, ekran görüntüleri
worker/         Workers giriş noktası (istek + gece sıfırlama görevi)
```

## Yerelde çalıştırma

Node.js 22.13 ve üzeri ile pnpm gerekir.

```sh
pnpm install
npm run build
npm start                                   # http://localhost:8787
npm start -- --var IVME_VITRIN:0            # vitrin yerine normal giriş ekranı
./scripts/test.sh                           # 30 test grubu
```

Büyük test verisi üretmek için `scripts/test-verisi/README.md` dosyasına bakın.

## Yayın

`wrangler.jsonc` Cloudflare Workers ayarlarını içerir. Depo Cloudflare Workers Builds'e bağlıdır; `main` dalına her gönderimde derlenir ve yayınlanır. İngilizce demo aynı depodan ayrı bir Worker (`ivme-en`) olarak derlenir: `CLOUDFLARE_ENV=en npm run build` (kurulum adımları: [docs/DIL_DESTEGI.md](docs/DIL_DESTEGI.md)). Cloudflare panelinde en sağlam yol, `ivme-en` Worker'ının **Settings → Build → Variables and secrets** bölümüne `CLOUDFLARE_ENV = en` derleme değişkenini eklemek ve derleme komutunu `npm run build` bırakmaktır. Derleme günlüğünde `ivme-en-db` ve `IVME_LANG: "en"` görünmüyorsa Worker Türkçe ayarla yayınlanmıştır. D1 veritabanı ilk yayında otomatik oluşturulur, tablolar uygulamanın ilk açılışında kurulur.

**Canlı demoda kullanım ölçümü ve geri bildirim:** Vitrinde (`IVME_VITRIN=1`) ve `OLCUM_URL` / `OLCUM_PROJE` doluysa ortak ölçüm servisi (olcum.ysfdurak.com) yüklenir. Ekran adları, aktif süre ve işlem adları (`islem:create` gibi) ölçülür; öneri metni, kişi ve bölüm adları gönderilmez. Menüdeki **Geri bildirim ver** düğmesi puan ve yorum toplar. Kod: `app/olcum.ts`; servis ve gizlilik kararları: [ysfdurak.com → sunucu/olcum](https://github.com/ysfdurak/ysfdurak.com/tree/main/sunucu/olcum).

## Kurumda kurulum

Kuruma hazır paketler her sürümde [GitHub Releases](https://github.com/ysfdurak/ivme-oneri-kaizen/releases)'te yayınlanır. Adım adım rehber (TR/EN): **[kurulum/KURULUM.md](kurulum/KURULUM.md)**.

| Yol | Ne zaman | Kısaca |
|---|---|---|
| **A. Kurumun Cloudflare hesabı** | En az bakım isteniyorsa | `CLOUDFLARE_ENV=kurum npm run build && npx wrangler deploy` |
| **B. Kendi sunucusu (Docker)** | Veri kurum ağında kalmalıysa | Kurulum kiti → `.env` → `docker compose up -d` (imaj: `ghcr.io/ysfdurak/ivme-oneri-kaizen`) |
| **İnternetsiz** | Sunucu internete çıkamıyorsa | `docker load -i ivme-<sürüm>-docker-imaji.tar.gz` (SHA256 ile doğrulanır) |

- Kurum kurulumu yalnız yöneticiyle başlar. Örnek kişi ve öneri, şifresiz giriş, ölçüm ve gece sıfırlaması yoktur. İlk yönetici şifresi `IVME_ILK_SIFRE` ile verilir. İlk gün yapılacaklar uygulamada kontrol listesi olarak çıkar; ayrıntı: [docs/ILK_KURULUM.md](docs/ILK_KURULUM.md).
- Varsayılan kurulumda uygulama kendiliğinden hiçbir dış adrese bağlanmaz. Docker imajı her sürümde ağsız başlatılarak denenir.
- Tanımlar → **Kurulum ve sürüm:** yönetici isterse kurulumu geliştiriciye bir kez bildirir ve varsayılan kapalı yeni sürüm kontrolünü açabilir. İkisi de onaysız hiçbir şey göndermez.
- Ölçek: her öneri veritabanında kendi satırında (2.0.0, satır bazlı depolama); eski ≈800 öneri tek-kayıt sınırı yok. Bilinen sınır: ödüller hâlâ tek kayıtta, müdür ve yönetici ekranı bütün önerileri yükler (ölçülen üst sınırlar yük testi belgesinde). Bin kişilik kurum yük testi: [docs/YUK_TESTI.md](docs/YUK_TESTI.md).

Sürüm notları: [CHANGELOG.md](CHANGELOG.md).

## Belgeler

- [docs/PROJE.md](docs/PROJE.md): projenin tamamı tek belgede (mimari, kod turu, yayın, testler, mülakat, kendini test et)
- [docs/IYILESTIRME_NOTLARI.md](docs/IYILESTIRME_NOTLARI.md): her özelliğin neden ve nasıl eklendiği, tur tur
- [docs/AKTARIM_REHBERI.md](docs/AKTARIM_REHBERI.md): eski önerilerin Excel ile aktarılması ve geri alınması
- [docs/MCP_REHBERI.md](docs/MCP_REHBERI.md): yapay zekâ katmanı, kurulum ve güvenlik
- [docs/DIL_DESTEGI.md](docs/DIL_DESTEGI.md): Türkçe / English arayüz, yeni metin ekleme, İngilizce demo
- [docs/KABUL_VE_KARAR_NOTLARI.md](docs/KABUL_VE_KARAR_NOTLARI.md): ilk pilotun kararları

## English

İvme is an employee suggestion and kaizen management system. One workflow covers each idea from submission through review, action, savings, scoring and reward, with role-based work queues, stage targets and overdue alerts, a report builder, participation statistics, e-mail notifications, Excel migration and an optional read-only MCP layer for in-house AI. The interface, e-mails, reports and exports are available in Turkish and English (TR/EN switch; installation default via `IVME_LANG`). English live demo with English sample data: [ivme-en.ysfdurak.com](https://ivme-en.ysfdurak.com). Pick a role to sign in; sample data resets nightly.

![Sign-in: pick a role for the live demo](docs/ekranlar/en/01-sign-in.png)

| My work centre | Status board |
|---|---|
| ![My work centre](docs/ekranlar/en/02-work-centre.png) | ![Status board](docs/ekranlar/en/03-status-board.png) |
| **Proposal detail** | **Report builder** |
| ![Proposal detail](docs/ekranlar/en/05-proposal-detail.png) | ![Report builder](docs/ekranlar/en/04-report-builder.png) |

Security: passwords are stored with PBKDF2; new accounts get a one-time temporary password shown once to the administrator, who can also reset a forgotten password.

## Lisans

Bu proje [PolyForm Shield 1.0.0](LICENSE.md) lisansıyla yayınlanır. Kaynak kodu açıktır, ancak resmi anlamda bir "açık kaynak" lisansı değildir.

- **Serbest:** Kişiler, okullar ve şirketler kendi işlerinde ücretsiz kullanabilir, değiştirebilir ve kendi bilgisayarlarına ya da sunucularına kurabilir. İzin almak gerekmez.
- **Yazılı izin gerekir:** Yazılımı satmak, adını değiştirip ürün gibi sunmak ya da bununla (ücretsiz olsa bile) rakip bir ürün veya hizmet sunmak.
- **Garanti yok:** Yazılım olduğu gibi sunulur. Bağlayıcı olan İngilizce lisans metnidir.
- Üçüncü taraf bileşenler kendi lisanslarına tabidir.
- Üçüncü taraf parçaların listesi: [UCUNCU-TARAF.md](UCUNCU-TARAF.md).

**Kurum içinde kurulum:** [kurulum/KURULUM.md](kurulum/KURULUM.md). Kurulumda **Tanımlar → Kurulum ve sürüm** bölümündeki kısa formla bize bildirebilirsiniz (isteğe bağlı).

Kurumunuzda kullanıyorsanız haber verirseniz sevinirim: kurulumda yardımcı olabilir, kurumunuza özel ihtiyaçları birlikte değerlendirebiliriz. İletişim: iletisim@ysfdurak.com

### License (English)

Released under [PolyForm Shield 1.0.0](LICENSE.md). The source is available, but this is not an OSI "open source" licence.

- **Free:** individuals, schools and companies may use it in their own work, change it and run it on their own computers or servers. No permission needed.
- **Needs written permission:** selling it, rebranding it as a product, or providing a product or service that competes with it (even free of charge).
- **No warranty:** provided as is. The English licence text is binding.
- Third-party components keep their own licences.
- List of third-party parts: [UCUNCU-TARAF.md](UCUNCU-TARAF.md).

**Installing it in your organisation:** [kurulum/KURULUM.md](kurulum/KURULUM.md) (English summary at the end): your own Cloudflare account, your own server with Docker, or fully offline. After installing you can let me know with a short form under **Definitions → Installation and version**.

Using it in your organisation? I'd be glad to hear from you: I can help with setup and look at your organisation's needs together. Contact: contact@ysfdurak.com

