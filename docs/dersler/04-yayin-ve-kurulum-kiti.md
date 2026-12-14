# Ders 4 · Yayın ve kurulum kiti: kod GitHub'dan çalışan uygulamaya nasıl gidiyor?

> **Süre:** 60 dakika · **Ön bilgi:** [Ders 1](01-bir-komutun-yolculugu.md) · **Bu dersten sonra şunu anlatabilirsin:** Bir değişikliğin hangi kontrollerden geçip canlıya çıktığını, İvme'nin bir şirkete iki farklı yolla nasıl kurulduğunu ve kurum kurulumunun neden "varsayılan olarak dışarıya hiçbir şey göndermez" diyebildiğini.

---

## 1. Neden var?

Kod yazmak işin yarısı. Diğer yarısı şu sorular:

- **Bozuk kod canlıya çıkabilir mi?** Çıkmamalı.
- **Bir şirketin BT'si "bunu bizim sunucumuza kurun, internete çıkmasın" derse ne olacak?** Kurulabilmeli.
- **Kurulan paket gerçekten bizim ürettiğimiz paket mi?** Kanıtlanabilmeli.
- **Sunucu yeniden başlarsa veri kaybolur mu?** Kaybolmamalı.

Bunların her biri için projede bir mekanizma var. Bu derste hepsini tek tek açıyoruz.

## 2. Kavram: üç yol, tek kod

```mermaid
flowchart TB
    K[Kod: GitHub ana dal] --> T{PR testleri<br/>test + docker + durum}
    T -- kırmızı --> X[Birleştirilemez<br/>dal koruması]
    T -- yeşil --> M[main'e birleşir]
    M --> W1[Cloudflare Workers Builds<br/>ivme · TR demo]
    M --> W2[Cloudflare Workers Builds<br/>ivme-en · EN demo]
    M -. "git tag v1.0.2" .-> R[Sürüm paketi iş akışı]
    R --> I[ghcr.io Docker imajı]
    R --> Z[Release dosyaları:<br/>kurulum kiti, kaynak zip'leri,<br/>imaj arşivi, SHA256SUMS]
    I --> B[Yol B: kurumun sunucusu<br/>Docker Compose + HTTPS ters vekil]
    Z --> A[Yol A: kurumun Cloudflare hesabı<br/>CLOUDFLARE_ENV=kurum]
```

**Depo benzetmesi:**

- **PR testleri:** Giriş kalite kontrolü. Numune tutmazsa mal rafa girmez.
- **main dalı:** Onaylı stok.
- **Workers Builds:** Mağazalara giden otomatik sevkiyat. Stok onaylanınca kendiliğinden çıkar.
- **Sürüm etiketi (tag):** Belirli bir partiye lot numarası vermek. `v1.0.2` her zaman aynı içeriği gösterir.
- **SHA256SUMS:** Koli mührü. Müşteri koliyi açmadan önce mührün bozulmadığını kontrol eder.
- **Kurulum kiti:** Montaj talimatıyla birlikte giden ürün kutusu.

Tek kod, üç farklı ortam. Fark **ayarlarda**: `wrangler.jsonc` içinde üç ortam var.

| Ortam | Derleme | Vitrin/demo | Ölçüm | Gece sıfırlama | MCP (yapay zekâ) |
|---|---|---|---|---|---|
| varsayılan (`ivme`) | `npm run build` | açık | açık | açık | ayar var, kapalı |
| `en` (`ivme-en`) | `CLOUDFLARE_ENV=en npm run build` | açık | açık | açık | ayar var, kapalı |
| `kurum` | `CLOUDFLARE_ENV=kurum npm run build` | **kapalı** | **kapalı** | **kapalı** | ayar var, **kapalı** (yönetici açar; `IVME_EDITION=surec` ile kilitlenir) |

## 3. İçeride ne oluyor?

### Adım 1 · PR açıldığında: `.github/workflows/test.yml`

