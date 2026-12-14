# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 1.2.1 |
| **Son doğrulama** | 2026-12-14 · kurum kipinde 1000 kişi OOM düzeltmesi (yazma sırası, sürüm önbelleği, kullanıcı listesi sürümü): yerel 2 GB sınırda OOM 26 → 0, hata %48 → 0, liste p95 17,9 sn → 189 ms, en çok 1330 MB; gece ajanı senaryosu vitrinde 1000 kişi yük altında 20 geçen deneme, 0 "adım tamamlanamadı"; scripts/test.sh ve lint geçti · önceki: 2026-12-10 · Next.js 16.4.6 → 16.5.0 (15 Aralık güvenlik yaması 16.5.x hattına gelecek); lint, tip denetimi, scripts/test.sh, TR ve kurum derlemesi geçti · önceki: 2026-12-08 · vitrin günlük ziyaretçi alanı sınırı ayara bağlandı (IVME_DEMO_GUNLUK_ALAN), 600 → 1500; testler geçti · önceki: 2026-12-08 · 1000 eşzamanlı kullanıcı yük testi (k6, tek konteyner workerd): 0 sunucu hatası, giriş p95 86 ms, liste p95 336 ms; vitrinin günlük 600 alan sınırı asıl sınır (docs/YUK_TESTI.md); ortak yük testine 'ivme' olarak eklendi · önceki: 2026-12-05 · 1.0.3 dalı (boş başlangıç, e-posta ayarı, Mi |
| **Test** | `scripts/test.sh` + kurulum duman testi |
| **Demo** | https://ivme.ysfdurak.com/ |
| **Yayın** | Demo: Cloudflare Workers + D1 (`ivme` TR, `ivme-en` EN); `main`'e birleşince Workers Builds ile kendiliğinden yayın. Kurum kurulumu: Docker Compose + HTTPS ters vekil, kurulum kiti GitHub Releases |
| **Bilinen sınır** | Gerçek kurumda pilot yok; ödül kuralları örnek. |
| **Sonraki adım** | `v1.2.1` Release'i (Actions → Sürüm paketi); 15 Aralık Next.js güvenlik yaması (16.5.x) çıkınca yükseltme ve 1.2.2 (7 günlük bekleme kuralı için `pnpm-workspace.yaml` → `minimumReleaseAgeExclude`); kurum OOM düzeltmesini gece ortak testinde (`ivme-kurum`, `ivme` ajanı) doğrulamak; tek JSON kaydının tablolara ayrılması (mimari karar, docs/YUK_TESTI.md → "Kalan sınır"). |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
