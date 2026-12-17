# İvme · İlk kurulum rehberi (yönetici için)

Bu rehber, İvme kurulduktan sonra **ilk gün** yapılacakları anlatır. Sunucu kurulumu ayrı rehberde: [kurulum/KURULUM.md](../kurulum/KURULUM.md).

Aynı adımlar uygulamanın içinde de var. Yönetici olarak girince **Çalışma merkezim**'de "İlk kurulum: … adım tamam" kutusu, **Tanımlar**'ın başında da kontrol listesi görünür. Adımların çoğu kendiliğinden işaretlenir: kişileri aktarınca "Kişileri aktarın" adımı biter. Liste bitince ya da "Listeyi gizle" denince kaybolur.

Toplam süre: kişi listesi hazırsa yaklaşık **1-2 saat**.

## Kurulum nasıl başlar?

| Ne | Başlangıçta |
|---|---|
| Kişiler | Yalnız siz: `admin`, adı "Sistem Yöneticisi", departmanı "Yönetim" |
| Öneriler | Yok |
| Bölümler, destek birimleri, lokasyonlar, atama matrisi | **Boş.** Kurumunuza göre siz eklersiniz |
| Öneri sınıfları, ret nedenleri, kazanç türleri, puan tablosu, aşama hedef süreleri | Uygulamanın önerdiği başlangıç listeleri; kurumunuza göre değiştirir ya da pasife alırsınız. Puan tablosu: etki 40, kalıcılık 40, yaygınlaştırılabilirlik 20 tavan puanı (toplam 100), her ölçütte 5 basamak (0'dan tavana), sınıflar A ≥ 85, B ≥ 70, C ≥ 50, D ≥ 30, E. Kaynaklar: Kaizen Evaluation Metrics tablosu (tasarruf ve etkinlik ×2, yaygınlaştırma ×1; *Kaizen Teian 2*, JHRA, aktaran Obara, Lean Construction Institute 2018), Neagoe & Klein 2009 (Effect 40 puan), KalDer Kalite Çemberi ve Kaizen Ödülleri 2025 (100 üzerinden, 70 ve 85 eşikleri). Basamak puanları İvme'nin önerisidir; basamak tanımlarını kendi işinize göre yazın. Aşama hedef süreleri (ör. ön değerlendirme 3 gün) yayımlanmış bir normdan gelmez; varsayılan takvim günüdür, iş gününe geçerseniz tatil listesini [kurulum/TATILLER.md](../kurulum/TATILLER.md)'ye göre girin |
| E-posta | Kapalı: e-postalar giden kutusunda bekler. Tanımlar → E-posta bildirimleri → **E-posta ayarları**'ndan açılır |

Bu yüzden ilk iş bölümleri, kişileri ve sorumluları tanımlamaktır. Eklediğiniz her bölümün sorumlusu önce siz olursunuz. Siz tek başınızayken bir öneri verilebilir, ama bölüm sorumlusunun (şu an sizin) müdürü tanımlı olmadığı için kabul adımında "Değerlendiricinin müdürü tanımlı değil" uyarısı çıkar. Bu beklenen bir durumdur.

## Önerinin yolculuğu (kimi neden tanımlıyoruz?)

```
Çalışan öneri verir
      │
      ▼
Ön değerlendirici ──(uygun değil)──▶ Reddedildi
      │ uygun
      ▼
Bölüm sorumlusu: kabul eder ───────▶ Bölüm sorumlusunun MÜDÜRÜ onaylar
      │                                     │
      ▼                                     ▼
Aksiyon (destek birimi: IT, Teknik İşler…) ─▶ Uygulandı / Uygulanmadı
      │ uygulandı
      ▼
Kazanç sorumlusu (beklenen → gerçekleşen) ─▶ Puanlama sorumlusu ─▶ Ödül (İK)
```

Atama matrisinde her bölüm için dört kişi seçilir: ön değerlendirici, bölüm sorumlusu, kazanç sorumlusu, puanlama sorumlusu. Müdür onayı, bölüm sorumlusunun Kullanıcılar ekranındaki **yöneticisine** gider.

## Adım adım

### 1. Kurum adını girin (1 dk)
Tanımlar → **Kurum adı** düğmesi. Sol üstte, sayfa yolunda ve e-postalarda görünür. Girene kadar "İvme" yazar.

### 2. Kendi adınızı ve bölümünüzü yazın (1 dk)
Kullanıcılar → kendi satırınız → düzenle. Ad, bölüm, e-posta. Sistem yöneticisi rolü değişmez.

### 3. Bölümleri ve destek birimlerini ekleyin (10 dk)
Tanımlar → **Bölümler**: önerinin yönlendirildiği iş alanları (ör. Mal Kabul, Üretim Hattı 1, Muhasebe). Kişinin kendi departmanı değildir. Tanımlar → **Destek birimleri ve kurum adı**: aksiyon sırasında işi beklenen birimler (ör. IT, Bakım, Satın Alma). En az bir bölüm ve bir destek birimi gerekir.

### 4. Kişileri aktarın (15-30 dk)
Kullanıcılar → **Excel'den yükle**. Üç kaynak var; üçünde de kişiler önce **önizlemede** görünür, siz onaylayınca eklenir.

**a) Excel ya da CSV dosyası** (ya da Excel'den kopyala-yapıştır). Başlık satırı yeterli, sütun sırası serbest:

| Sütun | Zorunlu | Örnek | Not |
|---|---|---|---|
| Ad Soyad | ✔ | Elif Yılmaz | |
| Kullanıcı adı | ✔ | elif.yilmaz | Sicil no da olur. Benzersiz olmalı |
| Departman | ✔ | Depo Operasyonları | Kişinin kendi birimi (öneri yönlendirilen "bölüm" değil) |
| E-posta | | elif.yilmaz@sirket.com.tr | Boşsa aşağıdaki e-posta kalıbıyla üretilebilir |
| Rol | | Çalışan | Boşsa Çalışan. Diğerleri: Ön değerlendirici, Bölüm sorumlusu, Müdür, Kazanç sorumlusu, Puanlama sorumlusu, Destek sorumlusu, Ödül sorumlusu (İK) |
| Yönetici kullanıcı adı | | emre.demir | Müdür onayının gideceği kişi. **Bölüm sorumluları için zorunlu sayın** |
| Müdürlük | | Lojistik Müdürlüğü | Yeni departman eklenirken bağlanacağı müdürlük |

**b) Microsoft 365'ten getir.** Kurumun Microsoft 365 rehberinden ad, e-posta, departman ve yönetici bilgisi gelir. E-posta ayarındaki Microsoft 365 bilgileri (8. adım) kullanılır. Uygulama kaydına ayrıca **User.Read.All (Application)** izni verilip yönetici onayı yapılmalıdır. Devre dışı hesaplar, misafirler ve posta kutusu olmayan kayıtlar (toplantı odası gibi) alınmaz. Büyük kurumda "Yalnız bu departman" ile parça parça getirin (tek seferde en çok 2.000 kişi).