```yaml
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read            # ① iş akışı depoya yalnız okuma yetkisiyle çalışır
concurrency:
  group: test-${{ github.ref }}
  cancel-in-progress: true  # ② aynı dala yeni commit gelirse eski koşu iptal: boşa makine harcanmaz
jobs:
  test:
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: '26' }
      - run: corepack enable
      - run: pnpm install --frozen-lockfile   # ③ kilit dosyasından sapma yok
      - run: ./scripts/test.sh                # ④ 32 test grubu
  docker:
    steps:
      - run: docker build -f kurulum/Dockerfile -t ivme:deneme .
      - run: bash kurulum/duman-testi.sh ivme:deneme   # ⑤ imaj ağsız çalışıyor mu?
```

- **①** En az yetki ilkesi. Bir bağımlılık kötü niyetli olsa bile bu iş akışından depoya yazamaz.
- **③** `--frozen-lockfile`: `pnpm-lock.yaml`'da ne yazıyorsa o kurulur. Biri `package.json`'a paket ekleyip kilit dosyasını güncellemeyi unutursa kurulum **durur**. "Benim bilgisayarımda çalışıyordu" sorununun panzehiri.
- **⑤** Kurum kurulumunun ana vaadi ("internetsiz çalışır") **her PR'da** yeniden kanıtlanıyor.

