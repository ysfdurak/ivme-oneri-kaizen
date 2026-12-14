# Durum

Bu tablo projenin şu anki gerçek durumudur; ayrıntı `docs/` altındaki proje rehberindedir.
Her sürümde ya da doğrulamada güncellenir; `tools/durum-kontrol.mjs` CI'da tutarlılığını denetler (şablon: ysfdurak.com/sablonlar/durum).

| Alan | Değer |
|---|---|
| **Sürüm** | 2.0.0 |
| **Son doğrulama** | 2026-12-14 · main (2.0.0) üzerinde ivme-kurum yerel ölçümü (2 GB cgroup, 1000 kişi, gece hızı): 0 OOM, 0 hata, liste p95 64 ms, en çok 1357 MB; vitrin k6 ziyaretçi alanını koruyor, gece ajanı senaryosu 1000 kişi yük altında yerelde koşturuldu (sonuç docs/YUK_TESTI.md); scripts/test.sh ve lint geçti · önceki: 2026-12-10 · 2.0.0 satır bazlı depolama: scripts/test.sh (yeni satir-depolama ve delta testleri dahil), tip denetimi, derleme ve yerel wrangler/D1 eşzamanlılık denemesi geçti · önceki: 2026-12-10 · Next.js 16.4.6 → 16.5.0 (15 Aralık güvenlik yaması 16.5.x hattına gelecek); lint, tip denetimi, scripts/test.sh, TR ve kurum derlemesi geçti · önceki: 2026-12-08 · vitrin günlük ziyaretçi alanı sınırı ayara bağlandı (IVME_DEMO_GUNLUK_ALAN), 600 → 1500; testler geçti · önceki: 2026-12-08 · 1000 eşzamanlı kullanıcı yük testi (k6, tek konteyner workerd): 0 sunucu hatası, giriş p95 86 ms, liste p95 336 ms; vitrinin günlük 600 alan sınırı asıl sınır (docs/YUK_TESTI.md); ortak yük testine 'ivme' olarak eklendi · önceki: 2026-12-05 · 1.0.3 dalı (boş başlangıç, e-posta ayarı, Mi |
| **Test** | `scripts/test.sh` + kurulum duman testi |
| **Demo** | https://ivme.ysfdurak.com/ |
| **Yayın** | Demo: Cloudflare Workers + D1 (`ivme` TR, `ivme-en` EN); `main`'e birleşince Workers Builds ile kendiliğinden yayın. Kurum kurulumu: Docker Compose + HTTPS ters vekil, kurulum kiti GitHub Releases |
| **Bilinen sınır** | Gerçek kurumda pilot yok; ödül kuralları örnek. |
| **Sonraki adım** | ivme-kurum gece yük testinin 2.0.0 sonucu (docs/YUK_TESTI.md); sonra `v2.0.0` Release'i (Actions → Sürüm paketi); 15 Aralık Next.js güvenlik yaması (16.5.x) çıkınca yükseltme. |

Commit bilgisi bilerek bu tabloda yok: belge kendi commit'ini yazamaz; doğrulanan commit, CI çalıştırmasının özetinde görünür.
