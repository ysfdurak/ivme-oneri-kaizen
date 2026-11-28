# İvme · İlk kurulum rehberi (yönetici için)

Bu rehber, İvme kurulduktan sonra **ilk gün** yapılacakları anlatır. Sunucu kurulumu ayrı rehberde: [kurulum/KURULUM.md](../kurulum/KURULUM.md).

Aynı adımlar uygulamanın içinde de var. Yönetici olarak girince **Çalışma merkezim**'de "İlk kurulum: … adım tamam" kutusu, **Tanımlar**'ın başında da kontrol listesi görünür. Adımların çoğu kendiliğinden işaretlenir: kişileri aktarınca "Kişileri aktarın" adımı biter. Liste bitince ya da "Listeyi gizle" denince kaybolur.

Toplam süre: kişi listesi hazırsa yaklaşık **1-2 saat**.

## Kurulum nasıl başlar?

| Ne | Başlangıçta |
|---|---|
| Kişiler | Yalnız siz: `admin`, adı "Sistem Yöneticisi" |
| Öneriler | Yok |
| Bölümler, lokasyonlar, öneri sınıfları, ret nedenleri, puan kriterleri | Başlangıç şablonu (depo örneği). Kendi kurumunuza göre değiştirin |
| Atama matrisi | Bütün bölümlerin bütün adımlarında sorumlu siz |
| E-posta | Gönderilmez, giden kutusunda görünür (`EMAIL_PROVIDER=log`) |

Bu yüzden ilk iş kişileri ve sorumluları tanımlamaktır. Siz tek başınızayken bir öneri verilebilir, ama bölüm sorumlusunun (şu an sizin) müdürü tanımlı olmadığı için kabul adımında "Değerlendiricinin müdürü tanımlı değil" uyarısı çıkar. Bu beklenen bir durumdur.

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

### 3. Kişileri aktarın (15-30 dk)
Kullanıcılar → **Excel'den yükle**. Excel ya da CSV kabul edilir; Excel'den kopyalayıp yapıştırmak da olur. Başlık satırı yeterli, sütun sırası serbest:

| Sütun | Zorunlu | Örnek | Not |
|---|---|---|---|
| Ad Soyad | ✔ | Elif Yılmaz | |
| Kullanıcı adı | ✔ | elif.yilmaz | Sicil no da olur. Benzersiz olmalı |
| Departman | ✔ | Depo Operasyonları | Kişinin kendi birimi (öneri yönlendirilen "bölüm" değil) |
| E-posta | | elif.yilmaz@sirket.com.tr | Bildirimler için |
| Rol | | Çalışan | Boşsa Çalışan. Diğerleri: Ön değerlendirici, Bölüm sorumlusu, Müdür, Kazanç sorumlusu, Puanlama sorumlusu, Destek sorumlusu, Ödül sorumlusu (İK), Direktör, Genel müdür |
| Yönetici kullanıcı adı | | emre.demir | Müdür onayının gideceği kişi. **Bölüm sorumluları için zorunlu sayın** |

Önizleme hataları satır satır gösterir (eksik alan, tekrar eden kullanıcı adı, bulunamayan yönetici). Hata yoksa onaylayın. Yeni kişilerin **geçici şifreleri** bir dosya olarak iner; ilk girişte değiştirmeleri istenir. Bu dosyayı güvenli bir yolla dağıtın ve sonra silin.

> **Şöyle daha iyi olur:** Önce 5-10 kişilik bir pilot ekiple başlayın (bir bölüm, bir müdür, bir destek birimi). Akış oturunca herkesi aktarın.

### 4. Bölüm sorumlularını atayın (10 dk)
**Atama matrisi** ekranı. Her bölüm için ön değerlendirici, bölüm sorumlusu, kazanç sorumlusu ve puanlama sorumlusunu seçin. Bir kişi birden çok bölümde ve birden çok adımda olabilir. Küçük kurumda ön değerlendirici ile bölüm sorumlusu aynı kişi olabilir.