Bu işler kırmızıysa **dal koruması** PR'ın birleştirilmesine izin vermez (GitHub → Settings → Branches → `main` kuralı). Örnek: PR #38'in koşusunda `test` 41 sn, `docker` (imaj derleme + duman testi) 71 sn sürdü, hepsi yeşil ([Actions](https://github.com/ysfdurak/ivme-oneri-kaizen/actions)).

### Adım 2 · main'e birleşince: Cloudflare Workers Builds

Cloudflare panelinde iki Worker projesi depoya bağlı: `ivme` ve `ivme-en`. `main`'e her birleştirmede ikisi de kodu kendisi derleyip yayınlıyor. Sonuç GitHub'da commit'in yanında "Workers Builds: ivme" ve "Workers Builds: ivme-en" kontrolleri olarak görünüyor.

**PR'larda ne olur? (Worker Previews, 4.12.2026'dan beri)** `main` dışındaki dallarda Cloudflare yayınlamaz, `npx wrangler preview` ile bir **önizleme** açar ve adresini PR'a yorum olarak yazar. Değişikliği birleştirmeden telefondan denersin. Önizleme üretim ayarlarını **devralmaz**: `wrangler.jsonc`'deki `previews` bölümü kendi veritabanını (`ivme-onizleme-db`, canlı demodan ayrı) ve ayarlarını tanımlar; ölçüm ve arama etiketleri kapalıdır. Gece sıfırlaması önizlemede çalışmaz (Cloudflare önizlemelerde zamanlanmış görevi desteklemiyor).

> **Yaşanmış hata:** Bu bölüm eklenmeden önce PR #39, #40 ve #41'de "Workers Builds" kırmızıydı. Derleme kaydının sonunda: `Your Wrangler configuration is missing a previews block.` Derleme başarılıydı; hata son adımdaydı (`npx wrangler preview`). Ders: **Kırmızı bir kontrolün hangi adımda düştüğüne kaydın sonundan bak**; ilk satırlar çoğu zaman yanıltıcı derecede normal görünür.

**Derleme başarısız olursa kim haber alır?** `.github/workflows/cf-derleme.yml` her Workers derlemesi bitince çalışır. Varsayılan dalda başarısızsa "derleme" etiketli bir issue açar (GitHub e-postayla bildirir), sonraki başarılı derlemede kapatır. Kural tek yerde: `ysfdurak.com` deposundaki ortak iş akışı. Bütün projeler onu çağırıyor. Bu, Ders 2'deki "kural tek yerde" fikrinin altyapıdaki karşılığı.

### Adım 3 · Sürüm etiketi: `.github/workflows/surum.yml`

```yaml
on:
  push:
    tags: ['v*.*.*']
...
- name: Sürüm tutarlılığı
  run: |
    test "$(node -p "require('./package.json').version")" = "$S" || { echo "package.json sürümü $S değil"; exit 1; }
    grep -q "SURUM = \"$S\"" lib/surum.ts                       || { echo "lib/surum.ts sürümü $S değil"; exit 1; }
    grep -q "^## \[$S\]" CHANGELOG.md                          || { echo "CHANGELOG.md'de [$S] başlığı yok"; exit 1; }
```

Üç yerde aynı sürüm yazmak zorunlu: `package.json`, `lib/surum.ts` (uygulamanın kendini tanıtması ve sürüm kontrolü için) ve `CHANGELOG.md`. Biri eksikse paket **hiç üretilmez**. Lot numarası etiketle irsaliyede farklıysa sevkiyat yapılmaz.

Sonra sırasıyla: testler → Docker imajı → duman testi → imajı `ghcr.io`'ya gönder → paketleri hazırla → Release'e yükle.

**v1.0.2 Release'inde gerçekten olanlar** (28.11.2026; 1.0.2'den sonra iki kaynak zip'i tek `ivme-<sürüm>-kaynak.zip`'e indi): `ivme-1.0.2-docker-imaji.tar.gz`, `ivme-1.0.2-kaynak-surec.zip`, `ivme-1.0.2-kaynak-yapay-zeka.zip`, `ivme-1.0.2-kurulum-kiti.zip`, `SHA256SUMS.txt` ([Releases](https://github.com/ysfdurak/ivme-oneri-kaizen/releases)).

> **Yaşanmış bir hata ve dersi (1.0.0):** Paketler depo klasörünün içinde toplanınca, kaynak zip'inin içine imaj arşivi de girdi ve zip devleşti. Düzeltme iki katmanlı: çıktılar depo dışında (`$RUNNER_TEMP`) toplanıyor **ve** kaynak zip'i 50 MB'ı geçerse iş akışı duruyor. İlki hatayı önler, ikincisi başka bir nedenle tekrar olursa yakalar. **Önle + yakala** ikilisi yalın düşüncedeki poka-yoke ile aynı mantık.

### Adım 4 · İmaj: `kurulum/Dockerfile` (iki aşamalı derleme)

```dockerfile
FROM node:26-bookworm-slim AS derleme                    # ① 1. aşama: derleme tezgâhı
WORKDIR /kaynak
RUN npm install -g corepack@0.36.0 && corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile                         # ② önce yalnız bağımlılık dosyaları: önbellek
COPY . .
RUN CLOUDFLARE_ENV=kurum npm run build \
 && node -e "const w=require('./dist/server/wrangler.json');
             if(w.vars.IVME_VITRIN!=='0'||w.vars.IVME_DEMO!=='0'||w.vars.OLCUM_URL)
               throw Error('kurum ayarı değil')"           # ③ demo ayarıyla imaj üretilemez

FROM node:26-bookworm-slim                                 # ④ 2. aşama: temiz çalışma kutusu
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /uygulama
COPY --from=derleme /kaynak/node_modules ./node_modules
COPY --from=derleme /kaynak/dist ./dist                    # ⑤ kaynak kod ve derleme araçları imaja girmez
...
USER node                                                  # ⑥ root değil
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8787/api/saglik').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/uygulama/kurulum/baslat.sh"]
```

- **①④ İki aşama:** Derleme için gereken her şey (kaynak kod, derleyiciler) ilk aşamada kalır. Çalışma imajına yalnız sonuç (`dist`) ve çalışma bağımlılıkları geçer. Daha küçük imaj, daha az saldırı yüzeyi. **Benzetme:** Montaj atölyesindeki aletler müşteriye giden kutuya konmaz.
- **②** Docker her satırı katman olarak önbellekler. Bağımlılık dosyaları değişmediyse `pnpm install` tekrar çalışmaz, derleme dakikalar kısalır.
- **③** Bu satır bir **poka-yoke**: Biri yanlışlıkla demo ayarlarıyla kurum imajı üretmeye kalkarsa derleme durur. Demo ayarlı bir imaj kuruma gitseydi şifresiz rol girişi açık olurdu.
- **⑥** Uygulama yönetici (root) yetkisiyle çalışmaz. Bir açık bulunsa bile saldırgan konteyner içinde sınırlı bir kullanıcı olarak kalır.
- **HEALTHCHECK:** Docker 30 saniyede bir `/api/saglik`'i sorar. 3 kez üst üste cevap alamazsa konteyneri `unhealthy` işaretler. `/api/saglik` veritabanına `SELECT 1` atar, sürüm ya da ayar bilgisi **döndürmez**: dışarıdan bakan biri kurulu sürümü öğrenemesin.

### Adım 5 · Başlatıcı: `kurulum/baslat.sh`

Konteyner açılınca ilk bu betik çalışır. Üç işi var.

**(a) Yalnız izinli ayarları uygulamaya geçir:**

```sh
for ad in IVME_ILK_SIFRE IVME_LANG IVME_EDITION APP_URL EMAIL_PROVIDER \
  GRAPH_TENANT_ID GRAPH_CLIENT_ID GRAPH_CLIENT_SECRET GRAPH_SENDER \
  EMAIL_WEBHOOK_URL EMAIL_WEBHOOK_SECRET NOTIFY_CRON_SECRET \
  IVME_BILDIRIM_URL IVME_SURUM_URL; do
  eval "deger=\${$ad-__YOK__}"
  [ "$deger" = "__YOK__" ] && continue
  deger=$(printf '%s' "$deger" | tr -d '\r\n' | sed 's/\$/\\$/g')   # $ işaretini kaçışla
  ...
```

Konteynerin bütün ortam değişkenleri (PATH, HOSTNAME…) uygulamaya geçmez; yalnız listedekiler geçer. **Beyaz liste** yaklaşımı: "yasakları say" değil, "izinlileri say".

`$` kaçışlaması neden var? Wrangler `.env` dosyasında `$AD` gördüğünde onu bir değişken sanıp açıyor. Şifre `Ilk"Si#fre\2026$HOME x` olsaydı, `$HOME` yerine `/home/node` yazılır ve kimse giremezdi. Bu tür hata ancak tuhaf karakterli bir şifreyle denenince ortaya çıkar. Proje rehberinde (6a) bu şifreyle denendiği yazıyor.

**(b) Dışarıya kendiliğinden bağlanan her şeyi kapat:**

```sh
export X_LOCAL_EXPLORER=false            # veritabanını okuyup yazmaya açık geliştirme gezgini: KAPALI
       X_LOCAL_OBSERVABILITY=false
       WRANGLER_SEND_METRICS=false       # kullanım istatistiği gönderme
       CLOUDFLARE_CF_FETCH_ENABLED=false # workers.cloudflare.com/cf.json indirme
       npm_config_registry=http://127.0.0.1:9/   # "yeni sürüm var mı?" sorusu dışarı çıkmadan düşer
```

Wrangler bir **geliştirme aracı**. Sunucu gibi kullanılınca geliştiriciye kolaylık olan özellikler güvenlik açığına dönüşüyor. En tehlikelisi `/cdn-cgi/local/explorer`: Veritabanını tarayıcıdan okuyup yazmaya açan bir panel. Bu satırla kapatıldı, Caddy örneği de `/cdn-cgi/*` yolunu kapatıyor (**iki katman**), duman testi her sürümde açık olmadığını kontrol ediyor (**kanıt**).

**(c) Uygulamayı başlat:** `wrangler dev --local --persist-to /veri`. Veri `/veri` biriminde, SQLite dosyası olarak durur.

### Adım 6 · Sertleştirme: `kurulum/compose.yml`

```yaml
services:
  ivme:
    image: ghcr.io/ysfdurak/ivme-oneri-kaizen:${IVME_SURUM:-1.0.2}
    restart: unless-stopped              # çökerse ya da sunucu yeniden başlarsa kendiliğinden kalkar
    ports:
      - "127.0.0.1:${IVME_PORT:-8787}:8787"   # ① yalnız sunucunun içinden erişilir
    volumes:
      - ivme-veri:/veri                  # ② veri konteynerden bağımsız birimde
    read_only: true                      # ③ dosya sistemi salt okunur
    tmpfs: [/tmp, ...]                   #    yazılabilir yerler yalnız bellekte
    security_opt: [no-new-privileges:true]
    cap_drop: [ALL]                      # ④ Linux yetkilerinin hepsi düşürülmüş
    mem_limit: 768m                      # ⑤ bellek ve süreç sınırı
    pids_limit: 200
    logging: { options: { max-size: "10m", max-file: "3" } }  # ⑥ log diski doldurmaz
```

| # | Ne sağlıyor | Olmasaydı |
|---|---|---|
| ① | Dışarıdan doğrudan 8787'ye gelinemez; herkes HTTPS ters vekilden geçmek zorunda | HTTP üzerinden, şifresiz bağlantı açık kalırdı |
| ② | Konteyner silinip yeni sürüm gelse de veri yerinde | Her güncellemede veri kaybolurdu |
| ③ | Saldırgan bir açık bulsa bile uygulama dosyalarını değiştiremez | Kalıcı arka kapı bırakılabilirdi |
| ④ | Konteyner ağ ayarı, dosya sahipliği gibi sistem işlerini yapamaz | Konteynerden sunucuya kaçış kolaylaşırdı |
| ⑤ | Bir hata belleği şişirse bile sunucunun geri kalanını çökertemez | Aynı VPS'teki diğer projeler de düşerdi |
| ⑥ | Loglar en fazla 30 MB | Aylar içinde disk dolardı ([SORUN_GIDERME → 7](../SORUN_GIDERME.md)) |

### Adım 7 · Kanıt: `kurulum/duman-testi.sh`

```sh
docker run -d --name "$AD" --network none --read-only \      # ağ YOK, salt okunur
  --cap-drop ALL --security-opt no-new-privileges:true ...
```

Sonra sırayla denenir:
1. Sağlıklı duruma geçti mi?
2. Kurum kipinde mi (`demo:false`)?
3. Geliştirme gezgini kapalı mı (`/cdn-cgi/local/explorer` 200 dönmüyor mu)?
4. Herkesin bildiği demo şifresi (`Kaizen123!`) **çalışmıyor** mu?
5. İlk şifreyle giriş ve şifre değişimi oluyor mu?
6. Güvenlik başlıkları (CSP) geliyor mu?
7. Yedek alınabiliyor mu?
8. Konteyner yeniden başlayınca **yeni şifre** hâlâ geçerli mi (veri kalıcı mı)?

`--network none` en kritik ayrıntı: Uygulama açılırken internete bir şey sormaya çalışsaydı (ör. wrangler'ın güncelleme sorusu) ve buna takılsaydı, test başarısız olurdu. Yani "internetsiz çalışır" iddiası bir cümle değil, **her sürümde yeniden yapılan bir deney**.

### Adım 8 · Yedek: `kurulum/yedek.mjs`

```js
// SQLite'ın "VACUUM INTO" komutu çalışan uygulamayı durdurmadan tutarlı bir kopya üretir.
db.exec(`VACUUM INTO '${cikti.replace(/'/g, "''")}'`);   // dosya adındaki tek tırnak kaçışlanır
```

Çalışan bir veritabanı dosyasını basitçe kopyalamak (`cp`) tehlikelidir. Kopyalama sırasında bir yazma olursa kopya bozuk olabilir. `VACUUM INTO` SQLite'ın kendisine "tutarlı bir anlık görüntü yaz" demektir. `dogrula` komutu yedeğin içindeki öneri ve kişi sayısını ve bütünlük kontrolünü (`PRAGMA integrity_check`) gösterir. **Doğrulanmamış yedek, yedek sayılmaz.**

## 4. Karar ve sonucu

| Karar | Kazanç | Bedel |
|---|---|---|
| Demo Cloudflare Workers'ta | Sunucu yönetimi yok, ücretsiz, `main`'e birleşince kendiliğinden yayın | Cloudflare'e bağımlılık; veri yurt dışında işlenebilir (demo için sorun değil, kurum için karar) |
| Kurum için Docker'da **aynı motor** (workerd) | Kod hiç değişmeden iki ortamda çalışıyor; tek test takımı ikisini de kapsıyor | Cloudflare bunu sunucu ürünü olarak desteklemiyor. Rehberde "pilot ve birkaç yüz kullanıcı" sınırı bu yüzden yazıyor |
| Kurum kurulumu varsayılan olarak dışarıya **hiçbir şey göndermez**; bildirim ve sürüm kontrolü yönetici açarsa | BT'ye net vaat; KVKK açısından açık rıza | Hangi kurumların kurduğunu her zaman bilemiyoruz |
| Sürüm kontrolü zamanlayıcıyla değil, yönetici Tanımlar'ı açınca | Arka planda gizli istek yok | Yönetici hiç girmezse kontrol yapılmaz |
| **Tek paket** (4.12.2026'dan beri; önceden `surec` / `ai` iki paket vardı) | Tek zip, tek test matrisi; MCP kurumda varsayılan kapalı, yönetici açar | MCP kodu her pakette fiziksel olarak var. "Bizim pakette olmasın" diyen kurum için `IVME_EDITION=surec` BT kilidi: ayar görünmez, uç her durumda 404. Ayrıntı: [Ders 6](06-mcp-katmani.md) |

## 5. Yanlış / doğru

**❌ Uygun olmayan: Uygulamayı doğrudan dışarıya açmak**

```yaml
ports:
  - "8787:8787"        # sunucunun bütün ağ arayüzlerinde, HTTP olarak açık
```

Oturum çerezi `Secure` olduğu için HTTP'de giriş zaten çalışmaz ([SORUN_GIDERME → 3](../SORUN_GIDERME.md)). Ama daha kötüsü, kurum ağındaki herkes şifreli olmayan bir bağlantıyla uygulamaya ulaşır.

**✅ Doğrusu:** `127.0.0.1:8787` + önünde HTTPS ters vekil (Caddy sertifikayı kendisi alır).

**❌ Uygun olmayan: `latest` etiketiyle kurmak**

```yaml
image: ghcr.io/ysfdurak/ivme-oneri-kaizen:latest
```

Bugün kurduğun ile yarın `docker compose pull` dediğinde gelen farklı olur. Bir sorun çıkınca "hangi sürümdeydik?" sorusunun cevabı kaybolur, geri dönüş zorlaşır.

**✅ Doğrusu:** Sürüm sabit (`:1.0.2`, `.env`'deki `IVME_SURUM`). Güncelleme bilinçli bir adımdır: önce yedek, sonra sürüm numarasını değiştir.

**❌ Uygun olmayan: Gizli değeri imaja ya da depoya koymak**

```dockerfile
ENV IVME_ILK_SIFRE=Sirket2026!     # imajı indiren herkes görür
```

**✅ Doğrusu:** `.env` dosyası (sunucuda, `chmod 600`), Cloudflare'de **Secret**. Depoda yalnız `.env.ornek` var, içinde gerçek değer yok.

## 6. Kendin dene

**A) Bir PR'ın kontrollerini oku (5 dk, telefondan da olur)**

1. [Kapanmış PR'lar](https://github.com/ysfdurak/ivme-oneri-kaizen/pulls?q=is%3Apr+is%3Aclosed) → #38'i aç → **Checks** sekmesi.
2. `test`, `docker`, `durum` işlerini aç. `docker` işinde "Duman testi" adımına tıkla. Satırları oku: `✓ ağsız ve salt okunur başladı`, `✓ kurum kipi, kapalı geliştirme uçları, ...`, `✓ yeniden başlatmadan sonra veri kalıcı`.
3. Birleştirme commit'inde "Workers Builds: ivme" ve "Workers Builds: ivme-en" satırlarını bul. Bunlar canlı demonun yayınlanmasıdır.

**B) Paketin mührünü kontrol et (bilgisayarda, 5 dk)**

[v1.0.2 Release](https://github.com/ysfdurak/ivme-oneri-kaizen/releases/tag/v1.0.2) sayfasından `ivme-1.0.2-kurulum-kiti.zip` ve `SHA256SUMS.txt` dosyalarını aynı klasöre indir.

```bash
# Git Bash ya da Linux/macOS:
sha256sum -c SHA256SUMS.txt --ignore-missing
```

```powershell
# PowerShell:
(Get-FileHash .\ivme-1.0.2-kurulum-kiti.zip -Algorithm SHA256).Hash.ToLower()
Select-String "kurulum-kiti" .\SHA256SUMS.txt
```

Beklenen: `ivme-1.0.2-kurulum-kiti.zip: OK` (ya da PowerShell'de iki değer aynı: `eb5573f9…d36b609`). 3.12.2026'da bu adım çalıştırıldı, sonuç `OK`. Zip'in bir baytını değiştirsen (ör. içine boş bir dosya ekleyip yeniden sıkıştırsan) sonuç `FAILED` olur. Mührün işe yaradığını kendi gözünle gör.

**C) Duman testini kendin çalıştır (Docker Desktop kuruluysa, 10 dk)**

```bash
docker build -f kurulum/Dockerfile -t ivme:deneme .
bash kurulum/duman-testi.sh ivme:deneme
```

Beklenen son satır: `Duman testi geçti: ivme:deneme`. Docker yoksa bu adımı atla, A'daki CI çıktısı aynı testin sonucudur.

## 7. Kontrol soruları

<details><summary>1. Bir kurum "İvme kurulunca dışarıya veri gönderiyor mu?" diye sorarsa ne cevap verirsin, kanıtın ne?</summary>

Varsayılan hâlde hiçbir şey göndermez. Kurum ortamında ölçüm adresi boş, CSP tarayıcıyı yalnız kendi adresine kısıtlıyor; wrangler'ın kendiliğinden yaptığı istekler (`cf.json`, güncelleme sorusu, istatistik) `baslat.sh`'te kapatıldı. Kurulum bildirimi ve sürüm kontrolü yalnız yönetici Tanımlar'dan açarsa çalışır. Kanıt: Duman testi her sürümde imajı `--network none` ile çalıştırıyor; ayrıca yerelde izleyen bir vekille hiçbir dış istek gitmediği doğrulandı.
</details>

<details><summary>2. Dockerfile'daki "kurum ayarı değil" kontrolü neyi önlüyor?</summary>

Kurum imajının yanlışlıkla demo ayarlarıyla (vitrin açık, şifresiz rol girişi, ölçüm açık) derlenmesini. Derleme sonrası `dist/server/wrangler.json` okunur; `IVME_VITRIN` ya da `IVME_DEMO` "0" değilse veya ölçüm adresi doluysa derleme durur. Hatayı müşteriye gitmeden, üretim anında yakalayan bir poka-yoke.
</details>

<details><summary>3. Konteyner silinip yeni sürümle yeniden kurulursa veri neden kaybolmaz, bu nerede test ediliyor?</summary>

Veri konteynerin içinde değil, `ivme-veri` adlı ayrı bir Docker biriminde (`/veri`). Konteyner silinse de birim kalır, yeni konteyner aynı birime bağlanır. Duman testinin son adımı konteyneri yeniden başlatıp değiştirilmiş şifrenin hâlâ geçerli olduğunu kontrol ediyor.
</details>

<details><summary>4. Next.js 15 Aralık güvenlik yamasını almak için neden önce 16.4'ten 16.5'e geçmek gerekti?</summary>

Next.js güvenlik yamasını yalnız en son küçük sürüm hattına (16.5.x) çıkarır; 16.4.x için yama gelmez. Duyuru iki hafta önceden yapıldı ve 16.5.0'ın 2 Aralık'ta çıkacağını söyledi. Bu yüzden İvme 15 Aralık'tan önce 16.5.0'a geçirildi (sürüm 1.2.1, PR #56): CI'daki testler, Workers ve kurum Docker derlemesi geçti. Yama günü yalnız 16.5.x içinde küçük bir güncelleme kalır. Ders: güvenlik yaması ile özellik yükseltmesini aynı güne bırakma; küçük sürüm geçişini önceden yap ki yama günü yalnız yama alınsın.
</details>

---
**İlerleme:** ☐ Okudum · ☐ Kendi cümlemle anlattım · ☐ "Kendin dene A ve B"yi yaptım
