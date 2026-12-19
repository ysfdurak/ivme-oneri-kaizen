# Sorun giderme kitabı (öğrenme sürümü)

Bu kitap **"belirti → olası neden → nereye bakılır → hangi komut → nasıl anlarsın"** sırasıyla yazıldı. Amaç yalnız sorunu çözmek değil, her sorunda sistemin hangi katmanına baktığını öğrenmek. Kurum BT ekibi için kısa tablo: [kurulum/KURULUM.md → 12. Sorun giderme](../kurulum/KURULUM.md#12-sorun-giderme).

> **Gizlilik notu:** Depo herkese açık. Bu belgede sunucu adresi, IP, şifre ya da anahtar **yok ve olmamalı**. Kendi notlarını eklerken de yazma.

## Önce katmanları tanı

Bir istek şu katmanlardan geçer. Sorun hangi katmandaysa belirti ona göre değişir:

```mermaid
flowchart LR
    A[Tarayıcı] -->|DNS: ad → adres| B[Cloudflare]
    B -->|Yol A: Workers| C1[Worker + D1]
    B -->|Yol B / VPS| C2[Caddy<br/>HTTPS ters vekil]
    C2 -->|127.0.0.1:8787| D[Docker: ivme konteyneri<br/>workerd + SQLite /veri]
```

| Katman | Bozulunca tipik belirti |
|---|---|
| DNS | "Bu siteye ulaşılamıyor", `DNS_PROBE_FINISHED_NXDOMAIN` |
| Cloudflare | Cloudflare'in kendi hata sayfası (52x kodları, turuncu logolu sayfa) |
| Caddy | 502 Bad Gateway, sertifika hatası |
| Uygulama | İvme'nin kendi Türkçe hata mesajı, ya da 500 |
| Veritabanı | `/api/saglik` → `{"ok":false}` (503) |

**İlk komut her zaman sağlık ucu:**

```bash
curl -s https://ivme.ysfdurak.com/api/saglik
```

- `{"ok":true}` → uygulama ve veritabanı ayakta. Sorun üst katmanlarda değil, tarayıcı ya da uygulamanın içinde.
- `{"ok":false}` → uygulama ayakta, veritabanına ulaşamıyor.
- Cevap yok / 502 / Cloudflare sayfası → uygulamaya hiç ulaşılamıyor; aşağıdan yukarı doğru bak.

Windows'ta `curl` PowerShell'de de var. Tarayıcıda da açabilirsin: [ivme.ysfdurak.com/api/saglik](https://ivme.ysfdurak.com/api/saglik).

---

## 1. Site hiç açılmıyor

**Olası nedenler (sık → nadir):** Konteyner durmuş · Caddy durmuş · DNS kaydı değişmiş · Cloudflare tarafında Worker/alan adı bağı kopmuş.

**Bakılacak yer ve komutlar (VPS'te):**

```bash
docker compose -f compose.yml ps                  # ivme "Up (healthy)" mı?
docker compose -f compose.yml logs --tail 50 ivme # son 50 satır: hata var mı?
sudo systemctl status caddy                       # Caddy çalışıyor mu?
```

**Nasıl anlarsın:**
- `ps` çıktısında `Exited` → konteyner durmuş. Loglarda neden yazar (çoğunlukla `.env` hatası). `docker compose -f compose.yml up -d` ile kaldır.
- `unhealthy` → konteyner çalışıyor ama sağlık ucu cevap vermiyor. Veritabanı birimi (`ivme-veri`) dolu ya da bozuk olabilir (bkz. 7).
- Caddy `inactive` → `sudo systemctl start caddy`, sonra `journalctl -u caddy --since "10 min ago"`.

**Cloudflare tarafı:** [dash.cloudflare.com](https://dash.cloudflare.com) → alan adı → **DNS → Records**: `ivme` kaydı nereyi gösteriyor? Workers kullanılıyorsa **Workers & Pages → ivme → Settings → Domains & Routes** altında `ivme.ysfdurak.com` bağlı mı?

> **Canlı demo nerede?** Cloudflare Workers'ta (4.12.2026'da DNS'ten doğrulandı: `ivme` kaydı Worker türünde, turuncu bulut). Yani demo için yukarıdaki Docker/Caddy komutları **geçerli değil**; demo açılmıyorsa Cloudflare paneline bak: **Workers & Pages → ivme → Deployments** (son yayın başarılı mı?) ve **Observability → Logs** (hata var mı?). Docker/Caddy komutları kurum kurulumları içindir.

## 2. "502 Bad Gateway"

**Anlamı:** Caddy çalışıyor ama arkasındaki uygulamaya (`127.0.0.1:8787`) ulaşamıyor. Kapıdaki görevli yerinde, depo kapısı kilitli.

```bash
docker compose -f compose.yml ps
curl -s http://127.0.0.1:8787/api/saglik          # VPS'in içinden: uygulama cevap veriyor mu?
```

İçeriden `{"ok":true}` geliyorsa sorun Caddy ayarında (yanlış port, yanlış adres). Gelmiyorsa sorun konteynerde (1. maddeye dön).

**Sık neden:** Güncelleme sırasında konteyner yeniden başlıyor. İlk açılış 20–40 saniye sürer, bu sürede 502 normaldir.

## 3. Giriş yapılıyor ama hemen çıkış oluyor

**Neden:** Oturum çerezi `Secure` işaretli. Tarayıcı bu çerezi **yalnız HTTPS** bağlantısında geri gönderir. Site `http://` ile açılmışsa giriş başarılı olur, ama sonraki istekte çerez gitmez ve oturum yok sayılır.

**Kontrol:** Adres çubuğunda kilit simgesi var mı? F12 → **Application → Cookies**: `ivme_session` var mı, `Secure` işaretli mi?

**Çözüm:** HTTPS ile aç. Ters vekil HTTPS sonlandırıyor mu, bak (Caddy bunu kendisi yapar).

## 4. Kaydederken "Geçersiz istek." (403)

**Neden:** `sameOrigin` kontrolü ([Ders 1](dersler/01-bir-komutun-yolculugu.md), Adım 3). Tarayıcının `Origin` başlığıyla uygulamanın kendi adresi eşleşmiyor. Kurum kurulumunda en sık nedeni: ters vekil `Host` başlığını değiştiriyor, uygulama kendi adresini yanlış hesaplıyor.

**Kontrol:** F12 → Ağ → başarısız `command` isteği → **Request Headers** → `Origin` değeri ile adres çubuğundaki adres aynı mı?

**Çözüm:** nginx'te `proxy_set_header Host $host;`. Caddy'de varsayılan doğrudur.

## 5. "Başka bir kullanıcı bu kaydı güncelledi…" (409) sık geliyor

**Tek tük geliyorsa normal.** Gerçekten aynı öneriye iki kişi dokunmuştur ([Ders 1](dersler/01-bir-komutun-yolculugu.md), Adım 4).

**Sürekli geliyorsa:** Arayüz eski bir sürüm numarasıyla takılı kalmış olabilir. Sayfayı tamamen yenile (`Ctrl+F5`). Yine oluyorsa hangi `action` ile olduğunu not et (F12 → Ağ → Payload) ve bir test senaryosu yaz.

**"Sistem şu an yoğun. Birkaç saniye sonra tekrar deneyin."** ayrı bir durum: 3 denemede de aynı satır başkası tarafından değiştirildi. 2.0.0'dan beri kilit satır başınadır (öneri, ayar, ödül …): farklı önerilere yazanlar çakışmaz, yeni öneri numarası ayrıca ayrılır. Bu mesaj yalnız aynı öneriye ya da aynı tanım parçasına (ör. ödül kayıtları) çok yoğun eşzamanlı yazmada görülür.

## 6. Aktarım "tek kayıt sınırı" hatası (yalnız 1.x)

**Neden:** 1.x sürümlerinde bütün veri tek satırdaydı, sınır 1,9 MB ([Ders 3](dersler/03-veri-modeli.md)).

**Çözüm:** 2.0.0'a yükselt (satır bazlı depolama; toplu aktarımda toplam boyut sınırı yok). Önce yedek al.

## 7. Disk doldu

**Belirti:** Kaydetme hataları, `{"ok":false}`, loglarda `SQLITE_FULL` ya da `no space left on device`.

```bash
df -h /                                   # disk doluluk oranı
docker system df                          # imajlar, birimler, önbellek ne kadar yer tutuyor?
docker image prune -a                     # kullanılmayan eski imajları sil (çalışan konteynerinkine dokunmaz)
```

**Önlem:** `compose.yml`'de log dosyası zaten 3 × 10 MB ile sınırlı (`logging` bölümü). Eski sürüm imajları birikir, her güncellemeden sonra `docker image prune` alışkanlığı.

## 8. Sertifika hatası ("Bağlantınız gizli değil")

**Caddy kendi alan adı için:** Caddy sertifikayı Let's Encrypt'ten kendisi alır ve yeniler. Alamıyorsa nedeni çoğunlukla 80/443 portlarının kapalı olması ya da DNS'in henüz sunucuyu göstermemesidir.

```bash
journalctl -u caddy --since "1 hour ago" | grep -i -E "certificate|acme|error"
```

**Cloudflare proxy açıksa** (turuncu bulut): Tarayıcı sertifikayı Cloudflare'den görür. Hata Cloudflare ile sunucu arasındaysa Cloudflare 525/526 sayfası gösterir. **SSL/TLS → Overview** ayarının "Full (strict)" olması önerilir.

## 9. "Çok sık deneme yapıldı. N saniye sonra tekrar deneyin."

**Neden (19 Aralık 2026'dan beri):** Hesap kilitlenmez. Aynı kullanıcı adına art arda 3 hatalı denemeden sonra her
hatalı deneme bir sonrakini 1, 2, 4… saniye (en çok 1 dakika) bekletir (`lib/giris-siniri.ts`). Ayrıca aynı ağdan
(IP) 15 dakikada 100'den çok hatalı deneme gelirse o ağdan gelen hatalı denemelerde bekleme hemen başlar; doğru şifre
yine girer. Kendi sunucusunda Caddy, istemcinin adresini `X-Forwarded-For` ile iletir; ayrı bir ayar gerekmez.

**Çözüm:** Yazan süre kadar bekleyip yeniden dene (en çok 1 dakika). Şifre unutulduysa yönetici **Kullanıcılar → Şifre
sıfırla** ile geçici şifre verir; bekleme de kalkar, açık oturumlar kapanır. (Demoda kapalı.)

## 10. Demo verisi gece sıfırlanmadı

**Neden:** Zamanlanmış görev (`wrangler.jsonc` → `triggers.crons: "0 0 * * *"`, TR 03:00) çalışmadı.

**Workers'ta:** Cloudflare paneli → **Workers & Pages → ivme → Settings → Triggers** altında cron var mı? **Observability → Logs**'ta gece 00:00 UTC civarında `scheduled` kaydı var mı?
**VPS/Docker'da** (canlı demo Workers'ta olduğu için bu paragraf yalnız ileride demo VPS'e taşınırsa ya da bir kurum vitrin kipini kendi sunucusunda açarsa geçerli): `kurulum/baslat.sh` yalnız günlük e-posta işlerini (`NOTIFY_CRON_SECRET`) tetikliyor; vitrin sıfırlamasını tetikleyen bir şey depoda görünmüyor. Wrangler'ın yerel kipi `triggers.crons`'u kendiliğinden çalıştırmaz.

**Bunun önemli bir sonucu var:** Ziyaretçi alanları (`v:<uuid>`) yalnız gece sıfırlamasında siliniyor. Sıfırlama hiç çalışmazsa alan sayısı birikir. **600'e ulaşınca** (`MAX_VISITOR_SPACES_DAY`) demoya **kimse giremez**: "Canlı demo şu an çok yoğun; yeni deneme alanı açılamıyor." (503). Demo VPS'te çalışıyorsa **burada bir test daha yapalım:**

```bash
# VPS'te, yedek aracıyla aynı klasörde (kurulum/KURULUM.md → 9):
docker compose -f compose.yml exec ivme node -e "const fs=require('fs'),{DatabaseSync}=require('node:sqlite');const k='/veri/v3/d1/miniflare-D1DatabaseObject/';const f=fs.readdirSync(k).find(x=>x.endsWith('.sqlite')&&x!=='metadata.sqlite');const d=new DatabaseSync(k+f,{readOnly:true});console.log(d.prepare(\"SELECT COUNT(*) AS n FROM workspace WHERE id LIKE 'v:%'\").get())"
```

Sayı günler içinde sürekli artıyorsa sıfırlama çalışmıyor demektir. (Yol, `kurulum/yedek.mjs`'in kullandığı yolla aynı: `/veri/v3/d1/miniflare-D1DatabaseObject/`.)

## 11. GitHub'da PR birleştirilemiyor / CI kırmızı

**Neden:** Dal koruması: testler (`.github/workflows/test.yml`) geçmeden `main`'e birleştirme kapalı.

**Bakılacak yer:** PR sayfası → **Checks** sekmesi → kırmızı işin üstüne tıkla → kırmızı satırı bul. Laboratuvarlardaki gibi `AssertionError` satırı hangi testin, hangi satırda düştüğünü söyler.

**Yerelde aynısını çalıştır:**

```bash
pnpm install --frozen-lockfile && bash scripts/test.sh
```

**"Workers Builds: ivme" PR'da kırmızıysa:** Cloudflare kaydının **sonuna** bak (PR → Checks → Workers Builds → Details → Cloudflare'de "View build"). `missing a previews block` yazıyorsa `wrangler.jsonc`'deki `previews` bölümü silinmiş ya da bozulmuştur ([Ders 4](dersler/04-yayin-ve-kurulum-kiti.md), Adım 2). Bu yalnız önizlemeyi etkiler, canlı demoyu etkilemez.

**Dependabot PR'ı kırmızıysa:** Bir bağımlılık güncellemesi bir şeyi bozdu. Birleştirme; PR'daki sürüm notlarını oku ya da PR'ı kapat.

## 12. Tarayıcı konsolunda "Content-Security-Policy" hatası

**Anlamı:** Sayfa, CSP'nin izin vermediği bir adrese bağlanmaya ya da bir betik yüklemeye çalıştı. CSP yalnız kendi adresine izin veriyor ([worker/index.ts](../worker/index.ts) → `GUVENLIK_BASLIKLARI`).

**Ne yapmalı:** Önce **bu bir saldırı mı, yeni eklenen bir özellik mi?** Yeni bir dış servis eklendiyse (ör. yazı tipi, harita) CSP'ye bilinçli olarak eklenmeli; "çalışsın diye `*` yazmak" CSP'yi tamamen anlamsız kılar.

## 13. E-posta gitmiyor

**Önce bak:** Tanımlar → **E-posta bildirimleri** bölümü → sağlayıcı satırı ve **Giden kutusu** tablosu. [Ders 5](dersler/05-bildirimler-ve-giden-kutusu.md) bu yapıyı anlatıyor.

| Gördüğün | Anlamı | Çözüm |
|---|---|---|
| "Gönderim kapalı: e-postalar yalnızca giden kutusuna yazılır" | `EMAIL_PROVIDER=log` (varsayılan) | `.env` / Cloudflare değişkenlerinde `EMAIL_PROVIDER=graph` ya da `webhook` ve anahtarları |
| "Graph ayarları eksik" | `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `GRAPH_SENDER`'dan biri boş | Eksik olanı tamamla (gizli değerler "Secret" olarak) |
| Giden kutusunda kayıt hiç yok | Alıcıların e-postası tanımlı değil ya da kişi bildirimi kapatmış ya da kural kapalı | Kullanıcılar ekranında e-posta; kişinin tercihi; kural listesi |
| Durum "Tekrar denenecek", hata sütununda metin var | Sağlayıcı hata dönüyor | Hata metnini oku (ör. `Graph gönderim hatası 403`: uygulama izni eksik) |
| Durum "Gönderilemedi" | 5 deneme de başarısız | Nedeni düzelt → "Gönderilemeyenleri yeniden dene" |
| Hiç e-posta gitmiyor ama giden kutusunda "Bekliyor" birikiyor | Sağlayıcı ayarlı değil (gönderim denenmiyor) | İlk satıra bak |

**Test e-postası:** Aynı bölümde "Kendime test e-postası" düğmesiyle kendine bir e-posta gönder. Önce kendi e-posta adresin Kullanıcılar ekranında tanımlı olmalı.

---

**Bu kitaba ekle:** Yaşadığın her yeni sorunu aynı biçimde buraya yaz (belirti, neden, komut, çözüm). Altı ay sonra en değerli belgen bu olur.