**c) E-posta kalıbı.** Listede e-posta yoksa kalıbı seçip alan adını yazın (ör. `ad.soyad` + `sirket.com.tr`). E-postası boş olan kişilere ad soyaddan adres üretilir: Şükrü Çağlar → `sukru.caglar@sirket.com.tr` (Türkçe harfler çevrilir, ilk ad + soyad). Dosyadaki adres her zaman önceliklidir. Aynı adres iki kişiye çıkarsa ikincisi e-postasız kalır ve önizlemede yazar. "Adresi eksik mevcut kişilere de uygula" ile önceden eklenmiş kişilerin boş adresleri de doldurulur. Kalıplar: `ad.soyad`, `adsoyad`, `a.soyad`, `ad_soyad`, `soyad.ad`, `kullanıcı adı`.

**Departmanlar:** Kurulum boş başladığı için "Tanımlar'da olmayan departmanları ekle" kutusu açık gelir. Dosyadaki departmanlar önizlemede listelenir ve onayla birlikte Tanımlar'a eklenir. Kutuyu kapatırsanız Tanımlar'da olmayan departman hata verir.

Onaydan sonra yeni kişilerin **geçici şifreleri** bir dosya olarak iner; ilk girişte değiştirmeleri istenir. Bu dosyayı güvenli bir yolla dağıtın ve sonra silin.

