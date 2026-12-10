# Zor sorular ve "ya şöyle olsaydı" senaryoları

Kısa mülakat kartı: [MULAKAT.md](MULAKAT.md). Bu belge onun **zor** kardeşi: zayıf noktaya giden, seni köşeye sıkıştırmak için sorulan sorular. Her cevabın yapısı aynı:

1. **Dürüst kabul**: Zayıf noktayı saklama, önce sen söyle.
2. **Neden öyle**: Bilinçli bir karar mıydı, bedelini biliyor muydun?
3. **Kanıt**: Test, ölçüm, dosya.
4. **Ne yapardın**: Somut sonraki adım.

> Çalışma yöntemi: Soruyu oku, cevabı **kapatıp** sesli cevapla (telefonla kaydet), sonra aç ve karşılaştır. Takıldığın soruyu [SORU_BANKASI.md](SORU_BANKASI.md)'na yaz.

---

## A. Sana yönelik zor sorular

<details><summary><b>1. "Kodu yapay zekâ yazdıysa sen tam olarak ne yaptın?"</b></summary>

**Saklama, sahiplen.** Örnek cevap:

"Ürünün sahibi bendim. Kodu satır satır ben yazmadım, Claude yazdı. Ama **ne yapılacağına ve neyin kabul edileceğine** ben karar verdim. Somut olarak:
- **Kurallar benim:** 'Bölüm' kavramının departman değil iş alanı olması, uygulanamayan önerinin kazanç adımına gitmemesi, devrin geri alınabilir olması, pasife almada yedek zorunluluğu olmaması, öneri içeriğinin hiçbir dış yapay zekâya gitmemesi. Bunlar sahadaki öneri sistemlerinin neden öldüğünü bildiğim için koyduğum kurallar.
- **Denetim benim:** Bir dış inceleme demo alanında gerçek saha fotoğrafı riskini gösterdiğinde, 'uyarı yeter' çözümünü reddedip ziyaretçiye özel alanı istedim. Anonim önerinin adı devir geçmişinden sızıyordu; bunu yakalayan testi istedim.
- **Anlayış benim:** Bir isteğin telefondan veritabanına nasıl gittiğini, iki kişi aynı anda işlem yapınca neden veri bozulmadığını anlatabilirim. [İstersen şimdi tahtada çizeyim.]"

**Kanıt:** `docs/KABUL_VE_KARAR_NOTLARI.md`, `docs/IYILESTIRME_NOTLARI.md`, bu belgedeki laboratuvarlar.
**Tuzak:** "Ben sadece prompt yazdım" deme (kendini küçültür). "Hepsini ben yazdım" deme (yalan, ilk teknik soruda çöker).
</details>

<details><summary><b>2. "Bu kodda bir hata çıksa, yapay zekâ olmadan düzeltebilir misin?"</b></summary>

"Bulmasını ve yerini daraltmasını yapabilirim. Testler hangi kuralın bozulduğunu satır numarasıyla söylüyor. Bunu bilerek bozup düzelterek pratik ettim ([LAB_BOZARAK_OGREN.md](LAB_BOZARAK_OGREN.md)). Yetki kuralını, anonimlik süzmesini, çakışma kontrolünü bozup testin nasıl düştüğünü gördüm. Basit kural değişikliklerini kendim yapıp test yazabiliyorum (Laboratuvar 5). Karmaşık bir hatada yapay zekâyı bir araç olarak kullanırım. Ama ne değiştiğini anlamadan birleştirmem; dal koruması zaten testsiz birleştirmeye izin vermiyor."

**Bunu söyleyebilmek için:** Laboratuvar 1–5'i gerçekten yap.
</details>

<details><summary><b>3. "Bu projeyi bugün baştan yapsan neyi değiştirirdin?"</b></summary>

Üç şey, öncelik sırasıyla:
1. **Veriyi baştan satırlara ayırırdım** ([Ders 3](dersler/03-veri-modeli.md)). Tek JSON pilot için hızlıydı ama eski yapıda ≈800 öneri sınırı, her işlemde 2 MB'a kadar okuma-yazma ve bin kişide toplu çakışma getirdi; 2.0.0'da sonradan ayırmak zorunda kaldım.
2. **Arayüzü ekranlara bölerdim.** `app/page.tsx` ≈6500 satır. Okuması, gözden geçirmesi zor.
3. **`workflow.ts`'yi komut gruplarına ayırırdım** (öneri yaşam döngüsü, tanımlar, devir, ödül). Kurallar aynı kalır, ama 1800 satırlık tek dosya yerine 5–6 dosya.

