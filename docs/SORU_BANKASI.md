# Soru bankası

Bu proje hakkında sorulan her soru, cevabıyla birlikte buraya eklenir. İki amacı var:

1. Aynı soruyu ikinci kez araştırmamak.
2. İleride kurulacak **doküman chatbotu** ve **öğrenme uygulaması** için hazır soru-cevap kaynağı olmak. Bu yüzden her kayıt aynı biçimde yazılır.

**Biçim:**

```
### S: <soru, sorulduğu gibi>
- **Kim sordu / ne zaman:** <Yusuf · tarih> ya da <ders yazılırken çıktı · tarih>
- **Kısa cevap:** <1-2 cümle>
- **Ayrıntı:** <gerekirse; dosya ve satır>
- **Etiketler:** <mimari, güvenlik, veri, yayın, süreç kuralı, ...>
```

---

### S: Yerelde `pnpm start` ile açınca neden şifre değil rol düğmeleri çıkıyor?
- **Kim sordu / ne zaman:** Ders yazılırken çıktı · 3.12.2026
- **Kısa cevap:** `wrangler.jsonc`'nin varsayılan ortamı canlı demo ayarlarıyla geliyor (`IVME_VITRIN: "1"`). Yerel kopya da vitrin kipinde açılıyor.
- **Ayrıntı:** Kurum ayarlarıyla açmak için `CLOUDFLARE_ENV=kurum pnpm build` ile derle. Bu kipte ilk yönetici şifresi (`IVME_ILK_SIFRE`) gerekir, yoksa "Kurulum tamamlanmamış" hatası çıkar (`lib/server.ts` → `SetupError`).
- **Etiketler:** yayın, ayar

### S: Demo verisindeki `_events` alanı ne işe yarıyor?
- **Kim sordu / ne zaman:** Ders yazılırken çıktı · 3.12.2026
- **Kısa cevap:** Test verisi üretilirken oluşan bildirim olayları demo şablonunda kalmış (≈750 olay). Ziyaretçinin ilk işleminde bunlar bildirim sistemine verilip silinir. Demo kullanıcılarının e-postası olmadığı için hiçbir e-posta üretmez; yerel denemede giden kutusu boş kaldı.
- **Ayrıntı:** `lib/vitrin/state.json`, `lib/vitrin.ts` → `trimState`, `app/api/command/route.ts` 215. satır. Zararsız ama gereksiz: şablonun ≈%21'i (≈80 KB / 389 KB, 3.12.2026 ölçümü). **Şöyle daha iyi olur:** Test verisi üretici (`scripts/test-verisi/uret.ts`) kaydetmeden önce `_events`'i silsin.
- **Etiketler:** veri, demo, temizlik

### S: Kabul ettikten sonra geçmişte "Kabul notu" neden aşama satırının üstünde görünüyor?
- **Kim sordu / ne zaman:** Ders yazılırken çıktı · 3.12.2026
- **Kısa cevap:** Geçmiş en yeni en üstte tutuluyor (`log` → `history.unshift`). Not, aşama değişikliğinden sonra yazıldığı için daha üstte.
- **Ayrıntı:** `lib/workflow.ts` → `accept` bloğu: önce `setStage` (aşama satırı), sonra `log(p, "Kabul notu: ...")`.
- **Etiketler:** süreç kuralı, arayüz

### S: Entegrasyon testi geçti ama kodu bozmuştum. Nasıl olur?
- **Kim sordu / ne zaman:** Ders 6 laboratuvarı denenirken çıktı · 3.12.2026
- **Kısa cevap:** `tests/*.integration.cjs` dosyaları kaynak kodu değil, `scripts/test.sh`'in `/tmp/kaizen-server-tests` altına derlediği kopyayı çalıştırır. `test.sh` bir birim testi düşünce durur (`set -e`), derleme adımına gelmez; entegrasyon testi eski derlemeyi sınar ve geçer.
- **Ayrıntı:** Her zaman önce `bash scripts/test.sh`'i baştan sona çalıştır. Tek bir entegrasyon testini ayrıca çalıştıracaksan, derlemenin güncel olduğundan emin ol. Genel ders: Bir testin geçmesi, değiştirdiğin kodu test ettiği anlamına gelmez.
- **Etiketler:** test, araç

### S: E-posta servisi asılı kalırsa "Kabul et" ne kadar bekletir?
- **Kim sordu / ne zaman:** Ders 5 yazılırken çıktı · 3.12.2026
- **Kısa cevap:** Koddan çıkarım (ölçülmedi): en kötü durumda ≈80 saniye. İşlemden sonra `processOutbox(10)` bekleniyor, mesajlar sırayla gidiyor, her birinin zaman aşımı 8 sn.
- **Ayrıntı:** İşlem veritabanına yazılmış olur, kullanıcı yalnız bekler. **Şöyle daha iyi olur:** Gönderimi yanıttan sonraya almak (`ctx.waitUntil`). **Burada bir test daha yapalım:** cevap vermeyen bir web kancası adresiyle süreyi ölç. [Ders 5](dersler/05-bildirimler-ve-giden-kutusu.md), bölüm 4.
- **Etiketler:** bildirim, performans

### S: Benzer öneri listesinde göremediğim bir önerinin başlığını görüyorum. Bu bir açık mı?
- **Kim sordu / ne zaman:** Ders 7 yazılırken çıktı · 3.12.2026
- **Kısa cevap:** Bilinçli bir istisna: mükerreri yakalamak için benzerler bütün öneriler arasında aranıyor; görülemeyenlerin yalnız numara, başlık, bölüm ve durumu dönüyor, açılamıyor (`canOpen: false`), önerenin kimliği hiç dönmüyor.
- **Ayrıntı:** `app/api/similar/route.ts`; karar `docs/IYILESTIRME_NOTLARI.md`'de "ayrı bir yetki kararı" olarak geçiyor. Başlığa kişi adı yazılırsa o ad görünür. Formda anonim kutusunun altında "seni tanıtacak ayrıntıları yazma" uyarısı var (`app/page.tsx`, ≈2817. satır), ama yalnız anonim önerilerde görünüyor. **Şöyle daha iyi olur:** Başlık alanının yardım metnine "başlığa kişi adı yazmayın; başlık benzer öneri listesinde başka bölümlere de görünebilir" eklemek.
- **Etiketler:** görünürlük, benzerlik

---

<!-- Yeni soruları bu çizginin altına ekle. -->