> **Şöyle daha iyi olur:** Önce 5-10 kişilik bir pilot ekiple başlayın (bir bölüm, bir müdür, bir destek birimi). Akış oturunca herkesi aktarın.

### 5. Bölüm sorumlularını atayın (10 dk)
**Atama matrisi** ekranı. Her bölüm için ön değerlendirici, bölüm sorumlusu, kazanç sorumlusu ve puanlama sorumlusunu seçin. Bir kişi birden çok bölümde ve birden çok adımda olabilir. Küçük kurumda ön değerlendirici ile bölüm sorumlusu aynı kişi olabilir.

Sorumluyu değiştirdiğinizde, bekleyen öneriler isterseniz yeni kişiye devredilir ("İşleri devret").

### 6. Bölüm sorumlularının müdürünü tanımlayın (5 dk)
Kullanıcılar → bölüm sorumlusu → **Yönetici**. 4. adımda "Yönetici kullanıcı adı" sütununu doldurduysanız bu adım kendiliğinden tamamlanmış olur.

### 7. Lokasyonları ve listeleri gözden geçirin (15 dk)
Tanımlar ekranında:
- **Lokasyonlar:** tesis, depo, hat. Boş gelir; öneri formunda isteğe bağlı seçilir.
- **Organizasyon:** müdürlük → direktörlük → genel müdürlük (üst seviyeler isteğe bağlı).
- **Öneri sınıfları, ret nedenleri, kazanç türleri, puan tablosu, ödül kuralları, gün sayımı, para birimi:** başlangıç listeleri gelir; kurumunuza göre değiştirin.

Bitince listede "Düzenledim"e basın.

### 8. E-postayı bağlayın (BT ile, 15-30 dk)
Tanımlar → **E-posta bildirimleri** → **E-posta ayarları**. İki yol var:

**Microsoft 365 / Outlook** (BT ekibi Entra ID'de bir uygulama kaydı açar):
1. Entra ID → App registrations → **New registration** (ad: "İvme e-posta").
2. API permissions → Add → Microsoft Graph → **Application permissions** → `Mail.Send` (kişileri rehberden de getirecekseniz ayrıca `User.Read.All`) → **Grant admin consent**.
3. Certificates & secrets → **New client secret** → değeri kopyalayın (yalnız bir kez görünür).
4. İvme'ye girin: **Tenant ID** (Overview sayfası), **Client ID** (Application ID), **Client secret**, **Gönderen adres** (ör. paylaşılan posta kutusu `ivme@sirketiniz.com.tr`).
5. Güvenlik için BT, uygulamanın yalnız bu posta kutusundan gönderebilmesini isteyebilir (Exchange "application access policy").

**Web kancası** (Power Automate, n8n ya da şirket içi SMTP aktarıcısı): İvme her e-postayı `{to, subject, html, text}` gövdesiyle bu adrese gönderir. Power Automate'te "When an HTTP request is received" → "Send an email (V2)" akışı yeterlidir. İsterseniz bir gizli değer girin; `X-Ivme-Secret` başlığında gelir, akışta denetlenir.

Kaydettikten sonra aynı bölümde **Kendime test e-postası**'na basın (önce Kullanıcılar'da kendi e-postanızı yazın). Hata olursa giden kutusunda nedeni yazar.