Sorumluyu değiştirdiğinizde, bekleyen öneriler isterseniz yeni kişiye devredilir ("İşleri devret").

### 5. Bölüm sorumlularının müdürünü tanımlayın (5 dk)
Kullanıcılar → bölüm sorumlusu → **Yönetici**. 3. adımda "Yönetici kullanıcı adı" sütununu doldurduysanız bu adım kendiliğinden tamamlanmış olur.

### 6. Listeleri kurumunuza göre düzenleyin (15 dk)
Tanımlar ekranında:
- **Bölümler:** önerinin yönlendirildiği iş alanları (Mal Kabul, Depolama gibi). Kişinin kendi departmanı değil.
- **Lokasyonlar:** tesis, depo, hat.
- **Organizasyon:** müdürlük → direktörlük → genel müdürlük (üst seviyeler isteğe bağlı).
- **Öneri sınıfları, ret nedenleri, puan kriterleri, ödül kuralları, para birimi.**
- **Destek birimleri:** IT, Teknik İşler gibi aksiyonda beklenen birimler.

Bitince listede "Düzenledim"e basın.

### 7. E-postayı bağlayın (BT ile, 15-30 dk)
Microsoft 365 için `EMAIL_PROVIDER=graph` ve uygulama kaydı bilgileri; Power Automate ya da n8n için `EMAIL_PROVIDER=webhook`. Ayrıntı: [KURULUM.md → Ayarlar](../kurulum/KURULUM.md#6-ayarlar).

Önce `log` ile deneyin: Tanımlar → Bildirimler → **giden kutusu**'nda kime ne gideceğini görürsünüz. E-postasız başlamak isterseniz listede "Şimdilik e-postasız devam"a basın. Kişiler işlerini Çalışma merkezim'de ve zil simgesinde görür.

### 8. Çalışanlara duyurun (KVKK)
Aydınlatma metni ve duyuru taslağı: [KVKK_VE_CALISAN_BILGILENDIRME.md](KVKK_VE_CALISAN_BILGILENDIRME.md). Kurumunuzun KVKK sorumlusuna ya da hukuk birimine onaylatın.

> **Dikkat:** Taslaklar genel amaçlıdır, hukuki görüş değildir.

### 9. Bir deneme önerisiyle akışı deneyin (15 dk)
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
| Kabulde "Değerlendiricinin müdürü tanımlı değil" | Bölüm sorumlusunun yöneticisi boş | Kullanıcılar → kişi → Yönetici (adım 5) |
| Öneri yine bana geliyor | Atama matrisinde o bölümün sorumlusu hâlâ siz | Atama matrisi (adım 4) |
| Aktarımda "yönetici bulunamadı" | Yönetici satırı dosyada yok ya da kullanıcı adı farklı yazılmış | Yöneticiyi de aynı dosyaya ekleyin; kullanıcı adını aynen yazın |
| Kimse e-posta almıyor | `EMAIL_PROVIDER=log` | Adım 7 |
| Kişi giriş yapamıyor | Geçici şifre yanlış ya da 5 hatalı denemeden sonra geçici kilit | Kullanıcılar → kişi → Şifre sıfırla |

---

## English summary

After installation, sign in as `admin`. A checklist appears at the top of **Definitions** (and a reminder on **My workspace**); most steps tick themselves. A new organisation install starts with you as the only user and owner of every area, no proposals, and starter lists. Steps: (1) organisation name, (2) your own name and department, (3) import people from Excel (name, username, department; optional e-mail, role, manager username), (4) assign area owners in the Assignment matrix, (5) make sure area owners have a manager (approvals go to them), (6) adapt areas, locations and lists, (7) connect e-mail (start with `log`), (8) announce to employees (privacy notice draft provided), (9) run one test proposal end to end and then cancel it.
