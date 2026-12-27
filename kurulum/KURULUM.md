# İvme · Kurumda kurulum rehberi

Bu rehber İvme'yi kendi kurumunda kuracak BT ekibi ya da sistem yöneticisi içindir. Canlı demo (ivme.ysfdurak.com) ile kurum kurulumu aynı koddur. Fark ayarlardadır: kurum kurulumunda örnek veri, şifresiz rol girişi, kullanım ölçümü ve gece sıfırlaması yoktur.

> **Lisans:** PolyForm Shield 1.0.0. Kurum içinde ücretsiz, izin almadan kurulup kullanılabilir. Satmak ya da rakip ürün olarak sunmak yazılı izin ister ([LICENSE.md](../LICENSE.md)).

## İçindekiler

1. [Hangi yolu seçmeli?](#1-hangi-yolu-seçmeli)
2. [Yol A: Kurumun Cloudflare hesabı](#2-yol-a-kurumun-cloudflare-hesabı)
3. [Yol B: Kendi sunucusunda Docker](#3-yol-b-kendi-sunucusunda-docker)
4. [İnternetsiz kurulum](#4-internetsiz-kurulum)
5. [İlk giriş: yapılacaklar listesi](#5-ilk-giriş-yapılacaklar-listesi)
6. [Ayarlar](#6-ayarlar)
7. [Haberleşme: kurulum bildirimi ve sürüm kontrolü](#7-haberleşme-kurulum-bildirimi-ve-sürüm-kontrolü)
8. [BT için: veri nerede, dışarıya ne gider?](#8-bt-için-veri-nerede-dışarıya-ne-gider)
9. [Yedek ve geri yükleme](#9-yedek-ve-geri-yükleme)
10. [Güncelleme](#10-güncelleme)
11. [Sınırlar ve ölçek](#11-sınırlar-ve-ölçek)
12. [Sorun giderme](#12-sorun-giderme)
13. [Geliştirici: yeni sürüm](#13-geliştirici-yeni-sürüm)
14. [English summary](#english-summary)

## 1. Hangi yolu seçmeli?

| | **Yol A: Cloudflare hesabı** | **Yol B: Kendi sunucusu (Docker)** |
|---|---|---|
| Nerede çalışır | Kurumun kendi Cloudflare hesabında (Workers + D1) | Kurumun Linux ya da Windows sunucusunda, kurum ağında |
| Gerekenler | Cloudflare hesabı, Node.js 22.13+ (yalnız kurulum yapan bilgisayarda) | Docker 24+ ve Docker Compose, 1 vCPU, 2 GB RAM (birkaç yüz kişide 1 GB), 2 GB disk |
| Veri | Cloudflare D1 (kurumun hesabında) | Sunucudaki Docker birimi (SQLite dosyası) |
| Yedek | Cloudflare D1 "Time Travel" (30 gün) + dışa aktarma | `kurulum/yedek.mjs` (bu rehber, bölüm 9) |
| İnternet | Gerekli (bulut hizmeti) | Gerekmez. Ağsız çalıştığı CI'da her sürümde denenir |
| Uygun olduğu durum | BT bulut hizmetine onay veriyorsa, en az bakım | Veri kurum dışına çıkmamalıysa, pilot ve küçük-orta ölçek |

Karar veremiyorsanız: **verinin kurum ağında kalması isteniyorsa Yol B, değilse Yol A.**

## 2. Yol A: Kurumun Cloudflare hesabı

1. Kaynak paketini indirin: [GitHub Releases](https://github.com/ysfdurak/ivme-oneri-kaizen/releases) → `ivme-<sürüm>-kaynak.zip` (tek paket; yapay zekâ bağlantısı yönetici açana kadar kapalı). 1.0.2 ve öncesinde iki ayrı zip vardı (`…-kaynak-surec.zip`, `…-kaynak-yapay-zeka.zip`). Zip'i açın.
2. Klasörde:
   ```sh
   corepack enable && pnpm install --frozen-lockfile   # Node 25+: önce npm install -g corepack
   npx wrangler login                        # kurumun Cloudflare hesabıyla
   CLOUDFLARE_ENV=kurum npm run build        # kurum ayarlarıyla derler (wrangler.jsonc → env.kurum)
   npx wrangler deploy
   npx wrangler secret put IVME_ILK_SIFRE --name ivme-kurum    # en az 12 karakter
   ```
3. Cloudflare panelinde Worker'a (`ivme-kurum`) kurumun alan adını bağlayın (Settings → Domains & Routes). Kurum ağına kısıtlamak isterseniz Cloudflare Access ile yalnız kurum hesaplarına açın.
4. E-posta ve diğer ayarlar için bölüm 6'daki değişkenleri Cloudflare panelinde **Settings → Variables and secrets** altına ekleyin. Şifre ve anahtarlar "Secret" olarak eklenmelidir.

Veritabanı ilk yayında kendiliğinden oluşur (`ivme-kurum-db`), tablolar ilk açılışta kurulur.

## 3. Yol B: Kendi sunucusunda Docker

```sh
# 1) Kurulum kitini indirin ve açın (GitHub Releases → ivme-<sürüm>-kurulum-kiti.zip)
cd ivme-<sürüm>-kurulum-kiti

# 2) Ayar dosyası
cp .env.ornek .env
#    .env içinde IVME_ILK_SIFRE'yi doldurun (en az 12 karakter). Gerekirse e-posta ayarları (bölüm 6).
chmod 600 .env

# 3) Başlatın
docker compose -f compose.yml up -d
docker compose -f compose.yml ps          # "healthy" görünmeli (ilk açılış 20-40 saniye)
```

Uygulama yalnız sunucunun içinden açılır: `http://127.0.0.1:8787`. Kullanıcıların erişmesi için önüne HTTPS ters vekil koyun:

- **Caddy:** `Caddyfile.ornek` dosyasındaki alan adını değiştirip kullanın.
- **nginx / IIS / kurumun yük dengeleyicisi:** `127.0.0.1:8787` adresine yönlendirin. Ters vekil **Host başlığını olduğu gibi iletmeli** (uygulama başka siteden gelen isteği bu başlıkla ayırt eder) ve `/cdn-cgi/` ile başlayan yolları dışarıya kapatmalıdır. İstemcinin adresini `X-Forwarded-For` başlığıyla iletmelidir (Caddy bunu kendiliğinden yapar): giriş denemesi sınırı ağ (IP) başına tutulur; başlık yoksa bütün kullanıcılar tek ağdan gelmiş sayılır. Doğru şifre bu sınırda da girer; yanlış denemelerde bekleme süresi artar (en çok 1 dakika), hesap kilitlenmez.

HTTPS zorunludur: oturum çerezi `Secure` işaretlidir, düz HTTP üzerinden giriş yapılamaz (yalnız `127.0.0.1` üzerinden denemek için tarayıcılar izin verir).

**Windows sunucu:** Docker Desktop (WSL 2) ile aynı komutlar çalışır. Ters vekil olarak IIS + URL Rewrite/ARR kullanılabilir.

**Kaynak koddan derlemek** (imajı ghcr.io'dan çekmek yerine): `compose.yml` içindeki `build:` satırlarını açın ve kaynak paketinin içindeki `kurulum/` klasöründen çalıştırın.

### Nasıl çalışır?

İmajın içinde Cloudflare'in açık kaynak Workers çalışma zamanı **workerd** vardır. Uygulama Cloudflare'dekiyle aynı kodla çalışır, veritabanı (D1) sunucudaki birimde bir SQLite dosyasıdır. Başlatıcı (`baslat.sh`):

- `.env` dosyasından yalnız izin verilen ayarları uygulamaya geçirir,
- geliştirme amaçlı araçları (yerel veritabanı gezgini, gözlem paneli) ve kendiliğinden yapılan dış istekleri (kullanım istatistiği, `cf.json`, wrangler güncelleme sorusu) kapatır,
- `NOTIFY_CRON_SECRET` tanımlıysa günlük e-posta işlerini her sabah 07:05'te tetikler.

Konteyner salt okunur dosya sistemiyle, Linux yetkileri düşürülmüş ve yetki yükseltme kapalı olarak çalışır (`compose.yml`).

## 4. İnternetsiz kurulum

Sunucu internete çıkamıyorsa, başka bir bilgisayarda şu dosyaları indirip sunucuya taşıyın:

- `ivme-<sürüm>-docker-imaji.tar.gz`
- `ivme-<sürüm>-kurulum-kiti.zip`
- `SHA256SUMS.txt`

```sh
sha256sum -c SHA256SUMS.txt --ignore-missing     # dosyalar bozulmamış ve değiştirilmemiş mi
docker load -i ivme-<sürüm>-docker-imaji.tar.gz
# sonra bölüm 3'teki adımlar (docker compose up -d)
```

İnternetsiz kurulumda kurulum bildirimi ve sürüm kontrolü çalışmaz. Bildirimi isterseniz **Tanımlar → Kurulum ve sürüm → E-postayla bildir** düğmesini kullanabilirsiniz.

## 5. İlk giriş: yapılacaklar listesi

`admin` kullanıcısıyla ve `IVME_ILK_SIFRE`'de belirlediğiniz şifreyle girin. Sistem hemen yeni şifre ister.

Kurulum **yalnız sizinle** başlar: başka kişi, öneri, bölüm, destek birimi, lokasyon ve atama yoktur. Öneri sınıfları ve ret nedenleri gibi yöntem listeleri düzenlenebilir başlangıç olarak gelir. Uygulama içinde **Tanımlar**'ın başında 10 adımlık bir **İlk kurulum** listesi çıkar; çoğu adım kendiliğinden işaretlenir. Adımların ayrıntısı ve kişi aktarma şablonu: **[docs/ILK_KURULUM.md](../docs/ILK_KURULUM.md)**.

Kısaca: kurum adı → kendi bilginiz → bölümler ve destek birimleri → kişileri Excel'den aktarın → atama matrisinde bölüm sorumluları → sorumluların müdürü → lokasyonlar ve listeler → e-posta (uygulamadan) → çalışan duyurusu (KVKK: [docs/KVKK_VE_CALISAN_BILGILENDIRME.md](../docs/KVKK_VE_CALISAN_BILGILENDIRME.md)) → deneme önerisi.

Gecikmeleri iş günüyle saymak isterseniz (Tanımlar → Aşama hedef süreleri → Gün sayımı) tatil listesini her yıl güncelleyin: **[TATILLER.md](TATILLER.md)**.

## 6. Ayarlar

Yol B'de `.env` dosyasına, Yol A'da Cloudflare paneline yazılır.

| Değişken | Zorunlu | Açıklama |
|---|---|---|
| `IVME_ILK_SIFRE` | ✔ | İlk yönetici şifresi (en az 12 karakter). Yalnız ilk açılışta kullanılır |
| `IVME_LANG` | | `tr` (varsayılan) ya da `en`. Kişi kendi dilini TR/EN düğmesiyle seçer |
| `IVME_SAAT_DILIMI` | | Kurumun saat dilimi, ör. `Europe/London` (boşsa `Europe/Istanbul`). Ekrandaki saatler, raporlarda gün/ay/yıl sınırı, öneri numarasının yılı ve sabah e-postası buna göredir; yaz saati kendiliğinden işler. Herkes aynı saati görür, kişinin cihaz saati ya da dili değiştirmez. Sonradan değiştirilirse eski kayıtların anı değişmez, yalnız yeni dilimde gösterilir |
| `IVME_EDITION` | | Boş (varsayılan): yapay zekâ (MCP) bağlantısı pakette var, sistem yöneticisi Tanımlar'dan açana kadar **kapalı**. `surec`: BT kilidi, MCP hiçbir şekilde açılamaz. Ayrıntı: [docs/MCP_REHBERI.md)) |
| `APP_URL` | | E-postadaki bağlantıların adresi, ör. `https://oneri.sirketiniz.com.tr` |
| `EMAIL_PROVIDER` | | Boş bırakılabilir: e-posta yönetici tarafından uygulamadan (Tanımlar → E-posta bildirimleri → E-posta ayarları) ayarlanır. `graph` (Microsoft 365) ya da `webhook` yazılırsa sunucu ayarı geçerli olur ve uygulamadan değiştirilemez; gizli değerlerin veritabanında değil sunucuda durmasını isteyen BT ekipleri için |
| `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `GRAPH_SENDER` | graph ise | Entra ID uygulama kaydı, `Mail.Send` (Application) izni. Gönderen için paylaşılan posta kutusu önerilir |
| `EMAIL_WEBHOOK_URL`, `EMAIL_WEBHOOK_SECRET` | webhook ise | Gövde `{to, subject, html, text}`. Gizli değer `X-Ivme-Secret` başlığında gelir |
| `NOTIFY_CRON_SECRET` | | Doluysa günlük işler (gecikme hatırlatması, günlük özet) her sabah çalışır |
| `IVME_BILDIRIM_URL`, `IVME_SURUM_URL` | | Bölüm 7. Boş değer verilirse ilgili bölüm hiç görünmez |
| `IVME_GERI_BILDIRIM_ADRES` | | "Geri bildirim ver" (kenar çubuğu, mobil menü) bu adrese e-posta açar; yazılınca GitHub düğmesi ve geliştirici adresi gizlenir. Boşsa geliştiriciye (iletisim@ysfdurak.com) gider. Düğme ağ isteği göndermez: kullanıcının kendi e-posta programı açılır |
| `IVME_GERI_BILDIRIM` | | `kapali`: "Geri bildirim ver" düğmesi görünmez |
| `IVME_SURUM`, `IVME_PORT` | | Yalnız Yol B: kullanılacak imaj sürümü ve sunucudaki port |

## 7. Haberleşme: kurulum bildirimi ve sürüm kontrolü

İkisi de **isteğe bağlıdır ve yönetici açmadan hiçbir şey göndermez.** Tanımlar → **Kurulum ve sürüm** bölümünden yönetilir. Bu bölüm yalnız sistem yöneticisine görünür.

**Kurulum bildirimi (bir kez):** Yönetici isterse kurum adını, isteğe bağlı bir iletişim e-postasını ve kısa bir notu geliştiriciye bir kez gönderir. "Bildirmeyeceğim" derse bir daha sorulmaz. Gönderilenler: proje adı (`ivme`), sürüm numarası, kuruluma özel rastgele bir kimlik (aynı kurulum iki kez sayılmasın diye), kurum adı, iletişim, not, dil. Öneri, kişi, kullanım ya da sunucu bilgisi **gönderilmez**. Amaç: güvenlik güncellemesi çıktığında kurumu haberdar edebilmek ve ihtiyaçları birlikte değerlendirebilmek. Kaydın silinmesini istemek için: iletisim@ysfdurak.com.

**Sürüm kontrolü (varsayılan kapalı):** Açılırsa, yönetici Tanımlar ekranını açtığında en çok günde bir kez, yalnız proje adı ve kurulu sürüm numarasıyla "yeni sürüm var mı" diye sorulur. Yeni sürüm ya da güvenlik güncellemesi varsa ekranda yazar. Sunucu tarafında yalnız "o gün, hangi sürümden kaç soru geldi" sayısı tutulur. IP adresi ya da kurulum kimliği saklanmaz.

**Tamamen kapatmak için** `.env` dosyasına (Yol A'da Cloudflare değişkenlerine) şunları yazın. Bölüm ekranda hiç görünmez, kod hiçbir adrese bağlanmaz:
```
IVME_BILDIRIM_URL=
IVME_SURUM_URL=
```

## 8. BT için: veri nerede, dışarıya ne gider?

**Veri:** Yol B'de sunucudaki `ivme-veri` Docker biriminde (SQLite). Yol A'da kurumun Cloudflare D1 veritabanında. Kişisel veri olarak kullanıcıların adı, bölümü, e-postası ve önerileri tutulur. Maaş bilgisi tutulmaz. Şifreler PBKDF2 ile saklanır.

**Dışarıya bağlantılar:** Varsayılan kurulumda uygulama kendiliğinden hiçbir dış adrese bağlanmaz. Bu, her sürümde Docker imajı **ağsız** (`--network none`) başlatılarak denenir (`kurulum/duman-testi.sh`).

| Ne zaman | Nereye | Ne gider |
|---|---|---|
| `EMAIL_PROVIDER=graph` | `login.microsoftonline.com`, `graph.microsoft.com` | E-posta (alıcı, konu, içerik) |
| `EMAIL_PROVIDER=webhook` | Sizin verdiğiniz adres | E-posta (alıcı, konu, içerik) |
| Yönetici kurulum bildirimini gönderirse (bir kez) | `olcum.ysfdurak.com` | Bölüm 7'deki alanlar |
| Yönetici sürüm kontrolünü açarsa (günde en çok bir) | `olcum.ysfdurak.com` | Proje adı ve sürüm numarası |
| Yönetici MCP'yi Tanımlar'dan açarsa (varsayılan kapalı) | Dışarıya bağlanmaz; kurumun kendi yapay zekâsı İvme'ye bağlanır | Kişinin görebildiği kayıtlar (salt okuma) |

**Tarayıcı tarafı:** İçerik Güvenlik Politikası (CSP) yalnız uygulamanın kendi adresine izin verir. Kurum kurulumunda dış betik, yazı tipi, çerez ya da ölçüm yüklenmez.

**Güvenlik özeti:** HttpOnly + Secure + SameSite=Strict oturum çerezi, köken (Origin) denetimi, 5 hatalı girişte geçici kilit, rol bazlı görünürlük, anonim önerenin kimliğinin gizlenmesi, güvenlik başlıkları (HSTS, CSP, X-Frame-Options, nosniff), bağımlılıklarda haftalık Dependabot ve güvenlik taraması.

## 9. Yedek ve geri yükleme

**Yol B:**
```sh
# Yedek (uygulama çalışırken alınabilir; tutarlı kopya, SQLite VACUUM INTO)
docker compose -f compose.yml exec ivme node kurulum/yedek.mjs al /veri/yedek
# Yedeği sunucunun diskine kopyalayın
docker compose -f compose.yml cp ivme:/veri/yedek ./yedekler
# Yedeği doğrulayın (öneri ve kişi sayısı, bütünlük)
docker compose -f compose.yml exec ivme node kurulum/yedek.mjs dogrula /veri/yedek/<dosya>.sqlite
```
Her gece yedek için sunucuda bir zamanlanmış görev (cron) yukarıdaki ilk iki komutu çalıştırabilir. Yedekleri sunucu dışında, ayrı bir yerde de saklayın.

**Geri yükleme:** uygulamayı durdurun, yedeği yükleyin, yeniden başlatın. Önceki veri `.eski` uzantısıyla saklanır.
```sh
docker compose -f compose.yml stop ivme
docker compose -f compose.yml run --rm --entrypoint node ivme kurulum/yedek.mjs geri-yukle /veri/yedek/<dosya>.sqlite
docker compose -f compose.yml start ivme
```

**Yol A:** Cloudflare D1, son 30 güne herhangi bir ana dönmeyi sağlar (`npx wrangler d1 time-travel restore ivme-kurum-db --timestamp <zaman>`). Dışa aktarma: `npx wrangler d1 export ivme-kurum-db --remote --output yedek.sql`.

## 10. Güncelleme

Sürüm notları: [CHANGELOG.md](../CHANGELOG.md) ve [GitHub Releases](https://github.com/ysfdurak/ivme-oneri-kaizen/releases). Yama ve ara sürümler (1.0.x, 1.x) veri değişikliği gerektirmez. Ana sürümde (2.0) sürüm notunu okuyun.

**Yol B:** önce yedek alın (bölüm 9), sonra:
```sh
# .env içinde IVME_SURUM=<yeni sürüm>
docker compose -f compose.yml pull && docker compose -f compose.yml up -d
```
İnternetsiz kurulumda yeni imaj arşivini `docker load` ile yükleyip aynı komutu (`pull` olmadan) çalıştırın. Geri dönmek için `IVME_SURUM`'u eski sürüme çekip yedeği geri yükleyin.

**Yol A:** yeni kaynak paketiyle bölüm 2'deki `build` ve `deploy` adımları. Veritabanı ve gizli değerler korunur.

**Kaldırma (Yol B):** `docker compose -f compose.yml down` uygulamayı durdurur, veri birimi kalır. Veriyi de silmek için `down -v` kullanın. Bu işlem geri alınamaz, önce yedek alın.

## 11. Sınırlar ve ölçek

- 2.0.0'dan beri her öneri veritabanında kendi satırındadır (satır bazlı depolama). Eski tek-kayıt sınırı (≈800 öneri) kalktı; sınırı tek öneri (fotoğraflarıyla birlikte ~2 MB) belirler. Farklı önerilere aynı anda yazan kişiler birbirini beklemez, açık sekmeler 30 sn'de bir yalnız değişen önerileri alır. 1.x verisi yükseltmeden sonraki ilk açılışta kendiliğinden yeni biçime bölünür; **önce yedek alın** (2.0.0 verisini 1.x okuyamaz, geri dönüş yalnız yedekten).
- Büyük kurumda bilinen sınır (26 Aralık 2026 ölçümü): 10.000 önerinin üstünde birçok müdür aynı anda girerse 2 GB bellek yetmez. Ayrıntı: docs/YUK_TESTI.md.
- 2.5.0 ilk açılışta arama ve süzme tablolarını doldurur; çok önerili kurulumda ilk istek birkaç saniye sürer (100.000 öneride yaklaşık 8 sn), sonra tekrarlanmaz. Ek disk: 100.000 öneride yaklaşık 150 MB.
- 2.5.0 ödülleri de satırlara böler. Bölme ilk açılışta kendiliğinden olur; **önce yedek alın**: 2.4.0 ve öncesi yeni biçimdeki ödülleri göstermez, geri dönüş yalnız yedekten.
- Yol B'deki çalışma zamanı (workerd, wrangler yerel kipi) Cloudflare'in buluttaki ürünüyle aynı motorla çalışır, ama Cloudflare bunu sunucu ürünü olarak desteklemez. Pilot, tek tesis ve birkaç yüz kullanıcı için uygundur. Kurum genelinde ve yüksek erişilebilirlik isteniyorsa Yol A önerilir.
- Tek konteyner, tek veritabanı dosyası. Yatay ölçekleme (birden çok kopya) desteklenmez.

## 12. Sorun giderme

| Belirti | Neden ve çözüm |
|---|---|
| "Kurulum tamamlanmamış… IVME_ILK_SIFRE" | Şifre tanımlı değil ya da 12 karakterden kısa. `.env`'i düzeltip `docker compose up -d` |
| Konteyner hemen duruyor | `docker compose logs ivme`. Çoğunlukla `IVME_ILK_SIFRE` eksiktir ya da değerde hem tek hem çift tırnak vardır |
| Giriş yapılıyor ama hemen çıkıyor | HTTPS yok (çerez Secure). Ters vekili HTTPS ile kullanın |
| Kaydederken "Geçersiz istek" | Ters vekil Host başlığını değiştiriyor. Host'u olduğu gibi iletin (nginx: `proxy_set_header Host $host;`) |
| E-posta gitmiyor | Tanımlar → E-posta bildirimleri → Giden kutusu: hata metni orada yazar. `EMAIL_PROVIDER` ve anahtarları denetleyin |
| Kurulum bildirimi "gönderilemedi" | Sunucu internete çıkamıyor. "E-postayla bildir" düğmesini kullanın |

## 13. Geliştirici: yeni sürüm

1. Değişiklikleri `main`'e birleştirin (CI: testler + Docker duman testi yeşil).
2. Sürüm numarasını üç yerde aynı yapın: `package.json` → `version`, `lib/surum.ts` → `SURUM`, `CHANGELOG.md` → yeni `## [x.y.z] - tarih` bölümü. Testler üçünün aynı olduğunu denetler.
3. Güvenlik düzeltmesiyse ölçüm servisindeki sürüm listesinde (`ysfdurak.com` → `sunucu/olcum/surumler.json`) `"guvenlik": true` işaretleyin. Sürüm kontrolü açık kurulumlar bunu görür.
4. Etiketi gönderin: `git tag v1.0.1 && git push origin v1.0.1`. Etiket gönderemiyorsanız: Actions → **Sürüm paketi** → **Run workflow** (main). İkisinde de iş akışı imajı ghcr.io'ya gönderir ve Release'i paketlerle oluşturur.
5. Kurulum bildirimi göndermiş kurumlara güvenlik güncellemesi için e-posta atın (ölçüm yönetim sayfası → Kurulumlar).

---

## English summary

İvme can be installed inside an organisation in two ways. The code is the same as the live demo; organisation installs have no sample data, no password-less role login, no usage tracking and no nightly reset.

- **Path A: your own Cloudflare account.** `CLOUDFLARE_ENV=kurum npm run build && npx wrangler deploy`, then `npx wrangler secret put IVME_ILK_SIFRE --name ivme-kurum` (first admin password, 12+ characters). Least maintenance; data lives in your Cloudflare D1.
- **Path B: your own server with Docker.** Download the install kit from GitHub Releases, `cp .env.ornek .env`, set `IVME_ILK_SIFRE`, `docker compose up -d`, put an HTTPS reverse proxy in front (pass the Host header through, block `/cdn-cgi/`). Data stays on your network in a Docker volume (SQLite). Runs fully offline: every release is tested with `--network none`.
- **Offline install:** `docker load -i ivme-<version>-docker-imaji.tar.gz`, verify with `SHA256SUMS.txt`.
- **First login:** sign in as `admin` and change the password. You start as the only user with no areas, units or assignments. A 10-step **First-time setup** checklist at the top of Definitions guides you (most steps tick themselves), and e-mail can be configured in the app (Microsoft 365 or webhook); details in [docs/ILK_KURULUM.md](../docs/ILK_KURULUM.md).
- **Talking to the developer (optional):** under Definitions → Installation and version, an administrator can send a one-time installation notice (organisation name, optional contact, note, version) and can turn on a daily new-version check (project name and version only; off by default). Nothing is sent unless an administrator does this. Set `IVME_BILDIRIM_URL=` and `IVME_SURUM_URL=` (empty) to remove the feature completely.
- **Outbound connections:** none by default. Only e-mail (Microsoft Graph or your webhook) and the two optional items above.
- **Backup:** `docker compose exec ivme node kurulum/yedek.mjs al /veri/yedek` (consistent copy while running); restore with `geri-yukle` while stopped. Path A: D1 Time Travel.
- **Limits:** about 600 proposals without photos in this version. Path B's runtime (workerd via wrangler local mode) suits pilots and a few hundred users; use Path A for organisation-wide use.

Contact: contact@ysfdurak.com
