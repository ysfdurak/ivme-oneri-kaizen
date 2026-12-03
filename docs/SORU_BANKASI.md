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

---

<!-- Yeni soruları bu çizginin altına ekle. -->