Gizli değerler kaydedildikten sonra ekranda görünmez; değiştirmek istemediğinizde boş bırakın. Ayar sunucuda (`EMAIL_PROVIDER`) tanımlıysa o geçerlidir ve uygulamadan değiştirilemez. Bazı BT ekipleri gizli değerlerin veritabanında değil sunucu ayarında durmasını tercih eder: [KURULUM.md → Ayarlar](../kurulum/KURULUM.md#6-ayarlar).

E-postasız başlamak isterseniz listede "Şimdilik e-postasız devam"a basın. Kişiler işlerini Çalışma merkezim'de ve zil simgesinde görür.

### 9. Çalışanlara duyurun (KVKK)
Aydınlatma metni ve duyuru taslağı: [KVKK_VE_CALISAN_BILGILENDIRME.md](KVKK_VE_CALISAN_BILGILENDIRME.md). Kurumunuzun KVKK sorumlusuna ya da hukuk birimine onaylatın.

> **Dikkat:** Taslaklar genel amaçlıdır, hukuki görüş değildir.

### 10. Bir deneme önerisiyle akışı deneyin (15 dk)
Bir çalışan hesabıyla (ya da kendinizle) bir öneri verin ve sırayla bakın:
1. Öneri ön değerlendiricinin **İşlerim** listesine düştü mü?
2. Bölüm sorumlusu kabul edince müdürüne gitti mi?
3. Aksiyonda destek birimi seçince o birimin listesinde göründü mü?
4. "Uygulandı" sonrası kazanç ve puan adımları doğru kişilere gitti mi?

Deneme önerisini sonra **İptal edildi** durumuna alın. Raporlarda iptaller ayrı görünür.

## Sonra (isteğe bağlı)

- **Kurulumu bize bildirin:** Tanımlar → Kurulum ve sürüm. Bir kez, yalnız kurum adı ve isteğe bağlı iletişim. Güvenlik güncellemelerinden haberdar ederiz.
- **Sürüm kontrolü:** aynı yerde, varsayılan kapalı.
- **Eski önerileri aktarın:** [AKTARIM_REHBERI.md](AKTARIM_REHBERI.md).
- **Yedek:** [KURULUM.md → Yedek](../kurulum/KURULUM.md#9-yedek-ve-geri-yükleme). İlk gerçek öneriler gelmeden zamanlanmış yedeği kurun.

## Sık karşılaşılanlar

| Belirti | Neden | Çözüm |
|---|---|---|
| Kabulde "Değerlendiricinin müdürü tanımlı değil" | Bölüm sorumlusunun yöneticisi boş | Kullanıcılar → kişi → Yönetici (adım 6) |
| Öneri yine bana geliyor | Atama matrisinde o bölümün sorumlusu hâlâ siz | Atama matrisi (adım 5) |
| Aktarımda "yönetici bulunamadı" | Yönetici satırı dosyada yok ya da kullanıcı adı farklı yazılmış | Yöneticiyi de aynı dosyaya ekleyin; kullanıcı adını aynen yazın |
| Aktarımda "departman Tanımlar'da yok" | "Tanımlar'da olmayan departmanları ekle" kapalı | Kutuyu açın ya da departmanı Tanımlar → Organizasyon'a ekleyin |
| "Microsoft 365 rehberi okunamadı … User.Read.All" | Uygulama kaydında rehber okuma izni yok | BT: API permissions → `User.Read.All` (Application) → Grant admin consent |
| Kimse e-posta almıyor | E-posta ayarı kapalı ya da eksik | Adım 8; giden kutusundaki hata metnine bakın |
| Kişi giriş yapamıyor | Geçici şifre yanlış ya da 5 hatalı denemeden sonra geçici kilit | Kullanıcılar → kişi → Şifre sıfırla |

---

## English summary

After installation, sign in as `admin`. A checklist appears at the top of **Definitions** (and a reminder on **My workspace**); most steps tick themselves. A new organisation install starts with you as the only user; no proposals, areas, support units, locations or assignments (method lists such as proposal classes and rejection reasons come as editable starters). Steps: (1) organisation name, (2) your own name and department, (3) add areas and support units, (4) import people from Excel or straight from Microsoft 365 (User.Read.All), optionally generating missing e-mails from a pattern such as first.last@domain; missing departments can be added in the same step, (5) assign area owners in the Assignment matrix, (6) make sure area owners have a manager, (7) locations and lists, (8) connect e-mail in Definitions → E-mail notifications → E-mail settings (Microsoft 365 or webhook) and send a test, (9) announce to employees, (10) run one test proposal end to end and then cancel it.