"Bunları baştan bilseydim de pilotu bu kadar hızlı kuramazdım. Bilinçli bir ödünleşimdi; sınırını belgeledim ve aşınca ne yapılacağı belli."
</details>

<details><summary><b>4. "Hiç gerçek kullanıcısı olmayan bir proje neyi kanıtlar?"</b></summary>

**Dürüst kabul:** "Gerçek bir kurumda pilot yapılmadı. Bu en büyük eksik (`DURUM.md`'de de yazıyor)."
**Ama:** "Kurallar kendi sahamdaki gözlemden geliyor. Uygulama kurumda kurulmaya hazır: Docker imajı, ağsız çalıştığı her sürümde test edilen kurulum, yedek, ilk kurulum listesi. Kendi şirketimde değil, dışarıdan bir firmayla pilot yapmak istiyorum; kendi çevremde denemek tarafsız olmazdı."
**Ne yapardın:** "Bir pilotta ilk 4 haftada şunu ölçerdim: öneri başına ilk yanıt süresi, aşamada bekleme süresi, öneren başına geri bildirim oranı."
</details>

## B. Teknik zor sorular

<details><summary><b>5. "1000 kişi aynı anda kullanırsa ne olur?"</b></summary>

**Dürüst kabul:** "Bu yük **ölçülmedi** [doğrulanacak]. Ölçmeden 'kaldırır' demem."

**Yapıdan çıkarılabilen:**
- **Okuma** (`GET /api/state`) ucuz değil: Her istek bütün JSON'u (yüzlerce KB) okuyup kişiye göre süzüyor. Ama istemci `?v=` ile sürüm gönderiyor, değişiklik yoksa sunucu kayıtları tekrar göndermiyor (`unchanged: true`). Bu yükü büyük ölçüde azaltır.
- **Yazma** darboğaz: Bütün yazmalar tek satıra gidiyor ve sırayla oluyor. Aynı saniyede çok yazma gelirse `WHERE version=?` çakışmaları artar, 3 denemede yazamayan "Sistem şu an yoğun" alır.
- Gerçekçi kullanımda 1000 kişinin hepsi aynı anda **yazmaz**. Öneri sistemi okuma ağırlıklıdır.

**Ne yapardın:** "Önce ölçerdim: 1000 sanal kullanıcı, %90 okuma, %10 yazma; yanıt süresinin 95. yüzdelik değeri ve hata oranı. Sınır aşılırsa çözüm belli: tablolu modele geçiş (Ders 3)."

> **Burada bir test daha yapalım:** Kurulum kiti VPS'te Docker ile çalıştığı için, aynı VPS'teki diğer projelerle birlikte yük testi yapılmalı (k6 ya da benzeri, demo verisiyle, gece saatinde). Sonuç bu belgeye ve [PROJE_REHBERI.md](PROJE_REHBERI.md) 7a'ya rakamla yazılmalı.
</details>

<details><summary><b>6. "Neden PostgreSQL değil de SQLite/D1?"</b></summary>

"Demo için sıfır sunucu yönetimi ve ücretsiz katman. Kurulum kitinde de aynı motor (SQLite dosyası) kullanıldı: tek konteyner, kolay yedek (`VACUUM INTO`), internetsiz çalışma. Bedeli: tek yazıcı, yatay ölçekleme yok. Kurum ölçeğinde doğru adım tablolu model + PostgreSQL; README ve kurulum rehberinde bu sınır açıkça yazıyor."
</details>

<details><summary><b>7. "Testlerin neyi kanıtlamıyor?"</b></summary>

İyi bir mühendisin bilmesi gereken soru. Dürüst liste:
- **Arayüz testleri yok.** Testler kural çekirdeğini ve API uçlarını sınıyor. Bir düğmenin yanlış yerde olması, telefonda taşma gibi sorunlar elle bulunuyor.
- **Yük testi yok** (soru 5).
- **Gerçek e-posta gönderimi** test ortamında yapılmıyor (sağlayıcı `log`).
- **Tarayıcı uyumluluğu** elle kontrol ediliyor.

"Bunları biliyorum ve önceliklendirdim. Kural hatası veri bozar, arayüz hatası görünür; önce kuralları test altına aldım."
</details>

<details><summary><b>8. "Biri demoya zararlı içerik yüklese?"</b></summary>

Her ziyaretçinin alanı ayrı; başkası göremez. Fotoğrafların konum bilgisi tarayıcıda yüklemeden önce siliniyor. Günde 600, IP başına saatte 20 alan sınırı. Her gece silme. Bunu `tests/vitrin.integration.cjs` sınıyor.

**Zayıf nokta (kendin söyle):** Gece sıfırlaması çalışmazsa alanlar birikir ve 600'de demo kilitlenir. Workers'ta sıfırlama Cloudflare'in zamanlayıcısıyla çalışıyor; demo bir gün VPS'e taşınırsa sıfırlamanın ayrıca kurulması gerekir ([SORUN_GIDERME.md](SORUN_GIDERME.md) → 10).
</details>

<details><summary><b>9. "Bir güvenlik açığı buldun mu, nasıl kapattın?"</b></summary>

Somut örnekler (19 Kasım 2026 güvenlik turu):
- **Açık yönlendirme:** `?lang=en` yönlendirmesinde `//kotu-site.com/?lang=en` adresi tarayıcıyı başka siteye götürebiliyordu. Baştaki eğik çizgiler teke indirildi (`worker/index.ts` → `languageRedirect`).
- **Anonimlik sızıntısı:** Devir geçmişinde önerenin adı görünüyordu (GH-009). Geçmiş metinleri ve yan kayıtlar (ödül, devir) gizlenir hâle geldi, süpürme testi eklendi.
- **Geliştirme gezgini:** Docker'da wrangler yerel kipi, veritabanını okuyup yazmaya açık bir gezgin sunuyordu (`/cdn-cgi/local/explorer`). Kapatıldı; duman testi her sürümde kapalı olduğunu denetliyor.

"Hepsinde aynı yöntem: önce açığı gösteren testi yaz, düzelt, test yeşil olsun, test kalıcı olarak dursun."
</details>

## C. "Ya şöyle olsaydı" senaryoları

| Senaryo | Ne olur? | Nereden biliyorsun |
|---|---|---|
| **Veri 10 katına çıksa** (≈8000 öneri) | 2.0.0'da kayıt sınırı yok (öneri başına satır). Yenileme yalnız değişeni gönderir; ama işlem yolu bütün alanı bellekte kurduğu için her işlem ≈20 MB okur: o ölçekte işlem yolunun yalnız ilgili öneriyi okuması gerekir | [Ders 3](dersler/03-veri-modeli.md) bölüm 6, öneri başına ≈2,4 KB |
| **Sunucu (VPS) çökse** | Demo erişilemez. Veri Docker biriminde (`ivme-veri`) durur, konteyner yeniden başlayınca kaldığı yerden devam eder (`restart: unless-stopped`). Disk bozulursa son yedeğe dönülür | `kurulum/compose.yml`, `kurulum/yedek.mjs`, duman testinde "yeniden başlatmada veri kalıcı" adımı |
| **E-posta sağlayıcısı çökse** | İşlemler etkilenmez. E-postalar giden kutusunda bekler, 5 kez denenir | `lib/outbox.ts` (`attempts < 5`, `retry`/`failed`) |
| **Cloudflare hesabı kapansa** | Demo (Workers'taysa) kapanır. Kurum kurulumları etkilenmez: Yol B internetsiz çalışır | `kurulum/KURULUM.md` → Yol B |
| **Bir bölümün sorumlusu işten ayrılsa** | Pasife alınınca işler durmaz; o kişinin müdürüne, o da yoksa yöneticiye düşer ve geçmişe yazılır | `lib/workflow.ts` → `ownerFor` |
| **İki kişi aynı öneriyi aynı anda kabul etse** | Biri başarılı olur, öteki 409 alır ve liste tazelenir | [Ders 1](dersler/01-bir-komutun-yolculugu.md), `tests/server.integration.cjs` 19. satır |
| **Bir bağımlılıkta güvenlik açığı çıksa** | Dependabot haftalık PR açar; testler yeşilse birleştirilir | `.github/dependabot.yml` |
| **Kurum "verimiz yurt dışına çıkmasın" dese** | Yol B: kendi sunucusunda, internetsiz. Dışarıya hiçbir istek gitmediği izleyen vekille doğrulandı | `docs/PROJE_REHBERI.md` → 6a |

---
**İlerleme:** Her soru için ☐ Sesli cevapladım · ☐ Kaydı dinleyip düzelttim
